// 내 정보를 이 휴대폰(브라우저)에만 저장하고 꺼내는 곳. 서버에는 저장하지 않음
// 약 찾기(find)에서도 이 파일로 내 정보를 읽어 감

const STORAGE_KEY = 'medibridge.health'

// 아무것도 저장하지 않았을 때의 모양
export const EMPTY_HEALTH = {
  // 숫자지만 입력창 값 그대로 글자로 저장. 비어 있으면 ''
  age: '',
  height: '',
  weight: '',
  allergies: [],
  conditions: [],
  medicines: [],
  // '' 해당 없음, 'pregnant' 임신 중, 'breastfeeding' 수유 중
  pregnancy: '',
}

export function loadHealth() {
  // 개인정보 보호 모드 등에서는 저장소를 못 쓸 수 있어서 실패해도 빈 값으로
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return { ...EMPTY_HEALTH, ...saved }
  } catch {
    return EMPTY_HEALTH
  }
}

export function saveHealth(health) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(health))
  } catch {
    // 저장에 실패해도 화면은 계속 쓸 수 있게 그냥 넘어감
  }
}

export function clearHealth() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 위와 같음
  }
}
