import { useEffect, useState } from 'react'
import Navbar from './components/layout/Navbar.jsx'
import SettingsPanel from './components/common/SettingsPanel.jsx'
import BackToTop from './components/common/BackToTop.jsx'
import UndoToast, { useUndoShortcut } from './components/common/UndoToast.jsx'
import HomePage from './pages/HomePage.jsx'
import NovelLibraryPage from './pages/NovelLibraryPage.jsx'
import ShelfPage from './pages/ShelfPage.jsx'
import TranslationDeskPage from './pages/TranslationDeskPage.jsx'
import SchedulePage from './pages/SchedulePage.jsx'
import { dbGet } from './services/db.js'
import { applyFavicon } from './utils/favicon.js'

// Khung chung: thanh điều hướng + trang đang mở. page: 'home' | 'library' | 'desk' | 'schedule' | 'shelf'
export default function App() {
  const [page, setPage] = useState('home')
  const [showSettings, setShowSettings] = useState(false)
  useUndoShortcut() // Ctrl+Z hoàn tác thao tác vừa làm (lưu chương, xóa chương/truyện…)
  // Icon tab trình duyệt = ảnh đại diện ở trang chủ (áp dụng ngay khi mở web, ở mọi trang)
  useEffect(() => { dbGet('avatar').then(applyFavicon).catch(() => {}) }, [])
  return (
    <>
    <div className="frame">
      <Navbar page={page} onNavigate={setPage} onOpenSettings={() => setShowSettings(true)} />
      <main className="content">
        {page === 'home' && <HomePage onNavigate={setPage} />}
        {page === 'library' && <NovelLibraryPage />}
        {/* Bàn dịch luôn được giữ trong bộ nhớ (chỉ ẩn) để không mất nội dung khi chuyển trang */}
        <div hidden={page !== 'desk'}><TranslationDeskPage active={page === 'desk'} /></div>
        {page === 'schedule' && <SchedulePage />}
        {page === 'shelf' && <ShelfPage />}
      </main>
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
    </div>
    {/* Cụm nút tròn nổi ở góc phải dưới: nút riêng của từng trang (vd. S của bàn dịch) nằm trên, về đầu trang nằm dưới */}
    <UndoToast />
    <div className="fab-stack"><div id="fab-slot" className="fab-slot" /><BackToTop /></div>
    </>
  )
}
