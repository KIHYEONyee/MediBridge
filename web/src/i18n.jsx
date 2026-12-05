// 앱 언어 (한국어, English, 中文, Tiếng Việt). 모든 화면이 같이 써서 src 바로 아래에 둠
import { createContext, useContext, useEffect, useState } from 'react'
import messages from './messages.js'

export const LANGUAGES = [
  { code: 'ko', label: '한국어' },
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'vi', label: 'Tiếng Việt' },
]

const STORAGE_KEY = 'medibridge.lang'

// 처음 언어: 전에 고른 언어 → 휴대폰 언어 → 영어 (외국인용 앱이라 기본은 영어)
function firstLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && messages[saved]) return saved
  } catch {
    // 저장소를 못 쓰는 브라우저
  }
  const phone = (navigator.language || '').slice(0, 2)
  return messages[phone] ? phone : 'en'
}

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(firstLanguage)

  // 브라우저에도 지금 언어를 알려 줌 (글꼴, 읽어 주기 기능 등)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  function setLang(code) {
    setLangState(code)
    try {
      localStorage.setItem(STORAGE_KEY, code)
    } catch {
      // 저장 못 해도 지금 화면은 바뀜
    }
  }

  // t('input.ctaName', { name: 'Panadol' }) → "Search 'Panadol'"
  // 그 언어에 문구가 없으면 한국어 문구를 씀
  function t(key, values = {}) {
    let text = messages[lang][key] ?? messages.ko[key] ?? key
    for (const [name, value] of Object.entries(values)) {
      text = text.replaceAll(`{${name}}`, value)
    }
    return text
  }

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>
}

// 화면에서: const { t, lang } = useLang()
export function useLang() {
  return useContext(LanguageContext)
}

// 언어 고르기 (화면 오른쪽 위)
export function LanguagePicker() {
  const { lang, setLang, t } = useLang()
  return (
    <select
      className="lang-picker"
      value={lang}
      onChange={(event) => setLang(event.target.value)}
      aria-label={t('common.language')}
    >
      {LANGUAGES.map((language) => (
        <option key={language.code} value={language.code}>
          {language.label}
        </option>
      ))}
    </select>
  )
}
