import { dbGet, dbSet } from './db.js'

// Từ điển gõ tắt RIÊNG TỪNG TRUYỆN: { idTruyện: { 'htt': 'Hà Thiếu Trinh', ... } } (khóa chữ tắt viết thường).
// Truyện nào chưa có mục nào thì không có bộ gõ tắt. Lưu trong IndexedDB (khóa 'abbrByBook') nên cũng nằm trong file sao lưu.
// Khóa 'abbr' (bộ gõ tắt dùng chung của phiên bản cũ) được giữ nguyên để có thể nhập vào từng truyện.
const NONE = {}
let all = {}        // toàn bộ bộ gõ tắt theo truyện
let active = null   // truyện đang mở ở Translation Desk (expandAbbr dùng bộ của truyện này)
let loading = null
export const loadAbbr = () => (loading ||= dbGet('abbrByBook').then((v) => (all = v || {})))
export const setAbbrBook = (id) => { active = id || null }
export const abbrNow = (bookId = active) => (bookId && all[bookId]) || NONE // dùng đồng bộ khi đang gõ phím
export async function saveAbbr(bookId, obj) {
  await loadAbbr()
  all = { ...all }
  if (Object.keys(obj).length) all[bookId] = obj; else delete all[bookId]
  await dbSet('abbrByBook', all)
}
export async function removeBookAbbr(bookId) {
  await loadAbbr()
  if (!all[bookId]) return
  all = { ...all }; delete all[bookId]
  await dbSet('abbrByBook', all)
}
export const loadLegacyAbbr = async () => (await dbGet('abbr')) || {}
