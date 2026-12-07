"""내 위치 근처 약국 + 오늘 영업시간 + 지금 영업 중인지 (국립중앙의료원 전국 약국 정보 조회 서비스)

drug_search.py 와 따로 둔 이유: 약이 아니라 약국을 찾는 다른 기능이라서.
"""

import asyncio
import os
from datetime import datetime
from typing import Optional
from zoneinfo import ZoneInfo

import httpx

BASE = "https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService/"
SOURCE_NAME = "국립중앙의료원 전국 약국 정보"
KOREA = ZoneInfo("Asia/Seoul")


def hhmm(value) -> Optional[int]:
    """'0900', 1900 → 900, 1900. 없으면 None"""
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return None


def is_open(start: Optional[int], end: Optional[int], now: int) -> Optional[bool]:
    """지금(now, 예: 1430) 영업 중인지. 영업시간을 모르면 None
    밤을 넘기는 약국: 끝나는 시간이 2400 보다 크거나(2600 = 새벽 2시), 시작보다 작은 경우"""
    if start is None or end is None:
        return None
    if end > 2400:
        return now >= start or now < end - 2400
    if end <= start:
        return now >= start or now < end
    return start <= now < end


def to_time(value: Optional[int]) -> Optional[str]:
    """1900 → '19:00', 2600 → '02:00'"""
    if value is None:
        return None
    value %= 2400
    return f"{value // 100:02d}:{value % 100:02d}"


# 약국별 요일 영업시간 (hpid → 정보). 자주 안 바뀌어서 서버가 켜져 있는 동안 기억
_week_cache: dict = {}


async def call(client, operation: str, params: dict) -> list:
    response = await client.get(
        BASE + operation, params={"serviceKey": os.environ["MFDS_API_KEY"], "_type": "json", **params}
    )
    response.raise_for_status()
    items = (response.json()["response"]["body"].get("items") or {}).get("item") or []
    # 결과가 하나면 목록이 아니라 하나만 와서 목록으로 맞춤
    return [items] if isinstance(items, dict) else items


async def week_hours(client, hpid: str, limit: asyncio.Semaphore) -> dict:
    """약국 하나의 요일별 영업시간 (dutyTime1s~8c: 1 월요일 … 7 일요일, 8 공휴일)"""
    if hpid not in _week_cache:
        async with limit:
            items = await call(client, "getParmacyBassInfoInqire", {"HPID": hpid})
        _week_cache[hpid] = items[0] if items else {}
    return _week_cache[hpid]


def today_hours(week: dict, weekday: int):
    """오늘 요일의 (시작, 끝). 다른 요일 시간은 있는데 오늘만 없으면 휴무 → (None, 0)"""
    start, end = hhmm(week.get(f"dutyTime{weekday}s")), hhmm(week.get(f"dutyTime{weekday}c"))
    if start is not None and end is not None:
        return start, end
    if any(week.get(f"dutyTime{d}s") for d in range(1, 8)):
        return None, 0
    return None, None


async def nearby(lat: float, lng: float) -> dict:
    async with httpx.AsyncClient(timeout=15) as client:
        items = await call(client, "getParmacyLcinfoInqire", {"WGS84_LAT": lat, "WGS84_LON": lng, "numOfRows": "30"})
        # 위치 검색 결과의 시간은 어느 요일 기준인지 확실하지 않아서, 약국별 요일 시간을 따로 가져옴
        limit = asyncio.Semaphore(6)
        weeks = await asyncio.gather(*[week_hours(client, item.get("hpid"), limit) for item in items])

    now_korea = datetime.now(KOREA)
    now = now_korea.hour * 100 + now_korea.minute
    weekday = now_korea.isoweekday()  # 1 월요일 … 7 일요일 (공휴일은 구분하지 못함)
    pharmacies = []
    for item, week in zip(items, weeks):
        start, end = today_hours(week, weekday)
        # 오늘 휴무: 영업 종료로 표시, 시간은 비움
        closed_today = start is None and end == 0
        pharmacies.append(
            {
                "id": item.get("hpid"),
                "name": item.get("dutyName"),
                "address": item.get("dutyAddr"),
                "phone": item.get("dutyTel1"),
                "lat": item.get("latitude"),
                "lng": item.get("longitude"),
                # API 는 km 로 줌 → m
                "distance": round(float(item.get("distance") or 0) * 1000),
                "open": False if closed_today else is_open(start, end, now),
                "start": None if closed_today else to_time(start),
                "end": None if closed_today else to_time(end),
            }
        )
    pharmacies.sort(key=lambda p: p["distance"])
    return {
        "pharmacies": pharmacies,
        "time": now_korea.strftime("%H:%M"),
        "source": {"name": SOURCE_NAME, "date": now_korea.date().isoformat(), "sample": False},
    }
