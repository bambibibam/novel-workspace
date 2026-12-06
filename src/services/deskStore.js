import { dbGet, dbSet, dbDel } from './db.js'

// Lưu dữ liệu Translation Desk theo cấu trúc: truyện (trên kệ) → chương → các hàng [{raw, qt, vi}].
export const rowsKey = (lang, p, c) => `desk:${lang}:${p}:${c}`
export const blankRow = () => ({ raw: '', qt: '', vi: '' })
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

// Trạng thái làm việc của mỗi bàn dịch: truyện + chương mở gần nhất, chương mở cuối của từng truyện, chương đã lưu vào kệ.
//   'deskIndex:{lang}' → { current: {p: idTruyện, c: idChương}, lastChapter: {idTruyện: idChương}, saved: {idChương: thờiGian} }
// Dữ liệu hàng: 'desk:{lang}:{idTruyện}:{idChương}' (idChương = mã gắn vào heading H1 của chương trong truyện)
export const loadDeskState = async (lang) => ({ lastChapter: {}, saved: {}, ...((await dbGet('deskIndex:' + lang)) || {}) })
export const saveDeskState = (lang, st) => dbSet('deskIndex:' + lang, st)
// null nếu chương chưa có dữ liệu bàn dịch (khi đó trang tự dựng từ nội dung chương trong truyện)
export const loadRows = async (lang, p, c) => (await dbGet(rowsKey(lang, p, c))) || null
export const saveRows = (lang, p, c, rows) => dbSet(rowsKey(lang, p, c), rows)
export const deleteRows = (lang, p, c) => dbDel(rowsKey(lang, p, c))
