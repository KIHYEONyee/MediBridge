import { useState } from 'react'
import './Home.css'

function Home() {
  // 찍은 사진 (파일)과 화면에 보여 줄 미리 보기 주소
  const [photo, setPhoto] = useState(null)
  const [photoUrl, setPhotoUrl] = useState('')
  // 직접 입력한 약 이름과 알레르기
  const [drugName, setDrugName] = useState('')
  const [allergy, setAllergy] = useState('')

  // 사진을 찍거나 고르면 실행됨
  function handlePhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    setPhoto(file)
    setPhotoUrl(URL.createObjectURL(file))
  }

  function removePhoto() {
    setPhoto(null)
    setPhotoUrl('')
  }

  // 사진이나 약 이름 중 하나는 있어야 다음으로 갈 수 있음
  const canSearch = photo !== null || drugName.trim() !== ''

  function handleSearch() {
    // 다음 단계에서 ② 성분 확인 화면으로 연결할 예정
    alert('다음 단계에서 ② 성분 확인 화면을 만들어요.')
  }

  return (
    <div className="home">
      <h1>MediBridge</h1>
      <p className="home-intro">
        고향에서 먹던 약을 찍으면, 같은 성분의 한국 약을 찾아 드려요.
      </p>

      {/* 1. 사진 찍기 */}
      <section className="home-section">
        <h2>약 상자 사진</h2>
        {photoUrl ? (
          <div className="photo-preview">
            <img src={photoUrl} alt="찍은 약 상자" />
            <button className="text-button" onClick={removePhoto}>
              다시 찍기
            </button>
          </div>
        ) : (
          // label을 누르면 안에 숨겨 둔 input이 눌려서 카메라가 열림
          <label className="photo-button">
            사진 찍기
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhoto}
              hidden
            />
          </label>
        )}
      </section>

      <p className="divider">또는</p>

      {/* 2. 약 이름 입력 */}
      <section className="home-section">
        <h2>약 이름</h2>
        <input
          className="text-input"
          type="text"
          placeholder="예: Panadol, Tylenol"
          value={drugName}
          onChange={(event) => setDrugName(event.target.value)}
        />
      </section>

      {/* 3. 알레르기 (선택) */}
      <section className="home-section">
        <h2>
          알레르기 <span className="optional">(선택)</span>
        </h2>
        <input
          className="text-input"
          type="text"
          placeholder="예: Ibuprofen, Aspirin"
          value={allergy}
          onChange={(event) => setAllergy(event.target.value)}
        />
      </section>

      <button
        className="search-button"
        onClick={handleSearch}
        disabled={!canSearch}
      >
        한국 약 찾기
      </button>
    </div>
  )
}

export default Home
