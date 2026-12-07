import { useState } from 'react'
import DrugInput from './DrugInput.jsx'
import IngredientConfirm from './IngredientConfirm.jsx'
import DrugResult from './DrugResult.jsx'
import PharmacistView from './PharmacistView.jsx'
import SymptomSearch from './SymptomSearch.jsx'
import DrugGuide from './DrugGuide.jsx'
import { loadHealth } from '../health/healthStore.js'
import { addRecord } from '../health/historyStore.js'
import { shortName, withDose } from './format.js'

// '약 찾기' 메뉴 안의 단계들을 관리함
// input(① 첫 화면) → confirm(② 성분 확인) → result(③ 결과) → pharmacist(④ 약사용 화면)
// ③ 에서 반입 불가이거나 같은 약이 없으면 → symptom(증상으로 후보 찾기) → pharmacist
// guide(⑦ 산 한국 약 설명): ③ 의 '복용법 보기' 또는 ① 의 '이미 산 한국 약' 에서
function FindDrug() {
  const [step, setStep] = useState('input')
  // 첫 화면에서 입력한 내용. 뒤로 돌아와도 남아 있게 여기서 기억함
  // 알레르기는 내 정보에 저장해 둔 것으로 미리 채움
  const [form, setForm] = useState(() => ({
    photo: null,
    photoUrl: '',
    drugName: '',
    allergies: loadHealth().allergies,
  }))
  // 내 정보의 '지금 먹고 있는 약'. ③ 에서 같이 먹어도 되는지 확인할 때 씀
  const [taking] = useState(() => loadHealth().medicines)
  // ② 에서 확인한 내용 ({ reading, ingredients }). 아직 확인 전이면 null
  const [confirmed, setConfirmed] = useState(null)
  // ③ 에서 찾은 한국 약 후보
  const [drugs, setDrugs] = useState([])
  // 증상으로 찾았을 때 ({ symptoms, candidates }). 성분으로 찾았으면 null
  const [symptomResult, setSymptomResult] = useState(null)
  // ⑦ 설명을 볼 약 ({ itemSeq, name }), 첫 화면에서 들어왔으면 null. guideFrom: 뒤로 갈 단계
  const [guideTarget, setGuideTarget] = useState(null)
  const [guideFrom, setGuideFrom] = useState('input')

  function openGuide(target, from) {
    setGuideTarget(target)
    setGuideFrom(from)
    setStep('guide')
  }

  if (step === 'guide') {
    return <DrugGuide target={guideTarget} onBack={() => setStep(guideFrom)} />
  }

  if (step === 'pharmacist') {
    return (
      <PharmacistView
        photoUrl={form.photoUrl}
        reading={confirmed.reading}
        ingredients={confirmed.ingredients}
        allergies={form.allergies}
        drugs={drugs}
        symptomResult={symptomResult}
        onBack={() => setStep(symptomResult ? 'symptom' : 'result')}
      />
    )
  }

  if (step === 'symptom') {
    return (
      <SymptomSearch
        allergies={form.allergies}
        onBack={() => setStep('result')}
        onNext={(found) => {
          setSymptomResult(found)
          addRecord({
            type: 'search',
            title: confirmed.reading.product,
            detail: found.symptoms.map((s) => s.ko).join(', '),
            koreanDrugs: found.candidates.map((c) => c.ko ?? c.en).slice(0, 3),
          })
          setStep('pharmacist')
        }}
      />
    )
  }

  if (step === 'result') {
    return (
      <DrugResult
        ingredients={confirmed.ingredients}
        allergies={form.allergies}
        taking={taking}
        onBack={() => setStep('confirm')}
        onNext={(found) => {
          setDrugs(found)
          setSymptomResult(null)
          // 약사에게 보여 줄 때 내 약 기록에 남김 (내 정보에서 다시 볼 수 있게)
          addRecord({
            type: 'search',
            title: shortName(confirmed.reading.product),
            detail: confirmed.ingredients.map((item) => withDose(item.ko ?? item.en, item.mg)).join(', '),
            koreanDrugs: found.slice(0, 3).map((drug) => shortName(drug.name)),
          })
          setStep('pharmacist')
        }}
        onSymptom={() => setStep('symptom')}
        onGuide={(drug) => openGuide({ itemSeq: drug.itemSeq, name: drug.name }, 'result')}
      />
    )
  }

  if (step === 'confirm') {
    return (
      <IngredientConfirm
        form={form}
        saved={confirmed}
        onBack={() => setStep('input')}
        onNext={(result) => {
          setConfirmed(result)
          setStep('result')
        }}
      />
    )
  }

  // 첫 화면에서 새로 찾으면 전에 확인한 내용은 지움
  return (
    <DrugInput
      form={form}
      setForm={setForm}
      onSearch={() => {
        setConfirmed(null)
        setStep('confirm')
      }}
      onGuide={() => openGuide(null, 'input')}
    />
  )
}

export default FindDrug
