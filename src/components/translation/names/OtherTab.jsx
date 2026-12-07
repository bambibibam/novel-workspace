import { useState } from 'react'
import { OTHER_CATS, newId } from '../../../services/namesStore.js'
import { Cell, DelBtn, Empty, SearchBox, matches } from './NamesUi.jsx'

// Tab "Khác": địa danh, tổ chức, câu nói, thuật ngữ, sinh vật — mỗi mục một bảng gốc | dịch | ghi chú
export default function OtherTab({ names, update }) {
  const [cat, setCat] = useState('place')
  const [q, setQ] = useState('')
  const [focusId, setFocusId] = useState(null)
  const meta = OTHER_CATS.find((c) => c.key === cat)
  const list = names.other[cat] || []
  const edit = (fn) => update((n) => ({ ...n, other: { ...n.other, [cat]: fn(n.other[cat] || []) } }))
  const set = (id, field, v) => edit((l) => l.map((x) => (x.id === id ? { ...x, [field]: v } : x)))
  const add = () => { const id = newId(); setQ(''); setFocusId(id); edit((l) => [...l, { id, src: '', vi: '', note: '' }]) }
  const del = (x) => { if (window.confirm(`Xóa dòng "${(x.src || x.vi || '(trống)').slice(0, 40)}"?`)) edit((l) => l.filter((y) => y.id !== x.id)) }
  const shown = list.filter((x) => matches(q, x.src, x.vi, x.note))
  const long = cat === 'quote'
  return (
    <div className="nm-pane">
      <div className="nm-pills">
        {OTHER_CATS.map((c) => (
          <button key={c.key} className={'nm-pill' + (c.key === cat ? ' on' : '')} onClick={() => { setCat(c.key); setQ('') }}>
            {c.label}<span className="nm-badge">{(names.other[c.key] || []).length}</span>
          </button>
        ))}
      </div>
      <div className="nm-bar">
        <button className="btn small" onClick={add}>＋ thêm {meta.label.toLowerCase()}</button>
        <SearchBox value={q} onChange={setQ} placeholder={`tìm trong ${meta.label.toLowerCase()}…`} />
        <span className="nm-count">{shown.length === list.length ? `${list.length} mục` : `${shown.length}/${list.length} mục`}</span>
      </div>
      {!list.length ? (
        <Empty>Chưa có mục “{meta.label}” nào. Bấm “＋ thêm {meta.label.toLowerCase()}” để ghi lại.</Empty>
      ) : (
        <div className="nm-scroll">
          <table className="nm-table">
            <colgroup><col style={{ width: 44 }} /><col style={{ width: long ? '34%' : '26%' }} /><col style={{ width: long ? '34%' : '26%' }} /><col /><col style={{ width: 44 }} /></colgroup>
            <thead>
              <tr><th className="nm-idx">#</th><th>{meta.src}</th><th>{meta.vi}</th><th>{meta.note}</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.id}>
                  <td className="nm-idx">{list.indexOf(x) + 1}</td>
                  <td><Cell single={!long} className="strong" value={x.src} placeholder={meta.src.toLowerCase()} autoFocus={focusId === x.id} onChange={(v) => set(x.id, 'src', v)} /></td>
                  <td><Cell single={!long} value={x.vi} placeholder={meta.vi.toLowerCase()} onChange={(v) => set(x.id, 'vi', v)} /></td>
                  <td><Cell value={x.note} placeholder={meta.note.toLowerCase()} onChange={(v) => set(x.id, 'note', v)} /></td>
                  <td className="nm-act"><DelBtn onClick={() => del(x)} /></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={5} className="nm-none">không tìm thấy mục nào</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
