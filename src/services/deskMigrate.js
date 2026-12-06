import { dbGet, dbSet, dbKeys } from './db.js'
import { loadLibIndex, saveLibIndex, loadBook, saveBook, newBook } from './libraryStore.js'
import { serial, parseBody, unwrap } from './bookChapters.js'
import { rowsKey, uid } from './deskStore.js'
import { statsOf } from '../utils/segments.js'

// Chuyển dữ liệu bàn dịch từ cấu trúc cũ (dự án riêng + chương riêng) sang cấu trúc mới (mỗi dự án là một truyện trên kệ,
// mỗi chương là một heading H1 của truyện). Dữ liệu cũ được GIỮ NGUYÊN (bản sao lưu ở 'deskIndexOld:{lang}'), chỉ sao chép sang khóa mới.
// Chương cũ chưa có dữ liệu và chưa lưu vào kệ thì bỏ qua để không tạo chương trống.
export const migrateDesk = (lang) => serial(async () => {
  const st = await dbGet('deskIndex:' + lang)
  if (!st || !st.projects) return st || {}
  await dbSet('deskIndexOld:' + lang, st)
  let list = await loadLibIndex()
  const lastChapter = {}, saved = {}
  let current = {}
  for (const pr of st.projects) {
    const chData = []
    for (const ch of pr.chapters) {
      const rows = await dbGet(rowsKey(lang, pr.id, ch.id))
      chData.push({ ch, rows, filled: !!rows && rows.some((r) => r.raw || r.qt || r.vi) })
    }
    let book = pr.bookId && list.some((b) => b.id === pr.bookId) ? await loadBook(pr.bookId) : null
    const usable = chData.filter((d) => d.filled || (book && parseBody(book.content).querySelector(`section[data-chapter="${lang}-${pr.id}-${d.ch.id}"]`)))
    if (!book && !usable.length) continue // dự án trống chưa gắn truyện: bỏ qua
    if (!book) { book = newBook(uid(), pr.name); await saveBook(book); list = [...list, { id: book.id, title: book.title }] }
    const body = parseBody(book.content)
    for (const d of usable) {
      const sec = body.querySelector(`section[data-chapter="${lang}-${pr.id}-${d.ch.id}"]`)
      const same = [...body.querySelectorAll('h2')].find((h) => h.textContent.trim() === d.ch.name.trim())
      let h = sec && sec.firstElementChild && sec.firstElementChild.tagName === 'H2' ? sec.firstElementChild : same
      if (!h) {
        h = body.ownerDocument.createElement('h2'); h.textContent = d.ch.name
        if (sec) sec.parentNode.insertBefore(h, sec); else body.appendChild(h)
      }
      if (!h.dataset.hid) h.dataset.hid = uid()
      if (sec) { unwrap(sec); saved[h.dataset.hid] = d.ch.savedAt || Date.now() }
      if (d.rows) await dbSet(rowsKey(lang, book.id, h.dataset.hid), d.rows)
      if (pr.id === st.current.p && d.ch.id === st.current.c) current = { p: book.id, c: h.dataset.hid }
      lastChapter[book.id] = h.dataset.hid
    }
    book.content = body.innerHTML
    await saveBook(book)
    list = list.map((x) => (x.id === book.id ? { ...x, title: book.title, author: book.author, ...statsOf(book.content) } : x))
  }
  await saveLibIndex(list)
  const next = { current, lastChapter, saved, migrated: true }
  await dbSet('deskIndex:' + lang, next)
  return next
})

// Bàn dịch Trung và Anh nay là MỘT bàn dịch (dùng khóa 'zh' cho dữ liệu). Sao chép dữ liệu cũ của bàn Anh sang;
// chương nào cả hai bàn đều có dữ liệu thì giữ bản của bàn Trung (bản Anh vẫn còn trong kho, chỉ không hiện). Chạy một lần.
export const mergeLangDesks = () => serial(async () => {
  if (await dbGet('deskLangMerged')) return
  for (const k of (await dbKeys()).filter((k) => typeof k === 'string' && k.startsWith('desk:en:'))) {
    const zk = 'desk:zh:' + k.slice(8)
    if ((await dbGet(zk)) === undefined) { const v = await dbGet(k); if (v) await dbSet(zk, v) }
  }
  const zh = (await dbGet('deskIndex:zh')) || {}, en = (await dbGet('deskIndex:en')) || {}
  if (!zh.projects && !en.projects) {
    await dbSet('deskIndex:zh', { ...en, ...zh, current: zh.current && zh.current.p ? zh.current : en.current || {}, lastChapter: { ...(en.lastChapter || {}), ...(zh.lastChapter || {}) }, saved: { ...(en.saved || {}), ...(zh.saved || {}) } })
  }
  await dbSet('deskLangMerged', true)
})
