"""성분 → 같은 성분의 한국 약 후보 (식약처 의약품 제품 허가정보 API + 기획안 3. 핵심 규칙)

웹의 findApi.js 에 있던 가짜 검색을 실제 식약처 데이터로 옮긴 것.
"""

import asyncio
import json
import os
import re
from datetime import date
from pathlib import Path
from typing import Dict, List, Optional

import httpx

import dur_check

BASE_URL = "https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08/"
SOURCE_NAME = "식품의약품안전처 의약품 제품 허가정보"

# 함량을 다시 물어볼 최대 약 개수 (식약처 API 호출 횟수를 줄이려고)
MAX_DETAIL = 12

TABLE = json.loads((Path(__file__).parent / "ingredients.json").read_text(encoding="utf-8"))[
    "ingredients"
]
# 외국 상품 이름 → 성분 이름들 (Tylenol → Acetaminophen)
BRANDS = json.loads((Path(__file__).parent / "brands.json").read_text(encoding="utf-8"))["brands"]

# 같은 질문을 여러 번 하지 않게 답을 기억해 둠 (서버를 껐다 켜면 비워짐)
_cache: Dict[str, dict] = {}

# 식약처 API를 한꺼번에 너무 많이 부르면 느려져서 동시에 4개까지만
# (Python 3.9 에서는 실행 중인 이벤트 루프마다 따로 만들어야 함)
_limits: Dict[int, asyncio.Semaphore] = {}


def _limit() -> asyncio.Semaphore:
    loop_id = id(asyncio.get_running_loop())
    if loop_id not in _limits:
        _limits[loop_id] = asyncio.Semaphore(4)
    return _limits[loop_id]


def find_ingredient(name: str) -> Optional[dict]:
    """외국 약에 적힌 성분 이름 → 대조표의 한 줄 (없으면 None)"""
    key = name.strip().lower()
    for row in TABLE:
        if any(n.lower() == key for n in row["names"]):
            return row
    return None


async def call(client: httpx.AsyncClient, operation: str, params: dict, base: str = BASE_URL) -> dict:
    """식약처 API를 한 번 부르고 body 부분만 돌려줌. base: 서비스 주소 (기본은 제품 허가정보)"""
    cache_key = base + operation + json.dumps(params, sort_keys=True, ensure_ascii=False)
    if cache_key in _cache:
        return _cache[cache_key]

    params = {"serviceKey": os.environ["MFDS_API_KEY"], "type": "json", **params}
    async with _limit():
        # 가끔 응답이 늦어서 한 번 더 시도
        for attempt in range(2):
            try:
                response = await client.get(base + operation, params=params, timeout=10)
                break
            except httpx.TimeoutException:
                if attempt == 1:
                    raise
    response.raise_for_status()
    body = response.json()["body"]
    _cache[cache_key] = body
    return body


async def fetch_by_ingredient(client, mfds_name: str, otc: str, max_pages: int = 5) -> List[dict]:
    """주성분 이름으로 허가 목록 검색. otc: '일반의약품' 또는 '전문의약품'"""
    items: List[dict] = []
    for page in range(1, max_pages + 1):
        body = await call(
            client,
            "getDrugPrdtPrmsnInq08",
            {"item_ingr_name": mfds_name, "spclty_pblc": otc, "numOfRows": "100", "pageNo": str(page)},
        )
        items += body.get("items") or []
        if page * 100 >= int(body.get("totalCount") or 0):
            break
    # 허가가 취소된 약, 수출용 약은 뺌
    return [i for i in items if i.get("CANCEL_NAME") == "정상" and "수출" not in i["ITEM_NAME"]]


# 성분 이름 뒤에 붙는 염·수화물 이름 (예: Esomeprazole magnesium trihydrate)
SALT_AFTER = (
    r"(?:\s+(?:sodium|potassium|calcium|magnesium|hydrochloride|hcl|sulfate|sulphate|maleate|"
    r"citrate|phosphate|hydrobromide|hbr|acetate|tartrate|mesylate|besylate|succinate|fumarate|"
    r"monohydrate|dihydrate|trihydrate|hydrate)\b)+"
)

# 함량 표기: 500mg, 500 mg, 0.5 g, 250mcg, 2,5 mg
DOSE = r"(\d+(?:[.,]\d+)?)\s*(mg|g|mcg|µg|μg)\b"


