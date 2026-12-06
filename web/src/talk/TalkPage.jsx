import { useState } from 'react'
import { ChevronLeft, Phone, Send } from 'lucide-react'
import data from './talk.json'
import { post } from '../api.js'
import { loadHealth } from '../health/healthStore.js'
import { useLang, LanguagePicker } from '../i18n.jsx'
import './TalkPage.css'

// 약국에서 말하기: 증상 고르기 → 언제부터·얼마나 → 약사에게 보여 주기 + 약사와 주고받기
// 약은 앱이 고르지 않음. 약사에게 상황을 전하고, 약사의 말을 사용자 언어로 보여 주는 것까지
function TalkPage() {
  const { t, lang } = useLang()
  // step: symptoms(증상) → detail(언제부터·얼마나) → talk(약사와 대화)
  const [step, setStep] = useState('symptoms')
  const [chosen, setChosen] = useState([])
  const [since, setSince] = useState(null)
  const [severity, setSeverity] = useState(null)
  // 주고받은 말: { from: 'ph' | 'me', ko, mine(사용자 언어), machine(자동 번역인지) }
  const [messages, setMessages] = useState([])
  // 아래 답하기 칸: 'ph' 약사가 답하기, 'me' 내가 말하기
  const [speaker, setSpeaker] = useState('ph')
  const [typed, setTyped] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [health] = useState(loadHealth)

  // 사용자 언어로 된 글 (한국어 화면이면 한국어)
  const mine = (item) => item[lang] ?? item.en

  const chosenSymptoms = data.symptoms.filter((s) => chosen.includes(s.id))
  const emergency = chosenSymptoms.some((s) => s.emergency)

  function toggle(id) {
    setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])
  }

  function restart() {
    setStep('symptoms')
    setChosen([])
    setSince(null)
    setSeverity(null)
    setMessages([])
    setTyped('')
  }

  // 버튼으로 고른 말: 미리 번역해 둔 문장이라 정확함
  function say(from, item) {
    setMessages([...messages, { from, ko: item.ko, mine: mine(item), machine: false }])
  }

  // 직접 적은 말: 서버(DeepL)로 번역. 약사는 한국어 → 사용자 언어, 사용자는 반대로
  async function sendTyped(event) {
    event.preventDefault()
    const text = typed.trim()
    if (!text || sending) return
    setSending(true)
    setFailed(false)
    const [source, target] = speaker === 'ph' ? ['ko', lang] : [lang, 'ko']
    const result = source === target ? { translated: true, text } : await post('/translate', { text, source, target })
    setSending(false)
    if (!result || !result.translated) {
      setFailed(true)
      return
    }
    const message =
      speaker === 'ph'
        ? { from: 'ph', ko: text, mine: result.text, machine: source !== target }
        : { from: 'me', ko: result.text, mine: text, machine: source !== target }
    setMessages([...messages, message])
    setTyped('')
  }

  // 내 정보에서 약사에게 함께 보여 줄 것
  const healthLines = [
    health.allergies.length > 0 && ['알레르기', `${health.allergies.join(', ')} 알레르기가 있어요`, true],
    health.medicines.length > 0 && ['지금 먹는 약', health.medicines.join(', '), false],
    health.conditions.length > 0 && ['지병', health.conditions.join(', '), false],
    health.pregnancy && ['임신·수유', health.pregnancy === 'pregnant' ? '임신 중이에요' : '수유 중이에요', true],
    health.age && ['나이', `${health.age}세`, false],
  ].filter(Boolean)

  // 1. 증상 고르기
  if (step === 'symptoms') {
    return (
      <div className="talk">
        <div className="talk-top">
          <h1 className="page-title">{t('talk.title')}</h1>
          <LanguagePicker />
        </div>
        <p className="page-desc">{t('talk.desc')}</p>

        <div className="talk-chips">
          {data.symptoms.map((s) => (
            <button
              key={s.id}
              className={chosen.includes(s.id) ? 'talk-chip chosen' : 'talk-chip'}
              aria-pressed={chosen.includes(s.id)}
              onClick={() => toggle(s.id)}
            >
              <span>{mine(s)}</span>
              {lang !== 'ko' && <small>{s.ko}</small>}
            </button>
          ))}
        </div>

        <button className="primary-button" disabled={chosen.length === 0} onClick={() => setStep('detail')}>
          {t('talk.next')}
        </button>
      </div>
    )
  }

  // 위급한 증상: 약국 대신 119
  if (emergency) {
    return (
      <div className="talk">
        <header className="sub-top">
          <button className="back-button" onClick={() => setStep('symptoms')} aria-label={t('common.back')}>
            <ChevronLeft size={24} />
          </button>
        </header>
        <h1 className="page-title talk-title emergency-title">{t('symptom.emergencyTitle')}</h1>
        <p className="page-desc">{t('symptom.emergencyDesc')}</p>
        <a className="call-button" href="tel:119">
          <Phone size={20} />
          {t('symptom.call')}
        </a>
      </div>
    )
  }

  // 2. 언제부터, 얼마나 (건너뛸 수 있음)
  if (step === 'detail') {
    return (
      <div className="talk">
        <header className="sub-top">
          <button className="back-button" onClick={() => setStep('symptoms')} aria-label={t('common.back')}>
            <ChevronLeft size={24} />
          </button>
        </header>
        <p className="searched">{chosenSymptoms.map(mine).join(' · ')}</p>

        <h2 className="talk-question">{t('talk.since')}</h2>
        <div className="talk-options">
          {data.since.map((option) => (
            <button
              key={option.id}
              className={since === option.id ? 'talk-option chosen' : 'talk-option'}
              aria-pressed={since === option.id}
              onClick={() => setSince(since === option.id ? null : option.id)}
            >
              {mine(option)}
            </button>
          ))}
        </div>

        <h2 className="talk-question">{t('talk.severity')}</h2>
        <div className="talk-options">
          {data.severity.map((option) => (
            <button
              key={option.id}
              className={severity === option.id ? 'talk-option chosen' : 'talk-option'}
              aria-pressed={severity === option.id}
              onClick={() => setSeverity(severity === option.id ? null : option.id)}
            >
              {mine(option)}
            </button>
          ))}
        </div>

        <button className="primary-button" onClick={() => setStep('talk')}>
          {since || severity ? t('common.toPharmacist') : t('talk.skip')}
        </button>
      </div>
    )
  }

  // 3. 약사에게 보여 주기 + 주고받기
  const sinceItem = data.since.find((o) => o.id === since)
  const severityItem = data.severity.find((o) => o.id === severity)

  return (
    <div className="talk">
      <header className="sub-top talk-sub-top">
        <button className="back-button" onClick={() => setStep('detail')} aria-label={t('common.back')}>
          <ChevronLeft size={24} />
        </button>
        <button className="text-link" onClick={restart}>
          {t('talk.restart')}
        </button>
      </header>
      <p className="show-hint">{t('talk.hint')}</p>

      {/* 약사에게: 큰 한국어 */}
      <section className="talk-card" lang="ko">
        <p className="talk-hello">안녕하세요. 저는 외국인이라 한국어가 서툴러요.</p>
        <p className="talk-main">
          {chosenSymptoms.map((s) => (
            <span key={s.id}>{s.ko}.</span>
          ))}
        </p>
        {(sinceItem || severityItem) && (
          <p className="talk-sub">{[sinceItem?.ko, severityItem?.ko].filter(Boolean).join(', ')}.</p>
        )}
        <p className="talk-sub">이 증상에 먹을 약을 사고 싶어요.</p>

        {healthLines.length > 0 && (
          <dl className="talk-health">
            {healthLines.map(([label, value, important]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={important ? 'important' : ''}>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* 주고받은 말: 약사의 말은 내 언어로 크게, 내 말은 한국어로 크게 */}
      {messages.length > 0 && (
        <ol className="talk-log">
          {messages.map((message, index) => (
            <li key={index} className={message.from === 'ph' ? 'from-ph' : 'from-me'}>
              <span className="talk-who">{message.from === 'ph' ? t('talk.pharmacist') : t('talk.me')}</span>
              <p className="talk-big" lang={message.from === 'ph' ? lang : 'ko'}>
                {message.from === 'ph' ? message.mine : message.ko}
              </p>
              {lang !== 'ko' && (
                <p className="talk-small" lang={message.from === 'ph' ? 'ko' : lang}>
                  {message.from === 'ph' ? message.ko : message.mine}
                  {message.machine && ` · ${t('talk.machine')}`}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      {/* 답하기: 약사 / 나 */}
      <div className="talk-speaker" role="tablist">
        <button
          role="tab"
          aria-selected={speaker === 'ph'}
          className={speaker === 'ph' ? 'chosen' : ''}
          onClick={() => setSpeaker('ph')}
          lang="ko"
        >
          약사님 답하기
        </button>
        <button
          role="tab"
          aria-selected={speaker === 'me'}
          className={speaker === 'me' ? 'chosen' : ''}
          onClick={() => setSpeaker('me')}
        >
          {t('talk.meTab')}
        </button>
      </div>

      {speaker === 'ph' ? (
        <div className="talk-replies" lang="ko">
          <p className="talk-reply-hint">약사님, 해당하는 답을 눌러 주세요. 손님의 언어로 바뀌어요.</p>
          {data.pharmacistReplies.map((group) => (
            <div key={group.group} className="talk-reply-group">
              <h3>{group.group}</h3>
              <div className="talk-options">
                {group.items.map((item) => (
                  <button key={item.ko} className="talk-option" onClick={() => say('ph', item)}>
                    {item.ko}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="talk-replies">
          <div className="talk-options">
            {data.myReplies.map((item) => (
              <button key={item.ko} className="talk-option" onClick={() => say('me', item)}>
                {mine(item)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 직접 적기: 약사는 한국어로, 나는 내 언어로 */}
      <form className="talk-input" onSubmit={sendTyped}>
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={speaker === 'ph' ? '직접 적으면 번역해 드려요' : t('talk.mePlaceholder')}
          lang={speaker === 'ph' ? 'ko' : lang}
        />
        <button type="submit" disabled={!typed.trim() || sending} aria-label={t('talk.send')}>
          <Send size={18} />
        </button>
      </form>
      {failed && <p className="talk-fail">{t('talk.translateFail')}</p>}
      <p className="talk-note">{t('talk.typedNote')}</p>

      <p className="disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}

export default TalkPage
