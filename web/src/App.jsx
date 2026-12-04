import { useState } from 'react'
import Home from './pages/Home.jsx'
import Pharmacy from './pages/Pharmacy.jsx'
import Questions from './pages/Questions.jsx'
import HealthCard from './pages/HealthCard.jsx'
import './App.css'

// 아래 메뉴에 나오는 버튼 목록
const MENUS = [
  { id: 'home', label: '약 찾기' },
  { id: 'pharmacy', label: '약국 찾기' },
  { id: 'questions', label: '질문 카드' },
  { id: 'health', label: '내 건강 카드' },
]

function App() {
  // 지금 보고 있는 화면 이름. 처음에는 'home'
  const [page, setPage] = useState('home')

  return (
    <div className="app">
      <main className="content">
        {page === 'home' && <Home />}
        {page === 'pharmacy' && <Pharmacy />}
        {page === 'questions' && <Questions />}
        {page === 'health' && <HealthCard />}
      </main>

      <nav className="bottom-menu">
        {MENUS.map((menu) => (
          <button
            key={menu.id}
            className={page === menu.id ? 'active' : ''}
            onClick={() => setPage(menu.id)}
          >
            {menu.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