def no_dose(names: List[str]) -> List[dict]:
    """성분 이름들 → 함량을 모르는 성분 목록"""
    result = []
    for name in names:
        row = find_ingredient(name)
        result.append({"en": name, "ko": row["ko"] if row else None, "mg": None})
    return result


async def find_product(client, query: str) -> Optional[dict]:
    """한국 약 이름 ('타이레놀') → 식약처 허가 목록에서 약 하나 (없으면 None)"""
    body = await call(client, "getDrugPrdtPrmsnInq08", {"item_name": query, "numOfRows": "20"})
    items = [i for i in body.get("items") or [] if i.get("CANCEL_NAME") == "정상" and "수출" not in i["ITEM_NAME"]]
    return pick_product(items, query) if items else None


def pick_product(items: List[dict], query: str) -> dict:
    """같은 이름의 약이 여러 개일 때: 이름으로 시작하는 약 → 성분이 하나인 기본 약 → 이름이 짧은 약
    ('우먼스타이레놀정', '타이레놀콜드' 보다 '타이레놀정500밀리그람' 을 고르게)"""
    return min(
        items,
        key=lambda i: (
            not i["ITEM_NAME"].startswith(query),
            i.get("ITEM_INGR_CNT") != "1",
            len(i["ITEM_NAME"]),
        ),
    )


async def read_any(text: str) -> dict:
    """글자 → 성분. 영어 성분 이름 → 외국 상품 이름 → 한국어 성분 이름 → 한국 약 이름 순서로 찾아봄"""
    # 1. 영어 성분 이름 (약 상자 사진, 'Ibuprofen 200mg')
    reading = read_ingredients(text)
    if reading["ingredients"]:
        return reading

    query = text.strip()
    lower = query.lower()
    result = {"product": query[:40], "country": None, "confidence": "low", "ingredients": []}

    # 2. 외국 상품 이름 ('Tylenol', 'Tylenol 500mg', '布洛芬')
    #    이름이 정확히 같을 때만. 'Tylenol Cold' 처럼 뒤에 다른 말이 붙으면 성분이 다른 약이라 쓰지 않음
    match = re.fullmatch(r"(.+?)\s*(?:" + DOSE + r")?", lower)
    brand = match.group(1).strip() if match else lower
    if brand in BRANDS:
        ingredients = no_dose(BRANDS[brand])
        dose = re.search(DOSE, lower)
        # 성분이 하나이고 함량을 같이 적었으면 그 함량을 씀 (예: Tylenol 500mg)
        if dose and len(ingredients) == 1:
            amount = float(dose.group(1).replace(",", "."))
            ingredients[0]["mg"] = {"mg": amount, "g": amount * 1000}.get(dose.group(2), amount / 1000)
        return {**result, "ingredients": ingredients}

    # 3. 한국어 성분 이름 ('아세트아미노펜')
    rows = sorted((r for r in TABLE if len(r["ko"]) >= 3 and r["ko"] in query), key=lambda r: -len(r["ko"]))
    if rows:
        return {**result, "ingredients": no_dose([rows[0]["names"][0]])}

    # 4. 한국 약 이름 ('타이레놀') → 식약처 허가정보에서 입력한 이름으로 시작하는 약 중 이름이 짧은 것
    #    ('우먼스타이레놀정' 보다 '타이레놀정500밀리그람' 을 고르게)
    async with httpx.AsyncClient() as client:
        item = await find_product(client, query)
        if item:
            parts = await fetch_ingredients(client, item["ITEM_SEQ"], [])
            ingredients = []
            for p in parts:
                # 대조표에서 한국어 이름이 가장 길게 겹치는 성분 ('슈도에페드린염산염' → '슈도에페드린')
                row = max((r for r in TABLE if r["ko"] and p["ko"].startswith(r["ko"])), key=lambda r: len(r["ko"]), default=None)
                # 대조표에 있으면 영어 이름도 붙임 (그래야 같은 성분 검색이 됨)
                ingredients.append({"en": row["names"][0] if row else p["ko"], "ko": p["ko"], "mg": p["mg"]})
            confidence = "high" if all(i["mg"] is not None for i in ingredients) else "low"
            return {
                **result,
                "product": item["ITEM_NAME"],
                "country": "KR",  # 나라 코드. 화면이 고른 언어로 이름을 붙임
                "confidence": confidence,
                "ingredients": ingredients,
            }

    return {**result, "confidence": "none"}


