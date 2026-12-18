import { useRef, useState } from 'react'
import FormatToolbar from '../common/FormatToolbar.jsx'
import { onPasteKeepFormat } from '../../utils/pasteKeepFormat.js'
import { ellipsis } from '../../utils/autocorrect.js'
import FindReplace, { useFindShortcut } from '../common/FindReplace.jsx'

// Trình soạn thảo của Novel Library: định dạng chữ, heading, chèn ảnh (chỉnh cỡ + căn lề).
// Heading: H0 (<h1>, tên quyển) in hoa + đậm; H1 (<h2>, tên chương) đậm + nghiêng; Quote in nghiêng. Văn bản mặc định căn đều.
// 'initialHtml' chỉ đọc MỘT lần khi khung được tạo (đổi nội dung từ ngoài: đổi 'key' của khung);
// mỗi thay đổi được báo ra ngoài qua onChange(html).
export default function RichEditor({ initialHtml, onChange, toolbarExtra }) {
  const fileRef = useRef(null)
  const edRef = useRef(null)
  const [initial] = useState(initialHtml)
  const [img, setImg] = useState(null)
  const [width, setWidth] = useState(60)
  const [find, setFind] = useState(null) // Ctrl+H: tìm & thay thế
  useFindShortcut(setFind)
  const emit = () => onChange(edRef.current.innerHTML)

  const insertImage = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => { edRef.current.focus(); document.execCommand('insertHTML', false, `<img src="${reader.result}" style="display:block;width:60%;margin:8px auto">`); emit() }
    reader.readAsDataURL(file)
    e.target.value = ''
  }
  const pick = (e) => {
    edRef.current.querySelectorAll('img').forEach((i) => i.classList.remove('sel'))
    if (e.target.tagName === 'IMG') { e.target.classList.add('sel'); setImg(e.target); setWidth(parseInt(e.target.style.width) || 100) }
    else setImg(null)
  }
  const resize = (v) => { setWidth(v); if (img) { img.style.width = v + '%'; emit() } }
  const align = (a) => { if (!img) return; img.style.display = 'block'; img.style.marginLeft = a === 'left' ? '0' : 'auto'; img.style.marginRight = a === 'right' ? '0' : 'auto'; emit() }

  return (
    <section className="panel editor-panel">
      <h3>soạn thảo</h3>
      <FormatToolbar blocks scope=".editor">
        <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); fileRef.current.click() }}>＋ ảnh</button>
        {img && (
          <span className="img-bar">
            ảnh đang chọn:
            <input type="range" min="10" max="100" value={width} onChange={(e) => resize(e.target.value)} /> {width}%
            <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); align('left') }} title="Căn trái">⇤</button>
            <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); align('center') }} title="Căn giữa">↔</button>
            <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); align('right') }} title="Căn phải">⇥</button>
          </span>
        )}
        {toolbarExtra}
      </FormatToolbar>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={insertImage} />
      <div ref={edRef} className="editor" contentEditable suppressContentEditableWarning spellCheck={false}
        onPaste={onPasteKeepFormat} onKeyDown={ellipsis} onClick={pick} onInput={emit}
        dangerouslySetInnerHTML={{ __html: initial }} />
      {find && <FindReplace open={find} scopes={[{ id: 'ed', label: 'chương', selector: '.editor' }]} onClose={() => setFind(null)} />}
    </section>
  )
}
