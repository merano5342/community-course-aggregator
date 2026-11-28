"""
Async orchestrator for the community university scrapers.

Schools on frog.tw (FROG_SCHOOLS) use parser/frog.py; 中正社大 (ZZCC_SCHOOLS) uses
parser/zzcc.py against its JSON search API. Both share steps 3–5 below.

Per-school flow:
  1. GET m_course_list.php → semester options
  2. GET m_course_list.php?s={hash} → parse all course stubs (name, teacher, day, etc.)
  3. Load existing JSON → find new u_hashes
  4. GET m_course_detail.php?u={hash} for each new course → parse full data
  5. Merge old + new and save to public/data/courses/{school}.json

Run:
  python scraper/main.py
  SCHOOL_LIST=nangang,songshan python scraper/main.py
"""
from __future__ import annotations

import asyncio
import sys
from typing import Callable
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__)))

import aiohttp

from config import ALL_SCHOOLS, FROG_SCHOOLS, ZZCC_SCHOOLS, SCHOOL_LIST, DATA_DIR, DELAY
from fetcher import fetch, post_json, make_session
from parser import frog, zzcc
from output import load_existing, find_new_hashes, merge, save, save_list


async def scrape_school(session: aiohttp.ClientSession, school: str) -> None:
    base_url = FROG_SCHOOLS[school]
    print(f'\n[{school}] {base_url}')

    # ── 1. Fetch course list page (to get semester hash) ────────────────────
    list_base_url = f'{base_url}/course/m_course_list.php'
    try:
        index_html = await fetch(session, list_base_url)
    except RuntimeError as exc:
        print(f'  [error] cannot reach list page: {exc}')
        return

    semesters = frog.get_semester_options(index_html)
    if not semesters:
        print(f'  [error] no semester found on {list_base_url}')
        return
    print(f'  semesters: {[label for _, label in semesters]}')

    # ── 2. Fetch all semesters' course lists ─────────────────────────────────
    all_list_items: list[dict] = []
    for i, (sem_hash, sem_label) in enumerate(semesters):
        list_url = f'{list_base_url}?s={sem_hash}'
        try:
            list_html = await fetch(session, list_url, delay=DELAY if i > 0 else 0)
            items = frog.parse_list_page(list_html, school, sem_label)
            print(f'  [{sem_label}] {len(items)} courses')
        except RuntimeError as exc:
            print(f'  [error] cannot fetch semester {sem_label}: {exc}')
            continue

        # The list page has no category column, so query once per official category (c=…)
        categories = await fetch_frog_categories(session, list_url, frog.get_category_options(index_html))
        for item in items:
            item['category'] = categories.get(item['u_hash'])
        print(f'    categorized {sum(1 for it in items if it["category"])} / {len(items)}')
        all_list_items.extend(items)

    print(f'  total: {len(all_list_items)} courses across {len(semesters)} semesters')
    await finish_school(
        session, school, all_list_items,
        lambda u_hash: f'{base_url}/course/m_course_detail.php?u={u_hash}',
        frog.parse_detail_page,
        frog.DETAIL_VERSION,
    )


async def fetch_frog_categories(
    session: aiohttp.ClientSession, list_url: str, options: list[tuple[str, str]],
) -> dict[str, str]:
    """Map u_hash → official category by fetching the semester's list filtered by each category."""
    mapping: dict[str, str] = {}
    for cat_hash, label in options:
        try:
            html = await fetch(session, f'{list_url}&c={cat_hash}', delay=DELAY)
        except RuntimeError as exc:
            print(f'  [warn] category {label} failed: {exc}')
            continue
        for u_hash in dict.fromkeys(frog.HASH_RE.findall(html)):
            mapping.setdefault(u_hash, label)
    return mapping


async def scrape_zzcc_school(session: aiohttp.ClientSession, school: str) -> None:
    base_url = ZZCC_SCHOOLS[school]
    print(f'\n[{school}] {base_url} (zzcc)')

    try:
        search_html = await fetch(session, f'{base_url}/course/index/search.php')
    except RuntimeError as exc:
        print(f'  [error] cannot reach search page: {exc}')
        return

    semesters = zzcc.get_semester_options(search_html)
    if not semesters:
        print('  [error] no semester found on search.php')
        return
    print(f'  semesters: {[label for _, label in semesters]}')

    all_list_items: list[dict] = []
    for sem_code, sem_label in semesters:
        try:
            payload = await post_json(
                session, f'{base_url}/course/index/api/search_result.php', {'semester': sem_code},
            )
            items = zzcc.parse_search_result(payload, school, base_url, sem_code, sem_label)
            print(f'  [{sem_label}] {len(items)} courses')
            all_list_items.extend(items)
        except RuntimeError as exc:
            print(f'  [error] cannot fetch semester {sem_label}: {exc}')

    detail_urls = {item['u_hash']: item['detail_url'] for item in all_list_items}
    await finish_school(
        session, school, all_list_items, detail_urls.__getitem__, zzcc.parse_detail_page,
        zzcc.DETAIL_VERSION,
    )


async def finish_school(
    session: aiohttp.ClientSession,
    school: str,
    list_items: list[dict],
    detail_url_for: Callable[[str], str],
    parse_detail: Callable[[str], dict],
    detail_version: int,
) -> None:
    """Steps 3–5: diff against existing JSON, scrape new detail pages, merge and save."""
    if not list_items:
        # Keep the previous JSON rather than overwriting it with nothing
        print('  [warn] no courses parsed; keeping existing data')
        return

    # ── 3. Find new courses (not yet in JSON) ────────────────────────────────
    existing = load_existing(school, DATA_DIR)
    new_hashes = find_new_hashes(list_items, existing, detail_version)
    print(f'  new courses to scrape: {len(new_hashes)} / {len(list_items)}')

    # ── 4. Scrape detail pages for new courses ───────────────────────────────
    detail_map: dict[str, dict] = {}
    for i, u_hash in enumerate(new_hashes):
        try:
            detail_html = await fetch(session, detail_url_for(u_hash), delay=DELAY if i > 0 else 0)
            detail_map[u_hash] = parse_detail(detail_html)
        except RuntimeError as exc:
            print(f'  [warn] detail failed for {u_hash[:8]}…: {exc}')

    # ── 5. Merge and save ────────────────────────────────────────────────────
    courses = merge(list_items, existing, detail_map)
    save(courses, school, DATA_DIR)
    save_list(courses, school, DATA_DIR)


async def main() -> None:
    unknown = [s for s in SCHOOL_LIST if s not in ALL_SCHOOLS]
    if unknown:
        print(f'[warn] unknown schools (skipped): {unknown}')

    to_scrape = [s for s in SCHOOL_LIST if s in ALL_SCHOOLS]
    if not to_scrape:
        print('[error] no valid schools to scrape')
        return

    async with make_session() as session:
        for school in to_scrape:
            if school in ZZCC_SCHOOLS:
                await scrape_zzcc_school(session, school)
            else:
                await scrape_school(session, school)

    print('\nDone.')


if __name__ == '__main__':
    asyncio.run(main())
