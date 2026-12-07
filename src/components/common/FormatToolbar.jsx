// Thanh định dạng: in đậm / nghiêng / gạch chân / căn lề (trái, giữa, phải, đều). Chỉ tác dụng lên ô đang được chọn.
// 'scope' (tùy chọn): chỉ cho phép khi ô đang chọn khớp bộ chọn CSS này (ví dụ '.t-cell.vi').
// 'blocks': thêm nút H0 (<h1>, tên quyển) / H1 (<h2>, tên chương) / Quote / văn bản thường.
const BTN = [
  ['bold', 'B', 'In đậm'], ['italic', 'I', 'In nghiêng'], ['underline', 'U', 'Gạch chân'], ['strikeThrough', 'S', 'Gạch ngang chữ'],
  ['justifyLeft', '⇤', 'Căn trái'], ['justifyCenter', '↔', 'Căn giữa'], ['justifyRight', '⇥', 'Căn phải'], ['justifyFull', '≡', 'Căn đều (mặc định)'],
]

// 'onBeforeBlock(tag)': gọi trước khi đổi kiểu khối (h1/h2/blockquote/p); trả về false thì KHÔNG áp dụng định dạng.
// 'onAfterBlock(tag)': gọi ngay sau khi đã áp dụng. Cả hai là tùy chọn (Novel Library không dùng).
export default function FormatToolbar({ scope, blocks = false, onBeforeBlock, onAfterBlock, className = '', children }) {
  const run = (cmd, val, tag) => (e) => {
    e.preventDefault() // giữ nguyên vùng chọn trong ô văn bản
    const a = document.activeElement
    if (scope && !(a && a.closest && a.closest(scope))) return
    if (tag && onBeforeBlock && onBeforeBlock(tag) === false) return
    document.execCommand(cmd, false, val)
    if (tag && onAfterBlock) onAfterBlock(tag)
  }
  const style = (cmd) => ({ fontWeight: cmd === 'bold' ? 700 : 400, fontStyle: cmd === 'italic' ? 'italic' : 'normal', textDecoration: cmd === 'underline' ? 'underline' : cmd === 'strikeThrough' ? 'line-through' : 'none' })
  const group = (list) => list.map(([cmd, label, title]) => (
    <button key={cmd} className="fmt-btn" title={title} onMouseDown={run(cmd)} style={style(cmd)}>{label}</button>
  ))
  return (
    <div className={'fmt-bar sticky-bar ' + className}>
      {blocks && (
        <div className="fmt-group">
          {[['h1', 'H0', 'Tên quyển'], ['h2', 'H1', 'Tên chương'], ['blockquote', 'Quote', 'Trích dẫn'], ['p', 'Thường', 'Văn bản thường']].map(([tag, label, title]) => (
            <button key={tag} className="fmt-btn" title={title} onMouseDown={run('formatBlock', `<${tag}>`, tag)}>{label}</button>
          ))}
        </div>
      )}
      <div className="fmt-group">{group(BTN.slice(0, 4))}</div>
      <div className="fmt-group">{group(BTN.slice(4))}</div>
      {children && <div className="fmt-extra">{children}</div>}
    </div>
  )
}
