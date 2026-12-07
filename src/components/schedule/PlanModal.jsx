import { useMemo, useState } from 'react'
import { daysIn, parseKey, sid, splitCounts, weekdayMon, workDays } from '../../services/scheduleStore.js'

const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const OTHER = '__other'
const num = (v) => (v === '' || v == null ? NaN : Number(v))
const newRow = (books) => ({ id: sid(), bookId: books[0]?.id || OTHER, name: '', chFrom: '1', chTo: '' })

// Nhập / sửa một kế hoạch dịch của tháng: khoảng ngày, ngày nghỉ, các đầu truyện + khoảng chương.
export default function PlanModal({ month, plan, books, defaultFrom, onSave, onClose }) {
  const { y, m } = parseKey(month + '-01')
  const dim = daysIn(y, m)
  const [from, setFrom] = useState(String(plan?.from ?? defaultFrom))
  const [to, setTo] = useState(String(plan?.to ?? dim))
  const [skip, setSkip] = useState(plan?.skip || [])
  const [rows, setRows] = useState(() => plan
    ? plan.items.map((it) => ({ id: it.id, bookId: books.some((b) => b.id === it.bookId) ? it.bookId : OTHER, name: it.title, chFrom: String(it.chFrom), chTo: String(it.chTo) }))
    : [newRow(books)])

  const f = num(from), t = num(to)
  const rangeOk = Number.isInteger(f) && Number.isInteger(t) && f >= 1 && t <= dim && f <= t
  const days = rangeOk ? workDays(f, t, skip) : []
  const setRow = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const titleOf = (r) => (r.bookId === OTHER ? r.name.trim() : books.find((b) => b.id === r.bookId)?.title || '')

  const rowErr = (r) => {
    const a = num(r.chFrom), b = num(r.chTo)
    if (!titleOf(r)) return 'chọn truyện hoặc nhập tên truyện'
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) return 'nhập số chương hợp lệ (số nguyên từ 1)'
    if (a > b) return 'chương bắt đầu phải nhỏ hơn hoặc bằng chương kết thúc'
    return ''
  }
  const errors = []
  if (!rangeOk) errors.push(`khoảng ngày chưa hợp lệ (từ 1 đến ${dim}, ngày bắt đầu ≤ ngày kết thúc)`)
  else if (!days.length) errors.push('cần ít nhất một ngày làm việc (đừng bỏ tick hết)')
  if (!rows.length) errors.push('hãy thêm ít nhất một đầu truyện')
  rows.forEach((r, i) => { const e = rowErr(r); if (e) errors.push(`truyện ${i + 1}: ${e}`) })

  const total = rows.reduce((s, r) => s + (rowErr(r) ? 0 : num(r.chTo) - num(r.chFrom) + 1), 0)
  const counts = useMemo(() => (days.length && total ? splitCounts(total, days.length) : []), [days.length, total])
  const min = counts.length ? Math.min(...counts) : 0, max = counts.length ? Math.max(...counts) : 0

  const toggleDay = (d) => setSkip((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]))
  // Chọn / bỏ chọn tất cả các ngày đang hiển thị (từ ngày → đến ngày)
  const allOn = rangeOk && days.length === t - f + 1
  const toggleAll = () => {
    if (!rangeOk) return
    setSkip(allOn ? Array.from({ length: t - f + 1 }, (_, i) => f + i) : [])
  }

  const save = () => {
    if (errors.length) return
    onSave({
      id: plan?.id || sid(), month, from: f, to: t, skip: skip.filter((d) => d >= f && d <= t),
      items: rows.map((r) => ({ id: r.id, bookId: r.bookId === OTHER ? '' : r.bookId, title: titleOf(r), chFrom: num(r.chFrom), chTo: num(r.chTo) })),
    })
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <h2>{plan ? 'sửa công việc' : 'nhập công việc'} <span className="count">tháng {m + 1}/{y}</span></h2>

        <div className="group">KHOẢNG NGÀY</div>
        <div className="sch-range">
          <label>từ ngày<input type="number" min="1" max={dim} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>đến ngày<input type="number" min="1" max={dim} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>

        {rangeOk && (
          <>
            <div className="group">NGÀY LÀM VIỆC <span className="count">bỏ tick = ngày nghỉ</span></div>
            <div className="sch-days">
              {Array.from({ length: t - f + 1 }, (_, i) => f + i).map((d) => {
                const on = !skip.includes(d)
                return (
                  <button type="button" key={d} className={'sch-day-chip' + (on ? ' on' : '')} onClick={() => toggleDay(d)} aria-pressed={on}>
                    <small>{WD[weekdayMon(y, m, d)]}</small>{d}
                  </button>
                )
              })}
            </div>
            <div><button type="button" className="btn small ghost" onClick={toggleAll}>{allOn ? 'bỏ chọn tất cả ngày' : 'chọn tất cả ngày'}</button></div>
          </>
        )}

        <div className="group">CÁC ĐẦU TRUYỆN</div>
        {!books.length && <p className="note" style={{ margin: 0, textAlign: 'left' }}>kệ sách đang trống — bạn vẫn có thể nhập tên truyện thủ công.</p>}
        {rows.map((r) => {
          const book = books.find((b) => b.id === r.bookId)
          return (
            <div key={r.id} className="sch-item">
              <div className="sch-item-top">
                <select value={r.bookId} onChange={(e) => setRow(r.id, { bookId: e.target.value })}>
                  {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
                  <option value={OTHER}>— nhập tên khác —</option>
                </select>
                <button type="button" className="mini-x" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} title="Bỏ truyện này">✕</button>
              </div>
              {r.bookId === OTHER && <input placeholder="tên truyện" value={r.name} onChange={(e) => setRow(r.id, { name: e.target.value })} />}
              <div className="sch-range">
                <label>từ chương<input type="number" min="1" value={r.chFrom} onChange={(e) => setRow(r.id, { chFrom: e.target.value })} /></label>
                <label>đến chương<input type="number" min="1" value={r.chTo} onChange={(e) => setRow(r.id, { chTo: e.target.value })} /></label>
              </div>
              {book?.chapters !== undefined && <small className="sch-hint">truyện này hiện có {book.chapters} chương trong kho</small>}
            </div>
          )
        })}
        <div><button type="button" className="btn small ghost" onClick={() => setRows((rs) => [...rs, newRow(books)])}>+ thêm đầu truyện</button></div>

        <div className="group">XEM TRƯỚC</div>
        {errors.length ? (
          <div className="warn-box">{errors.map((e, i) => <div key={i}>• {e}</div>)}</div>
        ) : (
          <div className="ok-box">
            {total} chương chia cho {days.length} ngày → mỗi ngày {min === max ? `${max}` : `${min}–${max}`} chương
            {min !== max && ' (chênh nhau không quá 1)'}
          </div>
        )}

        <div className="actions">
          <button className="btn small ghost" onClick={onClose}>hủy</button>
          <button className="btn small" onClick={save} disabled={errors.length > 0} style={errors.length ? { opacity: .5 } : null}>{plan ? 'lưu thay đổi' : 'lưu & tự chia chương'}</button>
        </div>
      </div>
    </div>
  )
}
