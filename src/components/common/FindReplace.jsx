import { useEffect, useRef, useState } from 'react'
import { buildRegex, findIn, rangeFor, replaceRange, replaceAllIn } from '../../utils/findReplace.js'

// Ctrl+H: bảng "tìm và thay thế" nổi (không chặn khung soạn thảo). Dùng ở Novel Library và bàn dịch.
// Dùng: const [find, setFind] = useState(null); useFindShortcut(setFind);
//       {find && <FindReplace open={find} scopes={[{ id, label, selector }]} onClose={() => setFind(null)} />}
// open = { id, text } — đổi id là mở lại / đưa con trỏ về ô tìm; text = chữ đang bôi đen (nếu có) để điền sẵn.
export function useFindShortcut(setOpen) {
  useEffect(() => {
    const h = (e) => {
      if (!e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || e.isComposing || e.key.toLowerCase() !== 'h') return
      e.preventDefault()
      const s = window.getSelection().toString().trim()
      setOpen({ id: Date.now(), text: s && !/\n/.test(s) && s.length <= 80 ? s : '' })
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [setOpen])
}

const hasHL = typeof CSS !== 'undefined' && !!CSS.highlights && typeof Highlight !== 'undefined'
const clearHL = () => { if (hasHL) { CSS.highlights.delete('fr-all'); CSS.highlights.delete('fr-cur') } }

export default function FindReplace({ open, scopes, onClose }) {
  const [q, setQ] = useState(open.text || '')
  const [rep, setRep] = useState('')
  const [cs, setCs] = useState(false)
  const [ww, setWw] = useState(false)
  const [scope, setScope] = useState(scopes[scopes.length - 1].id) // mặc định ô cuối (DỊCH / chương)
  const [matches, setMatches] = useState([])
  const [cur, setCur] = useState(0)
  const [note, setNote] = useState('')
  const qRef = useRef(null)
  const busy = useRef(false) // đang tự thay chữ: đừng tìm lại ở từng sự kiện input
  const roots = () => {
    const sel = scope === 'all' ? scopes.map((s) => s.selector).join(',') : (scopes.find((s) => s.id === scope) || scopes[0]).selector
    return [...document.querySelectorAll(sel)].filter((el) => el.isContentEditable)
  }

  // Tìm lại toàn bộ; 'after' = { ri, pos }: chọn chỗ khớp đầu tiên từ vị trí đó trở đi (dùng sau khi thay một chỗ)
  const search = (after) => {
    const re = buildRegex(q, { cs, ww })
    const rs = roots()
    const list = []
    rs.forEach((host, ri) => findIn(host, re).forEach((m) => list.push({ ...m, host, ri })))
    setMatches(list)
    setCur((c) => {
      if (!list.length) return 0
      if (after) { const i = list.findIndex((m) => m.ri > after.ri || (m.ri === after.ri && m.start >= after.pos)); return i < 0 ? 0 : i }
      return Math.min(c, list.length - 1)
    })
    return list
  }

  useEffect(() => { setCur(0); search(); /* eslint-disable-next-line */ }, [q, cs, ww, scope])
  useEffect(() => { qRef.current?.focus(); qRef.current?.select() }, [open.id])
  useEffect(() => { if (open.text) setQ(open.text) }, [open.id]) // eslint-disable-line
  useEffect(() => clearHL, [])
  // Sửa chữ trong khung khi bảng đang mở → tìm lại
  useEffect(() => {
    const h = (e) => { if (!busy.current && e.target.isContentEditable && !e.target.closest('.find-panel')) setTimeout(() => search(), 0) }
    document.addEventListener('input', h)
    return () => document.removeEventListener('input', h)
  }) // eslint-disable-line

  // Tô sáng mọi chỗ khớp, chỗ đang chọn tô đậm hơn và cuộn tới
  useEffect(() => {
    clearHL()
    const m = matches[cur]
    if (!matches.length) return
    const ranges = matches.map(rangeFor)
    if (hasHL) {
      CSS.highlights.set('fr-all', new Highlight(...ranges.filter(Boolean)))
      if (ranges[cur]) CSS.highlights.set('fr-cur', new Highlight(ranges[cur]))
    }
    const el = m && ranges[cur] && ranges[cur].startContainer.parentElement
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [matches, cur])

  const go = (d) => { if (matches.length) setCur((cur + d + matches.length) % matches.length) }
  const replaceOne = () => {
    const m = matches[cur]
    if (!m) return
    const r = rangeFor(m)
    if (!r) return
    busy.current = true
    replaceRange(m.host, r, rep)
    busy.current = false
    qRef.current?.focus({ preventScroll: true })
    search({ ri: m.ri, pos: m.start + rep.length })
    setNote('')
  }
  const replaceAll = () => {
    const re = buildRegex(q, { cs, ww })
    let n = 0
    busy.current = true
    roots().forEach((host) => { n += replaceAllIn(host, re, rep) })
    busy.current = false
    search()
    setNote(n ? `Đã thay ${n} chỗ.` : 'Không có chỗ nào để thay.')
  }
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'Enter') { e.preventDefault(); if (e.target === qRef.current) go(e.shiftKey ? -1 : 1); else replaceOne() }
  }

  return (
    <div className="find-panel" onKeyDown={key}>
      <div className="find-head"><b>tìm &amp; thay thế</b><button className="mini-x" onClick={onClose} title="Đóng (Esc)">✕</button></div>
      <input ref={qRef} placeholder="tìm…" value={q} onChange={(e) => setQ(e.target.value)} />
      <input placeholder="thay bằng…" value={rep} onChange={(e) => setRep(e.target.value)} />
      <div className="find-opts">
        <label><input type="checkbox" checked={cs} onChange={(e) => setCs(e.target.checked)} />phân biệt hoa/thường</label>
        <label><input type="checkbox" checked={ww} onChange={(e) => setWw(e.target.checked)} />cả từ</label>
        {scopes.length > 1 && (
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            {scopes.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            <option value="all">tất cả cột</option>
          </select>
        )}
      </div>
      <div className="find-row">
        <span className="find-count">{q ? (matches.length ? `${cur + 1}/${matches.length}` : 'không thấy') : ''}</span>
        <button className="fmt-btn" onClick={() => go(-1)} disabled={!matches.length} title="Trước (Shift+Enter)">▲</button>
        <button className="fmt-btn" onClick={() => go(1)} disabled={!matches.length} title="Sau (Enter)">▼</button>
        <button className="fmt-btn" onClick={replaceOne} disabled={!matches.length}>thay</button>
        <button className="fmt-btn" onClick={replaceAll} disabled={!matches.length}>thay tất cả</button>
      </div>
      {note && <div className="note-inline">{note}</div>}
    </div>
  )
}
