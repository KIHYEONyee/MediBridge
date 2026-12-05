"""지금 먹는 약과 새로 찾은 약 비교 (기획안 F4 성분 중복 확인)

drug_search.py 와 따로 둔 이유: 약 찾기와 상관없이 '먹는 약과의 관계'만 보는 일이라,
나중에 경고 규칙을 고칠 때 이 파일만 보면 되게 하려고.
식약처 DUR 품목정보 API (효능군 중복, 병용금기) 를 씀.
"""

import asyncio
from typing import List

import drug_search

DUR_URL = "https://apis.data.go.kr/1471000/DURPrdlstInfoService03/"


def same_ingredient(a: str, b: str) -> bool:
    """'아세트아미노펜' 과 '아세트아미노펜 과립' 처럼 한쪽이 다른 쪽을 포함하면 같은 성분"""
    a, b = (a or "").strip(), (b or "").strip()
    return len(a) >= 2 and len(b) >= 2 and (a in b or b in a)


async def resolve_one(client, name: str) -> dict:
    """먹는 약 이름 하나 → {name, ingredients(한국어), itemSeq}"""
    # 1. 성분 이름을 적었으면 대조표로 (예: Paracetamol)
    row = drug_search.find_ingredient(name)
    if row:
        return {"name": name, "ingredients": [row["ko"]], "itemSeq": None}

    # 2. 한국 약 이름을 적었으면 식약처 허가 목록에서 찾기 (예: 타이레놀정500밀리그람)
    body = await drug_search.call(client, "getDrugPrdtPrmsnInq08", {"item_name": name.strip(), "numOfRows": "5"})
    items = [i for i in body.get("items") or [] if i.get("CANCEL_NAME") == "정상"]
    if items:
        seq = items[0]["ITEM_SEQ"]
        parts = await drug_search.fetch_ingredients(client, seq, [])
        return {"name": name, "ingredients": [p["ko"] for p in parts], "itemSeq": seq}

    # 3. 찾지 못함 (외국 약 이름 등)
    return {"name": name, "ingredients": [], "itemSeq": None}


async def resolve_taking(client, names: List[str]) -> List[dict]:
    resolved = await asyncio.gather(*[resolve_one(client, n) for n in names if n.strip()])
    # 효능군(예: 해열진통소염제)은 식약처 품목이 있을 때만 알 수 있음
    for t, effects in zip(resolved, await asyncio.gather(*[effects_of(client, t["itemSeq"]) for t in resolved])):
        t["effects"] = effects
    return list(resolved)


async def effects_of(client, item_seq) -> set:
    if not item_seq:
        return set()
    body = await drug_search.call(client, "getEfcyDplctInfoList03", {"itemSeq": item_seq, "numOfRows": "20"}, DUR_URL)
    return {i["EFFECT_NAME"] for i in body.get("items") or [] if i.get("EFFECT_NAME")}


async def taboos_of(client, item_seq) -> List[dict]:
    """이 약과 같이 먹으면 안 되는 성분 목록"""
    body = await drug_search.call(client, "getUsjntTabooInfoList03", {"itemSeq": item_seq, "numOfRows": "100"}, DUR_URL)
    return body.get("items") or []


async def add_warnings(client, drugs: List[dict], taking: List[dict]) -> None:
    """찾은 약마다 먹는 약과의 경고를 drug['warnings'] 에 넣음"""
    effects = await asyncio.gather(*[effects_of(client, d["itemSeq"]) for d in drugs])
    taboos = await asyncio.gather(*[taboos_of(client, d["itemSeq"]) for d in drugs])

    for drug, drug_effects, drug_taboos in zip(drugs, effects, taboos):
        warnings = []
        for t in taking:
            # ① 같이 먹으면 안 되는 약 (병용금기): 가장 위험해서 먼저
            for row in drug_taboos:
                if any(same_ingredient(row.get("MIXTURE_INGR_KOR_NAME"), ko) for ko in t["ingredients"]):
                    reason = (row.get("PROHBT_CONTENT") or "").strip()
                    warnings.append(
                        {"level": "danger", "text": f"같이 먹으면 안 되는 약: {t['name']}" + (f" ({reason})" if reason else "")}
                    )
                    break
            # ② 같은 성분: 같이 먹으면 하루 최대량을 넘을 수 있음
            shared = [p["ko"] for p in drug["ingredients"] if any(same_ingredient(p["ko"], ko) for ko in t["ingredients"])]
            if shared:
                warnings.append(
                    {"level": "danger", "text": f"지금 먹는 {t['name']}에도 같은 성분({', '.join(shared)})이 있어요"}
                )
            # ③ 같은 효과의 약 (효능군 중복)
            same_effect = drug_effects & t.get("effects", set())
            if same_effect and not shared:
                warnings.append(
                    {"level": "caution", "text": f"같은 효과의 약을 먹고 있어요: {t['name']} ({', '.join(same_effect)})"}
                )
        drug["warnings"] = warnings


def overlap(wanted_ko: List[str], taking: List[dict]) -> List[dict]:
    """찾는 성분 자체가 먹는 약에 들어 있는지 → [{name, ingredient}]"""
    return [
        {"name": t["name"], "ingredient": w}
        for t in taking
        for w in wanted_ko
        if any(same_ingredient(w, ko) for ko in t["ingredients"])
    ]
