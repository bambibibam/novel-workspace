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
