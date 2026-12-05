// 서버와 이야기하는 곳. 서버가 꺼져 있으면 mock.json의 가짜 데이터로 대신함
import mock from './mock.json'
import symptomData from './symptoms.json'
import { readText } from './ocr.js'

// 우리 서버 주소. 배포하면 web/.env 의 VITE_API_URL 로 바꿈
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

// 서버가 답하는 데 걸리는 시간을 흉내 냄 (밀리초)
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// 서버에 POST 로 물어봄. 서버가 꺼져 있거나 오류면 null
async function post(path, body) {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (response.ok) return await response.json()
  } catch {
    // 서버가 꺼져 있음
  }
  return null
}

// 약 사진이나 이름 → 성분과 함량
export async function readDrug({ photo, drugName }) {
  if (photo) {
    // 1. 브라우저 안에서 사진의 글자를 읽고 2. 서버가 성분 대조표로 성분을 찾음
    let text = ''
    try {
      text = await readText(photo)
    } catch {
      // 글자 인식 도구를 못 불러옴 (인터넷 끊김 등) → 직접 입력하게 함
    }
    const reading = text ? await post('/read', { text }) : null
    // text: ② 화면에서 "읽은 글자 보기"로 보여 줌
    if (reading) return { ...reading, text }
    return { product: '찍은 약 상자', country: null, confidence: 'none', ingredients: [], text }
  }

  // 서버가 성분 이름, 외국 상품 이름(Tylenol), 한국 약 이름(타이레놀) 순서로 찾음
  const reading = await post('/read', { text: drugName })
  if (reading) return reading

  // 서버가 꺼져 있으면 예시 목록으로
  await wait(300)
  const found = mock.readings[drugName.trim().toLowerCase()]
  if (found) return found
  return { product: drugName.trim(), country: null, confidence: 'none', ingredients: [] }
}

// 산 한국 약의 쉬운 설명 (e약은요). target: { itemSeq } 또는 { name } 또는 { photo }
// lang: 설명을 번역할 언어 (ko 면 번역 안 함)
export async function explainDrug(target, lang = 'ko') {
  if (target.photo) {
    let text = ''
    try {
      text = await readText(target.photo, 'kor')
    } catch {
      // 글자 인식 도구를 못 불러옴
    }
    return (await post('/explain', { text, lang })) ?? { found: false, offline: true }
  }
  // 서버가 꺼져 있으면 설명을 가져올 수 없음
  return (await post('/explain', { ...target, lang })) ?? { found: false, offline: true }
}

// 성분 이름을 비교하기 쉽게 소문자로
function key(name) {
  return name.trim().toLowerCase()
}

// 성분 목록 → 같은 성분의 한국 약 후보
// 서버(server/drug_search.py)가 식약처 데이터로 찾음. 서버가 꺼져 있으면 가짜 데이터로
// taking: 내 정보의 '지금 먹고 있는 약' (같은 성분·효과, 같이 먹으면 안 되는 약 확인용)
export async function searchDrugs({ ingredients, allergies, taking = [] }) {
  // 한국에 들여올 수 없는 성분이 들어 있으면 약을 찾지 않고 알려 줌 (아직 예시 목록)
  const wanted = ingredients.map((item) => key(item.en))
  const restricted = mock.restricted.filter((item) => wanted.includes(key(item.en)))
  if (restricted.length > 0) {
    return { restricted, drugs: [], exact: false, source: mock.source }
  }

  const found = await post('/search', { ingredients, allergies, taking })
  // 서버가 꺼져 있으면 가짜 데이터로
  return found ?? searchMock({ ingredients, allergies })
}

