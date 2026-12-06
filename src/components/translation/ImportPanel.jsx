import { useRef, useState } from 'react'
import { splitParagraphs } from '../../utils/splitParagraphs.js'
import { onPasteKeepFormat } from '../../utils/pasteKeepFormat.js'

// Không gian riêng để dán văn bản RAW hoặc QT. Bấm "chia đoạn" thì web tự chia, xóa thụt đầu dòng,
// bỏ dòng trống thừa rồi đổ vào cột; khung này sau đó tự thu lại (do trang cha đóng).
export default function ImportPanel({ label, hasData, onImport, onClose }) {
  const ref = useRef(null)
  const [err, setErr] = useState('')
  const run = () => {
    const paras = splitParagraphs(ref.current)
    if (!paras.length) { setErr('Chưa có văn bản để chia đoạn.'); return }
    // Xác nhận trước khi ghi đè dữ liệu đang có trong cột
    if (hasData && !window.confirm(`Cột ${label} đã có nội dung. Nhập lại sẽ thay toàn bộ cột này. Tiếp tục?`)) return
    onImport(paras)
  }
  return (
    <div className="import-panel">
      <div className="import-head">dán văn bản {label} vào khung dưới</div>
      <div ref={ref} className="import-box" contentEditable suppressContentEditableWarning spellCheck={false} onPaste={onPasteKeepFormat} />
      <div className="import-actions">
        <button className="btn small" onClick={run}>chia đoạn</button>
        <button className="btn small ghost" onClick={onClose}>hủy</button>
        {err && <span className="toast warn">{err}</span>}
      </div>
    </div>
  )
}
