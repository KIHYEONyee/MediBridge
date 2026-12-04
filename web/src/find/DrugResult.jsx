import { useEffect, useState } from 'react'
import { ChevronLeft, TriangleAlert } from 'lucide-react'
import { searchDrugs } from './findApi.js'
import './DrugResult.css'

// ③ 결과: 같은 성분의 한국 약 후보 목록
function DrugResult({ ingredients, allergies, onBack, onNext }) {
  // result: 검색 결과. null이면 아직 찾는 중
  const [result, setResult] = useState(null)

  useEffect(() => {
    let cancelled = false
    searchDrugs({ ingredients, allergies }).then((found) => {
      if (!cancelled) setResult(found)
    })
    return () => {
      cancelled = true
    }
  }, [ingredients, allergies])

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

          {result.drugs.length > 0 && (
            <ol className="drug-list">
              {result.drugs.map((drug) => (
                <li key={drug.name} className="drug">
                  <p className="drug-name">{drug.name}</p>
                  <p className="drug-meta">
                    {drug.company} · {drug.form}
                  </p>
                  <p className="drug-ingredients">
                    {drug.ingredients.map((item) => `${item.ko} ${item.mg}mg`).join(' + ')}
                  </p>

                  {/* 원래 약과 다른 점만 알려 줌 */}
                  {!drug.sameDose && (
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

          <p className="disclaimer">
            MediBridge는 약사 상담을 대신하지 않아요. 어떤 약을 살지는 약사와 함께 정해 주세요.
          </p>

          <button className="primary-button" onClick={() => onNext(result.drugs)}>
            약사에게 보여 주기
          </button>
        </>
      )}
    </div>
  )
}

export default DrugResult
