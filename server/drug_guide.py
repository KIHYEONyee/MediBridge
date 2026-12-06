"""산 한국 약의 쉬운 설명: 어떻게 먹나요, 주의할 점 등 (기획안 F5, 식약처 e약은요 API)

drug_search.py 와 따로 둔 이유: '같은 성분 약 찾기'가 아니라 '이미 고른 약 하나의 설명'을 보여 주는 일이라서.
"""

import re
from datetime import date
from typing import List, Optional

import httpx

import drug_search
import translate

EASY_URL = "https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/"

# e약은요 칸 → 화면 묶음 이름 (제목 글자는 화면이 고른 언어로 붙임)
# 보여 줄 순서대로: 산 다음에 가장 궁금한 '어떻게 먹나요'(use)가 먼저
SECTIONS = [
    ("useMethodQesitm", "use"),
    ("efcyQesitm", "efcy"),
    ("atpnWarnQesitm", "atpnWarn"),
    ("atpnQesitm", "atpn"),
    ("intrcQesitm", "intrc"),
    ("seQesitm", "se"),
    ("depositMethodQesitm", "deposit"),
]


def clean(text: Optional[str]) -> str:
    """e약은요 글에 섞인 HTML 태그와 겹친 줄 바꿈 정리"""
    text = re.sub(r"<[^>]+>", "", text or "")
    return re.sub(r"\n\s*\n+", "\n", text).strip()


async def find_item(client, item_seq: Optional[str], name: Optional[str], text: Optional[str]) -> Optional[dict]:
    """품목기준코드 → 약 이름 → 사진에서 읽은 글자 순서로 e약은요에서 약 하나 찾기"""
    if item_seq:
        body = await drug_search.call(client, "getDrbEasyDrugList", {"itemSeq": item_seq, "numOfRows": "1"}, EASY_URL)
        items = body.get("items") or []
        if items:
            return items[0]

    # 약 이름 후보: 직접 적은 이름, 또는 사진 글자 중 한글이 2자 이상인 줄 (위에서부터 5줄)
    candidates: List[str] = []
    if name:
        candidates.append(name.strip())
    if text:
        for line in text.splitlines():
            hangul = re.sub(r"[^가-힣0-9]", "", line)
            if len(re.findall(r"[가-힣]", hangul)) >= 2:
                candidates.append(hangul)
        candidates = candidates[:6]

    for query in candidates:
        # 1. 식약처 허가정보로 기본 약을 먼저 고르고, 그 약의 쉬운 설명이 있으면 그것을 씀
        #    (e약은요에서 이름만으로 고르면 '타이레놀' → '타이레놀콜드' 처럼 다른 약이 골라짐)
        product = await drug_search.find_product(client, query)
        if product:
            body = await drug_search.call(
                client, "getDrbEasyDrugList", {"itemSeq": product["ITEM_SEQ"], "numOfRows": "1"}, EASY_URL
            )
            if body.get("items"):
                return body["items"][0]
        # 2. 그 약의 쉬운 설명이 없으면 e약은요에서 이름으로 찾기
        body = await drug_search.call(client, "getDrbEasyDrugList", {"itemName": query, "numOfRows": "20"}, EASY_URL)
        items = body.get("items") or []
        if items:
            # 적은 이름으로 시작하는 약 → 이름이 짧은 약
            return min(items, key=lambda i: (not i["itemName"].startswith(query), len(i["itemName"])))
    return None


async def explain(
    item_seq: Optional[str] = None, name: Optional[str] = None, text: Optional[str] = None, lang: str = "ko"
) -> dict:
    async with httpx.AsyncClient() as client:
        item = await find_item(client, item_seq, name, text)

    source = {"name": "식품의약품안전처 의약품개요정보(e약은요)", "date": date.today().isoformat(), "sample": False}
    if not item:
        return {"found": False, "source": source}

    sections = [
        {"key": key, "original": clean(item.get(field))} for field, key in SECTIONS if clean(item.get(field))
    ]
    # 한국어가 아니면 번역 (못 하면 원문 그대로, translated: False)
    translated = None
    if lang != "ko":
        translated = await translate.translate([s["original"] for s in sections], lang)
    for index, section in enumerate(sections):
        section["text"] = translated[index] if translated else section["original"]

    return {
        "found": True,
        "translated": translated is not None,
        "itemSeq": item.get("itemSeq"),
        "name": item.get("itemName"),
        "company": item.get("entpName"),
        "image": item.get("itemImage"),
        "sections": sections,
        # e약은요 데이터가 마지막으로 바뀐 날
        "source": {**source, "date": item.get("updateDe") or source["date"]},
    }
