import { loadBook, saveBook, loadLibIndex, saveLibIndex } from './libraryStore.js'
import { statsOf, fixChapterLevelsDom } from '../utils/segments.js'
import { splitParagraphs } from '../utils/splitParagraphs.js'
import { cellToBlocks, splitWithImages } from '../utils/cellBlocks.js'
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
  return wraps.length + fixChapterLevelsDom(body) // tên chương luôn là H1, dù nhập từ Word hay từ bàn dịch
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

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const volSel = (hid) => `h1[data-for="${hid}"]`

// null = không thấy chương; false = chương chưa có nội dung; true = có nội dung; 'img' = có nội dung kèm ảnh
export const chapterHasBody = async (bookId, hid) => {
  const book = await loadBook(bookId)
  const h = book && findHead(parseBody(book.content), hid)
  if (!h) return null
  let had = false
  for (let n = h.nextSibling; n && !isHead(n); n = n.nextSibling) {
    if (n.tagName === 'IMG' || (n.querySelector && n.querySelector('img'))) return 'img'
    if ((n.textContent || '').trim()) had = true
  }
  return had
}

// Nội dung một chương dưới dạng các ô DỊCH (mỗi đoạn một ô), dùng khi mở chương nhập từ Word ở bàn dịch.
// Dòng đầu là tên chương (định dạng H1); heading quyển (H0) do bàn dịch tạo cho chương cũng được dựng lại.
export async function chapterAsCells(bookId, hid) {
  const book = await loadBook(bookId)
  if (!book) return null
  const body = parseBody(book.content); normalize(body)
  const h = findHead(body, hid)
  if (!h) return null
  const cells = []
  const vol = body.querySelector(volSel(hid))
  if (vol && vol.textContent.trim()) cells.push(`<h1>${esc(vol.textContent.trim())}</h1>`)
  cells.push(`<h2>${esc(h.textContent.trim())}</h2>`)
  for (let n = h.nextSibling; n && !isHead(n); n = n.nextSibling) {
    if (n.nodeType === 3) { if (n.textContent.trim()) cells.push(esc(n.textContent.trim())); continue }
    if (n.nodeType !== 1) continue
    const tag = n.tagName
    const each = (el, fn) => splitWithImages(el).forEach((it) => cells.push(it.img ? it.img : fn(it.html))) // ảnh thành một ô riêng, đúng vị trí
    if (tag === 'IMG') cells.push(splitWithImages(n.ownerDocument.createElement('div').appendChild(n.cloneNode(true)).parentNode)[0].img)
    else if (tag === 'BLOCKQUOTE') each(n, (p) => `<blockquote>${p}</blockquote>`)
    else if (tag === 'P' || tag === 'DIV') { const st = n.getAttribute('style'); each(n, (p) => (st ? `<div style="${st}">${p}</div>` : p)) }
    else if (tag === 'UL' || tag === 'OL') [...n.children].forEach((li) => each(li, (p) => p))
    else if (tag === 'TABLE') [...n.rows].forEach((tr) => { if (tr.textContent.trim()) cells.push(esc(tr.textContent.trim())) })
    else if (/^H[3-6]$/.test(tag)) cells.push(n.outerHTML)
  }
  return cells
}

// Thay nội dung chương bằng các ô DỊCH (xuống dòng trong ô thành các đoạn riêng):
//  - ô H1 đầu tiên → tên chương (đổi tên heading của chương, giữ nguyên mã chương)
//  - ô H0 → heading quyển đặt ngay trước chương (các ô H1 bên dưới thành heading con trong mục lục)
//  - ô Quote và ô thường → nội dung chương; Quote không thành heading
// Trả về { hasTitle }.
export const putChapterContent = (bookId, hid, cellHtmls) => serial(async () => {
  const book = await loadBook(bookId)
  if (!book) throw new Error('Không tìm thấy truyện trên kệ (có thể đã bị xóa).')
  const body = parseBody(book.content); normalize(body)
  const h = findHead(body, hid)
  if (!h) throw new Error('Không tìm thấy chương trong truyện (có thể đã bị xóa ở Novel Library).')
  const doc = body.ownerDocument
  const holder = doc.createElement('div')
  holder.innerHTML = cellHtmls.flatMap(cellToBlocks).join('')
  const els = [...holder.children]
  const titleEl = els.find((e) => e.tagName === 'H2' && e.textContent.trim())
  const volEls = els.filter((e) => e.tagName === 'H1' && e.textContent.trim())
  const bodyEls = els.filter((e) => e !== titleEl && e.tagName !== 'H1')
  if (titleEl) h.textContent = titleEl.textContent.trim()
  body.querySelectorAll(volSel(hid)).forEach((x) => x.remove())
  volEls.forEach((v) => { const nh = doc.createElement('h1'); nh.dataset.for = hid; nh.textContent = v.textContent.trim(); h.parentNode.insertBefore(nh, h) })
  clearBody(h)
  const after = h.nextSibling
  bodyEls.forEach((e) => h.parentNode.insertBefore(e, after))
  await commit(book, body)
  return { hasTitle: !!titleEl }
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
  body.querySelectorAll(volSel(hid)).forEach((x) => x.remove())
  await commit(book, body)
})
export const renameBookTitle = (bookId, title) => serial(async () => {
  const book = await loadBook(bookId); book.title = title
  const body = parseBody(book.content)
  await commit(book, body)
})

// Đồng bộ heading quyển (H0) của một chương sang Novel Library mà KHÔNG đụng vào nội dung chương:
// vol = tên quyển (có chữ) → tạo/cập nhật <h1 data-for> ngay trước heading chương; vol rỗng/null → xóa.
// Các chương H1 đứng sau H0 này (cùng chương và các chương phía sau, tới khi có H0 mới) tự thành con của nó trong mục lục.
// Trả về true nếu nội dung truyện có thay đổi.
export const syncChapterVol = (bookId, hid, vol) => serial(async () => {
  const book = await loadBook(bookId); if (!book) return false
  const body = parseBody(book.content); normalize(body)
  const h = findHead(body, hid); if (!h) return false
  const want = (vol || '').trim()
  const olds = [...body.querySelectorAll(volSel(hid))]
  if (!want && !olds.length) return false
  if (want && olds.length === 1 && olds[0].textContent.trim() === want && olds[0].nextElementSibling === h) return false
  olds.forEach((x) => x.remove())
  if (want) { const nh = body.ownerDocument.createElement('h1'); nh.dataset.for = hid; nh.textContent = want; h.parentNode.insertBefore(nh, h) }
  await commit(book, body)
  return true
})

// Tạo chương mới (heading H1 có mã riêng) NGAY SAU chương afterHid, tức là sau phần nội dung của chương đó và trước heading kế tiếp.
// Trả về mã chương mới.
export const insertChapterAfter = (bookId, afterHid, title) => serial(async () => {
  const book = await loadBook(bookId); if (!book) throw new Error('Không tìm thấy truyện trên kệ.')
  const body = parseBody(book.content); normalize(body)
  const prev = findHead(body, afterHid)
  const doc = body.ownerDocument
  const h = doc.createElement('h2')
  const id = uid(); h.dataset.hid = id; h.textContent = title
  if (!prev) body.appendChild(h)
  else {
    let n = prev.nextSibling
    while (n && !isHead(n)) n = n.nextSibling
    prev.parentNode.insertBefore(h, n) // n = null → thêm vào cuối
  }
  await commit(book, body)
  return id
})
