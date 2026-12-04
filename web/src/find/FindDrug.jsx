import { useState } from 'react'
import DrugInput from './DrugInput.jsx'
import IngredientConfirm from './IngredientConfirm.jsx'
import DrugResult from './DrugResult.jsx'
import PharmacistView from './PharmacistView.jsx'
import { loadHealth } from '../health/healthStore.js'

// '약 찾기' 메뉴 안의 단계들을 관리함
// input(① 첫 화면) → confirm(② 성분 확인) → result(③ 결과) → pharmacist(④ 약사용 화면)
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
  // ② 에서 확인한 내용 ({ reading, ingredients }). 아직 확인 전이면 null
  const [confirmed, setConfirmed] = useState(null)
  // ③ 에서 찾은 한국 약 후보
  const [drugs, setDrugs] = useState([])

  if (step === 'pharmacist') {
    return (
      <PharmacistView
        reading={confirmed.reading}
        ingredients={confirmed.ingredients}
        allergies={form.allergies}
        drugs={drugs}
        onBack={() => setStep('result')}
      />
    )
  }

  if (step === 'result') {
    return (
      <DrugResult
        ingredients={confirmed.ingredients}
        allergies={form.allergies}
        onBack={() => setStep('confirm')}
        onNext={(found) => {
          setDrugs(found)
          setStep('pharmacist')
        }}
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
    />
  )
}

export default FindDrug
