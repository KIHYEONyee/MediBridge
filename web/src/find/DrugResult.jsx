import { useEffect, useState } from 'react'
import { ChevronLeft, TriangleAlert, Ban } from 'lucide-react'
import { searchDrugs } from './findApi.js'
import SourceNote from './SourceNote.jsx'
import { shortName, withDose } from './format.js'
import { useLang } from '../i18n.jsx'
import './DrugResult.css'

// ③ 결과: 같은 성분의 한국 약 후보 목록
// onSymptom: 증상으로 대체약 후보 찾기 화면으로
// onGuide: 약 하나의 복용법 설명(⑦)으로
function DrugResult({ ingredients, allergies, taking, onBack, onNext, onSymptom, onGuide }) {
  // result: 검색 결과. null이면 아직 찾는 중
  const [result, setResult] = useState(null)
  const { t } = useLang()

  useEffect(() => {
    let cancelled = false
    searchDrugs({ ingredients, allergies, taking }).then((found) => {
      if (!cancelled) setResult(found)
    })
    return () => {
      cancelled = true
    }
  }, [ingredients, allergies, taking])

  // 찾는 성분을 한 줄로. 예: "Paracetamol 500 mg · Caffeine 65 mg"
  const searchedText = ingredients.map((item) => withDose(item.en, item.mg)).join(' · ')

  let title = t('result.titleSame')
  if (result && result.prescriptionOnly) title = t('result.titleRx')
  else if (result && result.drugs.length === 0 && result.removedAllergy > 0) title = t('result.titleAllergy')
  else if (result && result.drugs.length === 0) title = t('result.titleNone')
  else if (result && !result.exact) title = t('result.titleSimilar')

  // 먹는 약과의 경고 한 줄 (서버는 종류와 이름만 주고, 문장은 고른 언어로 만듦)
  function warningText(warning) {
    const list = (warning.items ?? []).join(', ')
    if (warning.kind === 'taboo') {
      return t('warn.taboo', { name: warning.name }) + (warning.detail ? ` (${warning.detail})` : '')
    }
    if (warning.kind === 'same') return t('warn.same', { name: warning.name, list })
    return t('warn.effect', { name: warning.name, list })
  }

  return (
    <div className="result">
      <header className="sub-top">
        <button className="back-button" onClick={onBack} aria-label={t('common.back')}>
          <ChevronLeft size={24} />
        </button>
      </header>

      <p className="searched">{searchedText}</p>

      {result === null ? (
        <div aria-live="polite">
          <h1 className="page-title">{t('result.loading')}</h1>
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : result.restricted.length > 0 ? (
        // 한국에 들여올 수 없는 성분: 약을 찾지 않고 이유를 알려 준 뒤 증상으로 안내
        <>
          <p className="restricted-label">
            <Ban size={16} />
            {t('result.restrictedLabel')}
          </p>
          <h1 className="page-title">{t('result.restrictedTitle')}</h1>
          <ul className="restricted-list">
            {result.restricted.map((item) => (
              <li key={item.en}>
                <strong>
                  {item.ko} ({item.en})
                </strong>
                <span>{item.reasonKey ? t(`restricted.${item.reasonKey}`) : item.reason}</span>
              </li>
            ))}
          </ul>
          <p className="page-desc">
            {t('result.restrictedDesc')}
          </p>
          <SourceNote source={result.source} />
          <button className="primary-button" onClick={onSymptom}>
            {t('common.symptomSearch')}
          </button>
        </>
      ) : (
        <>
          <h1 className="page-title">{title}</h1>
          {result.prescriptionOnly && (
            <p className="page-desc">{t('result.rxDesc')}</p>
          )}
          {!result.prescriptionOnly && result.drugs.length === 0 && (
            <p className="page-desc">{t('result.noneDesc')}</p>
          )}
          {!result.exact && result.drugs.length > 0 && (
            <p className="page-desc">{t('result.similarDesc')}</p>
          )}

          {/* 찾는 성분이 이미 먹고 있는 약에 들어 있으면 목록보다 먼저 알려 줌 */}
          {result.takingOverlap?.length > 0 && (
            <div className="taking-alert" role="alert">
              <p className="taking-alert-title">
                <TriangleAlert size={18} />
                {t('result.takingTitle')}
              </p>
              <p>
                {t('result.takingDesc', {
                  list: result.takingOverlap.map((o) => `${o.name} (${o.ingredient})`).join(', '),
                })}
              </p>
            </div>
          )}

          {result.drugs.length > 0 && (
            <ol className="drug-list">
              {result.drugs.map((drug, index) => (
                <li key={drug.name} className="drug">
                  {/* 원래 약과 가까운 순서라 맨 위 약만 표시 */}
                  {index === 0 && <p className="drug-best">{t('result.best')}</p>}
                  <p className="drug-name">{shortName(drug.name)}</p>
                  <p className="drug-meta">{[drug.company, drug.form].filter(Boolean).join(' · ')}</p>
                  <p className="drug-ingredients">
                    {drug.ingredients.map((item) => withDose(item.ko, item.mg)).join(' + ')}
                  </p>

                  {/* 원래 약과 다른 점만 알려 줌 */}
                  {/* sameDose: true 같음, false 다름, null 알 수 없음 */}
                  {drug.sameDose === false && (
                    <p className="drug-diff">
                      <TriangleAlert size={15} />
                      {t('result.doseDiff')}
                    </p>
                  )}
                  {drug.extra.length > 0 && (
                    <p className="drug-diff">
                      <TriangleAlert size={15} />
                      {t('result.extra', { list: drug.extra.map((item) => item.ko).join(', ') })}
                    </p>
                  )}
                  {/* 지금 먹는 약과의 관계 (DUR): 같이 먹으면 안 됨, 같은 성분, 같은 효과 */}
                  {drug.warnings?.map((warning) => (
                    <p
                      key={warningText(warning)}
                      className={warning.level === 'danger' ? 'drug-warning danger' : 'drug-warning'}
                    >
                      <TriangleAlert size={15} />
                      {warningText(warning)}
                    </p>
                  ))}
                  {drug.missing.length > 0 && (
                    <p className="drug-diff">
                      <TriangleAlert size={15} />
                      {t('result.missing', { list: drug.missing.map((item) => item.en).join(', ') })}
                    </p>
                  )}
                  <button className="text-link drug-guide-link" onClick={() => onGuide(drug)}>
                    {t('result.guide')}
                  </button>
                </li>
              ))}
            </ol>
          )}

          {/* 결과에서 뺀 약이 있으면 숨기지 않고 알려 줌 */}
          {(result.removedPrescription > 0 || result.removedAllergy > 0) && (
            <ul className="removed">
              {result.removedAllergy > 0 && (
                <li>{t('result.removedAllergy', { n: result.removedAllergy })}</li>
              )}
              {!result.prescriptionOnly && result.removedPrescription > 0 && (
                <li>{t('result.removedRx', { n: result.removedPrescription })}</li>
              )}
            </ul>
          )}

          {result.takingUnknown?.length > 0 && (
            <p className="removed">
              {t('result.takingUnknown', { list: result.takingUnknown.join(', ') })}
            </p>
          )}

          <SourceNote source={result.source} />
          <p className="disclaimer">
            {t('common.disclaimer')}
          </p>

          {/* 같은 약을 못 찾았으면 증상으로 찾는 길도 열어 둠 */}
          {result.drugs.length === 0 && !result.prescriptionOnly && (
            <button className="text-link" onClick={onSymptom}>
              {t('common.symptomSearch')}
            </button>
          )}

          {/* 목록이 길어도 바로 누를 수 있게 화면 아래에 붙어 있음 */}
          <button className="primary-button sticky-button" onClick={() => onNext(result.drugs)}>
            {t('common.toPharmacist')}
          </button>
        </>
      )}
    </div>
  )
}

export default DrugResult
