import { dbGet, dbSet, dbDel, dbKeys } from './db.js'

// Hoàn tác THAO TÁC của web (lưu chương vào kệ, xóa chương, xóa truyện…), không phải hoàn tác chữ trong ô soạn thảo.
// Mỗi thao tác quan trọng gọi pushUndo(nhãn, hàmHoànTác) sau khi làm xong. Ctrl+Z (xem useUndoShortcut) hoàn tác thao tác gần nhất
// NẾU từ đó tới giờ bạn chưa gõ gì thêm; đã gõ thêm thì Ctrl+Z vẫn hoàn tác chữ vừa gõ như bình thường.
const MAX = 10
let stack = []
let lastInput = 0
let seq = 0
const subs = new Set()
const emit = (ev) => subs.forEach((f) => f(ev))

export const subscribeUndo = (f) => { subs.add(f); return () => subs.delete(f) }
export const noteInput = () => { lastInput = Date.now() }
export const canUndoNow = () => !!stack.length && stack[stack.length - 1].t > lastInput

// undo: async () => {...} khôi phục dữ liệu. focus (tùy chọn): { p, c } truyện/chương nên mở lại sau khi hoàn tác.
export function pushUndo(label, undo, focus = null) {
  stack.push({ id: ++seq, label, undo, focus, t: Date.now() })
  if (stack.length > MAX) stack.shift()
  emit({ type: 'push', label, id: seq })
}

export async function runUndo() {
  const e = stack.pop()
  if (!e) return false
  try {
    await e.undo()
    emit({ type: 'done', label: e.label })
  } catch (err) {
    emit({ type: 'fail', label: e.label, error: err && err.message })
  }
  // Các trang đang mở nạp lại dữ liệu từ kho (xem nơi lắng nghe 'app-undo' ở Novel Library và bàn dịch)
  window.dispatchEvent(new CustomEvent('app-undo', { detail: { focus: e.focus } }))
  return true
}

// ---- Chụp / khôi phục dữ liệu trong kho (IndexedDB) theo khóa ----
export async function snapshot(keys) {
  const entries = []
  for (const k of keys) entries.push([k, await dbGet(k)])
  return entries
}
export async function restore(snap) {
  for (const [k, v] of snap) { if (v === undefined) await dbDel(k); else await dbSet(k, v) }
}
export async function keysWhere(pred) { return (await dbKeys()).filter(pred) }
