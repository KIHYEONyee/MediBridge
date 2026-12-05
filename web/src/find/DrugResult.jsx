import { useEffect, useState } from 'react'
import { ChevronLeft, TriangleAlert, Ban } from 'lucide-react'
import { searchDrugs } from './findApi.js'
import SourceNote from './SourceNote.jsx'
import './DrugResult.css'

// ③ 결과: 같은 성분의 한국 약 후보 목록
// onSymptom: 증상으로 대체약 후보 찾기 화면으로
function DrugResult({ ingredients, allergies, taking, onBack, onNext, onSymptom }) {
  // result: 검색 결과. null이면 아직 찾는 중
  const [result, setResult] = useState(null)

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
  const searchedText = ingredients.map((item) => `${item.en} ${item.mg} mg`).join(' · ')

  let title = '같은 성분의 한국 약'
  if (result && result.prescriptionOnly) title = '처방이 필요한 약이에요'
  else if (result && result.drugs.length === 0 && result.removedAllergy > 0)
    title = '알레르기 성분이 들어 있는 약뿐이에요'
  else if (result && result.drugs.length === 0) title = '한국에서 같은 약을 찾지 못했어요'
  else if (result && !result.exact) title = '똑같은 약은 없지만, 비슷한 약이 있어요'

  return (
    <div className="result">
      <header className="sub-top">
        <button className="back-button" onClick={onBack} aria-label="뒤로">
          <ChevronLeft size={24} />
        </button>
      </header>

      <p className="searched">{searchedText}</p>

      {result === null ? (
        <div aria-live="polite">
          <h1 className="page-title">한국 약을 찾고 있어요</h1>
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : result.restricted.length > 0 ? (
        // 한국에 들여올 수 없는 성분: 약을 찾지 않고 이유를 알려 준 뒤 증상으로 안내
        <>
          <p className="restricted-label">
            <Ban size={16} />
            반입 불가 성분
          </p>
          <h1 className="page-title">이 약은 한국에 들여올 수 없어요</h1>
          <ul className="restricted-list">
            {result.restricted.map((item) => (
              <li key={item.en}>
                <strong>
                  {item.ko} ({item.en})
                </strong>
                <span>{item.reason}</span>
              </li>
            ))}
          </ul>
          <p className="page-desc">
            가지고 있다면 먹기 전에 약사에게 먼저 물어봐 주세요. 지금 어디가 불편한지 알려 주시면, 약사에게 물어볼 한국 약 후보를 찾아 드릴게요.
          </p>
          <SourceNote source={result.source} />
          <button className="primary-button" onClick={onSymptom}>
            증상으로 대신 먹을 약 찾기
          </button>
        </>
      ) : (
        <>
          <h1 className="page-title">{title}</h1>
          {result.prescriptionOnly && (
            <p className="page-desc">한국에서는 병원 처방을 받아야 살 수 있어요. 가까운 병원에 가 주세요.</p>
          )}
          {!result.prescriptionOnly && result.drugs.length === 0 && (
            <p className="page-desc">약사에게 성분을 보여 주면 비슷한 약을 골라 줄 거예요.</p>
          )}
          {!result.exact && result.drugs.length > 0 && (
            <p className="page-desc">다른 성분이 들어 있으니 약사에게 꼭 확인해 주세요.</p>
          )}

          {/* 찾는 성분이 이미 먹고 있는 약에 들어 있으면 목록보다 먼저 알려 줌 */}
          {result.takingOverlap?.length > 0 && (
            <div className="taking-alert" role="alert">
              <p className="taking-alert-title">
                <TriangleAlert size={18} />
                지금 먹는 약에 같은 성분이 있어요
              </p>
              <p>
                {result.takingOverlap.map((o) => `${o.name} (${o.ingredient})`).join(', ')}. 더 먹으면 하루
                최대량을 넘을 수 있으니 약사에게 꼭 먼저 물어보세요.
              </p>
            </div>
          )}

          {result.drugs.length > 0 && (
            <ol className="drug-list">
              {result.drugs.map((drug) => (
                <li key={drug.name} className="drug">
                  <p className="drug-name">{drug.name}</p>
                  <p className="drug-meta">{[drug.company, drug.form].filter(Boolean).join(' · ')}</p>
                  <p className="drug-ingredients">
                    {drug.ingredients
                      .map((item) => (item.mg ? `${item.ko} ${item.mg}mg` : item.ko))
                      .join(' + ')}
                  </p>

                  {/* 원래 약과 다른 점만 알려 줌 */}
                  {/* sameDose: true 같음, false 다름, null 알 수 없음 */}
                  {drug.sameDose === false && (
                    <p className="drug-diff">
                      <TriangleAlert size={15} />
                      함량이 달라요. 약사에게 확인해 주세요.
                    </p>
                  )}
                  {drug.extra.length > 0 && (
                    <p className="drug-diff">
                      <TriangleAlert size={15} />
                      {drug.extra.map((item) => item.ko).join(', ')}이(가) 더 들어 있어요.
                    </p>
                  )}
                  {/* 지금 먹는 약과의 관계 (DUR): 같이 먹으면 안 됨, 같은 성분, 같은 효과 */}
                  {drug.warnings?.map((warning) => (
                    <p
                      key={warning.text}
                      className={warning.level === 'danger' ? 'drug-warning danger' : 'drug-warning'}
                    >
                      <TriangleAlert size={15} />
                      {warning.text}
                    </p>
                  ))}
                  {drug.missing.length > 0 && (
                    <p className="drug-diff">
                      <TriangleAlert size={15} />
                      {drug.missing.map((item) => item.en).join(', ')}은(는) 들어 있지 않아요.
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}

          {/* 결과에서 뺀 약이 있으면 숨기지 않고 알려 줌 */}
          {(result.removedPrescription > 0 || result.removedAllergy > 0) && (
            <ul className="removed">
              {result.removedAllergy > 0 && (
                <li>알레르기 성분이 든 약 {result.removedAllergy}개를 뺐어요.</li>
              )}
              {!result.prescriptionOnly && result.removedPrescription > 0 && (
                <li>처방이 필요한 약 {result.removedPrescription}개를 뺐어요.</li>
              )}
            </ul>
          )}

          {result.takingUnknown?.length > 0 && (
            <p className="removed">
              {result.takingUnknown.join(', ')}은(는) 성분을 몰라서 같이 먹어도 되는지 확인하지 못했어요.
            </p>
          )}

          <SourceNote source={result.source} />
          <p className="disclaimer">
            MediBridge는 약사 상담을 대신하지 않아요. 어떤 약을 살지는 약사와 함께 정해 주세요.
          </p>

          {/* 같은 약을 못 찾았으면 증상으로 찾는 길도 열어 둠 */}
          {result.drugs.length === 0 && !result.prescriptionOnly && (
            <button className="text-link" onClick={onSymptom}>
              증상으로 대신 먹을 약 찾기
            </button>
          )}

          <button className="primary-button" onClick={() => onNext(result.drugs)}>
            약사에게 보여 주기
          </button>
        </>
      )}
    </div>
  )
}

export default DrugResult
