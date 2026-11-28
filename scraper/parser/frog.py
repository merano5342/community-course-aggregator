"""
Parser for schools using the frog.tw CMS.

Correct URLs (verified against live pages):
  List:   /course/m_course_list.php                   → semester <select name="q_semester">
  List:   /course/m_course_list.php?s={hash}          → courses in one of two layouts (below)
  Detail: /course/m_course_detail.php?u={32-char-hash}

Layout A — card view (nangang, wenshan, xinyi, zhongshan):
  <a href='m_course_detail.php?u={hash}'
     onmouseover='tooltip.show("{full_name}<br>開課日期：YYYY-MM-DD(星期X)<br>")' />
  <div class="content_box">
    <img src="images_course/.../thumb/{hash}.jpeg" />
    <h1><b>{truncated_name}</b> [icon_video] [span.icon_course_status 滿]</h1>
    <div class="w3-text-red">混成課程。</div>   ← only if mixed
    <h2>開課日期：YYYY-MM-DD&nbsp;(X)上午/下午/晚上</h2>
    <h2>{area}&nbsp;{semester}&nbsp;<img src=".../girl.png"/>老師名</h2>
  </div>

Layout B — week-table view (songshan, beitou, wanhua, zhongzheng):
  <td class="fixedcell_135">
    [<span class="icon_discount">...</span>]  ← optional discount badge
    [<img alt="額滿"/>]                        ← optional full indicator
    <a class="course_info_link" target="_blank"
       href="https://{school}/course/m_course_detail.php?u={hash}"
       onmouseover='tooltip.show("{full_name}&lt;br&gt;開課日期：YYYY-MM-DD(星期X)&lt;br&gt;招生人數：N人&lt;br&gt;招生狀態：STATUS&lt;br&gt;...")'>
      {code}<br/>
      <b>{truncated_name}</b><br/>
      <img src="images/boy.png" or "images/girl.png"/>
      {teacher}<br/>
      ({day})HH:mm~HH:mm <span style="...">{area}</span>
    </a>
    <div>N學分。招生N，STATUS</div>
  </td>

Detail page key elements:
  <title>115-秋季班 1152A1001-課程名-校名</title>
  <div class="w3-card-2 w3-row ...">
    招生人數：N人 / 報名人數：N人 / 繳費人數：N人
    上課日期：YYYY-MM-DD (第一週)，(共N週)
    上課時間：每星期X 上午/下午/晚上 Hh~Hh
    上課地點：地點
  </div>
  <div class="city">
    課前資訊 / 這門課適合誰? / 需要準備... / 課程大綱 table / 講師介紹 / 學分費...
  </div>
"""
from __future__ import annotations

import re
from typing import Optional
from bs4 import BeautifulSoup, Tag, NavigableString

# ── day-of-week mapping ──────────────────────────────────────────────────────
_DAY_MAP = {'日': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6}

# ── regex helpers ────────────────────────────────────────────────────────────
HASH_RE          = re.compile(r'\?u=([a-f0-9]{32})', re.I)
_NUMBER_RE        = re.compile(r'(\d+)')
_DATE_RE          = re.compile(r'(\d{4}-\d{2}-\d{2})')
_WEEKS_RE         = re.compile(r'共(\d+)週')
_FEE_RE           = re.compile(r'(\d[\d,]+)\s*元')
_TIME_IN_CELL_RE  = re.compile(r'\([日一二三四五六]\)(\d{2}):(\d{2})~')


# ── semester ─────────────────────────────────────────────────────────────────

def get_semester_options(html: str) -> list[tuple[str, str]]:
    """Return [(hash, label), …] from the semester <select> on m_course_list.php."""
    soup = BeautifulSoup(html, 'lxml')
    # m_course_list.php uses id="q_semester"; m_index.php uses name="q_semester"
    sel = soup.find('select', id='q_semester') or soup.find('select', attrs={'name': 'q_semester'})
    if not sel:
        return []
    return [
        (opt['value'], opt.get_text(strip=True))
        for opt in sel.find_all('option')
        if opt.get('value')
    ]


def get_category_options(html: str) -> list[tuple[str, str]]:
    """Return [(hash, label), …] from the official category <select id="q_cat"> (skips 不分類別)."""
    soup = BeautifulSoup(html, 'lxml')
    sel = soup.find('select', id='q_cat')
    if not sel:
        return []
    return [
        (opt['value'], normalize_category(opt.get_text(strip=True)))
        for opt in sel.find_all('option')
        if opt.get('value')
    ]


def normalize_category(label: str) -> str:
    """'生活藝能－運動舞蹈類(11)' → '生活藝能－運動舞蹈類' (the numeric suffix only some schools show)."""
    return re.sub(r'\s*[（(]\d+[)）]\s*$', '', label.strip())


