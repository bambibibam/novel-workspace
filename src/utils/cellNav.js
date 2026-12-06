// Chuyển giữa các ô của Translation Desk bằng phím mũi tên (không cần bấm chuột).
//   ↓  khi con trỏ ở DÒNG CUỐI của ô   → xuống ô bên dưới (cùng cột), giữ nguyên vị trí ngang của con trỏ
//   ↑  khi con trỏ ở DÒNG ĐẦU của ô    → lên ô bên trên (cùng cột)
//   →  khi con trỏ ở CUỐI ô            → sang ô bên phải; hết cột thì xuống ô đầu hàng kế tiếp
//   ←  khi con trỏ ở ĐẦU ô             → sang ô bên trái; hết cột thì lên ô cuối hàng trước
// Chưa tới mép ô thì phím mũi tên chạy bình thường (di chuyển con trỏ trong ô). Có Shift/Ctrl/Alt/Cmd thì bỏ qua
// (để bôi chọn chữ và các phím tắt khác vẫn dùng được).

// Các nút chữ của ô, theo thứ tự đọc
function textNodes(cell) {
  const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT), out = []
  while (w.nextNode()) if (w.currentNode.length) out.push(w.currentNode)
  return out
}

// Hình chữ nhật của con trỏ (range đã thu về một điểm). Điểm nằm ở ranh giới phần tử (ví dụ đầu/cuối ô) thì trình duyệt không cho hình
// → lấy nút chữ gần nhất làm mốc; ô không có chữ thì dùng khung của ô (khi đó ô chỉ có một dòng).
function caretRect(cell, range) {
  for (const r of range.getClientRects()) if (r.height > 0) return r
  const nodes = textNodes(cell)
  const next = nodes.find((t) => range.comparePoint(t, 0) >= 0)
  const prev = [...nodes].reverse().find((t) => range.comparePoint(t, t.length) <= 0)
  const mark = document.createRange()
  if (next) mark.setStart(next, 0); else if (prev) mark.setStart(prev, prev.length); else return cell.getBoundingClientRect()
  mark.collapse(true)
  for (const r of mark.getClientRects()) if (r.height > 0) return r
  return cell.getBoundingClientRect()
}

// Phần chữ còn lại từ con trỏ tới cuối ô (hoặc từ đầu ô tới con trỏ) có thật sự trống không? Bỏ qua <br> thừa mà trình duyệt hay chèn ở cuối.
function isEmpty(range) {
  if (range.toString() !== '') return false
  return !range.cloneContents().querySelector('img')
}

const after = (cell, rg) => { const r = document.createRange(); r.selectNodeContents(cell); r.setStart(rg.endContainer, rg.endOffset); return r }
const before = (cell, rg) => { const r = document.createRange(); r.selectNodeContents(cell); r.setEnd(rg.startContainer, rg.startOffset); return r }

// Còn dòng nào bên dưới / bên trên dòng của con trỏ không? (so vị trí các hình chữ trong phần còn lại của ô)
function lineBelow(cell, rg, cr) { return [...after(cell, rg).getClientRects()].some((r) => r.height > 0 && r.top >= cr.bottom - 1) }
function lineAbove(cell, rg, cr) { return [...before(cell, rg).getClientRects()].some((r) => r.height > 0 && r.bottom <= cr.top + 1) }

function pointRange(x, y) {
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y)
    if (p) { const r = document.createRange(); r.setStart(p.offsetNode, p.offset); r.collapse(true); return r }
  }
  return document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null
}

// Đặt con trỏ ở đầu / cuối ô, luôn nằm TRONG nút chữ (không để ở ranh giới phần tử) để các phím ↑ ↓ về sau đo được dòng.
function collapseTo(cell, toEnd) {
  const nodes = textNodes(cell), r = document.createRange()
  if (nodes.length) { const t = toEnd ? nodes[nodes.length - 1] : nodes[0]; r.setStart(t, toEnd ? t.length : 0) }
  else { r.selectNodeContents(cell); r.collapse(!toEnd) }
  r.collapse(true)
  const s = window.getSelection(); s.removeAllRanges(); s.addRange(r)
}

// Vào ô 'target'. where: 'start' | 'end' | { x, edge: 'top' | 'bottom' } (giữ vị trí ngang của con trỏ khi đi lên/xuống)
function enter(target, where) {
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'nearest' })
  if (where === 'start' || where === 'end') return collapseTo(target, where === 'end')
  const box = target.getBoundingClientRect(), cs = getComputedStyle(target)
  const y = where.edge === 'top' ? box.top + parseFloat(cs.paddingTop) + 2 : box.bottom - parseFloat(cs.paddingBottom) - 2
  const x = Math.min(Math.max(where.x, box.left + 2), box.right - 2)
  const r = pointRange(x, y)
  if (r && target.contains(r.startContainer)) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(r) }
  else collapseTo(target, where.edge === 'bottom') // không dò được vị trí (ô quá dài, ngoài màn hình...) → đầu ô hoặc cuối ô
}

// Trả về true nếu đã xử lý (đã chuyển ô) → nơi gọi không xử lý tiếp phím này.
export function cellNav(e) {
  const key = e.key
  if (!/^Arrow(Up|Down|Left|Right)$/.test(key)) return false
  if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || (e.nativeEvent || e).isComposing || e.keyCode === 229) return false
  const sel = window.getSelection()
  if (!sel.rangeCount || !sel.isCollapsed) return false
  const cell = e.currentTarget, rg = sel.getRangeAt(0)
  if (!cell.contains(rg.startContainer)) return false
  const rowEl = cell.closest('.t-row'), grid = rowEl && rowEl.parentElement
  if (!grid) return false
  const find = (row, col) => grid.querySelector(`.t-cell[data-row="${row}"][data-col="${col}"]`)
  const row = +cell.dataset.row, cols = [...rowEl.querySelectorAll('.t-cell')].map((c) => c.dataset.col), ci = cols.indexOf(cell.dataset.col)
  let target = null, where = 'start'

  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const cr = caretRect(cell, rg)
    const down = key === 'ArrowDown'
    if (down ? lineBelow(cell, rg, cr) : lineAbove(cell, rg, cr)) return false // còn dòng khác trong ô → để trình duyệt tự di chuyển
    target = find(row + (down ? 1 : -1), cell.dataset.col)
    where = { x: cr.left, edge: down ? 'top' : 'bottom' }
  } else if (key === 'ArrowRight') {
    if (!isEmpty(after(cell, rg))) return false
    target = ci < cols.length - 1 ? find(row, cols[ci + 1]) : find(row + 1, cols[0])
    where = 'start'
  } else {
    if (!isEmpty(before(cell, rg))) return false
    target = ci > 0 ? find(row, cols[ci - 1]) : find(row - 1, cols[cols.length - 1])
    where = 'end'
  }
  if (!target) return false // đang ở ô đầu / ô cuối của cả bảng
  e.preventDefault()
  enter(target, where)
  return true
}
