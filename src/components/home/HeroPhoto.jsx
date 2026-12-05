import { useEffect, useRef, useState } from 'react'
import { dbGet, dbSet, dbDel } from '../../services/db.js'

// Ảnh đại diện ở trang chủ: tải ảnh từ máy lên, lưu trong IndexedDB (nên nằm trong file sao lưu).
// Ảnh được thu nhỏ (tối đa 1000px mỗi chiều) trước khi lưu để nhẹ và nhanh.
const KEY = 'heroImage'
const MAX = 1000

function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, MAX / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh này.')) }
    img.src = url
  })
}

export default function HeroPhoto() {
  const [src, setSrc] = useState(null)
  const [err, setErr] = useState('')
  const input = useRef(null)
  useEffect(() => { dbGet(KEY).then((v) => v && setSrc(v)).catch(() => {}) }, [])

  const pick = async (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr('Hãy chọn một file ảnh.'); return }
    try { const data = await shrink(f); await dbSet(KEY, data); setSrc(data); setErr('') } catch (x) { setErr(x.message || 'Lưu ảnh thất bại.') }
  }
  const remove = async () => {
    if (!window.confirm('Xóa ảnh đại diện?')) return
    await dbDel(KEY); setSrc(null)
  }
  return (
    <div className="hero-photo">
      {src ? <img src={src} alt="ảnh đại diện" /> : <span>chưa có ảnh</span>}
      <div className="photo-actions">
        <button className="btn small" onClick={() => input.current.click()}>{src ? 'đổi ảnh' : '+ tải ảnh lên'}</button>
        {src && <button className="btn small ghost" onClick={remove}>xóa ảnh</button>}
      </div>
      {err && <p className="photo-err">{err}</p>}
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  )
}