def get_latest_semester(html: str) -> Optional[tuple[str, str]]:
    opts = get_semester_options(html)
    return opts[0] if opts else None


# ── list page ─────────────────────────────────────────────────────────────────

def _parse_day_slot(text: str) -> tuple[int, str]:
    """'(一)下午' → (1, 'afternoon');  '(六)早上' → (6, 'morning')."""
    m = re.search(r'[（(]([日一二三四五六])[）)]', text)
    day = _DAY_MAP.get(m.group(1), 0) if m else 0
    if any(k in text for k in ('早上', '上午')):
        slot = 'morning'
    elif '下午' in text:
        slot = 'afternoon'
    else:
        slot = 'evening'
    return day, slot


def _parse_week_table_link(
    link: Tag,
    td: Optional[Tag],
    u_hash: str,
    school: str,
    semester_label: str,
) -> Optional[dict]:
    """Parse one course from Layout B (week-table view)."""
    # Full name + start_date + day from tooltip
    tip_raw = link.get('onmouseover', '')
    tip_m = re.search(r'tooltip\.show\("(.+?)"\)', tip_raw, re.DOTALL)
    name, start_date, day_of_week = '', '', 0
    if tip_m:
        tip_html = tip_m.group(1)
        tip_parts = re.split(r'<br\s*/?>', tip_html, flags=re.I)
        name = tip_parts[0].strip()
        for part in tip_parts[1:]:
            part = part.strip()
            if '開課日期' in part:
                dm = _DATE_RE.search(part)
                if dm:
                    start_date = dm.group(1)
                day_m = re.search(r'星期([日一二三四五六])', part)
                if day_m:
                    day_of_week = _DAY_MAP.get(day_m.group(1), 0)

    # Teacher, time, area from <a> text nodes
    # Expected: [code, truncated_name, teacher, (day)HH:mm~HH:mm, area]
    parts = [t.strip() for t in link.strings if t.strip()]
    teacher, area, time_slot = '', '', 'evening'
    time_idx: Optional[int] = None
    for i, part in enumerate(parts):
        if _TIME_IN_CELL_RE.search(part):
            time_idx = i
            break

    if time_idx is not None:
        teacher = parts[time_idx - 1] if time_idx >= 1 else ''
        time_part = parts[time_idx]
        area = parts[time_idx + 1] if time_idx + 1 < len(parts) else ''
        tm = _TIME_IN_CELL_RE.search(time_part)
        if tm:
            hour = int(tm.group(1))
            time_slot = 'morning' if hour < 12 else ('afternoon' if hour < 18 else 'evening')

    # is_full from <td>: either an img[alt=額滿] or the credits <div> text
    is_full = False
    if td:
        if td.find('img', attrs={'alt': re.compile(r'額滿')}):
            is_full = True
        else:
            info_div = td.find('div')
            if info_div and '額滿' in info_div.get_text():
                is_full = True

    if not name:
        return None

    return {
        'id': f'{school}_{u_hash}',
        'school': school,
        'u_hash': u_hash,
        'name': name,
        'semester': semester_label,
        'area': area,
        'teacher': teacher,
        'start_date': start_date,
        'day_of_week': day_of_week,
        'time_slot': time_slot,
        'has_video': False,
        'is_mixed': False,
        'status': 'full' if is_full else 'open',
        'image_url': '',
    }


