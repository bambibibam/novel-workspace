import { useState } from 'react'
import { OTHER_CATS, newId } from '../../../services/namesStore.js'
import { Cell, DelBtn, Empty, SearchBox, matches } from './NamesUi.jsx'
import TableImport from './TableImport.jsx'
import { applyRows, nameKey } from './tableParse.js'

// Tab "Khác": địa danh, tổ chức, câu nói, thuật ngữ, sinh vật — mỗi mục một bảng gốc | dịch | ghi chú
export default function OtherTab({ names, update }) {
  const [cat, setCat] = useState('place')
  const [q, setQ] = useState('')
  const [focusId, setFocusId] = useState(null)
  const [imp, setImp] = useState(false)
  const [msg, setMsg] = useState('')
  const meta = OTHER_CATS.find((c) => c.key === cat)
  const list = names.other[cat] || []
  const edit = (fn) => update((n) => ({ ...n, other: { ...n.other, [cat]: fn(n.other[cat] || []) } }))
  const set = (id, field, v) => edit((l) => l.map((x) => (x.id === id ? { ...x, [field]: v } : x)))
  const add = () => { const id = newId(); setQ(''); setFocusId(id); edit((l) => [...l, { id, src: '', vi: '', note: '' }]) }
  const del = (x) => { if (window.confirm(`Xóa dòng "${(x.src || x.vi || '(trống)').slice(0, 40)}"?`)) edit((l) => l.filter((y) => y.id !== x.id)) }
  const shown = list.filter((x) => matches(q, x.src, x.vi, x.note))
  const long = cat === 'quote'
  const hasSrc = !(names.noSrc || {})[cat]   // bỏ tick = không có ô bản gốc, mục này là danh sách ghi chú thông thường
  const setHasSrc = (on) => update((n) => ({ ...n, noSrc: { ...(n.noSrc || {}), [cat]: !on } }))
  const viLabel = hasSrc ? meta.vi : 'Nội dung'
  const cols = [
    ...(hasSrc ? [{ key: 'src', label: meta.src, alias: ['goc', 'ten goc', 'tieng trung', 'raw', 'han'] }] : []),
    { key: 'vi', label: viLabel, alias: ['dich', 'ban dich', 'han viet', 'viet'] },
    { key: 'note', label: meta.note, alias: ['ghi chu', 'giai thich', 'ngu canh'] },
  ]
  const kOf = (x) => nameKey((hasSrc && x.src) || x.vi)
  const doImport = (rows, { replace, merge }) => {
    rows = rows.filter((r) => (r.src || '').trim() || (r.vi || '').trim())
    if (!rows.length) { setMsg('Không có dòng nào có nội dung.'); return }
    const { list, added, updated } = applyRows({ existing: list, rows, keyOf: kOf, replace, merge })
    edit(() => list); setImp(false); setMsg(`Đã nhập: thêm ${added}, cập nhật ${updated}.`)
  }
  return (
    <div className="nm-pane">
      <div className="nm-pills">
        {OTHER_CATS.map((c) => (
          <button key={c.key} className={'nm-pill' + (c.key === cat ? ' on' : '')} onClick={() => { setCat(c.key); setQ(''); setImp(false); setMsg('') }}>
            {c.label}<span className="nm-badge">{(names.other[c.key] || []).length}</span>
          </button>
        ))}
      </div>
      <div className="nm-bar">
        <button className="btn small" onClick={add}>＋ thêm {meta.label.toLowerCase()}</button>
        <button className={'btn small ghost' + (imp ? ' on' : '')} onClick={() => { setImp(!imp); setMsg('') }}>⇩ dán bảng</button>
        <SearchBox value={q} onChange={setQ} placeholder={`tìm trong ${meta.label.toLowerCase()}…`} />
        <label className="check"><input type="checkbox" checked={hasSrc} onChange={(e) => setHasSrc(e.target.checked)} /> có ô bản gốc</label>
        {msg && <span className="nm-msg">{msg}</span>}
        <span className="nm-count">{shown.length === list.length ? `${list.length} mục` : `${shown.length}/${list.length} mục`}</span>
      </div>
      {imp && <TableImport key={cat + hasSrc} columns={cols} existingCount={list.length} onApply={doImport} onClose={() => setImp(false)} />}
      {!list.length ? (
        <Empty>Chưa có mục “{meta.label}” nào. Bấm “＋ thêm {meta.label.toLowerCase()}” để ghi lại.</Empty>
      ) : (
        <div className="nm-scroll">
          <table className="nm-table">
            <colgroup><col style={{ width: 44 }} />{hasSrc && <col style={{ width: long ? '34%' : '26%' }} />}<col style={{ width: long ? '34%' : '26%' }} /><col /><col style={{ width: 44 }} /></colgroup>
            <thead>
              <tr><th className="nm-idx">#</th>{hasSrc && <th>{meta.src}</th>}<th>{viLabel}</th><th>{meta.note}</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.id}>
                  <td className="nm-idx">{list.indexOf(x) + 1}</td>
                  {hasSrc && <td><Cell single={!long} className="strong" value={x.src} placeholder={meta.src.toLowerCase()} autoFocus={focusId === x.id} onChange={(v) => set(x.id, 'src', v)} /></td>}
                  <td><Cell single={!long} className={hasSrc ? '' : 'strong'} value={x.vi} placeholder={viLabel.toLowerCase()} autoFocus={!hasSrc && focusId === x.id} onChange={(v) => set(x.id, 'vi', v)} /></td>
                  <td><Cell value={x.note} placeholder={meta.note.toLowerCase()} onChange={(v) => set(x.id, 'note', v)} /></td>
                  <td className="nm-act"><DelBtn onClick={() => del(x)} /></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={hasSrc ? 5 : 4} className="nm-none">không tìm thấy mục nào</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
