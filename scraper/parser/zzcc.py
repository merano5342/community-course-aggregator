"""
Parser for 中正社大 (zzcc.twcc.org.tw), which moved off frog.tw to a new CMS in 2026.

Endpoints (verified against live pages):
  Search page:  /course/index/search.php
                → <select id="semester"><option value="A11502">115-秋季班</option>…
  Search API:   POST /course/index/api/search_result.php  (form field: semester=A11502)
                → {"status": "success", "data": [{dclass_no, dclass_title, teacher_name,
                   dclass_week, dclass_interval, dclass_start_fulltime, dclass_start_date,
                   course_type, status, uniqid, dclass_population, reg_num, pay_num,
                   dclass_school_grades, dclass_fail_flag, dclass_delay_flag, study_center_name, …}]}
  Detail page:  /course/index/detail.php?id={uniqid, URL-decoded once}
                Text blocks introduced by emoji labels: 📂 類別 / 📍 地點 / 📖 課程理念 /
                🎯 課程目標 / 👥 這門課適合誰？ / 💰 課程相關費用 (學分費：N 元) /
                👨‍🏫 講師介紹 / 📖 課程大綱 (第N週 / topic / content triples)
"""
from __future__ import annotations

import hashlib
import re
from typing import Optional
from urllib.parse import unquote

from bs4 import BeautifulSoup

_DAY_MAP = {'日': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6}
_WEEK_LINE_RE = re.compile(r'^第[一二三四五六七八九十百\d]+週$')


def get_semester_options(html: str) -> list[tuple[str, str]]:
    """Return [(code, label), …] from the semester <select> on search.php."""
    soup = BeautifulSoup(html, 'lxml')
    sel = soup.find('select', id='semester')
    if not sel:
        return []
    return [
        (opt['value'], opt.get_text(strip=True))
        for opt in sel.find_all('option')
        if opt.get('value')
    ]


def _time_slot(interval: str, start_time: str) -> str:
    m = re.match(r'(\d{1,2}):', start_time or '')
    if m:
        hour = int(m.group(1))
        return 'morning' if hour < 12 else ('afternoon' if hour < 18 else 'evening')
    if interval in ('早上', '上午'):
        return 'morning'
    if interval == '下午':
        return 'afternoon'
    return 'evening'


def _status(raw: dict) -> str:
    if raw.get('dclass_fail_flag'):
        return 'cancelled'
    if raw.get('dclass_delay_flag'):
        return 'delayed'
    return 'full' if '額滿' in (raw.get('status') or '') else 'open'


def _to_int(value) -> Optional[int]:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def parse_search_result(
    payload: dict, school: str, base_url: str, semester_code: str, semester_label: str,
) -> list[dict]:
    """Convert the search API response into list-item dicts (same shape as frog's parse_list_page)."""
    results: list[dict] = []
    for raw in payload.get('data') or []:
        class_no = raw.get('dclass_no') or ''
        name = (raw.get('dclass_title') or '').strip()
        if not class_no or not name:
            continue
        # uniqid is not stable hex, so derive a stable id from semester + class number
        u_hash = hashlib.md5(f'{semester_code}-{class_no}'.encode()).hexdigest()
        day_m = re.search(r'星期([日一二三四五六])', raw.get('dclass_week') or '')
        start = raw.get('dclass_start_fulltime') or ''
        end = raw.get('dclass_end_fulltime') or ''
        interval = raw.get('dclass_interval') or ''
        day_label = (raw.get('dclass_week') or '').replace('星期', '每星期')
        teacher = raw.get('teacher_name') or ''
        co_teacher = raw.get('co_teacher_display') or ''
        results.append({
            'id': f'{school}_{u_hash}',
            'school': school,
            'u_hash': u_hash,
            'name': name,
            'semester': semester_label,
            'area': raw.get('study_center_name') or '',
            'teacher': f'{teacher}、{co_teacher}' if co_teacher else teacher,
            'start_date': raw.get('dclass_start_date') or None,
            'day_of_week': _DAY_MAP.get(day_m.group(1), 0) if day_m else 0,
            'time_slot': _time_slot(interval, start),
            'has_video': raw.get('course_type') == 'CV-ONLINE',
            'is_mixed': raw.get('course_type') == 'CV-MIX',
            'status': _status(raw),
            'image_url': '',
            'detail_url': f"{base_url}/course/index/detail.php?id={unquote(raw.get('uniqid') or '')}",
            'quota': _to_int(raw.get('dclass_population')),
            'enrolled': _to_int(raw.get('reg_num')),
            'paid': _to_int(raw.get('pay_num')),
            'credits': _to_int(raw.get('dclass_school_grades')),
            'schedule': f'{day_label} {interval} {start}~{end}'.strip() if start else None,
        })
    return results


