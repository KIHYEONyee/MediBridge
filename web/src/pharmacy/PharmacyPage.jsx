import { useEffect, useRef, useState } from 'react'
import { Phone, Navigation, LocateFixed } from 'lucide-react'
import { loadKakaoMap, getMyPosition } from './kakaoMap.js'
import { useLang } from '../i18n.jsx'
import './PharmacyPage.css'

// 카카오 장소 분류에서 약국을 뜻하는 코드
const PHARMACY_CODE = 'PM9'

// 350 → "350m", 1234 → "1.2km"
function formatDistance(meters) {
  const m = Number(meters)
  return m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`
}

// ⑧ 약국 찾기: 내 주변 약국을 지도와 목록으로
function PharmacyPage() {
  const mapBox = useRef(null)
  const map = useRef(null)
  const markers = useRef([])

  // status: loading(불러오는 중) / ready / denied(위치 거부) / error
  const [status, setStatus] = useState('loading')
  const [errorText, setErrorText] = useState('')
  const [pharmacies, setPharmacies] = useState([])
  const [selected, setSelected] = useState(null)
  const [place, setPlace] = useState('')
  const { t } = useLang()

  // 검색 결과를 지도에 표시하고 목록으로 저장
  function showResults(kakao, results) {
    markers.current.forEach((marker) => marker.setMap(null))
    markers.current = results.map((item) => {
      const marker = new kakao.maps.Marker({
        map: map.current,
        position: new kakao.maps.LatLng(item.y, item.x),
        title: item.place_name,
      })
      kakao.maps.event.addListener(marker, 'click', () => setSelected(item.id))
      return marker
    })
    setPharmacies(results)
    setSelected(null)
    setStatus('ready')
  }

  // [내 위치] 버튼: 다시 찾기
  function searchNearMe() {
    setStatus('loading')
    findNearby()
  }

  // 지도를 만들고 내 위치 주변 약국 찾기
  async function findNearby() {
    try {
      const kakao = await loadKakaoMap()
      let position
      try {
        position = await getMyPosition()
      } catch {
        // 위치 권한을 거부하면 지도는 서울시청을 보여 주고 동네 이름으로 찾게 함
        createMap(kakao, { lat: 37.5663, lng: 126.9779 })
        setStatus('denied')
        return
      }

      const center = createMap(kakao, position)
      // 내 위치 표시 (작은 점)
      new kakao.maps.CustomOverlay({
        map: map.current,
        position: center,
        content: '<div class="my-dot"></div>',
      })

      const places = new kakao.maps.services.Places()
      places.categorySearch(
        PHARMACY_CODE,
        (results, searchStatus) => {
          if (searchStatus === kakao.maps.services.Status.ERROR) {
            setErrorText(t('pharmacy.error'))
            setStatus('error')
            return
          }
          showResults(kakao, results)
        },
        { location: center, radius: 1500, sort: kakao.maps.services.SortBy.DISTANCE },
      )
    } catch (error) {
      setErrorText(error.message)
      setStatus('error')
    }
  }

  function createMap(kakao, { lat, lng }) {
    const center = new kakao.maps.LatLng(lat, lng)
    if (!map.current) {
      map.current = new kakao.maps.Map(mapBox.current, { center, level: 4 })
    } else {
      map.current.setCenter(center)
    }
    return center
  }

  // 위치를 못 쓸 때: "신촌 약국"처럼 동네 이름으로 찾기
  async function searchByPlace(event) {
    event.preventDefault()
    if (!place.trim()) return
    const kakao = await loadKakaoMap()
    const places = new kakao.maps.services.Places()
    places.keywordSearch(`${place.trim()} 약국`, (results, searchStatus) => {
      if (searchStatus !== kakao.maps.services.Status.OK) {
        setPharmacies([])
        return
      }
      const pharmaciesOnly = results.filter((item) => item.category_group_code === PHARMACY_CODE)
      if (pharmaciesOnly.length > 0) {
        map.current.setCenter(new kakao.maps.LatLng(pharmaciesOnly[0].y, pharmaciesOnly[0].x))
      }
      showResults(kakao, pharmaciesOnly)
    })
  }

  // 목록에서 약국을 누르면 지도를 그 약국으로 옮김
  function focus(item) {
    setSelected(item.id)
    map.current.panTo(new window.kakao.maps.LatLng(item.y, item.x))
  }

  // 화면이 처음 열릴 때 한 번 찾기 (처음 status는 이미 'loading')
  useEffect(() => {
    findNearby()
    // 화면을 열 때 한 번만 찾음 (언어를 바꿔도 다시 찾지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="pharmacy">
      <h1 className="page-title">{t('pharmacy.title')}</h1>
      <p className="page-desc">{t('pharmacy.desc')}</p>

      <div className="map-wrap">
        <div ref={mapBox} className="map" />
        {status === 'loading' && <p className="map-status">{t('pharmacy.locating')}</p>}
        {status === 'error' && <p className="map-status">{errorText}</p>}
        {status !== 'loading' && (
          <button className="relocate" onClick={searchNearMe} aria-label={t('pharmacy.relocate')}>
            <LocateFixed size={20} />
          </button>
        )}
      </div>

      {status === 'denied' && (
        <form className="place-search" onSubmit={searchByPlace}>
          <label htmlFor="place">{t('pharmacy.placeLabel')}</label>
          <input
            id="place"
            placeholder={t('pharmacy.placePlaceholder')}
            value={place}
            onChange={(event) => setPlace(event.target.value)}
          />
        </form>
      )}

      {status === 'ready' && pharmacies.length === 0 && (
        <p className="page-desc">{t('pharmacy.none')}</p>
      )}

      <ul className="pharmacy-list">
        {pharmacies.map((item) => (
          <li key={item.id} className={selected === item.id ? 'chosen' : ''}>
            <button className="pharmacy-main" onClick={() => focus(item)}>
              <span className="pharmacy-name">{item.place_name}</span>
              <span className="pharmacy-address">
                {item.distance && <strong>{formatDistance(item.distance)}</strong>}
                {item.road_address_name || item.address_name}
              </span>
            </button>
            <div className="pharmacy-actions">
              {item.phone && (
                <a href={`tel:${item.phone}`} aria-label={t('pharmacy.call', { name: item.place_name })}>
                  <Phone size={18} />
                </a>
              )}
              <a
                href={`https://map.kakao.com/link/to/${encodeURIComponent(item.place_name)},${item.y},${item.x}`}
                target="_blank"
                rel="noreferrer"
                aria-label={t('pharmacy.route', { name: item.place_name })}
              >
                <Navigation size={18} />
              </a>
            </div>
          </li>
        ))}
      </ul>

      {pharmacies.length > 0 && <p className="source-note">{t('pharmacy.source')}</p>}
    </div>
  )
}

export default PharmacyPage
