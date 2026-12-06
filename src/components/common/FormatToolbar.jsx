// Thanh định dạng: in đậm / nghiêng / gạch chân / căn lề (trái, giữa, phải, đều). Chỉ tác dụng lên ô đang được chọn.
// 'scope' (tùy chọn): chỉ cho phép khi ô đang chọn khớp bộ chọn CSS này (ví dụ '.t-cell.vi').
// 'blocks': thêm nút H0 (<h1>, tên quyển) / H1 (<h2>, tên chương) / Quote / văn bản thường.
const BTN = [
  ['bold', 'B', 'In đậm'], ['italic', 'I', 'In nghiêng'], ['underline', 'U', 'Gạch chân'], ['strikeThrough', 'S', 'Gạch ngang chữ'],
  ['justifyLeft', '⇤', 'Căn trái'], ['justifyCenter', '↔', 'Căn giữa'], ['justifyRight', '⇥', 'Căn phải'], ['justifyFull', '≡', 'Căn đều (mặc định)'],
]

// 'onBeforeBlock(tag)': gọi trước khi đổi kiểu khối (h1/h2/blockquote/p); trả về false thì KHÔNG áp dụng định dạng.
// 'onAfterBlock(tag)': gọi ngay sau khi đã áp dụng. Cả hai là tùy chọn (Novel Library không dùng).
export default function FormatToolbar({ scope, blocks = false, onBeforeBlock, onAfterBlock, children }) {
  const run = (cmd, val, tag) => (e) => {
    e.preventDefault() // giữ nguyên vùng chọn trong ô văn bản
    const a = document.activeElement
    if (scope && !(a && a.closest && a.closest(scope))) return
    if (tag && onBeforeBlock && onBeforeBlock(tag) === false) return
    document.execCommand(cmd, false, val)
    if (tag && onAfterBlock) onAfterBlock(tag)
  }
  return (
    <div className="fmt-bar sticky-bar">
      {blocks && [['h1', 'H0'], ['h2', 'H1'], ['blockquote', 'Quote'], ['p', 'Thường']].map(([tag, label]) => (
        <button key={tag} className="fmt-btn" onMouseDown={run('formatBlock', `<${tag}>`, tag)}>{label}</button>
      ))}
      {BTN.map(([cmd, label, title]) => (
        <button key={cmd} className="fmt-btn" title={title} onMouseDown={run(cmd)}
          style={{ fontWeight: cmd === 'bold' ? 700 : 400, fontStyle: cmd === 'italic' ? 'italic' : 'normal', textDecoration: cmd === 'underline' ? 'underline' : cmd === 'strikeThrough' ? 'line-through' : 'none' }}>{label}</button>
      ))}
      {children}
    </div>
  )
}
