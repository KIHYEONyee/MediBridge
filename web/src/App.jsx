import { useState } from 'react'
import { Pill, MapPin, UserRound } from 'lucide-react'
import FindDrug from './find/FindDrug.jsx'
import PharmacyPage from './pharmacy/PharmacyPage.jsx'
import HealthCard from './health/HealthCard.jsx'
import { useLang } from './i18n.jsx'
import './App.css'

// 아래 메뉴. 약사 질문 카드는 약사에게 보여 주는 화면 안에 넣을 예정
const MENUS = [
  { id: 'home', label: 'menu.find', Icon: Pill },
  { id: 'pharmacy', label: 'menu.pharmacy', Icon: MapPin },
  { id: 'health', label: 'menu.me', Icon: UserRound },
]

function App() {
  // 지금 보고 있는 화면 이름. 처음에는 'home'
  const [page, setPage] = useState('home')
  const { t } = useLang()

  return (
    <div className="app">
      <main className="content">
        {page === 'home' && <FindDrug />}
        {page === 'pharmacy' && <PharmacyPage />}
        {page === 'health' && <HealthCard />}
      </main>

      <nav className="bottom-menu">
        {MENUS.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={page === id ? 'active' : ''}
            onClick={() => setPage(id)}
          >
            <Icon size={22} strokeWidth={page === id ? 2.2 : 1.8} />
            <span>{t(label)}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
