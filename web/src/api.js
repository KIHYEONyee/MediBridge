// 우리 서버와 이야기하는 곳 (약 찾기, 약국에서 말하기가 같이 씀)

// 우리 서버 주소. 배포하면 web/.env 의 VITE_API_URL 로 바꿈
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

// 서버에 POST 로 물어봄. 서버가 꺼져 있거나 오류면 null
export async function post(path, body) {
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

// 서버에 GET 으로 물어봄 (예: get('/pharmacies', { lat, lng })). 서버가 꺼져 있거나 오류면 null
export async function get(path, params = {}) {
  try {
    const response = await fetch(`${API_URL}${path}?${new URLSearchParams(params)}`)
    if (response.ok) return await response.json()
  } catch {
    // 서버가 꺼져 있음
  }
  return null
}
