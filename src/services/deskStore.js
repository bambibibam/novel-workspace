import { dbGet, dbSet, dbDel } from './db.js'

// Lưu dữ liệu Translation Desk theo cấu trúc: dự án truyện → chương → các hàng.
//   'deskIndex:{lang}'          → { projects: [{id, name, chapters: [{id, name}]}], current: {p, c} }
//   'desk:{lang}:{p}:{c}'       → mảng hàng [{raw, qt, vi}]   (mỗi chương một bản ghi riêng)
const rowsKey = (lang, p, c) => `desk:${lang}:${p}:${c}`
export const blankRow = () => ({ raw: '', qt: '', vi: '' })
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

const defaultIndex = () => ({
  projects: [{ id: 'p1', name: 'Truyện 1', chapters: [{ id: 'c1', name: 'Chương 1' }] }],
  current: { p: 'p1', c: 'c1' },
})
export const loadIndex = async (lang) => (await dbGet('deskIndex:' + lang)) || defaultIndex()
export const saveIndex = (lang, idx) => dbSet('deskIndex:' + lang, idx)
export const loadRows = async (lang, p, c) => (await dbGet(rowsKey(lang, p, c))) || [blankRow()]
export const saveRows = (lang, p, c, rows) => dbSet(rowsKey(lang, p, c), rows)
export const deleteRows = (lang, p, c) => dbDel(rowsKey(lang, p, c))
