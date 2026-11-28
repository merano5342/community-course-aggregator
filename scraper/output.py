"""
Handles reading existing JSON, computing the diff, and writing merged output.

Incremental strategy:
  1. Scrape list page every run → get {u_hash, quota, enrolled} for all courses
  2. Load old JSON to find which u_hashes already have detail data
  3. Only new u_hashes need detail page scraping
  4. Old courses keep their detail fields, get updated quota/enrolled
  5. Write merged result
"""
from __future__ import annotations

import json
import os
from typing import Optional

from models import Course

INDENT = 2


def load_existing(school: str, data_dir: str) -> dict[str, dict]:
    """Load existing JSON for a school. Returns dict keyed by u_hash (snake_case)."""
    path = os.path.join(data_dir, "detail", f"{school}.json")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        raw: list[dict] = json.load(f)
    # JSON keys are camelCase (from model alias); convert back to snake_case for lookup
    result = {}
    for c in raw:
        converted = _camel_to_snake(c)
        u = converted.get("u_hash", "")
        if u:
            result[u] = converted
    return result


def find_new_hashes(list_items: list[dict], existing: dict[str, dict], detail_version: int = 0) -> list[str]:
    """Return u_hashes whose detail page needs (re-)scraping: new, never detailed, or parsed by an older parser."""
    return [
        item["u_hash"] for item in list_items
        if item["u_hash"] not in existing
        or existing[item["u_hash"]].get("code") is None  # detail not yet scraped
        or (existing[item["u_hash"]].get("detail_version") or 0) < detail_version
    ]


def merge(
    list_items: list[dict],
    existing: dict[str, dict],
    detail_map: dict[str, dict],
) -> list[Course]:
    """
    Merge list-page data, existing detail data, and freshly scraped detail data.

    Priority:
      - quota/enrolled/paid always taken from list_items (freshest)
      - detail fields (description, outline, etc.) taken from detail_map first,
        then fall back to existing JSON
    """
    merged: list[Course] = []
    for item in list_items:
        u = item["u_hash"]
        # Start from existing record (has detail fields) or bare list data
        # existing is already snake_case (converted in load_existing)
        base = dict(existing.get(u, {}))

        record = {**base, **item}

        # Overlay freshly scraped detail (only for new courses).
        # Never let the detail page overwrite `name`: the list page tooltip always
        # provides the full name, while some schools embed a sequential counter in
        # the detail page title (e.g. "CODE-1-NAME-SCHOOL") that the title regex
        # would mistakenly extract as the name.
        if u in detail_map:
            detail = dict(detail_map[u])
            detail.pop('name', None)
            record.update(detail)

        try:
            merged.append(Course(**record))
        except Exception as exc:
            print(f"  [warn] skipping malformed course {u}: {exc}")

    return merged


_DETAIL_FIELDS = {'description', 'targetAudience', 'outline', 'teacherBio', 'infoSections', 'detailVersion'}


def save(courses: list[Course], school: str, data_dir: str) -> None:
    detail_dir = os.path.join(data_dir, "detail")
    os.makedirs(detail_dir, exist_ok=True)
    path = os.path.join(detail_dir, f"{school}.json")
    data = [
        c.model_dump(by_alias=True, exclude_none=True)
        for c in courses
    ]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=INDENT)
    print(f"  saved {len(data)} courses → {path}")


def save_list(courses: list[Course], school: str, data_dir: str) -> None:
    """Write a stripped-down JSON for the list view, omitting heavy detail fields."""
    list_dir = os.path.join(data_dir, "list")
    os.makedirs(list_dir, exist_ok=True)
    path = os.path.join(list_dir, f"{school}.json")
    data = []
    for c in courses:
        d = c.model_dump(by_alias=True, exclude_none=True)
        for field in _DETAIL_FIELDS:
            d.pop(field, None)
        data.append(d)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=INDENT)
    print(f"  saved {len(data)} list entries → {path}")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _camel_to_snake(d: dict) -> dict:
    """Convert camelCase keys in a dict to snake_case (shallow)."""
    import re
    def to_snake(s: str) -> str:
        return re.sub(r"(?<!^)(?=[A-Z])", "_", s).lower()
    return {to_snake(k): v for k, v in d.items()}
