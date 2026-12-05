import { useEffect, useState } from 'react'
import { ChevronLeft, TriangleAlert, Plus, X } from 'lucide-react'
import { readDrug } from './findApi.js'
import './IngredientConfirm.css'

// ② 성분 확인: AI가 읽은 성분이 맞는지 사용자가 확인하고, 틀리면 고침
// saved: ③에서 뒤로 왔을 때 전에 확인한 내용 ({ reading, ingredients }). 처음이면 null
function IngredientConfirm({ form, saved, onBack, onNext }) {
  // reading: 읽은 결과. null이면 아직 읽는 중
  const [reading, setReading] = useState(saved ? saved.reading : null)
  const [ingredients, setIngredients] = useState(saved ? saved.ingredients : [])
  const [editing, setEditing] = useState(false)

  // 화면이 처음 열릴 때 한 번 성분을 읽어 옴 (전에 확인한 내용이 있으면 다시 읽지 않음)
  useEffect(() => {
    if (saved) return
    let cancelled = false
    readDrug(form).then((result) => {
      // 읽는 도중에 뒤로 가 버렸으면 결과를 버림
      if (cancelled) return
      setReading(result)
      setIngredients(result.ingredients)
      if (result.ingredients.length === 0) setEditing(true)
    })
    return () => {
      cancelled = true
    }
  }, [form, saved])

  // 성분 하나의 값 바꾸기. 예: changeIngredient(0, 'mg', 500)
  function changeIngredient(index, key, value) {
    setIngredients(
      ingredients.map((item, i) => (i === index ? { ...item, [key]: value, ko: null } : item)),
    )
  }

  function addIngredient() {
    setIngredients([...ingredients, { en: '', ko: null, mg: '' }])
  }

  function removeIngredient(index) {
    setIngredients(ingredients.filter((_, i) => i !== index))
  }

  const filled = ingredients.filter((item) => item.en.trim() !== '')
  const canNext = filled.length > 0

  return (
    <div className="confirm">
      <header className="sub-top">
        <button className="back-button" onClick={onBack} aria-label="뒤로">
          <ChevronLeft size={24} />
        </button>
      </header>

      {/* 읽는 중 */}
      {reading === null && (
        <div className="reading" aria-live="polite">
          {form.photoUrl && <img className="source-thumb" src={form.photoUrl} alt="" />}
          <h1 className="page-title">성분을 읽고 있어요</h1>
          <p className="page-desc">
            약 상자에 적힌 글자를 확인하는 중이에요.
            {form.photo && ' 처음 한 번은 글자 인식 도구를 내려받느라 조금 더 걸려요.'}
          </p>
          <div className="skeleton" />
          <div className="skeleton short" />
        </div>
      )}

      {reading !== null && (
        <>
          <div className="source">
            {form.photoUrl && <img className="source-thumb" src={form.photoUrl} alt="찍은 약 상자" />}
            <div>
              <p className="source-name">{reading.product}</p>
              {reading.country && <p className="source-country">{reading.country}에서 산 약</p>}
            </div>
          </div>

          <h1 className="page-title">
            {reading.confidence === 'none' ? '성분을 찾지 못했어요' : '이 성분이 맞나요?'}
          </h1>
          <p className="page-desc">
            {reading.confidence === 'none'
              ? '약 상자에 적힌 성분과 함량을 직접 적어 주세요.'
              : '약 상자의 성분표와 같은지 한 번만 봐 주세요.'}
          </p>

          {reading.confidence === 'low' && (
            <p className="notice">
              <TriangleAlert size={18} />
              함량을 읽지 못한 성분이 있어요. 상자를 보고 확인해 주세요.
            </p>
          )}

          {/* 사진에서 읽은 글자: 성분을 고칠 때 참고 */}
          {reading.text !== undefined && (
            <details className="ocr-text">
              <summary>사진에서 읽은 글자 보기</summary>
              <pre>{reading.text.trim() || '읽은 글자가 없어요. 밝은 곳에서 성분표가 잘 보이게 다시 찍어 보세요.'}</pre>
            </details>
          )}

          {/* 성분 목록 */}
          <ul className="ingredient-list">
            {ingredients.map((item, index) =>
              editing ? (
                <li key={index} className="ingredient editing">
                  <input
                    className="edit-name"
                    placeholder="성분 이름 (영어)"
                    value={item.en}
                    onChange={(event) => changeIngredient(index, 'en', event.target.value)}
                  />
                  <input
                    className="edit-mg"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    value={item.mg}
                    onChange={(event) => changeIngredient(index, 'mg', event.target.value)}
                  />
                  <span className="unit">mg</span>
                  <button
                    className="remove"
                    onClick={() => removeIngredient(index)}
                    aria-label="이 성분 지우기"
                  >
                    <X size={18} />
                  </button>
                </li>
              ) : (
                <li key={index} className="ingredient">
                  <div>
                    <p className="ingredient-en">{item.en}</p>
                    <p className="ingredient-ko">{item.ko ?? '한국어 이름은 검색할 때 찾아요'}</p>
                  </div>
                  <p className="ingredient-mg">
                    {item.mg || '-'}
                    <span> mg</span>
                  </p>
                </li>
              ),
            )}
          </ul>

          {editing ? (
            <div className="edit-actions">
              <button className="text-button" onClick={addIngredient}>
                <Plus size={16} />
                성분 추가
              </button>
              {ingredients.length > 0 && (
                <button className="text-button strong" onClick={() => setEditing(false)}>
                  다 고쳤어요
                </button>
              )}
            </div>
          ) : (
            <button className="text-button" onClick={() => setEditing(true)}>
              다른 곳이 있어요, 고칠게요
            </button>
          )}

          <button className="primary-button" onClick={() => onNext({ reading, ingredients: filled })} disabled={!canNext}>
            맞아요, 한국 약 찾기
          </button>
        </>
      )}
    </div>
  )
}

export default IngredientConfirm
