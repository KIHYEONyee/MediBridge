import { useState } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import data from './questions.json'
import { loadHealth } from '../health/healthStore.js'
import { countryName, shortName, withDose } from './format.js'
import { useLang } from '../i18n.jsx'
import './PharmacistView.css'

// ④ 약사용 화면: 약사에게 그대로 보여 주는 큰 글씨 한국어 화면 + 약사 질문 카드
// symptomResult: 증상으로 찾았을 때 ({ symptoms, candidates }). 성분으로 찾았으면 null
// photoUrl: 사용자가 찍거나 올린 고향 약 사진 (없으면 '')
function PharmacistView({ photoUrl, reading, ingredients, allergies, drugs, symptomResult, onBack }) {
  // 사진을 누르면 화면 가득 크게 보기
  const [zoomed, setZoomed] = useState(false)
  // 내 정보에 저장해 둔 지병, 먹는 약, 임신·수유
  const [health] = useState(loadHealth)
  // 사용자에게 하는 안내만 고른 언어로. 약사가 읽는 문장은 한국어 그대로
  const { t, lang } = useLang()
  // 질문마다 고른 답. 예: { since: 1, medicine: 0 }
  // 내 정보로 알 수 있는 답은 미리 골라 둠 (숫자는 questions.json의 답 순서)
  const [answers, setAnswers] = useState(() => ({
    medicine: health.medicines.length > 0 ? 1 : undefined,
    pregnant: { pregnant: 1, breastfeeding: 2 }[health.pregnancy],
  }))

  // 한국어 성분 이름이 없으면 (사용자가 고친 성분) 영어 이름을 그대로 씀
  const ingredientText = ingredients
    .map((item) => withDose(item.ko ?? item.en, item.mg))
    .join(', ')

  // 예: "25세 · 170cm · 65kg" (적은 것만)
  const bodyText = [
    health.age && `${health.age}세`,
    health.height && `${health.height}cm`,
    health.weight && `${health.weight}kg`,
  ]
    .filter(Boolean)
    .join(' · ')

  function choose(questionId, index) {
    // 같은 답을 다시 누르면 선택 취소
    setAnswers({ ...answers, [questionId]: answers[questionId] === index ? undefined : index })
  }

  return (
    <div className="pharmacist">
      <header className="sub-top">
        <button className="back-button" onClick={onBack} aria-label={t('common.back')}>
          <ChevronLeft size={24} />
        </button>
      </header>

      {/* 사용자에게: 이 화면을 보여 주라는 안내 */}
      <p className="show-hint">{t('ph.showHint')}</p>

      {/* 약사에게: 가장 중요한 한 문장 */}
      <p className="to-pharmacist">약사님, 안녕하세요.</p>
      {symptomResult ? (
        <h1 className="main-sentence">
          <em>{symptomResult.symptoms.map((s) => s.ko).join(', ')}</em>
          <br />
          대신 먹을 약을 찾고 있어요.
        </h1>
      ) : (
        <h1 className="main-sentence">
          <em>{ingredientText}</em>이 들어 있는 약을 찾고 있어요.
        </h1>
      )}

      {/* 고향 약 사진: 약사가 상자의 성분표를 직접 보고 판단할 수 있게 */}
      {photoUrl && (
        <figure className="home-photo">
          <button onClick={() => setZoomed(true)} aria-label="고향 약 사진 크게 보기">
            <img src={photoUrl} alt="환자가 찍은 고향 약 사진" />
          </button>
          <figcaption>환자가 찍은 고향 약 사진 · 누르면 크게 보여요</figcaption>
        </figure>
      )}
      {zoomed && (
        <div className="photo-zoom" role="dialog" aria-label="고향 약 사진" onClick={() => setZoomed(false)}>
          <img src={photoUrl} alt="환자가 찍은 고향 약 사진" />
          <button className="photo-zoom-close" aria-label="닫기">
            <X size={24} />
          </button>
        </div>
      )}

      <dl className="facts">
        <div>
          <dt>고향에서 먹던 약</dt>
          <dd>
            {reading.product}
            {reading.country && ` (${countryName(reading.country, 'ko')})`}
            {symptomResult && (
              <span className="fact-note">
                {ingredientText} · 한국에 들여올 수 없는 성분이 있거나 같은 약이 없어요
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>알레르기</dt>
          <dd className={allergies.length > 0 ? 'allergy' : ''}>
            {allergies.length > 0 ? `${allergies.join(', ')} 알레르기가 있어요` : '없어요'}
          </dd>
        </div>
        {bodyText && (
          <div>
            <dt>나이·키·몸무게</dt>
            <dd>{bodyText}</dd>
          </div>
        )}
        {health.conditions.length > 0 && (
          <div>
            <dt>지병</dt>
            <dd>{health.conditions.join(', ')}</dd>
          </div>
        )}
        {health.medicines.length > 0 && (
          <div>
            <dt>지금 먹는 약</dt>
            <dd>{health.medicines.join(', ')}</dd>
          </div>
        )}
        {health.pregnancy && (
          <div>
            <dt>임신·수유</dt>
            <dd className="allergy">{health.pregnancy === 'pregnant' ? '임신 중이에요' : '수유 중이에요'}</dd>
          </div>
        )}
        {symptomResult && symptomResult.candidates.length > 0 && (
          <div>
            <dt>찾아본 성분</dt>
            <dd>{symptomResult.candidates.map((c) => c.ko ?? c.en).join(', ')}</dd>
          </div>
        )}
        {!symptomResult && drugs.length > 0 && (
          <div>
            <dt>찾아본 한국 약</dt>
            <dd>{drugs.slice(0, 3).map((drug) => shortName(drug.name)).join(', ')}</dd>
          </div>
        )}
      </dl>

      {/* 약사 질문 카드: 한국어 질문 + 번역, 답은 버튼으로 */}
      <section className="questions">
        <h2>약사님이 물어보시면</h2>
        <p className="questions-hint">{t('ph.questionsHint')}</p>

        {data.questions.map((question) => (
          <div key={question.id} className="question">
            <p className="question-ko">{question.ko}</p>
            {lang !== 'ko' && <p className="question-en">{question[lang]}</p>}
            <div className="answer-list">
              {question.answers.map((answer, index) => (
                <button
                  key={answer.ko}
                  className={answers[question.id] === index ? 'answer chosen' : 'answer'}
                  onClick={() => choose(question.id, index)}
                  aria-pressed={answers[question.id] === index}
                >
                  <span className="answer-ko">{answer.ko}</span>
                  {lang !== 'ko' && <span className="answer-en">{answer[lang]}</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <p className="disclaimer">
        이 화면은 외국인 환자가 MediBridge로 준비한 내용이에요. 약 선택은 약사님의 판단을 따릅니다.
      </p>
    </div>
  )
}

export default PharmacistView
