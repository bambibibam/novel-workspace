import { useState } from 'react'
import { newId } from '../../../services/namesStore.js'
import { Cell, DelBtn, Empty, SearchBox, matches } from './NamesUi.jsx'

// Tab "Nhân vật": 4 cột — tên | ngôi 3 | ngôi 3 trong đối thoại | thân phận / ghi chú
export default function CharactersTab({ names, update }) {
  const { chars } = names
  const [q, setQ] = useState('')
  const [focusId, setFocusId] = useState(null)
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
  const shown = chars.filter((c) => matches(q, c.name, c.third, c.dialogue, c.note))
  return (
    <div className="nm-pane">
      <div className="nm-bar">
        <button className="btn small" onClick={add}>＋ thêm nhân vật</button>
        <SearchBox value={q} onChange={setQ} placeholder="tìm nhân vật…" />
        <span className="nm-count">{shown.length === chars.length ? `${chars.length} nhân vật` : `${shown.length}/${chars.length} nhân vật`}</span>
      </div>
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
                  <td><Cell single value={c.third} placeholder="vd: hắn" onChange={(v) => set(c.id, 'third', v)} /></td>
                  <td><Cell single value={c.dialogue} placeholder="vd: y" onChange={(v) => set(c.id, 'dialogue', v)} /></td>
                  <td><Cell value={c.note} placeholder="thân phận, ghi chú…" onChange={(v) => set(c.id, 'note', v)} /></td>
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
