import { useLayoutEffect, useRef, useState } from 'react'

// Thanh chọn truyện (trên kệ sách) và chương (heading H1 trong mục lục Novel Library), cùng các nút thao tác.
// Bố cục canh hai mép đúng bằng bảng RAW | QT | DỊCH bên dưới (mép trái ô RAW tới mép phải ô DỊCH), các box cách đều nhau.
// Mặc định tất cả nằm một hàng với hai ô chọn ngắn. Nếu tên truyện không vừa ô chọn thì ô truyện chiếm một hàng riêng;
// nếu tên chương không vừa thì ô truyện một hàng, ô chương một hàng, các nút còn lại một hàng.
// Tên chương không sửa ở đây: nó lấy từ ô DỊCH có định dạng H1 (lưu chương vào kệ thì tên được cập nhật).
// Hai ô chọn chỉ hiện khi đã có dữ liệu: chưa có truyện nào thì chỉ có nút "+ truyện mới".

// Bề rộng chữ (px) của chuỗi theo đúng font của ô chọn; dùng để biết tên có vừa ô chọn ngắn hay không
let canvas
function textWidth(el, text) {
  if (!el) return 0
  canvas = canvas || document.createElement('canvas')
  const ctx = canvas.getContext('2d'), cs = getComputedStyle(el)
  ctx.font = cs.font || `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  return ctx.measureText(text).width
}
// Phần ô chọn không dành cho chữ: lề trong hai bên + viền + mũi tên
const CHROME = 48

export default function ProjectBar({ books, chapters, cur, onGoto, actions, status, onSaveShelf, savedAt }) {
  const hasBook = books.length > 0
  const hasChap = chapters.length > 0 && cur.c
  const label = { dirty: '● chưa lưu', saving: '… đang lưu', saved: '✓ đã lưu', error: '⚠ lưu lỗi' }[status]
  const bookRef = useRef(null), chapRef = useRef(null)
  const [long, setLong] = useState({ book: false, chap: false })

  const bookTitle = books.find((b) => b.id === cur.p)?.title || ''
  const chap = chapters.find((c) => c.id === cur.c)
  const chapTitle = chap ? chap.title + (savedAt[chap.id] ? ' ✓' : '') : ''

  // Đo lại khi đổi truyện/chương, đổi tên, hoặc khi font tải xong
  useLayoutEffect(() => {
    const measure = () => {
      const bw = bookRef.current ? parseFloat(getComputedStyle(bookRef.current).getPropertyValue('--short-w')) : 0
      const cw = chapRef.current ? parseFloat(getComputedStyle(chapRef.current).getPropertyValue('--short-w')) : 0
      const book = !!bookRef.current && textWidth(bookRef.current, bookTitle) > (bw || 200) - CHROME
      const chap = !!chapRef.current && textWidth(chapRef.current, chapTitle) > (cw || 150) - CHROME
      setLong((o) => (o.book === book && o.chap === chap ? o : { book, chap }))
    }
    measure()
    document.fonts?.ready.then(measure)
  }, [bookTitle, chapTitle, hasBook, hasChap])

  // Tên chương dài thì cả hai ô chọn đều tách hàng
  const bookOwnRow = long.book || long.chap
  return (
    <div className="project-bar">
      <div className={'pb-main' + (hasBook ? '' : ' solo') + (bookOwnRow ? ' split' : '')}>
        {hasBook && (
          <select ref={bookRef} className={'pb-book' + (bookOwnRow ? ' own-row' : '')} value={cur.p || ''} onChange={(e) => onGoto(e.target.value, null)}>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </select>
        )}
        {hasBook && hasChap && (
          <select ref={chapRef} className={'pb-chap' + (long.chap ? ' own-row' : '')} value={cur.c} onChange={(e) => onGoto(cur.p, e.target.value)}>
            {chapters.map((c) => <option key={c.id} value={c.id}>{c.title}{savedAt[c.id] ? ' ✓' : ''}</option>)}
          </select>
        )}
        <button className="btn small" onClick={actions.addBook}>＋ truyện mới</button>
        {hasBook && <button className="btn small" onClick={actions.addChapter}>＋ chương mới</button>}
        {hasBook && <button className="btn small ghost" onClick={actions.renameBook}>sửa tên truyện</button>}
        {hasBook && <button className="btn small ghost" onClick={actions.deleteBook}>xóa truyện</button>}
        {hasChap && <button className="btn small ghost" onClick={actions.deleteChapter}>xóa chương</button>}
      </div>
      {hasChap && (
        <div className="pb-save">
          <button className="btn small" onClick={onSaveShelf}>lưu chương vào kệ</button>
          <span className={'save-state ' + status}>{label}</span>
          {savedAt[cur.c] && <span className="chip">✓ đã lưu vào kệ {new Date(savedAt[cur.c]).toLocaleString('vi-VN')}</span>}
        </div>
      )}
    </div>
  )
}
