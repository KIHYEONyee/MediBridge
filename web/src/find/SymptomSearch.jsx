import { useState } from 'react'
import { ChevronLeft, Phone } from 'lucide-react'
import { searchBySymptoms } from './findApi.js'
import data from './symptoms.json'
import SourceNote from './SourceNote.jsx'
import { useLang } from '../i18n.jsx'
import './SymptomSearch.css'

// 증상으로 대신 먹을 약 찾기: 증상 고르기 → 약사에게 물어볼 후보 성분 (추천이 아님)
function SymptomSearch({ allergies, onBack, onNext }) {
  const [chosen, setChosen] = useState([])
  // result: 찾은 후보. null이면 아직 찾기 전
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const { t, lang } = useLang()

  // 증상 이름을 고른 언어로 (한국어면 한국어)
  const label = (symptom) => symptom[lang] ?? symptom.en
  const byId = (id) => data.symptoms.find((s) => s.id === id)

  function toggle(id) {
    setChosen(chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id])
  }

  async function search() {
    setLoading(true)
    setResult(await searchBySymptoms({ symptomIds: chosen, allergies }))
    setLoading(false)
  }

  const chosenSymptoms = data.symptoms.filter((s) => chosen.includes(s.id))

  // 1. 증상 고르기
  if (result === null) {
    return (
      <div className="symptom">
        <header className="sub-top">
          <button className="back-button" onClick={onBack} aria-label={t('common.back')}>
            <ChevronLeft size={24} />
          </button>
        </header>

        <h1 className="page-title symptom-title">{t('symptom.title')}</h1>
        <p className="page-desc">{t('symptom.desc')}</p>

        <div className="symptom-grid">
          {data.symptoms.map((s) => (
            <button
              key={s.id}
              className={chosen.includes(s.id) ? 'symptom-chip chosen' : 'symptom-chip'}
              aria-pressed={chosen.includes(s.id)}
              onClick={() => toggle(s.id)}
            >
              <span>{label(s)}</span>
              {/* 한국어로 볼 때가 아니면 약사용 한국어를 작게 같이 */}
              {lang !== 'ko' && <small>{s.ko}</small>}
            </button>
          ))}
        </div>

        <button
          className="primary-button"
          onClick={search}
          disabled={chosen.length === 0 || loading}
        >
          {loading ? t('symptom.searching') : t('symptom.cta')}
        </button>
      </div>
    )
  }

  // 2-1. 위급한 증상: 약 대신 119
  if (result.emergency) {
    return (
      <div className="symptom">
        <header className="sub-top">
          <button className="back-button" onClick={() => setResult(null)} aria-label={t('common.back')}>
            <ChevronLeft size={24} />
          </button>
        </header>
        <h1 className="page-title symptom-title emergency-title">{t('symptom.emergencyTitle')}</h1>
        <p className="page-desc">
          {t('symptom.emergencyDesc')}
        </p>
        <a className="call-button" href="tel:119">
          <Phone size={20} />
          {t('symptom.call')}
        </a>
      </div>
    )
  }

  // 2-2. 후보 성분
  return (
    <div className="symptom">
      <header className="sub-top">
        <button className="back-button" onClick={() => setResult(null)} aria-label={t('common.back')}>
          <ChevronLeft size={24} />
        </button>
      </header>

      <p className="searched">{chosenSymptoms.map(label).join(' · ')}</p>
      <h1 className="page-title">{t('symptom.resultTitle')}</h1>
      <p className="page-desc">
        {t('symptom.resultDesc')}
      </p>

      {result.candidates.length > 0 ? (
        <ul className="candidate-list">
          {result.candidates.map((c) => (
            <li key={c.en}>
              <p className="candidate-name">
                {c.ko ?? c.en}
                <span> {c.en}</span>
              </p>
              <p className="candidate-for">
                {t('symptom.for', { list: c.forSymptoms.map((id) => label(byId(id))).join(', ') })}
              </p>
              {c.examples.length > 0 && (
                <p className="candidate-examples">{t('symptom.examples', { list: c.examples.join(', ') })}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="page-desc">{t('symptom.none')}</p>
      )}

      {result.removedAllergy > 0 && (
        <p className="removed-note">{t('symptom.removedAllergy', { n: result.removedAllergy })}</p>
      )}

      <SourceNote source={result.source} />

      <button
        className="primary-button"
        onClick={() => onNext({ symptoms: chosenSymptoms, candidates: result.candidates })}
      >
        {t('common.toPharmacist')}
      </button>
    </div>
  )
}

export default SymptomSearch
