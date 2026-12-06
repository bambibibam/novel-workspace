import { useEffect, useState } from 'react'
import { abbrNow, saveAbbr, loadLegacyAbbr } from '../../services/abbrStore.js'

// Bảng quản lý từ điển gõ tắt cho ô DỊCH. Mỗi truyện có bộ gõ tắt riêng: chọn truyện ở thanh thả xuống để xem / sửa bộ của truyện đó.
export default function AbbrPanel({ books, curBook, onClose }) {
  const [bookId, setBookId] = useState(curBook || (books[0] && books[0].id))
  const [map, setMap] = useState({ ...abbrNow(bookId) })
  const [k, setK] = useState('')
  const [v, setV] = useState('')
  const [err, setErr] = useState('')
  const [legacy, setLegacy] = useState({})
  const [, bump] = useState(0) // vẽ lại số mục trong thanh chọn sau khi lưu
  useEffect(() => { loadLegacyAbbr().then(setLegacy).catch(() => {}) }, [])
  const count = (id) => Object.keys(abbrNow(id)).length
  const pick = (id) => { setBookId(id); setMap({ ...abbrNow(id) }); setErr(''); setK(''); setV('') }
  const commit = (next) => { setMap(next); saveAbbr(bookId, next).then(() => bump((n) => n + 1)).catch(() => setErr('Lưu thất bại')) }
  const add = () => {
    const key = k.trim().toLowerCase()
    if (!/^[\p{L}\p{N}_]+$/u.test(key)) { setErr('Chữ gõ tắt chỉ gồm chữ cái hoặc số, không có dấu cách.'); return }
    if (!v.trim()) { setErr('Hãy nhập nội dung thay thế.'); return }
    setErr(''); commit({ ...map, [key]: v.trim() }); setK(''); setV('')
  }
  const del = (key) => { if (!window.confirm(`Xóa gõ tắt "${key}"?`)) return; const n = { ...map }; delete n[key]; commit(n) }
  // Chép các mục từ một truyện khác (hoặc từ bộ dùng chung của bản cũ) vào truyện đang chọn; mục trùng chữ tắt thì giữ bản đang có
  const importFrom = (src) => {
    if (!src) return
    const from = src === '__legacy' ? legacy : abbrNow(src)
    const name = src === '__legacy' ? 'bộ gõ tắt dùng chung (bản cũ)' : `truyện "${(books.find((b) => b.id === src) || {}).title}"`
    if (!window.confirm(`Chép ${Object.keys(from).length} mục gõ tắt từ ${name} vào truyện này? Mục trùng chữ tắt giữ nguyên bản đang có.`)) return
    commit({ ...from, ...map })
  }
  const sources = books.filter((b) => b.id !== bookId && count(b.id) > 0)
  const hasLegacy = Object.keys(legacy).length > 0
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>gõ tắt (ô DỊCH)</h2>
        <p className="note-inline">Mỗi truyện có bộ gõ tắt riêng. Gõ chữ tắt rồi bấm Space, dấu câu (. , ; : ! ?) hoặc dấu ngoặc/ngoặc kép trong ô DỊCH, ví dụ "htt" + Space hoặc "htt," → "Hà Thiếu Trinh" / "Hà Thiếu Trinh,".</p>
        <label>truyện
          <select value={bookId || ''} onChange={(e) => pick(e.target.value)}>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title}{count(b.id) ? ` · ${count(b.id)} mục` : ' · chưa có'}</option>)}
          </select>
        </label>
        <div className="abbr-add">
          <input placeholder="chữ tắt (htt)" value={k} onChange={(e) => setK(e.target.value)} />
          <input placeholder="thay bằng (Hà Thiếu Trinh)" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button className="btn small" onClick={add}>thêm</button>
        </div>
        {err && <span className="toast warn">{err}</span>}
        <ul className="abbr-list">
          {Object.entries(map).map(([key, val]) => (
            <li key={key}><b>{key}</b> → {val}<button className="mini-x" onClick={() => del(key)}>✕</button></li>
          ))}
        </ul>
        {!Object.keys(map).length && <p className="note-inline">truyện này chưa có chữ gõ tắt nào</p>}
        {(sources.length > 0 || hasLegacy) && (
          <label>chép gõ tắt từ…
            <select value="" onChange={(e) => importFrom(e.target.value)}>
              <option value="">chọn nguồn</option>
              {hasLegacy && <option value="__legacy">bộ dùng chung của bản cũ · {Object.keys(legacy).length} mục</option>}
              {sources.map((b) => <option key={b.id} value={b.id}>{b.title} · {count(b.id)} mục</option>)}
            </select>
          </label>
        )}
        <div className="actions"><span /><button className="btn small" onClick={onClose}>xong</button></div>
      </div>
    </div>
  )
}
