import { useLang } from '../i18n.jsx'

// 약 정보 아래에 붙이는 출처와 데이터 기준일 (약 찾기 화면 여러 곳에서 씀)
// source: { name, date, sample }
function SourceNote({ source }) {
  const { t } = useLang()
  if (!source) return null
  const date = source.date.replaceAll('-', '.')

  return (
    <p className="source-note">
      {t('source.line', { name: source.name, date })}
      {source.sample && <span>{t('source.sample')}</span>}
    </p>
  )
}

export default SourceNote
