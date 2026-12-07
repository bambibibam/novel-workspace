import { useEffect, useState } from 'react'
import { newId } from '../../../services/namesStore.js'
import { Cell, DelBtn, Empty, SearchBox, matches } from './NamesUi.jsx'

// Tab "Xưng hô": chọn nhân vật A (thanh thả xuống hoặc danh sách bên trái); mỗi dòng là một quan hệ với nhân vật B,
// gồm 2 chiều A gọi B / B gọi A. Một nhân vật có thể có nhiều quan hệ. Mỗi quan hệ chỉ lưu MỘT lần nhưng hiện ở cả hai nhân vật
// (nhìn từ B thì hai chiều được đổi chỗ), nên sửa ở đâu cũng khớp.
export default function AddressTab({ names, update }) {
  const { chars, addr } = names
  const label = (c) => (c && c.name.trim()) || '(chưa đặt tên)'
  const byId = Object.fromEntries(chars.map((c) => [c.id, c]))
  const [sel, setSel] = useState(chars[0] ? chars[0].id : '')
  const [q, setQ] = useState('')
  useEffect(() => { if (!byId[sel] && chars[0]) setSel(chars[0].id) }, [chars.length])

  const countOf = (id) => addr.filter((r) => r.a === id || r.b === id).length
  const A = byId[sel]
  const rels = addr.filter((r) => r.a === sel || r.b === sel)
  const setRel = (id, patch) => update((n) => ({ ...n, addr: n.addr.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  const add = () => update((n) => ({ ...n, addr: [...n.addr, { id: newId(), a: sel, b: '', ab: '', ba: '', note: '' }] }))
  const del = (r) => { if (window.confirm('Xóa quan hệ xưng hô này?')) update((n) => ({ ...n, addr: n.addr.filter((x) => x.id !== r.id) })) }

  if (!chars.length) return <div className="nm-pane"><Empty>Chưa có nhân vật nào. Hãy thêm nhân vật ở tab “Nhân vật” trước, rồi quay lại đây để chọn A và B.</Empty></div>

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
          <span className="nm-count">{rels.length} quan hệ</span>
          <button className="btn small" onClick={add}>＋ thêm quan hệ</button>
        </div>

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
                      <td className="dir-a"><Cell single value={r[mine]} placeholder="vd: ta – ngươi" onChange={(v) => setRel(r.id, { [mine]: v })} /></td>
                      <td className="dir-b"><Cell single value={r[theirs]} placeholder="vd: tại hạ – tiền bối" onChange={(v) => setRel(r.id, { [theirs]: v })} /></td>
                      <td><Cell value={r.note} placeholder="vd: khi ở nơi công khai" onChange={(v) => setRel(r.id, { note: v })} /></td>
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
