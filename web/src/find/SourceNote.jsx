// 약 정보 아래에 붙이는 출처와 데이터 기준일 (약 찾기 화면 여러 곳에서 씀)
// source: { name, date, sample }
function SourceNote({ source }) {
  if (!source) return null
  const date = source.date.replaceAll('-', '.')

  return (
    <p className="source-note">
      출처 {source.name} · 기준일 {date}
      {source.sample && <span> · 지금은 화면 시험용 예시 데이터예요</span>}
    </p>
  )
}

export default SourceNote
