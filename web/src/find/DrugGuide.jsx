import { useEffect, useState } from 'react'
import { ChevronLeft, Camera, Image } from 'lucide-react'
import { explainDrug } from './findApi.js'
import SourceNote from './SourceNote.jsx'
import { shortName } from './format.js'
import { addRecord } from '../health/historyStore.js'
import { useLang } from '../i18n.jsx'
import './DrugGuide.css'

// ⑦ 산 한국 약 설명 (e약은요): 어떻게 먹나요, 주의할 점 등
// target: ③ 결과에서 고른 약 ({ itemSeq, name }). 첫 화면에서 들어오면 null → 사진이나 이름으로 찾기부터
function DrugGuide({ target, onBack }) {
  const [query, setQuery] = useState(target)
  const [guide, setGuide] = useState(null)
  const [name, setName] = useState('')
  // 원문(한국어)을 펼쳐 본 묶음들
  const [showOriginal, setShowOriginal] = useState(false)
  const { t, lang } = useLang()

  // 찾을 약이 정해지거나 언어를 바꾸면 설명을 불러옴 (서버가 그 언어로 번역해 줌)
  useEffect(() => {
    if (!query) return
    let cancelled = false
    explainDrug(query, lang).then((result) => {
      if (cancelled) return
      setGuide(result)
      // 먹는 법을 본 약은 내 약 기록에 남김
      if (result.found) {
        addRecord({ type: 'guide', title: shortName(result.name), detail: result.company, koreanDrugs: [] })
      }
    })
    return () => {
      cancelled = true
    }
  }, [query, lang])

  function handlePhoto(event) {
    const file = event.target.files[0]
    if (file) setQuery({ photo: file })
  }

  function searchByName(event) {
    event.preventDefault()
    if (name.trim()) setQuery({ name: name.trim() })
  }

  // 다시 찾기: 첫 화면에서 들어왔으면 입력으로, ③ 에서 왔으면 뒤로
  function retry() {
    setGuide(null)
    if (target) onBack()
    else setQuery(null)
  }

  return (
    <div className="guide">
      <header className="sub-top">
        <button className="back-button" onClick={onBack} aria-label={t('common.back')}>
          <ChevronLeft size={24} />
        </button>
      </header>

      {/* 1. 어떤 약인지 고르기 (첫 화면에서 들어왔을 때) */}
      {!query && (
        <>
          <h1 className="page-title guide-title">{t('guide.startTitle')}</h1>
          <p className="page-desc">{t('guide.startDesc')}</p>

          <label className="guide-photo">
            <Camera size={22} strokeWidth={1.8} />
            {t('guide.shoot')}
            <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} hidden />
          </label>
          {/* 이미 찍어 둔 사진: 앨범(갤러리)에서 고르기 */}
          <label className="gallery-button">
            <Image size={18} strokeWidth={1.8} />
            {t('input.gallery')}
            <input type="file" accept="image/*" onChange={handlePhoto} hidden />
          </label>

          <form className="name-field" onSubmit={searchByName}>
            <label htmlFor="guide-name">{t('guide.nameLabel')}</label>
            <input
              id="guide-name"
              placeholder={t('guide.namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </form>
          <button className="primary-button" onClick={searchByName} disabled={!name.trim()}>
            {t('guide.cta')}
          </button>
        </>
      )}

      {/* 2. 불러오는 중 */}
      {query && guide === null && (
        <div aria-live="polite">
          <h1 className="page-title guide-title">{t('guide.loading')}</h1>
          {query.photo && <p className="page-desc">{t('guide.loadingPhoto')}</p>}
          <div className="skeleton" />
          <div className="skeleton short" />
        </div>
      )}

      {/* 3. 못 찾음 */}
      {guide && !guide.found && (
        <>
          <h1 className="page-title guide-title">{t('guide.notFound')}</h1>
          <p className="page-desc">
            {guide.offline
              ? t('guide.offline')
              : t('guide.notFoundDesc')}
          </p>
          <button className="text-link" onClick={retry}>
            {t('guide.retry')}
          </button>
        </>
      )}

      {/* 4. 설명 */}
      {guide && guide.found && (
        <>
          <div className="guide-head">
            {guide.image && <img src={guide.image} alt="" />}
            <div>
              <h1 className="guide-name">{shortName(guide.name)}</h1>
              <p className="guide-company">{guide.company}</p>
            </div>
          </div>

          {/* 번역 안내: 자동 번역이면 원문과 바꿔 볼 수 있게 */}
          {lang !== 'ko' && (
            <p className="guide-translation">
              {guide.translated ? t('guide.machine') : t('guide.notTranslated')}
              {guide.translated && (
                <button className="text-link" onClick={() => setShowOriginal(!showOriginal)}>
                  {showOriginal ? t('guide.hideOriginal') : t('guide.showOriginal')}
                </button>
              )}
            </p>
          )}

          {guide.sections.map((section, index) => (
            <section key={section.key} className={index === 0 ? 'guide-section first' : 'guide-section'}>
              <h2>{t(`guide.section.${section.key}`)}</h2>
              <p lang={showOriginal || !guide.translated ? 'ko' : lang}>
                {showOriginal ? section.original : section.text}
              </p>
            </section>
          ))}

          <SourceNote source={guide.source} />
          <p className="guide-note">
            {t('guide.note')}
          </p>
        </>
      )}
    </div>
  )
}

export default DrugGuide
