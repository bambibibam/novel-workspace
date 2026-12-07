import { useEffect, useMemo, useState } from 'react'
import { parseTable } from './tableParse.js'
import { norm } from './NamesUi.jsx'

// Khung "dán bảng": dán các ô đã chọn từ Excel (Ctrl+C → Ctrl+V), web tự tách cột/hàng, cho xem trước và chọn cột nào đổ vào cột nào.
// columns: [{ key, label, alias: [...] }]; onApply(rows, { replace, merge }) trả về chuỗi tóm tắt kết quả (hoặc rỗng).
export default function TableImport({ columns, existingCount, mergeLabel, extra, onApply, onClose }) {
  const [text, setText] = useState('')
  const [header, setHeader] = useState(null)   // null = tự nhận biết dòng tiêu đề
  const [replace, setReplace] = useState(false)
  const [merge, setMerge] = useState(true)
  const [custom, setCustom] = useState(null)   // lựa chọn cột của người dùng (null = theo thứ tự)
  const [opts, setOpts] = useState(extra ? extra.initial : {})
  const grid = useMemo(() => parseTable(text), [text])
  const ncols = grid.reduce((m, r) => Math.max(m, r.length), 0)
  useEffect(() => { setCustom(null) }, [ncols])

  const names = (c) => [norm(c.label), ...(c.alias || [])]
  const autoHeader = grid.length > 0 && (() => {
    const hit = grid[0].filter((v) => v && columns.some((c) => names(c).includes(norm(v)))).length
    return hit >= Math.max(1, Math.ceil(grid[0].filter(Boolean).length / 2))
  })()
  const hasHeader = header === null ? autoHeader : header
  const map = custom && custom.length === columns.length ? custom : columns.map((_, i) => (i < ncols ? i : -1))
  const body = grid.slice(hasHeader ? 1 : 0)
  const rows = body
    .map((r) => Object.fromEntries(columns.map((c, i) => [c.key, map[i] >= 0 ? (r[map[i]] || '') : ''])))
    .filter((r) => Object.values(r).some((v) => v !== ''))
  const unused = ncols - new Set(map.filter((i) => i >= 0)).size
  const setMap = (i, v) => { const m = [...map]; m[i] = +v; setCustom(m) }
  const sample = (i) => { const v = (body[0] || grid[0] || [])[i] || ''; return v ? ` · ${v.length > 14 ? v.slice(0, 14) + '…' : v}` : '' }

  const run = () => {
    if (!rows.length) return
    if (replace && existingCount > 0 && !window.confirm(`Thay toàn bộ ${existingCount} mục đang có bằng ${rows.length} dòng vừa dán?`)) return
    onApply(rows, { replace, merge, ...opts })
  }
  return (
    <div className="nm-import">
      <div className="nm-import-head">
        <b>dán bảng từ Excel</b>
        <span className="nm-hint">Bôi đen vùng ô trong Excel / Google Sheets → Ctrl+C → dán vào khung dưới. Cột và hàng được tách tự động.</span>
        <button className="nm-del" title="Đóng" onClick={onClose}>✕</button>
      </div>
      <textarea className="nm-paste" spellCheck={false} autoFocus value={text} placeholder="dán vào đây (Ctrl+V)…" onChange={(e) => setText(e.target.value)} />
      {grid.length > 0 && (
        <>
          <div className="nm-import-opts">
            <span className="nm-count-inline">{grid.length} hàng × {ncols} cột</span>
            <label className="check"><input type="checkbox" checked={hasHeader} onChange={(e) => setHeader(e.target.checked)} /> hàng đầu là tiêu đề (bỏ qua)</label>
            <label className="check"><input type="checkbox" checked={merge} onChange={(e) => setMerge(e.target.checked)} /> {mergeLabel || 'dòng trùng thì cập nhật, không thêm mới'}</label>
            {extra && extra.render(opts, setOpts)}
            <span className="nm-seg">
              <button className={!replace ? 'on' : ''} onClick={() => setReplace(false)}>thêm vào cuối</button>
              <button className={replace ? 'on' : ''} onClick={() => setReplace(true)}>thay toàn bộ</button>
            </span>
          </div>
          <div className="nm-prev">
            <table className="nm-table">
              <thead>
                <tr>{columns.map((c, i) => (
                  <th key={c.key}>{c.label}
                    <select className="nm-select" value={map[i]} onChange={(e) => setMap(i, e.target.value)}>
                      <option value={-1}>— bỏ trống —</option>
                      {Array.from({ length: ncols }, (_, j) => <option key={j} value={j}>lấy từ cột {j + 1}{sample(j)}</option>)}
                    </select>
                  </th>
                ))}</tr>
              </thead>
              <tbody>
                {rows.slice(0, 6).map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.key}><div className="nm-prev-cell">{r[c.key]}</div></td>)}</tr>)}
                {rows.length > 6 && <tr><td colSpan={columns.length} className="nm-none">… và {rows.length - 6} dòng nữa</td></tr>}
                {!rows.length && <tr><td colSpan={columns.length} className="nm-none">không có dòng dữ liệu nào</td></tr>}
              </tbody>
            </table>
          </div>
          {unused > 0 && <p className="nm-warn">⚠ Dữ liệu dán có {ncols} cột nhưng bảng này chỉ nhận {columns.length}: {unused} cột chưa được dùng. Đổi ở ô “lấy từ cột” nếu cần.</p>}
        </>
      )}
      <div className="nm-import-actions">
        <button className="btn small" disabled={!rows.length} onClick={run}>nhập {rows.length ? `${rows.length} dòng` : ''}</button>
        <button className="btn small ghost" onClick={onClose}>hủy</button>
      </div>
    </div>
  )
}
