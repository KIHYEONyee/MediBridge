import { useEffect, useMemo, useRef, useState } from 'react'
import { Phone, Navigation, LocateFixed, Store, ChevronDown } from 'lucide-react'
import { loadKakaoMap, getMyPosition } from './kakaoMap.js'
import { useLang } from '../i18n.jsx'
import { get } from '../api.js'
import storeData from './storeMedicines.json'
import './PharmacyPage.css'

// 카카오 장소 분류에서 약국을 뜻하는 코드
const PHARMACY_CODE = 'PM9'

// 350 → "350m", 1234 → "1.2km"
function formatDistance(meters) {
  const m = Number(meters)
  return m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`
}

// 카카오 장소 검색 결과 → 우리 서버 결과와 같은 모양 (영업시간은 모름)
function fromKakao(item) {
  return {
    id: item.id,
    name: item.place_name,
    address: item.road_address_name || item.address_name,
    phone: item.phone,
    lat: Number(item.y),
    lng: Number(item.x),
    distance: Number(item.distance) || null,
    open: null,
  }
}

// ⑧ 약국 찾기: 내 주변 약국을 지도와 목록으로 + 지금 영업 중인지 (국립중앙의료원)
function PharmacyPage() {
  const mapBox = useRef(null)
  const map = useRef(null)
  const markers = useRef([])

  // status: loading(불러오는 중) / ready / denied(위치 거부) / error
  const [status, setStatus] = useState('loading')
  const [errorText, setErrorText] = useState('')
  const [pharmacies, setPharmacies] = useState([])
  // 영업시간을 아는지 (우리 서버로 찾았으면 true, 카카오로만 찾았으면 false)
  const [hasHours, setHasHours] = useState(false)
  // 지금 영업 중인 곳만 보기
  const [openOnly, setOpenOnly] = useState(false)
  const [selected, setSelected] = useState(null)
  const [place, setPlace] = useState('')
  const { t } = useLang()
  // 편의점 상비약 목록 펼치기
  const [storeOpen, setStoreOpen] = useState(false)

  // 목록이나 '영업 중만'이 바뀔 때만 다시 계산 (지도 표시를 매번 다시 그리지 않게)
  const visible = useMemo(() => (openOnly ? pharmacies.filter((p) => p.open) : pharmacies), [openOnly, pharmacies])

  // 보이는 약국이 바뀌면 지도의 표시도 바꿈
  useEffect(() => {
    const kakao = window.kakao
    if (!kakao?.maps || !map.current) return
    markers.current.forEach((marker) => marker.setMap(null))
    markers.current = visible.map((item) => {
      const marker = new kakao.maps.Marker({
        map: map.current,
        position: new kakao.maps.LatLng(item.lat, item.lng),
        title: item.name,
      })
      kakao.maps.event.addListener(marker, 'click', () => setSelected(item.id))
      return marker
    })
  }, [visible])

  function showResults(list, withHours) {
    setPharmacies(list)
    setHasHours(withHours)
    setSelected(null)
    setStatus('ready')
  }

  // 한 지점 근처 약국: 우리 서버(영업시간 있음) → 안 되면 카카오 장소 검색(영업시간 없음)
  async function loadAround(kakao, { lat, lng }) {
    const result = await get('/pharmacies', { lat, lng })
    if (result) {
      showResults(result.pharmacies, true)
      return
    }
    const places = new kakao.maps.services.Places()
    places.categorySearch(
      PHARMACY_CODE,
      (results, searchStatus) => {
        if (searchStatus === kakao.maps.services.Status.ERROR) {
          setErrorText(t('pharmacy.error'))
          setStatus('error')
          return
        }
        showResults(results.map(fromKakao), false)
      },
      { location: new kakao.maps.LatLng(lat, lng), radius: 1500, sort: kakao.maps.services.SortBy.DISTANCE },
    )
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
      await loadAround(kakao, position)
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

  // 위치를 못 쓸 때: "신촌"처럼 동네 이름으로 그곳을 찾은 뒤, 그 근처 약국 찾기
  async function searchByPlace(event) {
    event.preventDefault()
    if (!place.trim()) return
    const kakao = await loadKakaoMap()
    const places = new kakao.maps.services.Places()
    places.keywordSearch(place.trim(), (results, searchStatus) => {
      if (searchStatus !== kakao.maps.services.Status.OK) {
        setPharmacies([])
        return
      }
      const spot = { lat: Number(results[0].y), lng: Number(results[0].x) }
      createMap(kakao, spot)
      loadAround(kakao, spot)
    })
  }

  // 목록에서 약국을 누르면 지도를 그 약국으로 옮김
  function focus(item) {
    setSelected(item.id)
    map.current.panTo(new window.kakao.maps.LatLng(item.lat, item.lng))
  }

  // 지금 영업 중인 곳만 보기. 하나도 없으면 편의점 상비약을 펼쳐 줌
  function toggleOpenOnly() {
    const next = !openOnly
    setOpenOnly(next)
    if (next && !pharmacies.some((p) => p.open)) setStoreOpen(true)
  }

  // 화면이 처음 열릴 때 한 번 찾기 (처음 status는 이미 'loading')
  useEffect(() => {
    findNearby()
    // 화면을 열 때 한 번만 찾음 (언어를 바꿔도 다시 찾지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 약국 하나의 영업 상태 한 줄
  function hoursText(item) {
    if (item.open === null || item.open === undefined) return hasHours ? t('pharmacy.noHours') : null
    if (item.open) return `${t('pharmacy.openNow')} · ${t('pharmacy.until', { time: item.end })}`
    return `${t('pharmacy.closed')}${item.start ? ` · ${item.start}–${item.end}` : ''}`
  }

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

      {/* 영업시간을 알 때만: 지금 영업 중인 곳만 보기 */}
      {hasHours && pharmacies.length > 0 && (
        <button
          className={openOnly ? 'open-filter chosen' : 'open-filter'}
          aria-pressed={openOnly}
          onClick={toggleOpenOnly}
        >
          {t('pharmacy.openOnly')}
        </button>
      )}

      {status === 'ready' && pharmacies.length === 0 && <p className="page-desc">{t('pharmacy.none')}</p>}
      {status === 'ready' && openOnly && pharmacies.length > 0 && visible.length === 0 && (
        <p className="page-desc">{t('pharmacy.noneOpen')}</p>
      )}

      <ul className="pharmacy-list">
        {visible.map((item) => (
          <li key={item.id} className={selected === item.id ? 'chosen' : ''}>
            <button className="pharmacy-main" onClick={() => focus(item)}>
              <span className="pharmacy-name">{item.name}</span>
              {hoursText(item) && (
                <span className={item.open ? 'pharmacy-hours open' : 'pharmacy-hours'}>{hoursText(item)}</span>
              )}
              <span className="pharmacy-address">
                {item.distance ? <strong>{formatDistance(item.distance)}</strong> : null}
                {item.address}
              </span>
            </button>
            <div className="pharmacy-actions">
              {item.phone && (
                <a href={`tel:${item.phone}`} aria-label={t('pharmacy.call', { name: item.name })}>
                  <Phone size={18} />
                </a>
              )}
              <a
                href={`https://map.kakao.com/link/to/${encodeURIComponent(item.name)},${item.lat},${item.lng}`}
                target="_blank"
                rel="noreferrer"
                aria-label={t('pharmacy.route', { name: item.name })}
              >
                <Navigation size={18} />
              </a>
            </div>
          </li>
        ))}
      </ul>

      {pharmacies.length > 0 && (
        <p className="source-note">{hasHours ? t('pharmacy.sourceHours') : t('pharmacy.source')}</p>
      )}

      {/* 약국이 닫았을 때: 편의점에서 살 수 있는 상비약 */}
      <section className="store">
        <button className="store-toggle" onClick={() => setStoreOpen(!storeOpen)} aria-expanded={storeOpen}>
          <Store size={22} strokeWidth={1.8} />
          <span>
            <strong>{t('store.title')}</strong>
            <small>{t('store.desc')}</small>
          </span>
          <ChevronDown size={20} className={storeOpen ? 'store-arrow open' : 'store-arrow'} />
        </button>

        {storeOpen && (
          <div className="store-body">
            <p className="store-rules">{t('store.rules')}</p>
            {storeData.groups.map((group) => (
              <div key={group.id} className="store-group">
                <h3>{t(`store.cat.${group.id}`)}</h3>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.name}>
                      {/* 약 이름은 점원에게 보여 줄 수 있게 한국어 그대로 */}
                      <span className="store-name" lang="ko">
                        {item.name}
                      </span>
                      <span className="store-sub">
                        {[item.ingredient, item.child && t('store.child')].filter(Boolean).join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="source-note">
              {t('store.asOf')}
              <br />
              {t('store.source')}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}

export default PharmacyPage