def read_ingredients(text: str) -> dict:
    """약 상자에서 읽은 글자(또는 약 이름) → 성분과 함량 (성분 대조표에 있는 성분만)"""
    lower = text.lower()
    # 첨가제 목록(비활성 성분)부터는 읽지 않음: 유당, 전분 같은 것이 성분으로 잡히지 않게
    cut = re.search(r"inactive|excipient|other ingredients|첨가제", lower)
    if cut:
        lower = lower[: cut.start()]

    # 대조표의 모든 이름을 찾아봄 (row 번호, 이름, 시작, 끝)
    matches = []
    for index, row in enumerate(TABLE):
        for name in row["names"]:
            match = re.search(r"\b" + re.escape(name.lower()) + r"\b", lower)
            if match:
                # 'Esomeprazole magnesium' 처럼 바로 뒤의 염 이름도 이 성분에 포함 (따로 세지 않게)
                salt = re.match(SALT_AFTER, lower[match.end() :])
                end = match.end() + (salt.end() if salt else 0)
                matches.append((index, name, match.start(), end))

    # 긴 이름부터 정함: 'Magnesium Oxide' 를 찾았으면 그 안의 'Magnesium' 은 따로 세지 않음
    matches.sort(key=lambda m: m[3] - m[2], reverse=True)
    taken, used_rows, found = [], set(), []
    for index, name, start, end in matches:
        if index in used_rows or any(start < e and s < end for s, e in taken):
            continue
        taken.append((start, end))
        used_rows.add(index)
        # 성분 이름 바로 뒤 (없으면 바로 앞) 의 함량을 그 성분의 함량으로 봄
        after = re.search(DOSE, lower[end : end + 40])
        before = list(re.finditer(DOSE, lower[max(0, start - 25) : start]))
        dose = after or (before[-1] if before else None)
        mg = None
        if dose:
            amount = float(dose.group(1).replace(",", "."))
            mg = {"mg": amount, "g": amount * 1000}.get(dose.group(2), amount / 1000)
        found.append({"en": name, "ko": TABLE[index]["ko"], "mg": mg, "at": start})

    # 함량이 적힌 성분이 있으면, 함량 없이 이름만 나온 것(설명 문구 속 단어 등)은 뺌
    if any(f["mg"] is not None for f in found):
        found = [f for f in found if f["mg"] is not None]

    # 상자에 적힌 순서대로
    found.sort(key=lambda f: f["at"])
    ingredients = [{"en": f["en"], "ko": f["ko"], "mg": f["mg"]} for f in found]

    if not ingredients:
        confidence = "none"
    elif all(i["mg"] is not None for i in ingredients):
        confidence = "high"
    else:
        confidence = "low"

    return {"product": guess_product(text), "country": None, "confidence": confidence, "ingredients": ingredients}


def guess_product(text: str) -> str:
    """사진에서 읽은 글자로 약 이름 짐작: 글자가 4개 이상이고 기호보다 글자가 많은 첫 줄
    ('| g' 처럼 상자 무늬를 잘못 읽은 줄은 건너뜀). 없으면 지어내지 않음"""
    for line in text.splitlines():
        line = line.strip()
        letters = sum(ch.isalpha() for ch in line)
        if letters >= 4 and letters / len(line) >= 0.6:
            return line[:40]
    return "사진 속 약"


def compare(item: dict, wanted: List[str]):
    """허가 목록의 성분(영어)과 찾는 성분 비교 → (빠진 성분 번호들, 더 들어 있는 성분 이름들)"""
    parts = [p.strip().lower() for p in (item.get("ITEM_INGR_NAME") or "").split("/") if p.strip()]
    # 'Chlorpheniramine Maleate' 처럼 뒤에 붙는 말이 있어서 낱말 단위로 비교
    # (그냥 '포함'으로 보면 Ibuprofen 이 Dexibuprofen 에도 걸림)
    def has(part, name):
        return re.search(r"\b" + re.escape(name) + r"\b", part) is not None

    missing = [i for i, w in enumerate(wanted) if not any(has(p, w) for p in parts)]
    extra = [p for p in parts if not any(has(p, w) for w in wanted)]
    return missing, extra


