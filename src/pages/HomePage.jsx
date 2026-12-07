import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../context/SettingsContext.jsx'
import { shrinkImage } from '../utils/image.js'
import { dbGet, dbSet, dbDel } from '../services/db.js'
import { applyFavicon } from '../utils/favicon.js'

// Trang chủ: khối chào (ảnh đại diện tải lên được) + ba thẻ. Nút lớn dẫn tới kệ sách.
export default function HomePage({ onNavigate }) {
  const { settings: s } = useSettings()
  const [avatar, setAvatar] = useState(null)
  const [err, setErr] = useState('')
  const fileRef = useRef(null)
  useEffect(() => { dbGet('avatar').then((v) => v && setAvatar(v)) }, [])

  const upload = async (e) => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { setErr('Hãy chọn một file ảnh.'); return }
    try { const data = await shrinkImage(file, 900); await dbSet('avatar', data); setAvatar(data); applyFavicon(data); setErr('') } catch (x) { setErr('Không tải được ảnh: ' + x.message) }
  }
  const remove = async () => { if (window.confirm('Xóa ảnh đại diện?')) { await dbDel('avatar'); setAvatar(null); applyFavicon(null) } }

  return (
    <>
      <section className="hero">
        <div className={'hero-photo' + (avatar ? '' : ' empty')}>
          {avatar ? <img src={avatar} alt="ảnh đại diện" /> : <span>ảnh<br />đại diện</span>}
          <div className="avatar-actions">
            <button className="btn small" onClick={() => fileRef.current.click()}>{avatar ? 'đổi ảnh' : 'tải ảnh lên'}</button>
            {avatar && <button className="btn small ghost" onClick={remove}>xóa</button>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={upload} />
        </div>
        <div>
          <div className="eyebrow">{s.eyebrow}</div>
          <h1 className="hero-title">{s.heroTitle}</h1>
          <p>{s.heroIntro}</p>
          <div className="tags"><span className="tag">{s.tag1}</span><span className="tag green">{s.tag2}</span><span className="tag">{s.tag3}</span></div>
          <button className="btn" onClick={() => onNavigate('shelf')}>{s.enterButton}</button>
          {err && <p className="toast warn">{err}</p>}
        </div>
      </section>
      <section className="cards three">
        <article className="card"><h2>{s.card1Title}</h2><a className="link" onClick={() => onNavigate('library')}>{s.card1Link}</a></article>
        <article className="card green"><h2>{s.card2Title}</h2><a className="link" onClick={() => onNavigate('desk')}>{s.card2Link}</a></article>
        <article className="card"><h2>{s.card3Title}</h2><a className="link" onClick={() => onNavigate('schedule')}>{s.card3Link}</a></article>
      </section>
    </>
  )
}
