import { useState } from 'react'
import Home from './Home.jsx'
import Confirm from './Confirm.jsx'

// '약 찾기' 메뉴 안의 단계들을 관리함
// input(① 첫 화면) → confirm(② 성분 확인) → 다음에 result(③ 결과) 추가 예정
function FindDrug() {
  const [step, setStep] = useState('input')
  // 첫 화면에서 입력한 내용. 뒤로 돌아와도 남아 있게 여기서 기억함
  const [form, setForm] = useState({
    photo: null,
    photoUrl: '',
    drugName: '',
    allergies: [],
  })

  if (step === 'confirm') {
    return (
      <Confirm
        form={form}
        onBack={() => setStep('input')}
        onNext={() => alert('다음 단계에서 ③ 결과 화면을 만들어요.')}
      />
    )
  }

  return <Home form={form} setForm={setForm} onSearch={() => setStep('confirm')} />
}

export default FindDrug
