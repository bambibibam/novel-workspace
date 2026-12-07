import { useState } from 'react'
import { newId } from '../../../services/namesStore.js'
import { Cell, DelBtn, Empty, SearchBox, matches } from './NamesUi.jsx'
import TableImport from './TableImport.jsx'
import { applyRows, nameKey } from './tableParse.js'

const COLS = [
  { key: 'name', label: 'Tên', alias: ['ten nhan vat', 'nhan vat', 'name'] },
  { key: 'third', label: 'Ngôi 3', alias: ['ngoi thu 3', 'ngoi thu ba', 'ngoi ba'] },
  { key: 'dialogue', label: 'Ngôi 3 trong đối thoại', alias: ['ngoi 3 doi thoai', 'doi thoai', 'ngoi thu 3 trong doi thoai'] },
  { key: 'note', label: 'Thân phận / ghi chú', alias: ['than phan', 'ghi chu'] },
]

// Tab "Nhân vật": 4 cột — tên | ngôi 3 | ngôi 3 trong đối thoại | thân phận / ghi chú
export default function CharactersTab({ names, update }) {
  const { chars } = names
  const [q, setQ] = useState('')
  const [focusId, setFocusId] = useState(null)
  const [imp, setImp] = useState(false)
  const [msg, setMsg] = useState('')
  const set = (id, field, v) => update((n) => ({ ...n, chars: n.chars.map((c) => (c.id === id ? { ...c, [field]: v } : c)) }))
  const add = () => {
    const id = newId()
    setQ(''); setFocusId(id)
    update((n) => ({ ...n, chars: [...n.chars, { id, name: '', third: '', dialogue: '', note: '' }] }))
  }
  const del = (c) => {
    const rel = names.addr.filter((r) => r.a === c.id || r.b === c.id).length
    const msg = `Xóa nhân vật "${c.name || '(chưa đặt tên)'}"?` + (rel ? ` ${rel} quan hệ xưng hô liên quan cũng sẽ bị xóa.` : '')
    if (!window.confirm(msg)) return
    update((n) => ({ ...n, chars: n.chars.filter((x) => x.id !== c.id), addr: n.addr.filter((r) => r.a !== c.id && r.b !== c.id) }))
  }
  const doImport = (rows, { replace, merge }) => {
    rows = rows.filter((r) => r.name.trim())
    if (!rows.length) { setMsg('Không có dòng nào có tên nhân vật.'); return }
    const { list, added, updated } = applyRows({ existing: chars, rows, keyOf: (x) => nameKey(x.name), replace, merge })
    const keep = new Set(list.map((c) => c.id))
    update((n) => ({ ...n, chars: list, addr: n.addr.filter((r) => keep.has(r.a) && keep.has(r.b)) }))
    setImp(false); setMsg(`Đã nhập: thêm ${added}, cập nhật ${updated}.`)
  }
  const shown = chars.filter((c) => matches(q, c.name, c.third, c.dialogue, c.note))
  return (
    <div className="nm-pane">
      <div className="nm-bar">
        <button className="btn small" onClick={add}>＋ thêm nhân vật</button>
        <button className={'btn small ghost' + (imp ? ' on' : '')} onClick={() => { setImp(!imp); setMsg('') }}>⇩ dán bảng</button>
        <SearchBox value={q} onChange={setQ} placeholder="tìm nhân vật…" />
        {msg && <span className="nm-msg">{msg}</span>}
        <span className="nm-count">{shown.length === chars.length ? `${chars.length} nhân vật` : `${shown.length}/${chars.length} nhân vật`}</span>
      </div>
      {imp && <TableImport columns={COLS} existingCount={chars.length} onApply={doImport} onClose={() => setImp(false)} />}
      {!chars.length ? (
        <Empty>Chưa có nhân vật nào. Bấm “＋ thêm nhân vật” để bắt đầu — danh sách này cũng là nguồn chọn nhân vật ở tab Xưng hô.</Empty>
      ) : (
        <div className="nm-scroll">
          <table className="nm-table">
            <colgroup><col style={{ width: 44 }} /><col style={{ width: '20%' }} /><col style={{ width: '17%' }} /><col style={{ width: '19%' }} /><col /><col style={{ width: 44 }} /></colgroup>
            <thead>
              <tr>
                <th className="nm-idx">#</th>
                <th>Tên<small>tên nhân vật</small></th>
                <th>Ngôi 3<small>trong lời dẫn · hắn, nàng…</small></th>
                <th>Ngôi 3 trong đối thoại<small>người khác nói về họ · y, cô ta…</small></th>
                <th>Thân phận / ghi chú<small>chức vị, quan hệ, đặc điểm</small></th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td className="nm-idx">{chars.indexOf(c) + 1}</td>
                  <td><Cell single className="strong" value={c.name} placeholder="tên" autoFocus={focusId === c.id} onChange={(v) => set(c.id, 'name', v)} /></td>
                  <td><Cell single noCap value={c.third} placeholder="vd: hắn" onChange={(v) => set(c.id, 'third', v)} /></td>
                  <td><Cell single noCap value={c.dialogue} placeholder="vd: y" onChange={(v) => set(c.id, 'dialogue', v)} /></td>
                  <td><Cell noCap value={c.note} placeholder="thân phận, ghi chú…" onChange={(v) => set(c.id, 'note', v)} /></td>
                  <td className="nm-act"><DelBtn onClick={() => del(c)} /></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={6} className="nm-none">không tìm thấy nhân vật nào</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
