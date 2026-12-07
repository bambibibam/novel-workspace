import { useEffect, useState } from 'react'
import { newId } from '../../../services/namesStore.js'
import { Cell, DelBtn, Empty, SearchBox, matches } from './NamesUi.jsx'
import TableImport from './TableImport.jsx'
import { nameKey } from './tableParse.js'

const COLS = [
  { key: 'a', label: 'Nhân vật A', alias: ['a', 'nhan vat 1'] },
  { key: 'b', label: 'Nhân vật B', alias: ['b', 'nhan vat 2'] },
  { key: 'ab', label: 'A gọi B', alias: ['a goi b', 'a -> b', 'a xung ho b'] },
  { key: 'ba', label: 'B gọi A', alias: ['b goi a', 'b -> a', 'b xung ho a'] },
  { key: 'note', label: 'Ghi chú', alias: ['hoan canh'] },
]
const EXTRA = {
  initial: { autoAdd: true },
  render: (o, set) => <label className="check"><input type="checkbox" checked={o.autoAdd} onChange={(e) => set({ ...o, autoAdd: e.target.checked })} /> tự thêm nhân vật chưa có vào tab Nhân vật</label>,
}

// Tab "Xưng hô": chọn nhân vật A (thanh thả xuống hoặc danh sách bên trái); mỗi dòng là một quan hệ với nhân vật B,
// gồm 2 chiều A gọi B / B gọi A. Một nhân vật có thể có nhiều quan hệ. Mỗi quan hệ chỉ lưu MỘT lần nhưng hiện ở cả hai nhân vật
// (nhìn từ B thì hai chiều được đổi chỗ), nên sửa ở đâu cũng khớp.
export default function AddressTab({ names, update }) {
  const { chars, addr } = names
  const label = (c) => (c && c.name.trim()) || '(chưa đặt tên)'
  const byId = Object.fromEntries(chars.map((c) => [c.id, c]))
  const [sel, setSel] = useState(chars[0] ? chars[0].id : '')
  const [q, setQ] = useState('')
  const [imp, setImp] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (!byId[sel] && chars[0]) setSel(chars[0].id) }, [chars.length])

  const countOf = (id) => addr.filter((r) => r.a === id || r.b === id).length
  const A = byId[sel]
  const rels = addr.filter((r) => r.a === sel || r.b === sel)
  const setRel = (id, patch) => update((n) => ({ ...n, addr: n.addr.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  const add = () => update((n) => ({ ...n, addr: [...n.addr, { id: newId(), a: sel, b: '', ab: '', ba: '', note: '' }] }))
  const del = (r) => { if (window.confirm('Xóa quan hệ xưng hô này?')) update((n) => ({ ...n, addr: n.addr.filter((x) => x.id !== r.id) })) }

  // Dán bảng: mỗi hàng = A | B | A gọi B | B gọi A | ghi chú. Tên nhân vật được khớp với tab Nhân vật (không phân biệt hoa thường / dấu).
  const doImport = (rows, { replace, merge, autoAdd }) => {
    const nc = [...chars], ids = new Map(chars.map((c) => [nameKey(c.name), c.id]))
    let newChars = 0, skipped = 0, added = 0, updated = 0
    const resolve = (name) => {
      const k = nameKey(name); if (!k) return null
      if (ids.has(k)) return ids.get(k)
      if (!autoAdd) return null
      const id = newId(); nc.push({ id, name: name.trim(), third: '', dialogue: '', note: '' }); ids.set(k, id); newChars++; return id
    }
    const list = replace ? [] : addr.map((r) => ({ ...r }))
    const pk = (r) => [r.a, r.b].sort().join('|') + '|' + nameKey(r.note)
    const idx = new Map(); list.forEach((r, i) => { if (!idx.has(pk(r))) idx.set(pk(r), i) })
    rows.forEach((r) => {
      const a = resolve(r.a), b = resolve(r.b)
      if (!a || !b || a === b) { skipped++; return }
      const rel = { a, b, ab: r.ab, ba: r.ba, note: r.note }, k = pk(rel)
      if (merge && idx.has(k)) {
        const cur = list[idx.get(k)], same = cur.a === a
        const p = {}; const ab = same ? 'ab' : 'ba', ba = same ? 'ba' : 'ab'
        if (rel.ab) p[ab] = rel.ab; if (rel.ba) p[ba] = rel.ba
        list[idx.get(k)] = { ...cur, ...p }; updated++; return
      }
      list.push({ ...rel, id: newId() }); idx.set(k, list.length - 1); added++
    })
    update((n) => ({ ...n, chars: nc, addr: list }))
    setImp(false)
    setMsg(`Đã nhập: thêm ${added}, cập nhật ${updated}` + (newChars ? `, thêm ${newChars} nhân vật mới` : '') + (skipped ? `, bỏ qua ${skipped} dòng (thiếu hoặc không khớp tên)` : '') + '.')
  }

  if (!chars.length) return (
    <div className="nm-pane">
      <div className="nm-bar"><button className={'btn small ghost' + (imp ? ' on' : '')} onClick={() => setImp(!imp)}>⇩ dán bảng xưng hô từ Excel</button></div>
      {imp && <TableImport columns={COLS} extra={EXTRA} existingCount={0} mergeLabel="cặp trùng thì cập nhật, không thêm mới" onApply={doImport} onClose={() => setImp(false)} />}
      <Empty>Chưa có nhân vật nào. Hãy thêm nhân vật ở tab “Nhân vật” trước, rồi quay lại đây để chọn A và B — hoặc dán thẳng bảng xưng hô, web sẽ tự tạo nhân vật từ cột A và B.</Empty>
    </div>
  )

  const side = chars.filter((c) => matches(q, c.name, c.third))
  return (
    <div className="nm-pane nm-split">
      <aside className="nm-side">
        <SearchBox value={q} onChange={setQ} placeholder="tìm nhân vật…" />
        <ul>
          {side.map((c) => (
            <li key={c.id} className={c.id === sel ? 'on' : ''} onClick={() => setSel(c.id)}>
              <span className="nm-side-name">{label(c)}</span>
              <span className={'nm-badge' + (countOf(c.id) ? '' : ' zero')}>{countOf(c.id)}</span>
            </li>
          ))}
          {!side.length && <li className="nm-none">không tìm thấy</li>}
        </ul>
      </aside>

      <section className="nm-main">
        <div className="nm-bar">
          <span className="nm-who">Nhân vật A</span>
          <select className="nm-select big" value={sel} onChange={(e) => setSel(e.target.value)}>
            {chars.map((c) => <option key={c.id} value={c.id}>{label(c)}</option>)}
          </select>
          {A && A.note && <span className="nm-sub" title={A.note}>{A.note}</span>}
          {msg && <span className="nm-msg">{msg}</span>}
          <span className="nm-count">{rels.length} quan hệ</span>
          <button className="btn small" onClick={add}>＋ thêm quan hệ</button>
          <button className={'btn small ghost' + (imp ? ' on' : '')} onClick={() => { setImp(!imp); setMsg('') }}>⇩ dán bảng</button>
        </div>
        {imp && <TableImport columns={COLS} extra={EXTRA} existingCount={addr.length} mergeLabel="cặp trùng thì cập nhật, không thêm mới" onApply={doImport} onClose={() => setImp(false)} />}

        {!rels.length ? (
          <Empty>“{label(A)}” chưa có quan hệ xưng hô nào. Bấm “＋ thêm quan hệ”, chọn nhân vật B rồi điền cách hai bên gọi nhau.</Empty>
        ) : (
          <div className="nm-scroll">
            <table className="nm-table">
              <colgroup><col style={{ width: 44 }} /><col style={{ width: '24%' }} /><col style={{ width: '22%' }} /><col style={{ width: '22%' }} /><col /><col style={{ width: 44 }} /></colgroup>
              <thead>
                <tr>
                  <th className="nm-idx">#</th>
                  <th>Nhân vật B</th>
                  <th className="dir-a"><span className="nm-arrow">A → B</span>{label(A)} gọi B<small>cách A xưng / gọi B</small></th>
                  <th className="dir-b"><span className="nm-arrow">B → A</span>B gọi {label(A)}<small>cách B xưng / gọi A</small></th>
                  <th>Ghi chú<small>hoàn cảnh áp dụng</small></th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rels.map((r, i) => {
                  const aSide = r.a === sel
                  const otherId = aSide ? r.b : r.a
                  const mine = aSide ? 'ab' : 'ba', theirs = aSide ? 'ba' : 'ab'
                  return (
                    <tr key={r.id}>
                      <td className="nm-idx">{i + 1}</td>
                      <td>
                        <select className={'nm-select' + (otherId ? '' : ' empty')} value={otherId} onChange={(e) => setRel(r.id, aSide ? { b: e.target.value } : { a: e.target.value })}>
                          <option value="">— chọn nhân vật B —</option>
                          {chars.filter((c) => c.id !== sel).map((c) => <option key={c.id} value={c.id}>{label(c)}</option>)}
                        </select>
                      </td>
                      <td className="dir-a"><Cell single noCap value={r[mine]} placeholder="vd: ta – ngươi" onChange={(v) => setRel(r.id, { [mine]: v })} /></td>
                      <td className="dir-b"><Cell single noCap value={r[theirs]} placeholder="vd: tại hạ – tiền bối" onChange={(v) => setRel(r.id, { [theirs]: v })} /></td>
                      <td><Cell noCap value={r.note} placeholder="vd: khi ở nơi công khai" onChange={(v) => setRel(r.id, { note: v })} /></td>
                      <td className="nm-act"><DelBtn onClick={() => del(r)} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
