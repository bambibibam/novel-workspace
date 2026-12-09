import { useEffect, useState } from 'react'
import { dbGet, dbSet } from '../../services/db.js'
import { buildTitle } from '../../services/postExport.js'

// Cửa sổ "xuất file để đăng VT": chọn khoảng chương + (tùy chọn) thêm trung tố / hậu tố vào tiêu đề chương.
// Cài đặt được nhớ riêng cho từng truyện (khóa 'libVt' ở IndexedDB).
export default function VtExportModal({ bookId, chapters, busy, onExport, onClose }) {
  const last = chapters.length - 1
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(last)
  const [edit, setEdit] = useState(false) // ô "chỉnh sửa tiêu đề"
  const [infixOn, setInfixOn] = useState(false)
  const [infix, setInfix] = useState('')
  const [suffixOn, setSuffixOn] = useState(false)
  const [suffix, setSuffix] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let live = true
    dbGet('libVt').then((all) => {
      const s = all && all[bookId]
      if (live && s) { setEdit(!!s.edit); setInfixOn(!!s.infixOn); setInfix(s.infix || ''); setSuffixOn(!!s.suffixOn); setSuffix(s.suffix || '') }
      if (live) setReady(true)
    }).catch(() => live && setReady(true))
    return () => { live = false }
  }, [bookId])

  const opts = { infix: edit && infixOn ? infix : '', suffix: edit && suffixOn ? suffix : '' }
  const bad = from > to
  const count = bad ? 0 : to - from + 1
  const sample = (i) => (chapters[i] ? buildTitle(chapters[i], opts, i - from + 1) : '')

  const go = async () => {
    const all = (await dbGet('libVt').catch(() => null)) || {}
    all[bookId] = { edit, infixOn, infix, suffixOn, suffix }
    dbSet('libVt', all).catch(() => {})
    onExport({ from, to, opts })
  }

  const check = (checked, onChange, children) => (
    <label className="vt-check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}</label>
  )
  const range = (value, set) => (
    <select value={value} onChange={(e) => set(+e.target.value)}>
      {chapters.map((t, i) => <option key={i} value={i}>{i + 1}. {t}</option>)}
    </select>
  )

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <h2>xuất file để đăng VT</h2>
        <p className="note-inline">File DOCX không có heading, không trang bìa/trang tựa. Tên chương là dòng chữ thường để web đăng tự tách chương (cần dạng "Chương x: tên chương").</p>

        {!chapters.length ? <p className="warn-box">Truyện chưa có chương nào (heading H1) để xuất.</p> : (
          <>
            <div className="group">CẮT NỘI DUNG ĐĂNG</div>
            <label>từ chương{range(from, setFrom)}</label>
            <label>đến chương{range(to, setTo)}</label>
            {bad ? <p className="warn-box">Chương bắt đầu phải đứng trước (hoặc trùng) chương kết thúc.</p> : <p className="note-inline">sẽ xuất {count} chương.</p>}

            <div className="group">TIÊU ĐỀ</div>
            {check(edit, setEdit, 'chỉnh sửa tiêu đề')}
            {edit && (
              <div className="vt-sub">
                {check(suffixOn, setSuffixOn, <>thêm hậu tố tiêu đề <span className="note-inline">"Chương 1" → "Chương 1: hậu tố"</span></>)}
                {suffixOn && <input placeholder="hậu tố tiêu đề" value={suffix} onChange={(e) => setSuffix(e.target.value)} />}
                {check(infixOn, setInfixOn, <>thêm trung tố tiêu đề <span className="note-inline">"Chương 1: abc" → "Chương 1: trung tố - abc"</span></>)}
                {infixOn && <input placeholder="trung tố tiêu đề" value={infix} onChange={(e) => setInfix(e.target.value)} />}
                {(suffixOn || infixOn) && <p className="note-inline">Nếu bật cả hai: "Chương x: trung tố - tên cũ - hậu tố". Ô nào để trống thì bỏ qua. Gõ (number) để tự thay bằng số thứ tự trong khoảng đã chọn (chương đầu tiên = 1), ví dụ "NGƯỜI CANH GIỮ (number)" → "NGƯỜI CANH GIỮ (1)", "(2)"…</p>}
              </div>
            )}
            {!edit && <p className="note-inline">Không chỉnh sửa: giữ nguyên tiêu đề hiện có, xuất thẳng để đăng.</p>}

            {!bad && (
              <div className="vt-preview">
                <div className="note-inline">xem trước tiêu đề:</div>
                <div>{sample(from)}</div>
                {count > 1 && <div>{sample(to)}</div>}
              </div>
            )}
          </>
        )}

        <div className="actions">
          <button className="btn small ghost" onClick={onClose}>hủy</button>
          <button className="btn small" disabled={busy || !ready || bad || !chapters.length} onClick={go}>{busy ? 'đang xuất…' : 'xuất DOCX'}</button>
        </div>
      </div>
    </div>
  )
}
