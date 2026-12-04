import { useState } from 'react'
import DrugInput from './DrugInput.jsx'
import IngredientConfirm from './IngredientConfirm.jsx'
import DrugResult from './DrugResult.jsx'

// '약 찾기' 메뉴 안의 단계들을 관리함
// input(① 첫 화면) → confirm(② 성분 확인) → result(③ 결과) → 다음에 ④ 약사용 화면 추가 예정
function FindDrug() {
  const [step, setStep] = useState('input')
  // 첫 화면에서 입력한 내용. 뒤로 돌아와도 남아 있게 여기서 기억함
  const [form, setForm] = useState({
    photo: null,
    photoUrl: '',
    drugName: '',
    allergies: [],
  })
  // ② 에서 사용자가 맞다고 확인한 성분
  const [ingredients, setIngredients] = useState([])

  if (step === 'result') {
    return (
      <DrugResult
        ingredients={ingredients}
        allergies={form.allergies}
        onBack={() => setStep('confirm')}
        onNext={() => alert('다음 단계에서 ④ 약사용 화면을 만들어요.')}
      />
    )
  }

  if (step === 'confirm') {
    return (
      <IngredientConfirm
        form={form}
        onBack={() => setStep('input')}
        onNext={(confirmed) => {
          setIngredients(confirmed)
          setStep('result')
        }}
      />
    )
  }

  return <DrugInput form={form} setForm={setForm} onSearch={() => setStep('confirm')} />
}

export default FindDrug
