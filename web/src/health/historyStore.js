// 내 약 기록: 찾아본 약, 먹는 법을 본 약을 이 휴대폰(브라우저)에만 저장. 서버에는 보내지 않음
// 약 찾기(find)에서 기록을 남기고, 내 정보(health)에서 보여 줌

const STORAGE_KEY = 'medibridge.history'
// 너무 많이 쌓이지 않게 최근 것만 남김
const MAX_RECORDS = 30

export function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
  } catch {
    return []
  }
}

function saveHistory(records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  } catch {
    // 저장에 실패해도 앱은 계속 쓸 수 있게 넘어감
  }
}

// record: { type: 'search' | 'guide', title, detail, koreanDrugs }
// 같은 날 같은 약을 또 보면 새로 쌓지 않고 맨 위로 올림
export function addRecord(record) {
  const today = new Date().toISOString().slice(0, 10)
  const others = loadHistory().filter(
    (r) => !(r.type === record.type && r.title === record.title && r.date.slice(0, 10) === today),
  )
  // id: 같은 순간에 두 개를 저장해도 겹치지 않게 시간 + 무작위 글자
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const next = { ...record, id, date: new Date().toISOString() }
  saveHistory([next, ...others].slice(0, MAX_RECORDS))
}

export function removeRecord(id) {
  saveHistory(loadHistory().filter((r) => r.id !== id))
}

export function clearHistory() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 위와 같음
  }
}
