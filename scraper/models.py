from __future__ import annotations
from typing import Optional
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class WeeklyTopic(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    week: str
    topic: str
    content: str = ''


class InfoItem(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    label: str
    value: str


class InfoSection(BaseModel):
    """One block of the school's detail page, e.g. 課前資訊 / 課程相關費用 / 講師介紹."""
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    title: str
    items: list[InfoItem]


class Course(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    # Core identity
    id: str                              # "{school}_{u_hash}"
    school: str
    u_hash: str

    # From list page (always present)
    name: str
    teacher: str = ''
    semester: str                        # e.g. "115-秋季班"
    area: str = ''                       # general location area e.g. "成德"
    start_date: Optional[str] = None
    day_of_week: int = 0                 # 0=Sun 1=Mon … 6=Sat
    time_slot: str = 'evening'           # 'morning' | 'afternoon' | 'evening'
    has_video: bool = False
    is_mixed: bool = False
    status: str = 'open'                 # 'open' | 'full'
    image_url: str = ''
    detail_url: Optional[str] = None     # set when the school's detail URL isn't the frog.tw pattern
    category: Optional[str] = None

    # From detail page (after first scrape)
    code: Optional[str] = None           # course code e.g. "1152A1001"
    credits: Optional[int] = None
    fee: Optional[int] = None            # tuition fee in NTD
    weeks: Optional[int] = None
    quota: Optional[int] = None
    enrolled: Optional[int] = None
    paid: Optional[int] = None
    schedule: Optional[str] = None      # "每星期一 下午 2點0分~5點0分"
    location: Optional[str] = None      # specific location
    address: Optional[str] = None       # street address of the location
    enrollment_status: Optional[str] = None  # school's own wording, e.g. "額滿" / "招生中"

    # Rich content (from detail page, scraped once)
    description: Optional[str] = None
    target_audience: Optional[str] = None
    outline: Optional[list[WeeklyTopic]] = None
    teacher_bio: Optional[str] = None
    # Every labelled block on the detail page except images (fees, tools, assessment, teacher…)
    info_sections: Optional[list[InfoSection]] = None
    # Parser version that produced the detail fields; older ones are re-scraped
    detail_version: int = 0
