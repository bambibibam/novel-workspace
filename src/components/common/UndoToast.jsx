import { useEffect, useRef, useState } from 'react'
import { subscribeUndo, noteInput, canUndoNow, runUndo } from '../../services/undoStack.js'

// Ctrl+Z toàn web: hoàn tác thao tác vừa làm (lưu chương vào kệ, xóa chương/truyện…) nếu từ đó chưa gõ thêm gì.
// Đang gõ trong ô nhập thường (input/textarea/select) thì để trình duyệt tự xử lý.
export function useUndoShortcut() {
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.isComposing || e.key.toLowerCase() !== 'z') return
      const a = document.activeElement
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return
      if (!canUndoNow()) return
      e.preventDefault()
      runUndo()
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('input', noteInput, true)
    return () => { window.removeEventListener('keydown', onKey, true); document.removeEventListener('input', noteInput, true) }
  }, [])
}

// Thông báo nhỏ ở góc trái dưới: vừa làm gì + nút "hoàn tác"; sau khi hoàn tác thì báo kết quả.
export default function UndoToast() {
  const [t, setT] = useState(null) // { kind: 'offer' | 'done' | 'fail', text }
  const timer = useRef(null)
  useEffect(() => subscribeUndo((ev) => {
    clearTimeout(timer.current)
    if (ev.type === 'push') setT({ kind: 'offer', text: `Vừa ${ev.label}.` })
    else if (ev.type === 'done') setT({ kind: 'done', text: `Đã hoàn tác: ${ev.label}.` })
    else setT({ kind: 'fail', text: `Không hoàn tác được: ${ev.label}${ev.error ? ' (' + ev.error + ')' : ''}.` })
    timer.current = setTimeout(() => setT(null), ev.type === 'push' ? 9000 : 4000)
  }), [])
  if (!t) return null
  return (
    <div className={'undo-toast ' + t.kind}>
      <span>{t.text}</span>
      {t.kind === 'offer' && <button className="fmt-btn" onClick={() => { setT(null); runUndo() }}>hoàn tác <small>(Ctrl+Z)</small></button>}
    </div>
  )
}
