import { dbGet, dbSet } from './db.js'

// "Bảng tên" RIÊNG TỪNG TRUYỆN, lưu trong IndexedDB (khóa 'namesByBook') nên cũng nằm trong file sao lưu:
//   { idTruyện: {
//       chars: [{ id, name, third, dialogue, note }],        // nhân vật: tên | ngôi 3 | ngôi 3 trong đối thoại | thân phận
//       addr:  [{ id, a, b, ab, ba, note }],                  // xưng hô: a, b = id nhân vật; ab = A gọi B; ba = B gọi A
//       other: { place: [...], org: [...], quote: [...], term: [...], creature: [...] }   // mỗi mục: { id, src, vi, note }
//       noSrc: { place: true, ... }                          // mục nào đánh dấu true thì KHÔNG có cột bản gốc (danh sách ghi chú thông thường)
//   } }
export const OTHER_CATS = [
  { key: 'place', label: 'Địa danh', src: 'Tên gốc', vi: 'Bản dịch', note: 'Ghi chú' },
  { key: 'org', label: 'Tổ chức', src: 'Tên gốc', vi: 'Bản dịch', note: 'Ghi chú' },
  { key: 'quote', label: 'Câu nói', src: 'Câu gốc', vi: 'Bản dịch', note: 'Ngữ cảnh / ghi chú' },
  { key: 'term', label: 'Thuật ngữ', src: 'Thuật ngữ gốc', vi: 'Bản dịch', note: 'Giải thích' },
  { key: 'creature', label: 'Sinh vật', src: 'Tên gốc', vi: 'Bản dịch', note: 'Ghi chú' },
]
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const emptyNames = () => ({ chars: [], addr: [], other: Object.fromEntries(OTHER_CATS.map((c) => [c.key, []])) })
const normalize = (v) => {
  const e = emptyNames(), x = v || {}
  return { chars: x.chars || e.chars, addr: x.addr || e.addr, other: { ...e.other, ...(x.other || {}) }, noSrc: x.noSrc || {} }
}
export const countNames = (n) => ({
  chars: n.chars.length,
  addr: n.addr.length,
  other: OTHER_CATS.reduce((s, c) => s + (n.other[c.key] || []).length, 0),
})

let all = null
let chain = Promise.resolve() // xếp hàng các lần ghi để không đè lên nhau
const loadAll = async () => (all ||= (await dbGet('namesByBook')) || {})
export const loadBookNames = async (bookId) => normalize((await loadAll())[bookId])
export const saveBookNames = (bookId, data) => (chain = chain.catch(() => {}).then(async () => {
  await loadAll()
  all = { ...all }
  const c = countNames(data)
  if (c.chars || c.addr || c.other) all[bookId] = data; else delete all[bookId]
  await dbSet('namesByBook', all)
}))
export const removeBookNames = (bookId) => (chain = chain.catch(() => {}).then(async () => {
  await loadAll()
  if (!all[bookId]) return
  all = { ...all }; delete all[bookId]
  await dbSet('namesByBook', all)
}))
// Tổng số mục của một truyện (hiện trong thanh chọn truyện)
export const bookNameCount = (bookId) => { if (!all || !all[bookId]) return 0; const c = countNames(normalize(all[bookId])); return c.chars + c.addr + c.other }
export const preloadNames = () => loadAll()
