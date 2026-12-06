// Tự sửa khi gõ (giống Word): ba dấu chấm "..." → một dấu ba chấm "…".
// Gắn vào onKeyDown của khung soạn thảo và ô DỊCH.
export function ellipsis(e) {
  if (e.key !== '.' || e.ctrlKey || e.metaKey || e.altKey || (e.nativeEvent && e.nativeEvent.isComposing)) return
  const sel = window.getSelection()
  if (!sel.rangeCount || !sel.isCollapsed) return
  const node = sel.anchorNode, off = sel.anchorOffset
  if (!node || node.nodeType !== 3) return
  const before = node.data.slice(0, off)
  if (!/(^|[^.])\.\.$/.test(before)) return // đúng hai dấu chấm đứng liền trước
  e.preventDefault()
  node.data = before.slice(0, -2) + '…' + node.data.slice(off)
  sel.collapse(node, off - 1)
  // báo cho trình soạn thảo biết nội dung đã đổi (để tự lưu)
  if (node.parentElement) node.parentElement.dispatchEvent(new Event('input', { bubbles: true }))
}

// Tự viết hoa chữ cái đầu trong hai trường hợp (chỉ ô DỊCH):
//   1) sau dấu kết câu + ngoặc kép đóng + dấu cách:  . " ␠  ! " ␠  ? " ␠  … " ␠   (cả ” và »)   →  ..." Anh
//   2) sau dấu hai chấm + ngoặc kép mở:               : " ␠   : “ ␠                              →  : "Tôi
// Gõ thường (insertText): viết hoa ngay chữ vừa gõ. Gõ bằng bộ gõ tiếng Việt (đang soạn từ): viết hoa chữ đầu của từ khi từ kết thúc.
const TRIG = '(?:[.!?…]["”»]\\s+|:\\s*["“]\\s*)'
const CAP_ONE = new RegExp(TRIG + '(\\p{Ll})()$', 'u')
const CAP_WORD = new RegExp(TRIG + '(\\p{Ll})([\\p{L}\\p{M}]*)$', 'u')
function capFirst(re, notify) {
  const sel = window.getSelection()
  if (!sel.rangeCount || !sel.isCollapsed) return
  const node = sel.anchorNode, off = sel.anchorOffset
  if (!node || node.nodeType !== 3) return
  const m = re.exec(node.data.slice(0, off))
  if (!m) return
  const pos = off - m[2].length - m[1].length
  const up = m[1].toUpperCase()
  node.data = node.data.slice(0, pos) + up + node.data.slice(pos + m[1].length)
  sel.collapse(node, off + up.length - m[1].length)
  if (notify && node.parentElement) node.parentElement.dispatchEvent(new Event('input', { bubbles: true })) // báo để tự lưu
}
export function capsAfterQuote(e) {
  const ne = e.nativeEvent
  if (!ne || ne.isComposing || ne.inputType !== 'insertText' || !ne.data || [...ne.data].length !== 1) return
  capFirst(CAP_ONE, false)
}
export const capsAfterCompose = () => capFirst(CAP_WORD, true)
