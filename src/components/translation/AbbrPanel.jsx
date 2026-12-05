import { useState } from 'react'
import { abbrNow, saveAbbr } from '../../services/abbrStore.js'

// Bảng quản lý từ điển gõ tắt cho ô DỊCH.
export default function AbbrPanel({ onClose }) {
  const [map, setMap] = useState({ ...abbrNow() })
  const [k, setK] = useState('')
  const [v, setV] = useState('')
  const [err, setErr] = useState('')
  const commit = (next) => { setMap(next); saveAbbr(next).catch(() => setErr('Lưu thất bại')) }
  const add = () => {
    const key = k.trim().toLowerCase()
    if (!/^[\p{L}\p{N}_]+$/u.test(key)) { setErr('Chữ gõ tắt chỉ gồm chữ cái hoặc số, không có dấu cách.'); return }
    if (!v.trim()) { setErr('Hãy nhập nội dung thay thế.'); return }
    setErr(''); commit({ ...map, [key]: v.trim() }); setK(''); setV('')
  }
  const del = (key) => { if (!window.confirm(`Xóa gõ tắt "${key}"?`)) return; const n = { ...map }; delete n[key]; commit(n) }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>gõ tắt (ô DỊCH)</h2>
        <p className="note-inline">Gõ chữ tắt rồi bấm Space trong ô DỊCH, ví dụ "htt" + Space → "Hà Thiếu Trinh".</p>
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
        {!Object.keys(map).length && <p className="note-inline">chưa có chữ gõ tắt nào</p>}
        <div className="actions"><span /><button className="btn small" onClick={onClose}>xong</button></div>
      </div>
    </div>
  )
}