def parse_list_page(html: str, school: str, semester_label: str) -> list[dict]:
    """
    Parse m_course_list.php?s={hash}.
    Returns one dict per course with fields that can be filled from the list page.
    Heavier fields (quota, schedule_time, fee, description…) come from the detail page.
    """
    soup = BeautifulSoup(html, 'lxml')
    results: list[dict] = []

    for link in soup.find_all('a', href=HASH_RE):
        href = link.get('href', '')
        m = HASH_RE.search(href)
        if not m:
            continue
        u_hash = m.group(1)

        # content_box is a sibling immediately after the <a/>
        box: Optional[Tag] = None
        nxt = link.next_sibling
        while nxt and not isinstance(nxt, Tag):
            nxt = nxt.next_sibling
        if isinstance(nxt, Tag) and 'content_box' in (nxt.get('class') or []):
            box = nxt

        if not box:
            # Layout B: week-table — data is inside the <a> itself
            td = link.find_parent('td')
            course = _parse_week_table_link(link, td, u_hash, school, semester_label)
            if course:
                results.append(course)
            continue

        # ── name from tooltip (full) or h1 (truncated) ──────────────────────
        tip_raw = link.get('onmouseover', '')
        tip_m = re.search(r'tooltip\.show\("(.+?)"\)', tip_raw, re.DOTALL)
        name = ''
        if tip_m:
            tip_parts = re.split(r'<br\s*/?>', tip_m.group(1), flags=re.I)
            name = tip_parts[0].strip()
        if not name:
            h1 = box.find('h1')
            name = h1.get_text(strip=True) if h1 else ''

        # ── flags from h1 ────────────────────────────────────────────────────
        h1 = box.find('h1')
        has_video = bool(h1 and h1.find('img', attrs={'alt': re.compile(r'影音')}))
        status_span = h1.find('span', class_='icon_course_status') if h1 else None
        is_full = bool(status_span and '滿' in status_span.get_text())

        # ── mixed course flag ─────────────────────────────────────────────────
        red_div = box.find('div', class_='w3-text-red')
        is_mixed = bool(red_div and '混成' in red_div.get_text())

        # ── h2 rows ───────────────────────────────────────────────────────────
        h2s = box.find_all('h2')
        day_of_week, time_slot, start_date = 0, 'evening', ''
        area, teacher, semester = '', '', semester_label

        if h2s:
            h2a = h2s[0].get_text(strip=True)
            # "開課日期：2026-08-31 (一)下午"
            dm = _DATE_RE.search(h2a)
            if dm:
                start_date = dm.group(1)
            day_of_week, time_slot = _parse_day_slot(h2a)

        if len(h2s) >= 2:
            h2b = h2s[1]
            # Collect text nodes (area + semester) and teacher after img
            parts: list[str] = []
            after_img = False
            for child in h2b.children:
                if isinstance(child, NavigableString):
                    text = child.strip()
                    if text:
                        if after_img:
                            teacher = text
                        else:
                            parts.extend(t.strip() for t in text.split('\xa0') if t.strip())
                elif isinstance(child, Tag) and child.name == 'img':
                    after_img = True
            # parts might be ["成德", "115-秋季班"]
            for p in parts:
                if re.search(r'\d+-', p):
                    semester = p
                else:
                    area = p

        # ── image url ────────────────────────────────────────────────────────
        img = box.find('img')
        image_url = img.get('src', '') if img else ''

        results.append({
            'id': f'{school}_{u_hash}',
            'school': school,
            'u_hash': u_hash,
            'name': name,
            'semester': semester,
            'area': area,
            'teacher': teacher,
            'start_date': start_date,
            'day_of_week': day_of_week,
            'time_slot': time_slot,
            'has_video': has_video,
            'is_mixed': is_mixed,
            'status': 'full' if is_full else 'open',
            'image_url': image_url,
        })

    return results


# ── detail page ───────────────────────────────────────────────────────────────
#
# Every frog.tw detail page shares one template:
#   top card:  <i class="fa …">&nbsp;招生人數：</i>28人      (label and value in one <div>)
#   sections:  <div style="font-size:20px">課前資訊</div>
#              <i class="fa …">&nbsp;這門課適合誰</i>
#              <div class="w3-margin …">value</div>          (value is the next sibling <div>)
# Sections are captured generically as info_sections so nothing but images is lost.

# Bump when the detail parser starts producing new/fixed fields: courses scraped with an
# older version get their detail page fetched again on the next run (see output.find_new_hashes).
DETAIL_VERSION = 2

# Sections kept as label/value lists. 課程大綱 is parsed into `outline`; 講師其他相關課程 is just links.
_INFO_SECTIONS = ('課前資訊', '課程簡介', '課程相關費用', '講師介紹')
# Items that only hold images / QR codes
_SKIP_LABELS = {'課程QR CODE網址', '課程相關照片'}


def _clean_label(text: str) -> str:
    return text.replace('\xa0', ' ').strip().rstrip('：:').strip()


_CJK = r'[\u3000-\u9fff\uff00-\uffef]'


def _unwrap(text: str) -> str:
    """Join lines the HTML source hard-wrapped inside one text node (no space between CJK chars)."""
    text = re.sub(rf'(?<={_CJK})\s*\n\s*(?={_CJK})', '', text)
    return re.sub(r'\s*\n\s*', ' ', text).strip()


def _clean_value(tag: Tag) -> str:
    """Text of a value node: each text node / <br>-separated line on its own line, source wraps undone."""
    lines = [_unwrap(str(t)) for t in tag.find_all(string=True)]
    return '\n'.join(ln for ln in lines if ln)


def _parse_outline(table: Tag) -> list[dict]:
    rows: list[dict] = []
    last_week = ''
    for tr in table.find_all('tr'):
        # Drop the mobile-only week-number cell (class w3-hide-large) that duplicates 第N週
        tds = [td for td in tr.find_all('td') if 'w3-hide-large' not in (td.get('class') or [])]
        if len(tds) >= 3:
            week = tds[0].get_text(strip=True) or last_week
            topic, content = _clean_value(tds[1]), _clean_value(tds[2])
        elif len(tds) == 2:
            # rowspan continuation: topic | content under the previous week
            week, topic, content = last_week, _clean_value(tds[0]), _clean_value(tds[1])
        else:
            continue
        last_week = week
        if topic or content:
            rows.append({'week': week, 'topic': topic or content, 'content': content if topic else ''})
    return rows


