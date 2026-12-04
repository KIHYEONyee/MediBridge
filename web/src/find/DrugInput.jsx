import { useState } from 'react'
import { Camera, Plus, X } from 'lucide-react'
import './DrugInput.css'

// form: 입력한 내용 (사진, 약 이름, 알레르기). FindDrug가 기억하고 있음
function DrugInput({ form, setForm, onSearch }) {
  const { photo, photoUrl, drugName, allergies } = form
  // 지금 입력 중인 알레르기 (이 화면에서만 씀)
  const [allergyInput, setAllergyInput] = useState('')
  const [addingAllergy, setAddingAllergy] = useState(false)

  // form 안의 값 하나만 바꿈. 예: update('drugName', 'Panadol')
  function update(key, value) {
    setForm({ ...form, [key]: value })
  }

  // 사진을 찍거나 고르면 실행됨
  function handlePhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    setForm({ ...form, photo: file, photoUrl: URL.createObjectURL(file) })
  }

  function removePhoto() {
    setForm({ ...form, photo: null, photoUrl: '' })
  }

  function addAllergy(event) {
    event.preventDefault()
    const name = allergyInput.trim()
    if (name && !allergies.includes(name)) {
      update('allergies', [...allergies, name])
    }
    setAllergyInput('')
    setAddingAllergy(false)
  }

  function removeAllergy(name) {
    update(
      'allergies',
      allergies.filter((item) => item !== name),
    )
  }

  // 버튼 문구: 무엇으로 찾는지 알려 줌
  let searchLabel = '사진을 찍거나 이름을 적어 주세요'
  if (photo) searchLabel = '이 사진으로 찾기'
  else if (drugName.trim()) searchLabel = `'${drugName.trim()}' 찾기`
  const canSearch = photo !== null || drugName.trim() !== ''

  return (
    <div className="home">
      <header className="home-top">
        <span className="wordmark">MediBridge</span>
        <button className="lang-button">EN</button>
      </header>

      <h1 className="page-title home-title">
        고향에서 먹던 약,
        <br />
        한국에선 뭘까요?
      </h1>
      <p className="page-desc">약 상자를 찍으면 성분으로 같은 한국 약을 찾아 드려요.</p>

      {/* 사진 영역: 네 모서리 표시가 약 상자를 맞추는 틀 */}
      {photoUrl ? (
        <div className="viewfinder has-photo">
          <img src={photoUrl} alt="찍은 약 상자" />
          <button className="retake" onClick={removePhoto}>
            다시 찍기
          </button>
        </div>
      ) : (
        <label className="viewfinder">
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
          <span className="viewfinder-text">
            <Camera size={28} strokeWidth={1.8} />
            <strong>약 상자 찍기</strong>
            <small>성분이 적힌 면이 보이게 찍어 주세요</small>
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhoto}
            hidden
          />
        </label>
      )}

      {/* 이름으로 찾기: 밑줄만 있는 입력창 */}
      <div className="name-field">
        <label htmlFor="drug-name">사진이 없다면, 약 이름으로</label>
        <input
          id="drug-name"
          type="text"
          placeholder="Panadol, Tylenol, 布洛芬 …"
          value={drugName}
          onChange={(event) => update('drugName', event.target.value)}
        />
      </div>

      {/* 알레르기: 카드 없이 한 줄 */}
      <div className="allergy-row">
        <span className="allergy-label">알레르기</span>
        <div className="allergy-list">
          {allergies.length === 0 && !addingAllergy && (
            <span className="allergy-none">없음</span>
          )}
          {allergies.map((name) => (
            <span key={name} className="allergy-tag">
              {name}
              <button aria-label={`${name} 지우기`} onClick={() => removeAllergy(name)}>
                <X size={14} />
              </button>
            </span>
          ))}
          {addingAllergy ? (
            <form onSubmit={addAllergy}>
              <input
                className="allergy-input"
                autoFocus
                placeholder="예: Aspirin"
                value={allergyInput}
                onChange={(event) => setAllergyInput(event.target.value)}
                onBlur={addAllergy}
              />
            </form>
          ) : (
            <button className="allergy-add" onClick={() => setAddingAllergy(true)}>
              <Plus size={16} />
              추가
            </button>
          )}
        </div>
      </div>

      <button className="primary-button" onClick={onSearch} disabled={!canSearch}>
        {searchLabel}
      </button>
    </div>
  )
}

export default DrugInput
