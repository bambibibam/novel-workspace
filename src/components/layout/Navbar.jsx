import { useSettings } from '../../context/SettingsContext.jsx'

// Thanh điều hướng trên cùng. Chữ lấy từ phần Tùy chỉnh.
export default function Navbar({ page, onNavigate, onOpenSettings }) {
  const { settings: s } = useSettings()
  const links = [['home', s.navHome], ['library', s.navLibrary], ['desk', s.navDesk], ['schedule', s.navSchedule], ['shelf', s.navShelf]]
  return (
    <header className="navbar">
      <nav className="nav-links">
        {links.map(([id, label]) => (
          <button key={id} className={'nav-link' + (page === id ? ' active' : '')} onClick={() => onNavigate(id)}>{label}</button>
        ))}
        <button className="gear" onClick={onOpenSettings} title="Tùy chỉnh chữ và font">⚙ tùy chỉnh</button>
      </nav>
    </header>
  )
}