// 서버 없이 화면을 시험할 때 쓰는 가짜 검색 (서버와 같은 규칙)
async function searchMock({ ingredients, allergies }) {
  await wait(700)

  const wanted = ingredients.map((item) => key(item.en))
  const allergyKeys = allergies.map(key)

  // 약마다 찾는 성분과 얼마나 같은지 계산
  const compared = mock.koreanDrugs.map((drug) => {
    const names = drug.ingredients.map((item) => key(item.en))
    return {
      ...drug,
      // 찾는 성분 중 이 약에 없는 것
      missing: ingredients.filter((item) => !names.includes(key(item.en))),
      // 이 약에만 더 들어 있는 것
      extra: drug.ingredients.filter((item) => !wanted.includes(key(item.en))),
      // 겹치는 성분의 함량이 모두 같은지
      sameDose: ingredients.every((item) => {
        const found = drug.ingredients.find((d) => key(d.en) === key(item.en))
        return !found || Number(found.mg) === Number(item.mg)
      }),
    }
  })

  // 1. 성분이 완전히 같은 약. 없으면 성분이 하나라도 겹치는 약
  const exactMatches = compared.filter((d) => d.missing.length === 0 && d.extra.length === 0)
  const exact = exactMatches.length > 0
  let drugs = exact
    ? exactMatches
    : compared.filter((d) => d.missing.length < ingredients.length)

  // 3. 처방약 빼기 (몇 개 뺐는지 알려 줌)
  const prescriptionOnly = drugs.length > 0 && drugs.every((d) => d.type === '전문')
  const removedPrescription = drugs.filter((d) => d.type === '전문').length
  drugs = drugs.filter((d) => d.type === '일반')

  // 4. 알레르기 성분이 든 약 빼기
  const beforeAllergy = drugs.length
  drugs = drugs.filter((d) =>
    d.ingredients.every(
      (item) => !allergyKeys.includes(key(item.en)) && !allergyKeys.includes(key(item.ko)),
    ),
  )
  const removedAllergy = beforeAllergy - drugs.length

  // 2, 5. 함량이 같은 약 → 다른 성분이 적은 약 → 단일 성분 약 순서
  drugs.sort(
    (a, b) =>
      Number(b.sameDose) - Number(a.sameDose) ||
      a.missing.length + a.extra.length - (b.missing.length + b.extra.length) ||
      a.ingredients.length - b.ingredients.length,
  )

  return {
    restricted: [],
    exact,
    drugs,
    prescriptionOnly,
    removedPrescription,
    removedAllergy,
    source: mock.source,
  }
}

// 증상 → 약사에게 물어볼 후보 성분과 한국 약 예시 (추천이 아님)
// 나중에 서버로 옮기고, 후보 목록은 약사 검토를 받을 것
export async function searchBySymptoms({ symptomIds, allergies }) {
  await wait(500)

  const chosen = symptomData.symptoms.filter((s) => symptomIds.includes(s.id))
  // 숨쉬기 힘듦처럼 위급한 증상이 하나라도 있으면 약 대신 119 안내
  if (chosen.some((s) => s.emergency)) {
    return { emergency: true, candidates: [], source: symptomData.source }
  }

  const allergyKeys = allergies.map(key)
  const restrictedKeys = mock.restricted.map((item) => key(item.en))

  // 증상별 후보 성분을 겹치지 않게 모음
  const names = [...new Set(chosen.flatMap((s) => s.ingredients))]
  const candidates = names
    .filter((name) => !restrictedKeys.includes(key(name)))
    .map((name) => {
      // 이 성분 하나만 든 한국 일반의약품
      const drugs = mock.koreanDrugs.filter(
        (d) => d.type === '일반' && d.ingredients.length === 1 && key(d.ingredients[0].en) === key(name),
      )
      const ko = drugs[0]?.ingredients[0].ko ?? null
      return {
        en: name,
        ko,
        // 어떤 증상 때문에 후보가 됐는지
        forSymptoms: chosen.filter((s) => s.ingredients?.includes(name)).map((s) => s.id),
        allergy: allergyKeys.includes(key(name)) || (ko !== null && allergyKeys.includes(key(ko))),
        examples: drugs.slice(0, 2).map((d) => d.name),
      }
    })

  return {
    emergency: false,
    // 알레르기 성분은 후보에서 빼고 몇 개 뺐는지 알려 줌
    candidates: candidates.filter((c) => !c.allergy),
    removedAllergy: candidates.filter((c) => c.allergy).length,
    source: symptomData.source,
  }
}
