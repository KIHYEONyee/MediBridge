import { useEffect, useState } from 'react'
import { ChevronLeft, TriangleAlert, Plus, X } from 'lucide-react'
import { readDrug } from './findApi.js'
import { useLang } from '../i18n.jsx'
import { countryName } from './format.js'
import './IngredientConfirm.css'

// ② 성분 확인: AI가 읽은 성분이 맞는지 사용자가 확인하고, 틀리면 고침
// saved: ③에서 뒤로 왔을 때 전에 확인한 내용 ({ reading, ingredients }). 처음이면 null
function IngredientConfirm({ form, saved, onBack, onNext }) {
  // reading: 읽은 결과. null이면 아직 읽는 중
  const [reading, setReading] = useState(saved ? saved.reading : null)
  const [ingredients, setIngredients] = useState(saved ? saved.ingredients : [])
  const [editing, setEditing] = useState(false)
  const { t, lang } = useLang()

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
        <button className="back-button" onClick={onBack} aria-label={t('common.back')}>
          <ChevronLeft size={24} />
        </button>
      </header>

      {/* 읽는 중 */}
      {reading === null && (
        <div className="reading" aria-live="polite">
          {form.photoUrl && <img className="source-thumb" src={form.photoUrl} alt="" />}
          <h1 className="page-title">{t('confirm.reading')}</h1>
          <p className="page-desc">
            {t('confirm.readingDesc')}
            {form.photo && t('confirm.firstTime')}
          </p>
          <div className="skeleton" />
          <div className="skeleton short" />
        </div>
      )}

      {reading !== null && (
        <>
          <div className="source">
            {form.photoUrl && <img className="source-thumb" src={form.photoUrl} alt={t('input.photoAlt')} />}
            <div>
              <p className="source-name">{reading.product}</p>
              {reading.country && <p className="source-country">{t('confirm.boughtIn', { country: countryName(reading.country, lang) })}</p>}
            </div>
          </div>

          <h1 className="page-title">
            {reading.confidence === 'none' ? t('confirm.notFound') : t('confirm.isRight')}
          </h1>
          <p className="page-desc">
            {reading.confidence === 'none'
              ? t('confirm.notFoundDesc')
              : t('confirm.checkDesc')}
          </p>

          {reading.confidence === 'low' && (
            <p className="notice">
              <TriangleAlert size={18} />
              {t('confirm.lowDose')}
            </p>
          )}

          {/* 사진에서 읽은 글자: 성분을 고칠 때 참고 */}
          {reading.text !== undefined && (
            <details className="ocr-text">
              <summary>{t('confirm.ocrShow')}</summary>
              <pre>{reading.text.trim() || t('confirm.ocrEmpty')}</pre>
            </details>
          )}

          {/* 성분 목록 */}
          <ul className="ingredient-list">
            {ingredients.map((item, index) =>
              editing ? (
                <li key={index} className="ingredient editing">
                  <input
                    className="edit-name"
                    placeholder={t('confirm.namePlaceholder')}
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
                    aria-label={t('confirm.removeIngredient')}
                  >
                    <X size={18} />
                  </button>
                </li>
              ) : (
                <li key={index} className="ingredient">
                  <div>
                    {/* 한국어로 볼 때는 한국어 이름을 크게, 다른 언어면 영어 이름을 크게 */}
                    <p className="ingredient-en">{lang === 'ko' && item.ko ? item.ko : item.en}</p>
                    <p className="ingredient-ko">{lang === 'ko' && item.ko ? item.en : (item.ko ?? t('confirm.koLater'))}</p>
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
                {t('confirm.addIngredient')}
              </button>
              {ingredients.length > 0 && (
                <button className="text-button strong" onClick={() => setEditing(false)}>
                  {t('confirm.done')}
                </button>
              )}
            </div>
          ) : (
            <button className="text-button" onClick={() => setEditing(true)}>
              {t('confirm.edit')}
            </button>
          )}

          <button className="primary-button" onClick={() => onNext({ reading, ingredients: filled })} disabled={!canNext}>
            {t('confirm.next')}
          </button>
        </>
      )}
    </div>
  )
}

export default IngredientConfirm
