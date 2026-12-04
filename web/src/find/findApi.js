// 서버와 이야기하는 곳. 지금은 서버가 없어서 mock.json의 가짜 데이터를 돌려줌
import mock from './mock.json'

// 서버가 답하는 데 걸리는 시간을 흉내 냄 (밀리초)
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// 약 사진이나 이름 → 성분과 함량
// 나중에 서버의 POST /read 로 바꿀 곳
export async function readDrug({ photo, drugName }) {
  await wait(900)

  if (photo) return mock.readings.photo

  const key = drugName.trim().toLowerCase()
  const found = mock.readings[key]
  if (found) return found

  // 가짜 데이터에 없는 이름: 성분을 못 찾은 경우
  return { product: drugName.trim(), country: null, confidence: 'none', ingredients: [] }
}

// 성분 이름을 비교하기 쉽게 소문자로
function key(name) {
  return name.trim().toLowerCase()
}

// 성분 목록 → 같은 성분의 한국 약 후보 (기획안 3. 핵심 규칙)
// 나중에 서버의 POST /search 와 rules.py 로 옮길 곳
export async function searchDrugs({ ingredients, allergies }) {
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

  return { exact, drugs, prescriptionOnly, removedPrescription, removedAllergy }
}