def _lines(html: str) -> list[str]:
    soup = BeautifulSoup(html, 'lxml')
    for tag in soup(['script', 'style', 'header', 'footer']):
        tag.decompose()
    return [ln.strip() for ln in soup.get_text('\n').split('\n') if ln.strip()]


def _section(lines: list[str], label: str, stop_prefixes: tuple[str, ...]) -> list[str]:
    """Lines after the line containing `label`, up to the next emoji-labelled heading."""
    for i, ln in enumerate(lines):
        if label in ln:
            out: list[str] = []
            for nxt in lines[i + 1:]:
                if nxt.startswith(stop_prefixes):
                    break
                out.append(nxt)
            return out
    return []


_HEADINGS = ('📂', '📍', '📸', '📖', '🎯', '📝', '✅', '👥', '🛠', '📚', '👂', '💰', '👨‍🏫', '💬', '❓', '🗂', '📅', '🕒')


def parse_detail_page(html: str) -> dict:
    lines = _lines(html)
    out: dict = {'code': ''}

    title = next((ln for ln in lines if re.match(r'^\d{3}-\S+班 - ', ln)), '')
    code_m = re.match(r'^\S+ - ([A-Z0-9]+)', title)
    if code_m:
        out['code'] = code_m.group(1)

    category = _section(lines, '📂 類別', _HEADINGS)
    if category:
        out['category'] = category[0]

    location = _section(lines, '📍 地點', _HEADINGS)
    if location:
        out['location'] = location[0].replace(' ‧ ', ' ')

    desc_parts = [
        '\n'.join(_section(lines, label, _HEADINGS))[:300]
        for label in ('📖 課程理念', '🎯 課程目標')
    ]
    desc = '\n'.join(p for p in desc_parts if len(p) > 10)
    if desc:
        out['description'] = desc

    audience = _section(lines, '👥 這門課適合誰', _HEADINGS)
    if audience:
        out['target_audience'] = '\n'.join(audience)

    fee_block = '\n'.join(_section(lines, '💰 課程相關費用', _HEADINGS))
    fee_m = re.search(r'學分費：\s*(\d[\d,]*)\s*元', fee_block)
    if fee_m:
        out['fee'] = int(fee_m.group(1).replace(',', ''))

    bio = _section(lines, '👨‍🏫 講師介紹', _HEADINGS)
    if bio:
        text = '\n'.join(ln for ln in bio if ln not in ('授課講師', '👩‍🏫', '現職', '簡介'))
        out['teacher_bio'] = text[:500]

    outline_lines = _section(lines, '📖 課程大綱', ('❓',))
    outline: list[dict] = []
    i = 0
    while i < len(outline_lines):
        if _WEEK_LINE_RE.match(outline_lines[i]):
            week = outline_lines[i]
            body: list[str] = []
            i += 1
            while i < len(outline_lines) and not _WEEK_LINE_RE.match(outline_lines[i]):
                body.append(outline_lines[i])
                i += 1
            if body:
                outline.append({'week': week, 'topic': body[0], 'content': ' '.join(body[1:])})
        else:
            i += 1
    if outline:
        out['outline'] = outline
        out['weeks'] = len(outline)

    return out
