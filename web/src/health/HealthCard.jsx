import { useState } from 'react'
import { Plus, X, Lock } from 'lucide-react'
import { loadHealth, saveHealth, clearHealth, EMPTY_HEALTH } from './healthStore.js'
import './HealthCard.css'

// 알레르기·지병·먹는 약 한 묶음 (이 화면에서만 씀)
function TagField({ title, hint, items, placeholder, danger, onChange }) {
  const [input, setInput] = useState('')
  const [adding, setAdding] = useState(false)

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
              aria-label={`${name} 지우기`}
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
            {items.length === 0 ? '추가' : '더 추가'}
          </button>
        )}
      </div>
    </section>
  )
}

const BODY_FIELDS = [
  { key: 'age', label: '나이', unit: '세' },
  { key: 'height', label: '키', unit: 'cm' },
  { key: 'weight', label: '몸무게', unit: 'kg' },
]

const PREGNANCY_OPTIONS = [
  { value: '', label: '해당 없음' },
  { value: 'pregnant', label: '임신 중' },
  { value: 'breastfeeding', label: '수유 중' },
]

// ⑥ 내 정보: 한 번 적어 두면 약 찾기와 약사용 화면에 자동으로 들어감
function HealthCard() {
  // 처음 열 때 휴대폰에 저장된 내용을 꺼내 옴
  const [health, setHealth] = useState(loadHealth)

  // 바꿀 때마다 바로 저장 (저장 버튼 없음)
  function update(key, value) {
    const next = { ...health, [key]: value }
    setHealth(next)
    saveHealth(next)
  }

  function clearAll() {
    if (!window.confirm('내 정보를 모두 지울까요?')) return
    clearHealth()
    setHealth(EMPTY_HEALTH)
  }

  return (
    <div className="health">
      <h1 className="page-title">내 정보</h1>
      <p className="page-desc">한 번 적어 두면 약을 찾을 때와 약사에게 보여 줄 때 자동으로 들어가요.</p>
      <p className="privacy">
        <Lock size={14} />이 휴대폰에만 저장되고, 서버로 보내지 않아요.
      </p>

      {/* 나이·키·몸무게: 어린이나 몸무게에 따라 약 양이 달라질 수 있어서 */}
      <section className="tag-field">
        <h2>나이·키·몸무게</h2>
        <p className="tag-hint">약사가 먹을 양을 정할 때 참고해요</p>
        <div className="body-fields">
          {BODY_FIELDS.map((field) => (
            <label key={field.key} className="body-field">
              <span>{field.label}</span>
              <span className="body-input">
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="-"
                  value={health[field.key]}
                  onChange={(event) => update(field.key, event.target.value)}
                />
                {field.unit}
              </span>
            </label>
          ))}
        </div>
      </section>

      <TagField
        title="알레르기"
        hint="이 성분이 든 약은 결과에서 빼요"
        items={health.allergies}
        placeholder="예: Aspirin"
        danger
        onChange={(items) => update('allergies', items)}
      />
      <TagField
        title="지병"
        hint="약사에게 함께 보여 드려요"
        items={health.conditions}
        placeholder="예: 천식, 고혈압"
        onChange={(items) => update('conditions', items)}
      />
      <TagField
        title="지금 먹고 있는 약"
        hint="새 약과 같이 먹어도 되는지 약사가 볼 수 있어요"
        items={health.medicines}
        placeholder="예: Metformin"
        onChange={(items) => update('medicines', items)}
      />

      <section className="tag-field">
        <h2>임신·수유</h2>
        <div className="segment" role="radiogroup" aria-label="임신·수유">
          {PREGNANCY_OPTIONS.map((option) => (
            <button
              key={option.value}
              role="radio"
              aria-checked={health.pregnancy === option.value}
              className={health.pregnancy === option.value ? 'chosen' : ''}
              onClick={() => update('pregnancy', option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <button className="clear-all" onClick={clearAll}>
        내 정보 모두 지우기
      </button>
    </div>
  )
}

export default HealthCard
