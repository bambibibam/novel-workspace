import { useState } from 'react'
import Navbar from './components/layout/Navbar.jsx'
import SettingsPanel from './components/common/SettingsPanel.jsx'
import HomePage from './pages/HomePage.jsx'
import NovelLibraryPage from './pages/NovelLibraryPage.jsx'
import ShelfPage from './pages/ShelfPage.jsx'
import TranslationDeskPage from './pages/TranslationDeskPage.jsx'

// Khung chung: thanh điều hướng + trang đang mở. page: 'home' | 'library' | 'deskZh' | 'deskEn' | 'shelf'
export default function App() {
  const [page, setPage] = useState('home')
  const [showSettings, setShowSettings] = useState(false)
  return (
    <div className="frame">
      <Navbar page={page} onNavigate={setPage} onOpenSettings={() => setShowSettings(true)} />
      <main className="content">
        {page === 'home' && <HomePage onNavigate={setPage} />}
        {page === 'library' && <NovelLibraryPage />}
        {/* Hai bàn dịch luôn được giữ trong bộ nhớ (chỉ ẩn) để không mất nội dung khi chuyển trang */}
        <div hidden={page !== 'deskZh'}><TranslationDeskPage lang="zh" active={page === 'deskZh'} /></div>
        <div hidden={page !== 'deskEn'}><TranslationDeskPage lang="en" active={page === 'deskEn'} /></div>
        {page === 'shelf' && <ShelfPage />}
      </main>
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
    </div>
  )
}