def parse_detail_page(html: str) -> dict:
    """
    Parse m_course_detail.php?u={hash}.
    Returns dict with all available fields; caller merges into the list-page dict.
    """
    soup = BeautifulSoup(html, 'lxml')
    for tag in soup(['script', 'style']):
        tag.decompose()
    out: dict = {'detail_version': DETAIL_VERSION}

    # ── title: "115-秋季班 1152A1001-課程名-校名" ────────────────────────────
    title_tag = soup.find('title')
    if title_tag:
        # code may be letters+digits (1152A1001) or digits only (262088)
        m = re.search(r'^\S+\s+([0-9A-Za-z]+)-([^-]+)', title_tag.get_text(strip=True))
        out['code'] = m.group(1) if m else ''
        if m:
            out['name'] = m.group(2).strip()

    card: dict[str, str] = {}
    sections: list[dict] = []
    current: Optional[dict] = None   # section being filled (None = top card / skipped section)
    in_header = True

    for el in soup.find_all(['div', 'i', 'p', 'table']):
        if el.name == 'div' and 'font-size:20px' in (el.get('style') or '').replace(' ', ''):
            in_header = False
            title = el.get_text(strip=True)
            current = {'title': title, 'items': []} if title in _INFO_SECTIONS else None
            if current:
                sections.append(current)
            if title == '課程大綱':
                table = el.find_next('table')
                if table:
                    outline = _parse_outline(table)
                    if outline:
                        out['outline'] = outline
            continue

        # Teacher name line: <p class="w3-left"><img …/> 楊心美 講師</p>
        if el.name == 'p' and current and current['title'] == '講師介紹' and 'w3-left' in (el.get('class') or []):
            name = el.get_text(' ', strip=True)
            if name:
                current['items'].append({'label': '講師', 'value': name})
            continue

        if el.name != 'i' or 'fa' not in (el.get('class') or []):
            continue
        label = _clean_label(el.get_text())
        if not label or label in _SKIP_LABELS:
            continue

        if in_header:
            # value is the rest of the parent <div>'s text
            parent = el.parent
            value = _clean_value(parent).replace(el.get_text(strip=True), '', 1).strip() if parent else ''
            card[re.sub(r'\(\d+\)$', '', label)] = value
        elif current is not None:
            value_div = el.find_next_sibling('div')
            value = _clean_value(value_div) if value_div else ''
            if value and value not in ('無', '-'):
                current['items'].append({'label': label, 'value': value})

    # ── top card → typed fields ──────────────────────────────────────────────
    for key, field in (('招生人數', 'quota'), ('報名人數', 'enrolled'), ('繳費人數', 'paid')):
        n = _NUMBER_RE.search(card.get(key, ''))
        if n:
            out[field] = int(n.group(1))
    date_text = card.get('上課日期', '')
    dm = _DATE_RE.search(date_text)
    if dm:
        out['start_date'] = dm.group(1)
    wm = _WEEKS_RE.search(date_text)
    if wm:
        out['weeks'] = int(wm.group(1))
    if card.get('上課時間'):
        out['schedule'] = card['上課時間']
        day_m = re.search(r'星期([日一二三四五六])', card['上課時間'])
        if day_m:
            out['day_of_week'] = _DAY_MAP[day_m.group(1)]
        out['time_slot'] = _parse_day_slot(card['上課時間'])[1]
    if card.get('招生狀態'):
        out['enrollment_status'] = card['招生狀態']
    if card.get('上課地點'):
        out['location'] = card['上課地點']
    if card.get('上課地址'):
        out['address'] = card['上課地址']

    sections = [sec for sec in sections if sec['items']]
    if sections:
        out['info_sections'] = sections

    # ── sections → typed fields used elsewhere (fee filter, compare, search) ─
    items = {it['label']: it['value'] for sec in sections for it in sec['items']}
    fee_line = items.get('學分費', '')
    credits_m = re.search(r'(\d+)\s*學分', fee_line)
    fee_m = _FEE_RE.search(fee_line.replace(',', ''))
    if credits_m:
        out['credits'] = int(credits_m.group(1))
    if fee_m:
        out['fee'] = int(fee_m.group(1).replace(',', ''))
    if items.get('這門課適合誰'):
        out['target_audience'] = items['這門課適合誰']
    desc = '\n'.join(items[k] for k in ('課程理念', '課程目標') if items.get(k))
    if desc:
        out['description'] = desc
    bio = '\n'.join(f'{k}：{items[k]}' for k in ('現職', '簡介', '專長') if items.get(k))
    if bio:
        out['teacher_bio'] = bio

    return out
