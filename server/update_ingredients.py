"""성분 대조표(ingredients.json) 늘리기: 식약처 '의약품 성분별 1일 최대투여량' API의 영어·한국어 성분명으로

따로 둔 이유: 서버가 돌 때마다 쓰는 코드가 아니라, 대조표를 새로 만들 때만 한 번 실행하는 도구라서.
실행: server 폴더에서  .venv/bin/python update_ingredients.py

- 직접 적어 둔 성분(from 칸이 없는 것)은 그대로 두고 맨 앞에 둠 (Paracetamol 같은 외국 이름 때문에)
- API에서 가져온 성분은 from: "1일최대투여량" 으로 표시하고, 실행할 때마다 새로 만듦
"""

import json
import os
import re
from pathlib import Path

import httpx
from dotenv import load_dotenv

HERE = Path(__file__).parent
load_dotenv(HERE.parent / ".env")

URL = "https://apis.data.go.kr/1471000/DayMaxDosgQyByIngdService/getDayMaxDosgQyByIngdInq"
SOURCE = "1일최대투여량"

# 성분 이름 뒤에 붙는 염·수화물 (Cefazolin Sodium → Cefazolin)
SALTS = {
    "sodium", "potassium", "calcium", "magnesium", "hydrochloride", "hcl", "sulfate", "sulphate",
    "maleate", "citrate", "phosphate", "hydrobromide", "hbr", "acetate", "tartrate", "bitartrate",
    "mesylate", "mesilate", "besylate", "besilate", "succinate", "fumarate", "bromide", "nitrate",
    "lactate", "gluconate", "monohydrate", "dihydrate", "trihydrate", "hydrate", "anhydrous",
}
# 이 단어로 시작하면 금속 성분이라 뒤를 떼지 않음 (Calcium Carbonate 를 Calcium 으로 만들지 않게)
METALS = {"sodium", "potassium", "calcium", "magnesium", "zinc", "iron", "ferrous", "ferric",
          "aluminum", "aluminium", "lithium", "bismuth"}
# 약 상자에서 성분으로 착각할 일이 없는 주사·혈액 제제 등은 뺌
SKIP_WORDS = {"water", "human", "immunoglobulin", "vaccine", "factor", "albumin", "serum", "toxin",
              "virus", "antigen", "host"}


def skip(english: str) -> bool:
    """백신 항원, 한약 추출물처럼 괄호가 들어간 긴 이름은 약 상자 글자와 맞출 일이 없어서 뺌"""
    lower = english.lower()
    return (
        any(w in lower.split() or w in lower for w in SKIP_WORDS)
        or any(ch in english for ch in "([→")
        or len(english) > 40
    )


def base_name(english: str) -> str:
    words = english.split()
    if not words or words[0].lower() in METALS:
        return english
    kept = [w for w in words if w.lower().strip(",") not in SALTS]
    base = " ".join(kept)
    # 너무 짧아지면 (예: 'Iron') 원래 이름을 씀
    return base if len(base) >= 5 else english


def fetch_rows() -> list:
    rows, page = [], 1
    with httpx.Client(timeout=30) as client:
        while True:
            response = client.get(URL, params={
                "serviceKey": os.environ["MFDS_API_KEY"], "type": "json",
                "numOfRows": "100", "pageNo": str(page),
            })
            body = response.json()["body"]
            rows += body.get("items") or []
            if page * 100 >= int(body["totalCount"]):
                return rows
            page += 1


def main():
    path = HERE / "ingredients.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    manual = [row for row in data["ingredients"] if "from" not in row]
    known = {n.lower() for row in manual for n in row["names"]}

    # 기본 이름별로 묶기: {base: {"names": set, "ko": [...]}}
    groups = {}
    for row in fetch_rows():
        english = re.sub(r"\s+", " ", (row.get("DRUG_CPNT_ENG_NM") or "").strip())
        korean = (row.get("DRUG_CPNT_KOR_NM") or "").strip()
        if not english or not korean or skip(english):
            continue
        base = base_name(english)
        group = groups.setdefault(base.lower(), {"base": base, "names": set(), "ko": set()})
        group["names"].update([base, english])
        group["ko"].add(korean)

    generated = []
    for key in sorted(groups):
        group = groups[key]
        if key in known:
            continue  # 직접 적어 둔 성분이 이미 있음
        # 한국어 이름은 가장 짧은 것 (염이 안 붙은 이름일 가능성이 높음)
        korean = min(group["ko"], key=len)
        names = [group["base"]] + sorted(n for n in group["names"] if n != group["base"])
        generated.append({"names": names, "mfds": group["base"], "ko": korean, "from": SOURCE})

    data["ingredients"] = manual + generated
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"직접 적은 성분 {len(manual)}개 + {SOURCE} {len(generated)}개 = {len(data['ingredients'])}개")


if __name__ == "__main__":
    main()
