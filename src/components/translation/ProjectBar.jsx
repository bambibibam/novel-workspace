// Thanh chọn truyện (trên kệ sách) và chương (heading H1 trong mục lục Novel Library), cùng các nút thao tác.
// Bố cục một hàng, canh hai mép đúng bằng bảng RAW | QT | DỊCH bên dưới: bên trái là chọn + thao tác, bên phải là trạng thái lưu và nút "lưu chương vào kệ".
// Tên chương không sửa ở đây: nó lấy từ ô DỊCH có định dạng H1 (lưu chương vào kệ thì tên được cập nhật).
// Hai ô chọn chỉ hiện khi đã có dữ liệu: chưa có truyện nào thì chỉ có nút "+ truyện mới".
export default function ProjectBar({ books, chapters, cur, onGoto, actions, status, onSaveShelf, savedAt }) {
  const hasBook = books.length > 0
  const hasChap = chapters.length > 0 && cur.c
  const label = { dirty: '● chưa lưu', saving: '… đang lưu', saved: '✓ đã lưu', error: '⚠ lưu lỗi' }[status]
  return (
    <div className="project-bar">
      {hasBook && (
        <select className="pb-book" value={cur.p || ''} onChange={(e) => onGoto(e.target.value, null)}>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
      )}
      {hasBook && hasChap && (
        <select className="pb-chap" value={cur.c} onChange={(e) => onGoto(cur.p, e.target.value)}>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.title}{savedAt[c.id] ? ' ✓' : ''}</option>)}
        </select>
      )}
      {hasBook && <span className="bar-sep" />}
      <button className="btn small" onClick={actions.addBook}>＋ truyện mới</button>
      {hasBook && <button className="btn small" onClick={actions.addChapter}>＋ chương mới</button>}
      {hasBook && <span className="bar-sep" />}
      {hasBook && <button className="btn small ghost" onClick={actions.renameBook}>sửa tên truyện</button>}
      {hasBook && <button className="btn small ghost" onClick={actions.deleteBook}>xóa truyện</button>}
      {hasChap && <button className="btn small ghost" onClick={actions.deleteChapter}>xóa chương</button>}
      {hasChap && (
        <div className="pb-right">
          <span className={'save-state ' + status}>{label}</span>
          {savedAt[cur.c] && <span className="chip">✓ vào kệ {new Date(savedAt[cur.c]).toLocaleString('vi-VN')}</span>}
          <button className="btn small" onClick={onSaveShelf}>lưu chương vào kệ</button>
        </div>
      )}
    </div>
  )
}
