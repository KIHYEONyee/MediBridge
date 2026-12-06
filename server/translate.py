"""번역 (DeepL API Free). 한국어 → 사용자 언어 (약 설명, 약사의 말), 사용자 언어 → 한국어 (사용자의 말)

따로 둔 이유: 번역 서비스를 바꾸거나(DeepL → 다른 곳) 저장 방식을 고칠 때 이 파일만 보면 되게.
- 키: MediBridge/.env 의 DEEPL_API_KEY (없으면 번역하지 않고 원문을 돌려줌)
- 한 번 번역한 글은 cache/translations.json 에 저장해서 다시 쓰지 않음 (무료 한도 아끼기)
"""

import hashlib
import json
import os
from pathlib import Path
from typing import List, Optional

import httpx

CACHE_PATH = Path(__file__).parent / "cache" / "translations.json"

# 우리 앱 언어 → DeepL 언어 이름 (번역할 언어 / 원래 언어)
TARGETS = {"ko": "KO", "en": "EN-US", "zh": "ZH-HANS", "vi": "VI"}
SOURCES = {"ko": "KO", "en": "EN", "zh": "ZH", "vi": "VI"}


def _load_cache() -> dict:
    try:
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


_cache = _load_cache()


def _key(text: str, lang: str, source: str) -> str:
    # 한국어 → 다른 언어는 예전 저장분과 같은 이름을 씀
    prefix = lang if source == "ko" else f"{source}>{lang}"
    return prefix + ":" + hashlib.sha256(text.encode("utf-8")).hexdigest()[:24]


def _save_cache() -> None:
    CACHE_PATH.parent.mkdir(exist_ok=True)
    CACHE_PATH.write_text(json.dumps(_cache, ensure_ascii=False, indent=1), encoding="utf-8")


async def translate(texts: List[str], lang: str, source: str = "ko") -> Optional[List[str]]:
    """여러 글을 한 번에 번역 (source 언어 → lang 언어).
    번역할 수 없으면 None (키가 없음, 지원 안 하는 언어, 같은 언어, DeepL 오류)"""
    api_key = os.environ.get("DEEPL_API_KEY")
    if lang not in TARGETS or source not in SOURCES or lang == source or not api_key:
        return None

    missing = [t for t in texts if _key(t, lang, source) not in _cache]
    if missing:
        # 무료 키는 끝이 ':fx' 이고 주소가 다름
        host = "api-free.deepl.com" if api_key.endswith(":fx") else "api.deepl.com"
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                response = await client.post(
                    f"https://{host}/v2/translate",
                    headers={"Authorization": f"DeepL-Auth-Key {api_key}"},
                    json={"text": missing, "source_lang": SOURCES[source], "target_lang": TARGETS[lang]},
                )
                response.raise_for_status()
        except httpx.HTTPError:
            return None
        for original, result in zip(missing, response.json()["translations"]):
            _cache[_key(original, lang, source)] = result["text"]
        _save_cache()

    return [_cache[_key(t, lang, source)] for t in texts]
