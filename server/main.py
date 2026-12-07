"""MediBridge 서버. 웹 화면의 요청을 받아 식약처 API를 대신 불러 줌 (API 키는 여기에만)

실행: server 폴더에서  .venv/bin/uvicorn main:app --reload
배포: Render (MediBridge/render.yaml). 키는 Render 설정 화면의 환경 변수로 넣음
"""

from pathlib import Path
from typing import List, Optional, Union

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# MediBridge/.env 의 MFDS_API_KEY 를 읽어 옴
load_dotenv(Path(__file__).parent.parent / ".env")

import drug_guide  # noqa: E402
import drug_search  # noqa: E402  (.env 를 읽은 다음에 불러옴)
import pharmacy  # noqa: E402
import translate  # noqa: E402

app = FastAPI(title="MediBridge")

# 이 서버를 부를 수 있는 웹 화면 주소: 개발 서버(내 컴퓨터) + 배포한 화면(GitHub Pages)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://kihyeonyee.github.io"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Ingredient(BaseModel):
    en: str
    ko: Optional[str] = None
    # 사용자가 고친 값은 빈 글자('')일 수도 있음
    mg: Union[float, str, None] = None


class SearchRequest(BaseModel):
    ingredients: List[Ingredient]
    allergies: List[str] = []
    # 내 정보의 '지금 먹고 있는 약'
    taking: List[str] = []


class ReadRequest(BaseModel):
    # 약 상자 사진에서 읽은 글자, 또는 사용자가 적은 약 이름
    text: str


@app.post("/read")
async def read(request: ReadRequest):
    """글자(사진에서 읽은 글자 또는 약 이름) → 성분과 함량"""
    try:
        return await drug_search.read_any(request.text)
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="식약처 데이터를 불러오지 못했어요")


@app.post("/search")
async def search(request: SearchRequest):
    """성분 → 같은 성분의 한국 약 후보"""
    if not request.ingredients:
        raise HTTPException(status_code=400, detail="성분이 없어요")
    try:
        return await drug_search.search(
            [i.model_dump() for i in request.ingredients], request.allergies, request.taking
        )
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="식약처 데이터를 불러오지 못했어요")


class ExplainRequest(BaseModel):
    # 셋 중 하나: 품목기준코드(③ 결과의 약), 한국 약 이름, 한국 약 상자 사진에서 읽은 글자
    itemSeq: Optional[str] = None
    name: Optional[str] = None
    text: Optional[str] = None
    # 설명을 번역할 언어 (ko, en, zh, vi)
    lang: str = "ko"


@app.post("/explain")
async def explain(request: ExplainRequest):
    """산 한국 약의 쉬운 설명 (e약은요)"""
    try:
        return await drug_guide.explain(request.itemSeq, request.name, request.text, request.lang)
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="식약처 데이터를 불러오지 못했어요")


class TranslateRequest(BaseModel):
    text: str
    # 원래 언어와 바꿀 언어 (ko, en, zh, vi)
    source: str
    target: str


@app.post("/translate")
async def translate_text(request: TranslateRequest):
    """약국에서 말하기: 약사가 적은 한국어 ↔ 사용자가 적은 모국어"""
    result = await translate.translate([request.text.strip()], request.target, request.source)
    if result is None:
        return {"translated": False, "text": request.text}
    return {"translated": True, "text": result[0]}


@app.get("/pharmacies")
async def pharmacies(lat: float, lng: float):
    """내 위치 근처 약국과 지금 영업 중인지 (국립중앙의료원)"""
    try:
        return await pharmacy.nearby(lat, lng)
    except (httpx.HTTPError, KeyError, ValueError):
        raise HTTPException(status_code=502, detail="약국 정보를 불러오지 못했어요")
