// 약 찾기 화면 여러 곳에서 쓰는 글자 다듬기

// 나라 코드 → 그 언어의 나라 이름 ('GB', 'en' → 'United Kingdom', 'GB', 'ko' → '영국')
export function countryName(code, lang) {
  if (!code) return ''
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}

// 식약처 약 이름의 괄호 속 성분 이름 빼기 (성분은 아래 줄에 따로 보여 줌)
// '타이레놀정500밀리그람(아세트아미노펜)' → '타이레놀정500밀리그람'
export function shortName(name) {
  return name.replace(/\(.*?\)/g, '').trim() || name
}

// 성분과 함량 한 개 ('아세트아미노펜', 500 → '아세트아미노펜 500mg'). 함량을 모르면 이름만
export function withDose(name, mg) {
  return mg ? `${name} ${mg}mg` : name
}
