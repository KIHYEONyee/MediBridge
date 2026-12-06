import { useState } from 'react'
import { Camera, Plus, X } from 'lucide-react'
import { useLang, LanguagePicker } from '../i18n.jsx'
import { loadHealth, saveHealth } from '../health/healthStore.js'
import './DrugInput.css'

// form: 입력한 내용 (사진, 약 이름, 알레르기). FindDrug가 기억하고 있음
// onGuide: 이미 산 한국 약의 설명(⑦)으로
function DrugInput({ form, setForm, onSearch, onGuide }) {
  const { photo, photoUrl, drugName, allergies } = form
  const { t } = useLang()
  // 지금 입력 중인 알레르기 (이 화면에서만 씀)
  const [allergyInput, setAllergyInput] = useState('')
  const [addingAllergy, setAddingAllergy] = useState(false)

  // form 안의 값 하나만 바꿈. 예: update('drugName', 'Panadol')
  function update(key, value) {
    setForm({ ...form, [key]: value })
  }

  // 알레르기는 내 정보에도 같이 저장 (다음에 또 적지 않게)
  function updateAllergies(list) {
    update('allergies', list)
    saveHealth({ ...loadHealth(), allergies: list })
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
      updateAllergies([...allergies, name])
    }
    setAllergyInput('')
    setAddingAllergy(false)
  }

  function removeAllergy(name) {
    updateAllergies(allergies.filter((item) => item !== name))
  }

  // 버튼 문구: 무엇으로 찾는지 알려 줌
  let searchLabel = t('input.ctaEmpty')
  if (photo) searchLabel = t('input.ctaPhoto')
  else if (drugName.trim()) searchLabel = t('input.ctaName', { name: drugName.trim() })
  const canSearch = photo !== null || drugName.trim() !== ''

  return (
    <div className="home">
      <header className="home-top">
        <span className="wordmark">MediBridge</span>
        <LanguagePicker />
      </header>

      <h1 className="page-title home-title">
        {t('input.title1')}
        <br />
        {t('input.title2')}
      </h1>
      <p className="page-desc">{t('input.desc')}</p>

      {/* 사진 영역: 네 모서리 표시가 약 상자를 맞추는 틀 */}
      {photoUrl ? (
        <div className="viewfinder has-photo">
          <img src={photoUrl} alt={t('input.photoAlt')} />
          <button className="retake" onClick={removePhoto}>
            {t('input.retake')}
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
            <strong>{t('input.shoot')}</strong>
            <small>{t('input.shootHint')}</small>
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
        <label htmlFor="drug-name">{t('input.nameLabel')}</label>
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
        <span className="allergy-label">{t('input.allergy')}</span>
        <div className="allergy-list">
          {allergies.length === 0 && !addingAllergy && (
            <span className="allergy-none">{t('common.none')}</span>
          )}
          {allergies.map((name) => (
            <span key={name} className="allergy-tag">
              {name}
              <button aria-label={t('common.remove', { name })} onClick={() => removeAllergy(name)}>
                <X size={14} />
              </button>
            </span>
          ))}
          {addingAllergy ? (
            <form onSubmit={addAllergy}>
              <input
                className="allergy-input"
                autoFocus
                placeholder={t('input.allergyPlaceholder')}
                value={allergyInput}
                onChange={(event) => setAllergyInput(event.target.value)}
                onBlur={addAllergy}
              />
            </form>
          ) : (
            <button className="allergy-add" onClick={() => setAddingAllergy(true)}>
              <Plus size={16} />
              {t('common.add')}
            </button>
          )}
        </div>
      </div>

      <button className="primary-button" onClick={onSearch} disabled={!canSearch}>
        {searchLabel}
      </button>

      {/* 약을 이미 샀다면: 한국 약의 먹는 법 보기 */}
      <button className="text-link guide-entry" onClick={onGuide}>
        {t('input.guideEntry')}
      </button>
    </div>
  )
}

export default DrugInput
