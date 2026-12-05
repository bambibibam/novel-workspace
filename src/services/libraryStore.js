import { dbGet, dbSet, dbDel } from './db.js'

// Lưu kho truyện:
//   'libIndex'      → [{ id, title }]                         (danh sách sách, để hiện ô chọn / kệ sách)
//   'book:{id}'     → { id, title, author, description, files: [{id, name, html}], content }
export const loadLibIndex = async () => (await dbGet('libIndex')) || []
export const saveLibIndex = (list) => dbSet('libIndex', list)
export const loadBook = (id) => dbGet('book:' + id)
export const saveBook = (book) => dbSet('book:' + book.id, book)
export const deleteBook = (id) => dbDel('book:' + id)
export const newBook = (id, title) => ({ id, title, author: '', description: '', files: [], content: '' })

// ---- Chương lưu từ Translation Desk vào truyện ----
// Mỗi chương được bọc trong <section data-chapter="KHÓA"> để lần sau lưu lại thì thay đúng chương đó.
const parse = (html) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
const sel = (key) => `section[data-chapter="${key}"]`

// null = không thấy truyện; true/false = chương đã có trong truyện hay chưa
export async function chapterExists(bookId, key) {
  const b = await loadBook(bookId)
  return b ? !!parse(b.content).body.querySelector(sel(key)) : null
}
// cellHtmls: nội dung các ô DỊCH (đã bỏ ô trống). Trả về true nếu chương có heading H1/H2.
export async function putChapter(bookId, key, cellHtmls) {
  const b = await loadBook(bookId)
  if (!b) throw new Error('Không tìm thấy truyện trên kệ (có thể đã bị xóa).')
  const doc = parse(b.content)
  let sec = doc.body.querySelector(sel(key))
  if (!sec) { sec = doc.createElement('section'); sec.setAttribute('data-chapter', key); doc.body.appendChild(sec) }
  // ô đã có khối (heading, đoạn, căn lề) thì giữ nguyên, ô chữ thường thì bọc thành đoạn
  sec.innerHTML = cellHtmls.map((h) => (/^\s*<(h[1-6]|p|div|ul|ol|blockquote)\b/i.test(h) ? h : `<p>${h}</p>`)).join('')
  b.content = doc.body.innerHTML
  await saveBook(b)
  return !!sec.querySelector('h1,h2')
}
