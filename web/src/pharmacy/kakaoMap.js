// 카카오맵 SDK를 한 번만 불러와서 쓰는 곳
// 키는 web/.env 의 VITE_KAKAO_JS_KEY (카카오에 등록한 사이트 주소에서만 동작)

let loading = null

export function loadKakaoMap() {
  // 이미 불러오는 중이거나 불러왔으면 같은 결과를 다시 씀
  if (loading) return loading

  loading = new Promise((resolve, reject) => {
    const key = import.meta.env.VITE_KAKAO_JS_KEY
    if (!key) {
      reject(new Error('web/.env 에 VITE_KAKAO_JS_KEY 가 없어요'))
      return
    }

    const script = document.createElement('script')
    // services: 장소 검색(약국 찾기), autoload=false: 준비되면 kakao.maps.load로 직접 시작
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&libraries=services&autoload=false`
    script.onload = () => window.kakao.maps.load(() => resolve(window.kakao))
    script.onerror = () => reject(new Error('카카오맵을 불러오지 못했어요'))
    document.head.appendChild(script)
  })

  // 실패하면 다음에 다시 시도할 수 있게 비움
  loading.catch(() => {
    loading = null
  })
  return loading
}

// 내 위치 가져오기 (브라우저가 권한을 물어봄)
export function getMyPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('위치 기능을 쓸 수 없는 브라우저예요'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 10000 },
    )
  })
}
