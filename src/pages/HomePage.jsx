import { useSettings } from '../context/SettingsContext.jsx'

// Trang chủ: khối chào + ba thẻ. Nút lớn dẫn tới kệ sách.
export default function HomePage({ onNavigate }) {
  const { settings: s } = useSettings()
  return (
    <>
      <section className="hero">
        <div className="hero-photo"><span>ảnh<br />đại diện</span></div>
        <div>
          <div className="eyebrow">{s.eyebrow}</div>
          <h1 className="hero-title">{s.heroTitle}</h1>
          <p>{s.heroIntro}</p>
          <div className="tags"><span className="tag">{s.tag1}</span><span className="tag green">{s.tag2}</span><span className="tag">{s.tag3}</span></div>
          <button className="btn" onClick={() => onNavigate('shelf')}>{s.enterButton}</button>
        </div>
      </section>
      <section className="cards three">
        <article className="card"><h2>{s.card1Title}</h2><a className="link" onClick={() => onNavigate('library')}>{s.card1Link}</a></article>
        <article className="card green"><h2>{s.card2Title}</h2><a className="link" onClick={() => onNavigate('deskZh')}>{s.card2Link}</a></article>
        <article className="card"><h2>{s.card3Title}</h2><a className="link" onClick={() => onNavigate('deskEn')}>{s.card3Link}</a></article>
      </section>
    </>
  )
}
