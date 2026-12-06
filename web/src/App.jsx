import { useState } from 'react'
import { Pill, MessagesSquare, MapPin, UserRound } from 'lucide-react'
import FindDrug from './find/FindDrug.jsx'
import TalkPage from './talk/TalkPage.jsx'
import PharmacyPage from './pharmacy/PharmacyPage.jsx'
import HealthCard from './health/HealthCard.jsx'
import { useLang } from './i18n.jsx'
import './App.css'

// 아래 메뉴. label 은 messages.js 의 문구 이름
const MENUS = [
  { id: 'home', label: 'menu.find', Icon: Pill },
  { id: 'talk', label: 'menu.talk', Icon: MessagesSquare },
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
        {page === 'talk' && <TalkPage />}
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
