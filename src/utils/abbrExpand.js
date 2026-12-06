import { abbrNow } from '../services/abbrStore.js'

// Gắn vào onKeyDown của ô DỊCH (gõ tắt + tự đổi dấu gạch nối thành en dash). Khi bấm Space: nếu "từ" ngay trước con trỏ là một chữ gõ tắt
// trong từ điển (không phân biệt hoa thường) thì thay bằng bản đầy đủ, rồi dấu cách được gõ như thường.
export function expandAbbr(e) {
  if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent?.isComposing) return
  const sel = window.getSelection()
  if (!sel.rangeCount || !sel.isCollapsed) return
  const node = sel.anchorNode, off = sel.anchorOffset
  if (!node || node.nodeType !== 3) return
  // Dấu gạch nối đứng riêng (đầu dòng hoặc sau dấu cách) + Space → gạch ngang en dash (–), giống autocorrect của Word
  const before = node.data.slice(0, off)
  if (/(^|\s)-$/.test(before)) {
    node.data = before.slice(0, -1) + '–' + node.data.slice(off)
    sel.collapse(node, off)
    return
  }
  const m = /[\p{L}\p{N}_]+$/u.exec(before)
  if (!m) return
  const full = abbrNow()[m[0].toLowerCase()]
  if (!full) return
  const start = off - m[0].length
  node.data = node.data.slice(0, start) + full + node.data.slice(off)
  sel.collapse(node, start + full.length)
}