def to_mg(quantity: str, unit: str) -> Optional[float]:
    try:
        q = float(quantity)
    except (TypeError, ValueError):
        return None
    if unit == "밀리그램":
        return q
    if unit == "그램":
        return q * 1000
    if unit == "마이크로그램":
        return q / 1000
    return None


def guess_form(name: str) -> str:
    """약 이름으로 제형을 대강 알아냄 (허가 목록에는 제형 칸이 없어서)"""
    # 괄호 안 성분 이름('디펜히드라민염산염')의 '산'을 가루로 착각하지 않게 괄호와 함량 표기를 뺌
    name = re.sub(r"\(.*?\)|\d+(\.\d+)?\s*(밀리그[램람]|그램|mg)", "", name)
    if "캡슐" in name:
        return "캡슐"
    if any(w in name for w in ["시럽", "현탁", "내복액", "액"]):
        return "시럽·물약"
    if "정" in name:
        return "정제"
    if any(w in name for w in ["산", "과립"]):
        return "가루"
    return ""


async def fetch_ingredients(client, item_seq: str, wanted_rows: List[dict]) -> List[dict]:
    """주성분 상세 → [{en, ko, mg}]"""
    body = await call(client, "getDrugPrdtMcpnDtlInq08", {"Item_seq": item_seq, "numOfRows": "20"})
    result = []
    for row in body.get("items") or []:
        ko = row.get("MTRAL_NM") or ""
        # 대조표에 있는 성분이면 영어 이름도 붙임
        match = next((w for w in wanted_rows if w["ko"] and w["ko"] in ko), None)
        result.append(
            {
                "en": match["en"] if match else None,
                "ko": ko,
                "mg": to_mg(row.get("QNT"), row.get("INGD_UNIT_CD")),
            }
        )
    return result


def number(value) -> Optional[float]:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def same_dose(wanted_rows: List[dict], parts: List[dict]) -> Optional[bool]:
    """겹치는 성분의 함량 비교. 하나라도 다르면 False, 모두 같으면 True, 알 수 없으면 None"""
    unknown = False
    for w in wanted_rows:
        mine = [p for p in parts if w["ko"] and w["ko"] in p["ko"]]
        if not mine:
            continue
        doses = [p["mg"] for p in mine if p["mg"] is not None]
        if w["mg"] is None or not doses:
            unknown = True
        elif w["mg"] not in doses:
            return False
    return None if unknown else True


