// 서버와 이야기하는 곳. 지금은 서버가 없어서 mock.json의 가짜 데이터를 돌려줌
import mock from './data/mock.json'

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
