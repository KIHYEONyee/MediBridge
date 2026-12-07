import { Camera, ChevronRight, Image } from 'lucide-react'
import { useLang, LanguagePicker } from '../i18n.jsx'
import './DrugInput.css'

// form: 입력한 내용 (사진, 약 이름). FindDrug가 기억하고 있음
// 알레르기는 이 화면에서 받지 않고, 내 정보에 저장한 것을 찾을 때 자동으로 씀
// onGuide: 이미 산 한국 약의 설명(⑦)으로
function DrugInput({ form, setForm, onSearch, onGuide }) {
  const { photo, photoUrl, drugName } = form
  const { t } = useLang()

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

  // 버튼 문구: 무엇으로 찾는지 알려 줌 (사진도 이름도 없으면 버튼을 숨김)
  const searchLabel = photo ? t('input.ctaPhoto') : t('input.ctaName', { name: drugName.trim() })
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

      {/* 이미 찍어 둔 사진: capture 가 없어서 휴대폰에서 앨범(갤러리)이 열림 */}
      {!photoUrl && (
        <label className="gallery-button">
          <Image size={18} strokeWidth={1.8} />
          {t('input.gallery')}
          <input type="file" accept="image/*" onChange={handlePhoto} hidden />
        </label>
      )}

      {/* 이름으로 찾기: 밑줄만 있는 입력창 */}
      {/* 약 이름: 사진 다음으로 중요한 입력이라 크게 */}
      <div className="name-field home-name">
        <label htmlFor="drug-name">{t('input.nameLabel')}</label>
        <input
          id="drug-name"
          type="text"
          placeholder="Panadol, Tylenol, 布洛芬 …"
          value={drugName}
          onChange={(event) => update('drugName', event.target.value)}
        />
      </div>

      {canSearch && (
        <button className="primary-button" onClick={onSearch}>
          {searchLabel}
        </button>
      )}

      {/* 약을 이미 샀다면: 한국 약의 먹는 법 보기 */}
      <button className="guide-entry" onClick={onGuide}>
        <span className="guide-entry-question">{t('input.guideQuestion')}</span>
        <span className="guide-entry-action">
          {t('input.guideAction')}
          <ChevronRight size={18} />
        </span>
      </button>
    </div>
  )
}

export default DrugInput
