import { useState } from 'react'
import { Plus, X, Lock } from 'lucide-react'
import { loadHealth, saveHealth, clearHealth, EMPTY_HEALTH } from './healthStore.js'
import { loadHistory, removeRecord, clearHistory } from './historyStore.js'
import { useLang, LanguagePicker } from '../i18n.jsx'
import './HealthCard.css'

// 알레르기·지병·먹는 약 한 묶음 (이 화면에서만 씀)
function TagField({ title, hint, items, placeholder, danger, onChange }) {
  const [input, setInput] = useState('')
  const [adding, setAdding] = useState(false)
  const { t } = useLang()

  function add(event) {
    event.preventDefault()
    const name = input.trim()
    if (name && !items.includes(name)) onChange([...items, name])
    setInput('')
    setAdding(false)
  }

  return (
    <section className="tag-field">
      <h2>{title}</h2>
      <p className="tag-hint">{hint}</p>
      <div className="tag-list">
        {items.map((name) => (
          <span key={name} className={danger ? 'tag danger' : 'tag'}>
            {name}
            <button
              aria-label={t('common.remove', { name })}
              onClick={() => onChange(items.filter((item) => item !== name))}
            >
              <X size={14} />
            </button>
          </span>
        ))}
        {adding ? (
          <form onSubmit={add}>
            <input
              className="tag-input"
              autoFocus
              placeholder={placeholder}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onBlur={add}
            />
          </form>
        ) : (
          <button className="tag-add" onClick={() => setAdding(true)}>
            <Plus size={16} />
            {items.length === 0 ? t('common.add') : t('common.addMore')}
          </button>
        )}
      </div>
    </section>
  )
}

// label, unit: messages.js 의 문구 이름 (unit 이 'cm' 처럼 그대로면 번역하지 않음)
const BODY_FIELDS = [
  { key: 'age', label: 'health.age', unit: 'health.ageUnit' },
  { key: 'height', label: 'health.height', unit: 'cm' },
  { key: 'weight', label: 'health.weight', unit: 'kg' },
]

const PREGNANCY_OPTIONS = [
  { value: '', label: 'health.pregnancyNone' },
  { value: 'pregnant', label: 'health.pregnant' },
  { value: 'breastfeeding', label: 'health.breastfeeding' },
]

// ⑥ 내 정보: 한 번 적어 두면 약 찾기와 약사용 화면에 자동으로 들어감
function HealthCard() {
  // 처음 열 때 휴대폰에 저장된 내용을 꺼내 옴
  const [health, setHealth] = useState(loadHealth)
  const [history, setHistory] = useState(loadHistory)
  const { t, lang } = useLang()

  function deleteRecord(id) {
    removeRecord(id)
    setHistory(loadHistory())
  }

  function clearAllHistory() {
    if (!window.confirm(t('history.clearConfirm'))) return
    clearHistory()
    setHistory([])
  }

  // 예: 12월 7일 / Dec 7
  const formatDate = (iso) => new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric' }).format(new Date(iso))

  // 바꿀 때마다 바로 저장 (저장 버튼 없음)
  function update(key, value) {
    const next = { ...health, [key]: value }
    setHealth(next)
    saveHealth(next)
  }

  function clearAll() {
    if (!window.confirm(t('health.clearConfirm'))) return
    clearHealth()
    setHealth(EMPTY_HEALTH)
  }

  return (
    <div className="health">
      <div className="health-top">
        <h1 className="page-title">{t('health.title')}</h1>
        <LanguagePicker />
      </div>
      <p className="page-desc">{t('health.desc')}</p>
      <p className="privacy">
        <Lock size={14} />
        {t('health.privacy')}
      </p>

      {/* 나이·키·몸무게: 어린이나 몸무게에 따라 약 양이 달라질 수 있어서 */}
      <section className="tag-field">
        <h2>{t('health.body')}</h2>
        <p className="tag-hint">{t('health.bodyHint')}</p>
        <div className="body-fields">
          {BODY_FIELDS.map((field) => (
            <label key={field.key} className="body-field">
              <span>{t(field.label)}</span>
              <span className="body-input">
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="-"
                  value={health[field.key]}
                  onChange={(event) => update(field.key, event.target.value)}
                />
                {field.unit.includes('.') ? t(field.unit) : field.unit}
              </span>
            </label>
          ))}
        </div>
      </section>

      <TagField
        title={t('input.allergy')}
        hint={t('health.allergyHint')}
        items={health.allergies}
        placeholder={t('input.allergyPlaceholder')}
        danger
        onChange={(items) => update('allergies', items)}
      />
      <TagField
        title={t('health.conditions')}
        hint={t('health.conditionsHint')}
        items={health.conditions}
        placeholder={t('health.conditionsPlaceholder')}
        onChange={(items) => update('conditions', items)}
      />
      <TagField
        title={t('health.medicines')}
        hint={t('health.medicinesHint')}
        items={health.medicines}
        placeholder={t('health.medicinesPlaceholder')}
        onChange={(items) => update('medicines', items)}
      />

      <section className="tag-field">
        <h2>{t('health.pregnancy')}</h2>
        <div className="segment" role="radiogroup" aria-label={t('health.pregnancy')}>
          {PREGNANCY_OPTIONS.map((option) => (
            <button
              key={option.value}
              role="radio"
              aria-checked={health.pregnancy === option.value}
              className={health.pregnancy === option.value ? 'chosen' : ''}
              onClick={() => update('pregnancy', option.value)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
      </section>

      {/* 내 약 기록: 찾아본 약, 먹는 법을 본 약 */}
      <section className="tag-field history">
        <h2>{t('history.title')}</h2>
        <p className="tag-hint">{t('history.hint')}</p>
        {history.length === 0 ? (
          <p className="history-empty">{t('history.empty')}</p>
        ) : (
          <ul className="history-list">
            {history.map((record) => (
              <li key={record.id}>
                <div className="history-main">
                  <p className="history-meta">
                    {formatDate(record.date)} · {record.type === 'guide' ? t('history.guide') : t('history.search')}
                  </p>
                  <p className="history-title">{record.title}</p>
                  {record.detail && <p className="history-detail">{record.detail}</p>}
                  {record.koreanDrugs?.length > 0 && (
                    <p className="history-detail">{t('history.korean', { list: record.koreanDrugs.join(', ') })}</p>
                  )}
                </div>
                <button
                  className="history-remove"
                  aria-label={t('history.remove')}
                  onClick={() => deleteRecord(record.id)}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {history.length > 0 && (
          <button className="clear-all history-clear" onClick={clearAllHistory}>
            {t('history.clear')}
          </button>
        )}
      </section>

      <button className="clear-all" onClick={clearAll}>
        {t('health.clear')}
      </button>
    </div>
  )
}

export default HealthCard
