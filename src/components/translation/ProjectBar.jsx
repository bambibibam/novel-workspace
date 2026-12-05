// Thanh chọn dự án / chương, gắn truyện trên kệ, lưu chương vào kệ, và trạng thái lưu.
export default function ProjectBar({ index, onGoto, actions, status, books, onLink, onSaveShelf }) {
  const proj = index.projects.find((p) => p.id === index.current.p)
  const chap = proj.chapters.find((c) => c.id === index.current.c)
  const label = { dirty: '● chưa lưu', saving: '… đang lưu', saved: '✓ đã lưu', error: '⚠ lưu lỗi' }[status]
  return (
    <div className="project-bar">
      <select value={proj.id} onChange={(e) => { const p = index.projects.find((x) => x.id === e.target.value); onGoto(p.id, p.chapters[0].id) }}>
        {index.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <select value={index.current.c} onChange={(e) => onGoto(proj.id, e.target.value)}>
        {proj.chapters.map((c) => <option key={c.id} value={c.id}>{c.name}{c.savedAt ? ' ✓' : ''}</option>)}
      </select>
      <button className="btn small" onClick={actions.addProject}>＋ dự án</button>
      <button className="btn small" onClick={actions.addChapter}>＋ chương</button>
      <button className="btn small ghost" onClick={actions.renameProject}>sửa tên dự án</button>
      <button className="btn small ghost" onClick={actions.renameChapter}>sửa tên chương</button>
      <button className="btn small ghost" onClick={actions.deleteChapter}>xóa chương</button>
      <button className="btn small ghost" onClick={actions.deleteProject}>xóa dự án</button>
      <span className={'save-state ' + status}>{label}</span>
      <div className="shelf-link">
        <span>truyện trên kệ:</span>
        <select value={proj.bookId || ''} onChange={(e) => onLink(e.target.value)}>
          <option value="">— chưa gắn —</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
        <button className="btn small" onClick={onSaveShelf}>lưu chương vào kệ</button>
        {chap.savedAt && <span className="chip">✓ đã lưu vào kệ {new Date(chap.savedAt).toLocaleString('vi-VN')}</span>}
      </div>
    </div>
  )
}
