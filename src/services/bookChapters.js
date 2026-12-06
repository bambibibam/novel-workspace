import { loadBook, saveBook, loadLibIndex, saveLibIndex } from './libraryStore.js'
import { statsOf } from '../utils/segments.js'
import { cellToBlocks } from '../utils/cellBlocks.js'
import { uid } from './deskStore.js'

// Làm việc với CHƯƠNG của một truyện. Chương = heading H1 (<h2>) trong nội dung truyện, mỗi heading mang một mã
// riêng (thuộc tính data-hid) để Translation Desk gắn đúng dữ liệu RAW/QT/DỊCH vào đúng chương dù tên chương đổi.

// Mọi thao tác ghi vào nội dung truyện xếp hàng nối đuôi nhau để hai bàn dịch không ghi đè lên nhau.
let chain = Promise.resolve()
export const serial = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p }

export const parseBody = (html) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body
const isHead = (n) => n && n.nodeType === 1 && /^H[12]$/.test(n.tagName)
export function unwrap(el) { while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el); el.remove() }

// Mở các khung bọc cũ (section chương của bản trước, div chứa heading) để heading nằm ở cấp ngoài cùng. Trả về số khung đã mở.
export function normalize(body) {
  const wraps = [...body.querySelectorAll('section[data-chapter]'), ...[...body.children].filter((n) => n.tagName === 'DIV' && n.querySelector('h1,h2'))]
  wraps.forEach(unwrap)
  return wraps.length
}
export const listChapters = (body) => [...body.querySelectorAll('h2[data-hid]')].map((h) => ({ id: h.dataset.hid, title: h.textContent.trim() })).filter((c) => c.title)
const findHead = (body, hid) => [...body.querySelectorAll('h2')].find((h) => h.dataset.hid === hid)

// Ghi nội dung + cập nhật số liệu (tên, tác giả, số chương) trong danh sách kệ sách
async function commit(book, body) {
  book.content = body.innerHTML
  await saveBook(book)
  const idx = await loadLibIndex()
  await saveLibIndex(idx.map((x) => (x.id === book.id ? { ...x, title: book.title, author: book.author, ...statsOf(book.content) } : x)))
}
// Xóa các node đứng sau heading cho tới heading kế tiếp
function clearBody(h) { let n = h.nextSibling; while (n && !isHead(n)) { const next = n.nextSibling; n.remove(); n = next } }

// Danh sách chương của truyện; heading chưa có mã (hoặc bị trùng mã) được cấp mã mới.
export const ensureChapterIds = (bookId) => serial(async () => {
  const book = await loadBook(bookId)
  if (!book) return []
  const body = parseBody(book.content)
  let changed = normalize(body) > 0
  const seen = new Set()
  body.querySelectorAll('h2').forEach((h) => {
    if (!h.textContent.trim()) return
    let id = h.dataset.hid
    if (!id || seen.has(id)) { id = uid(); h.dataset.hid = id; changed = true }
    seen.add(id)
  })
  if (changed) await commit(book, body)
  return listChapters(body)
})

// null = không thấy chương; true/false = chương đã có nội dung hay chưa
export const chapterHasBody = async (bookId, hid) => {
  const book = await loadBook(bookId)
  const h = book && findHead(parseBody(book.content), hid)
  if (!h) return null
  for (let n = h.nextSibling; n && !isHead(n); n = n.nextSibling) if ((n.textContent || '').trim() || (n.querySelector && n.querySelector('img'))) return true
  return false
}

// Thay nội dung chương (phần nằm dưới heading) bằng các ô DỊCH; xuống dòng trong ô thành các đoạn riêng.
export const putChapterContent = (bookId, hid, cellHtmls) => serial(async () => {
  const book = await loadBook(bookId)
  if (!book) throw new Error('Không tìm thấy truyện trên kệ (có thể đã bị xóa).')
  const body = parseBody(book.content); normalize(body)
  const h = findHead(body, hid)
  if (!h) throw new Error('Không tìm thấy chương trong truyện (có thể đã bị xóa ở Novel Library).')
  clearBody(h)
  const holder = body.ownerDocument.createElement('div')
  holder.innerHTML = cellHtmls.flatMap(cellToBlocks).join('')
  const after = h.nextSibling
  while (holder.firstChild) h.parentNode.insertBefore(holder.firstChild, after)
  await commit(book, body)
})

export const addChapterHeading = (bookId, title) => serial(async () => {
  const book = await loadBook(bookId)
  const body = parseBody(book.content); normalize(body)
  const h = body.ownerDocument.createElement('h2')
  const id = uid(); h.dataset.hid = id; h.textContent = title
  body.appendChild(h)
  await commit(book, body)
  return id
})
export const renameChapterHeading = (bookId, hid, title) => serial(async () => {
  const book = await loadBook(bookId); const body = parseBody(book.content); normalize(body)
  const h = findHead(body, hid); if (!h) return
  h.textContent = title
  await commit(book, body)
})
// Xóa heading của chương cùng toàn bộ nội dung bên dưới nó
export const removeChapter = (bookId, hid) => serial(async () => {
  const book = await loadBook(bookId); const body = parseBody(book.content); normalize(body)
  const h = findHead(body, hid); if (!h) return
  clearBody(h); h.remove()
  await commit(book, body)
})
export const renameBookTitle = (bookId, title) => serial(async () => {
  const book = await loadBook(bookId); book.title = title
  const body = parseBody(book.content)
  await commit(book, body)
})