async def search(ingredients: List[dict], allergies: List[str], taking: List[str]) -> dict:
    # 찾는 성분을 대조표로 식약처 이름·한국어 이름으로 바꿈
    wanted_rows = []
    for item in ingredients:
        row = find_ingredient(item["en"])
        wanted_rows.append(
            {
                "en": item["en"],
                "ko": row["ko"] if row else item.get("ko"),
                # 식약처 검색은 대소문자를 구분해서 원래 모양으로 둠
                "mfds": row["mfds"] if row else item["en"].strip(),
                "mg": number(item.get("mg")),
            }
        )
    # 비교할 때는 소문자로
    wanted = [w["mfds"].lower() for w in wanted_rows]

    # 알레르기도 대조표로 영어·한국어 이름을 모두 모음
    allergy_keys = set()
    for name in allergies:
        allergy_keys.add(name.strip().lower())
        row = find_ingredient(name)
        if row:
            allergy_keys.update([row["ko"].lower(), row["mfds"].lower()])

    async with httpx.AsyncClient() as client:
        # 1. 첫 번째 성분으로 일반의약품 검색 → 성분이 완전히 같은 약, 없으면 겹치는 약
        otc_items = await fetch_by_ingredient(client, wanted_rows[0]["mfds"], "일반의약품")
        compared = []
        for item in otc_items:
            missing, extra = compare(item, wanted)
            if len(missing) < len(wanted):
                compared.append((item, missing, extra))
        exact_items = [c for c in compared if not c[1] and not c[2]]
        exact = len(exact_items) > 0
        candidates = exact_items if exact else sorted(compared, key=lambda c: len(c[1]) + len(c[2]))

        # 함량이 이름에 적힌 약(예: '500밀리그램')을 먼저 골라서 함량을 물어봄
        def dose_in_name(c):
            mg = wanted_rows[0]["mg"]
            return mg is not None and f"{mg:g}" in c[0]["ITEM_NAME"]

        candidates = sorted(candidates, key=lambda c: not dose_in_name(c))[:MAX_DETAIL]
        details = await asyncio.gather(
            *[fetch_ingredients(client, c[0]["ITEM_SEQ"], wanted_rows) for c in candidates]
        )

        # 3. 일반의약품이 하나도 없으면 처방약만 있는지 확인
        prescription_only = False
        removed_prescription = 0
        if not candidates:
            etc_items = await fetch_by_ingredient(client, wanted_rows[0]["mfds"], "전문의약품", max_pages=1)
            removed_prescription = sum(1 for i in etc_items if not any(compare(i, wanted)))
            prescription_only = removed_prescription > 0

    drugs = []
    for (item, missing, _), parts in zip(candidates, details):
        # 성분이 하나뿐인데 함량이 비어 있으면 약 이름(예: '200밀리그램')에서 읽음
        if len(parts) == 1 and parts[0]["mg"] is None:
            found = re.search(r"(\d+(?:\.\d+)?)\s*밀리그[램람]", item["ITEM_NAME"])
            if found:
                parts[0]["mg"] = float(found.group(1))
        wanted_ko = [w["ko"] for w in wanted_rows if w["ko"]]
        drugs.append(
            {
                "itemSeq": item["ITEM_SEQ"],
                "name": item["ITEM_NAME"],
                "company": item["ENTP_NAME"],
                "type": "일반",
                "form": guess_form(item["ITEM_NAME"]),
                "ingredients": parts,
                "missing": [{"en": wanted_rows[i]["en"]} for i in missing],
                # 찾는 성분이 아닌 것 (한국어 이름으로)
                "extra": [{"ko": p["ko"]} for p in parts if not any(k in p["ko"] for k in wanted_ko)],
                # 2. 겹치는 성분의 함량이 모두 같은지 (True / False / 모르면 None)
                "sameDose": same_dose(wanted_rows, parts),
            }
        )

    # 4. 알레르기 성분이 든 약 빼기
    def has_allergy(drug):
        names = [(p["ko"] or "").lower() for p in drug["ingredients"]] + [
            (p["en"] or "").lower() for p in drug["ingredients"]
        ]
        return any(a and a in n for a in allergy_keys for n in names)

    before = len(drugs)
    drugs = [d for d in drugs if not has_allergy(d)]
    removed_allergy = before - len(drugs)

    # 지금 먹는 약이 있으면 같은 성분, 같은 효과, 같이 먹으면 안 되는 약인지 확인 (F4)
    taking_overlap, taking_unknown = [], []
    if taking:
        async with httpx.AsyncClient() as client:
            resolved = await dur_check.resolve_taking(client, taking)
            await dur_check.add_warnings(client, drugs, resolved)
        taking_overlap = dur_check.overlap([w["ko"] for w in wanted_rows if w["ko"]], resolved)
        taking_unknown = [t["name"] for t in resolved if not t["ingredients"]]

    # 2, 5. 함량이 같은 약 → 다른 성분이 적은 약 → 단일 성분 약 순서
    dose_order = {True: 0, None: 1, False: 2}
    drugs.sort(
        key=lambda d: (
            dose_order[d["sameDose"]],
            len(d["missing"]) + len(d["extra"]),
            len(d["ingredients"]),
        )
    )

    return {
        "restricted": [],
        "exact": exact,
        "drugs": drugs,
        "prescriptionOnly": prescription_only,
        "removedPrescription": removed_prescription,
        "removedAllergy": removed_allergy,
        # 찾는 성분이 지금 먹는 약에도 들어 있는지, 성분을 알 수 없는 먹는 약
        "takingOverlap": taking_overlap,
        "takingUnknown": taking_unknown,
        # 실제 식약처 데이터를 오늘 조회했다는 뜻
        "source": {
            "name": SOURCE_NAME + (" · DUR 품목정보" if taking else ""),
            "date": date.today().isoformat(),
            "sample": False,
        },
    }
