import { dbGet, dbSet, dbDel } from './db.js'
import { removeBookAbbr } from './abbrStore.js'
import { removeBookNames } from './namesStore.js'

// Lưu kho truyện:
//   'libIndex'      → [{ id, title, author, cover(ảnh nhỏ), chapters, extras }]  (danh sách sách cho ô chọn / kệ sách)
//   'book:{id}'     → { id, title, author, description, files: [{id, name, html}], content }
export const loadLibIndex = async () => (await dbGet('libIndex')) || []
export const saveLibIndex = (list) => dbSet('libIndex', list)
export const loadBook = (id) => dbGet('book:' + id)
export const saveBook = (book) => dbSet('book:' + book.id, book)
export const deleteBook = async (id) => { await dbDel('book:' + id); await removeBookAbbr(id); await removeBookNames(id) } // xóa truyện thì xóa luôn bộ gõ tắt và bảng tên của nó
export const newBook = (id, title) => ({ id, title, author: '', description: '', files: [], content: '' })

// Tạo truyện mới (có trên kệ sách và trong Translation Desk). Trả về id.
export async function createBook(title) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  await saveBook(newBook(id, title))
  await saveLibIndex([...(await loadLibIndex()), { id, title }])
  return id
}
// Xóa hẳn một truyện khỏi kệ sách
export async function removeBookEverywhere(id) {
  await deleteBook(id)
  await saveLibIndex((await loadLibIndex()).filter((x) => x.id !== id))
}
