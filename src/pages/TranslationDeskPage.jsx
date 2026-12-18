import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import TranslationRow from '../components/translation/TranslationRow.jsx'
import ImportPanel from '../components/translation/ImportPanel.jsx'
import TypographyPanel from '../components/common/TypographyPanel.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { typoVars } from '../utils/typography.js'
import { useFonts } from '../context/FontsContext.jsx'
import FindReplace, { useFindShortcut } from '../components/common/FindReplace.jsx'
import { viToWordHtml, copyRich } from '../utils/copyForWord.js'
import { shrinkImage } from '../utils/image.js'
import { cellHtml } from '../utils/cellHtml.js'
import { pushUndo, snapshot, restore, keysWhere } from '../services/undoStack.js'
import { loadBookNames, saveBookNames } from '../services/namesStore.js'
import AbbrPanel from '../components/translation/AbbrPanel.jsx'
import NamesPanel from '../components/translation/NamesPanel.jsx'
import ProjectBar from '../components/translation/ProjectBar.jsx'
import { loadAbbr, setAbbrBook, abbrNow, saveAbbr } from '../services/abbrStore.js'
import { loadLibIndex, createBook, removeBookEverywhere } from '../services/libraryStore.js'
import { chapterAsCells } from '../services/bookChapters.js'
import { serial, ensureChapterIds, chapterHasBody, putChapterContent, addChapterHeading, removeChapter, renameBookTitle, syncChapterVol, insertChapterAfter } from '../services/bookChapters.js'
import { docxTableToRows } from '../services/docxTable.js'
import { migrateDesk, mergeLangDesks } from '../services/deskMigrate.js'
import { blankRow, rowsKey, loadDeskState, saveDeskState, loadRows, saveRows, deleteRows } from '../services/deskStore.js'
import FormatToolbar from '../components/common/FormatToolbar.jsx'

const hasText = (html) => html.replace(/<(?!img)[^>]+>/g, '').trim() !== '' || /<img/i.test(html) // ô chỉ có ảnh cũng là có nội dung
// Bộ đếm: RAW tiếng Trung đếm chữ Hán; các cột còn lại đếm từ (tách theo khoảng trắng, như Word)
const plain = (h) => h.replace(/<(?:br|\/?(?:p|div|h[1-6]|blockquote))\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const countHan = (t) => (t.match(/\p{Script=Han}/gu) || []).length
const countWords = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

// Heading trong ô DỊCH: <h1> = H0 (quyển), <h2> = H1 (chương). Chỉ tính heading có chữ.
const headsIn = (html, tag) => { const d = document.createElement('div'); d.innerHTML = html || ''; return [...d.querySelectorAll(tag)].filter((e) => e.textContent.trim()) }
const firstHead = (htmls, tag) => { for (const h of htmls) { const e = headsIn(h, tag)[0]; if (e) return e.textContent.trim() } return '' }
// Khối (đoạn/heading) trong ô mà con trỏ đang đứng
const blockAt = (cell) => { const s = window.getSelection(); let n = s.rangeCount ? s.anchorNode : null; while (n && n.parentNode !== cell) n = n.parentNode; return n && n.nodeType === 1 ? n : null }

// Bàn dịch: RAW | DỊCH, và cột QT ở giữa nếu bật (ô "QT"). Dữ liệu vẫn lưu dưới khóa 'zh' như bản cũ để không phải chuyển đổi.
const DESK_KEY = 'zh'
// Truyện = truyện trên kệ sách; chương = heading H1 của truyện (dữ liệu RAW/QT/DỊCH gắn theo mã của heading).
export default function TranslationDeskPage({ active }) {
  const lang = DESK_KEY
  const { settings, update: updateSettings } = useSettings()
  const { fonts } = useFonts()
  const qt = !!settings.deskQt
  const cols = qt ? ['raw', 'qt', 'vi'] : ['raw', 'vi']
  const titles = { raw: 'RAW', qt: 'QT', vi: 'DỊCH' }
  const [books, setBooks] = useState(null)       // truyện trên kệ (null = đang tải)
  const [chapters, setChapters] = useState([])   // chương của truyện đang mở: [{id, title}]
  const [cur, setCur] = useState({ p: null, c: null })
  const [st, setStRaw] = useState({ lastChapter: {}, saved: {} })
  const [data, setData] = useState(null)         // { p, c, rows } của chương đang mở (null = chưa chọn chương)
  const [status, setStatus] = useState('saved')  // 'dirty' | 'saving' | 'saved' | 'error'
  const stRef = useRef(st), dataRef = useRef(null), timer = useRef(null), pending = useRef(false), ready = useRef(false)
  const rows = data ? data.rows : []

  // ---- Lưu: gom thay đổi, 0,5 giây sau mới ghi vào IndexedDB ----
  const flush = async () => {
    clearTimeout(timer.current)
    if (!pending.current || !dataRef.current) return
    pending.current = false
    const d = dataRef.current
    setStatus('saving')
    try { await saveRows(lang, d.p, d.c, d.rows); setStatus(pending.current ? 'dirty' : 'saved') } catch { setStatus('error') }
    await syncHeads(d.p, d.c)
  }
  const schedule = () => { pending.current = true; setStatus('dirty'); clearTimeout(timer.current); timer.current = setTimeout(flush, 500); scheduleHeadSync() }

  // ---- Đồng bộ heading quyển (H0) sang mục lục Novel Library ----
  // Nội dung ô đang gõ dở (chưa rời ô) được đọc thẳng từ màn hình để heading vừa bấm hiện ngay, không phải chờ.
  const headTimer = useRef(null), lastVol = useRef({})
  const liveRows = () => {
    const rows = dataRef.current.rows.map((r) => ({ ...r }))
    if (box.current && box.current.dataset.chap === dataRef.current.c)
      box.current.querySelectorAll('.t-cell').forEach((c) => { const i = +c.dataset.row; if (rows[i]) rows[i][c.dataset.col] = cellHtml(c) })
    return rows
  }
  const syncHeads = async (p, c) => {
    const d = dataRef.current
    if (!d || d.p !== p || d.c !== c) return
    const vol = firstHead(liveRows().map((r) => r.vi), 'h1')
    const key = p + ':' + c
    if (lastVol.current[key] === vol) return
    lastVol.current[key] = vol
    try { await syncChapterVol(p, c, vol) } catch { /* mục lục sẽ được cập nhật ở lần lưu sau */ }
  }
  const scheduleHeadSync = () => {
    const d = dataRef.current; if (!d) return
    clearTimeout(headTimer.current); headTimer.current = setTimeout(() => syncHeads(d.p, d.c), 600)
  }
  const cancelSave = () => { clearTimeout(timer.current); pending.current = false }
  const setRows = (fn) => { const next = { ...dataRef.current, rows: fn(dataRef.current.rows) }; dataRef.current = next; setData(next); schedule() }
  const showData = (d) => { dataRef.current = d; setData(d); setDone({}); setChips({}); setOpen(null); setImg(null) }
  const setSt = (fn) => { const n = fn(stRef.current); stRef.current = n; setStRaw(n); saveDeskState(lang, n) }

  const [abbrOpen, setAbbrOpen] = useState(false)
  const [namesOpen, setNamesOpen] = useState(false)
  const [typoOpen, setTypoOpen] = useState(false)
  const [find, setFind] = useState(null) // Ctrl+H: tìm & thay thế
  const [img, setImg] = useState(null), [imgW, setImgW] = useState(100) // ảnh đang chọn trong ô DỊCH
  const imgFile = useRef(null), imgTarget = useRef(null)
  useFindShortcut(setFind)

  // Nạp danh sách truyện + chương và mở truyện/chương mong muốn (mặc định: nơi mở gần nhất)
  const loadAll = async (pref) => {
    const list = await loadLibIndex()
    setBooks(list)
    if (!list.length) { setAbbrBook(null); setCur({ p: null, c: null }); setChapters([]); showData(null); return }
    const p = pref.p && list.some((b) => b.id === pref.p) ? pref.p : list[0].id
    setAbbrBook(p) // gõ tắt dùng bộ của truyện đang mở
    const chs = await ensureChapterIds(p)
    setChapters(chs)
    const want = pref.c || stRef.current.lastChapter[p]
    const c = chs.some((x) => x.id === want) ? want : chs[0] ? chs[0].id : null
    setCur({ p, c })
    // Chương chưa có dữ liệu bàn dịch (nhập từ Word, hoặc mới tạo): dựng cột DỊCH từ nội dung chương trong truyện, RAW/QT để trống
    let rows = c ? await loadRows(lang, p, c) : null
    if (c && !rows) { const cells = await chapterAsCells(p, c); rows = cells && cells.length ? cells.map((vi) => ({ raw: '', qt: '', vi })) : [blankRow()] }
    showData(c ? { p, c, rows } : null)
    setSt((s) => ({ ...s, current: { p, c }, lastChapter: c ? { ...s.lastChapter, [p]: c } : s.lastChapter }))
  }
  useEffect(() => {
    loadAbbr()
    ;(async () => {
      await migrateDesk('zh'); await migrateDesk('en') // chuyển dữ liệu cũ (nếu có) sang cấu trúc mới
      await mergeLangDesks()                            // gộp dữ liệu bàn dịch Anh vào bàn dịch chung
      const s = await loadDeskState(lang)
      stRef.current = s; setStRaw(s)
      await loadAll(s.current || {})
      ready.current = true
    })()
  }, [])
  // Sau khi hoàn tác một thao tác (Ctrl+Z toàn web): nạp lại trạng thái + dữ liệu từ kho, mở đúng chương được khôi phục
  useEffect(() => {
    const h = async (e) => {
      if (!ready.current) return
      cancelSave()
      const s = await loadDeskState(lang); stRef.current = s; setStRaw(s)
      const d = dataRef.current, f = e.detail && e.detail.focus
      await loadAll(f || { p: d && d.p, c: d && d.c })
    }
    window.addEventListener('app-undo', h)
    return () => window.removeEventListener('app-undo', h)
  }, [])
  // Mỗi lần mở lại trang: lưu phần dở, rồi nạp lại để thấy truyện/chương mới tạo ở nơi khác
  useEffect(() => { if (active && ready.current) flush().then(() => loadAll(cur)).then(restoreCaret) }, [active])

  // ---- Nhớ vị trí con trỏ + vị trí cuộn khi chuyển sang trang khác rồi quay lại ----
  // Khi trang bị ẩn, trình duyệt bỏ con trỏ khỏi ô; ta ghi lại (ô nào, ký tự thứ mấy) lúc đang gõ để đặt lại khi quay về.
  const caret = useRef(null), scrollY = useRef(0), activeRef = useRef(active)
  activeRef.current = active
  useEffect(() => {
    const onSel = () => {
      const d = dataRef.current, b = box.current
      if (!activeRef.current || !d || !b) return
      const sel = window.getSelection(); if (!sel.rangeCount) return
      const rg = sel.getRangeAt(0)
      const n = rg.startContainer.nodeType === 3 ? rg.startContainer.parentElement : rg.startContainer
      const cell = n && n.closest && n.closest('.t-cell'); if (!cell || !b.contains(cell)) return
      const off = (node, o) => { const r = document.createRange(); r.selectNodeContents(cell); r.setEnd(node, o); return r.toString().length }
      const s0 = off(rg.startContainer, rg.startOffset)
      caret.current = { p: d.p, c: d.c, row: +cell.dataset.row, col: cell.dataset.col, s: s0, e: cell.contains(rg.endContainer) ? off(rg.endContainer, rg.endOffset) : s0 }
    }
    const onScroll = () => { if (activeRef.current) scrollY.current = window.scrollY }
    document.addEventListener('selectionchange', onSel)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { document.removeEventListener('selectionchange', onSel); window.removeEventListener('scroll', onScroll) }
  }, [])
  const restoreCaret = () => requestAnimationFrame(() => setTimeout(() => {
    const k = caret.current, d = dataRef.current, b = box.current
    window.scrollTo(0, scrollY.current)
    if (!k || !d || !b || d.p !== k.p || d.c !== k.c) return
    const cell = b.querySelector(`.t-cell[data-row="${k.row}"][data-col="${k.col}"]`); if (!cell) return
    cell.focus({ preventScroll: true })
    const pos = (target) => {
      const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let n, left = target
      while ((n = w.nextNode())) { if (left <= n.data.length) return [n, left]; left -= n.data.length }
      return [cell, cell.childNodes.length]
    }
    const [sn, so] = pos(k.s), [en, eo] = pos(k.e)
    const r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo)
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r)
  }, 0))

  const goto = async (p, c) => { await flush(); await loadAll({ p, c }) }
  const bookTitle = books && cur.p ? (books.find((b) => b.id === cur.p) || {}).title || '' : ''
  const chapTitle = (chapters.find((x) => x.id === cur.c) || {}).title || ''
  const actions = {
    addBook: async () => {
      const name = window.prompt('Tên truyện mới (sẽ xuất hiện trên kệ sách):'); if (!name || !name.trim()) return
      await flush(); loadAll({ p: await createBook(name.trim()) })
    },
    // Chương mới xuất hiện ngay trong mục lục Novel Library với tên "Chương mới N", cho tới khi bạn đổi nội dung ô H1 rồi lưu vào kệ
    addChapter: async () => {
      const used = chapters.map((c) => /^Chương mới (\d+)$/i.exec(c.title)).filter(Boolean).map((m) => +m[1])
      await flush(); const id = await addChapterHeading(cur.p, 'Chương mới ' + (Math.max(0, ...used) + 1)); loadAll({ p: cur.p, c: id })
    },
    renameBook: async () => {
      const name = window.prompt('Tên truyện:', bookTitle); if (!name || !name.trim()) return
      await renameBookTitle(cur.p, name.trim()); loadAll(cur)
    },
    deleteBook: async () => {
      if (!window.confirm(`Xóa truyện "${bookTitle}"? Truyện sẽ bị xóa khỏi kệ sách và Novel Library cùng toàn bộ nội dung và bản RAW/QT/DỊCH ở cả hai bàn dịch. Vừa xóa xong, nhấn Ctrl+Z (hoặc nút "hoàn tác") để lấy lại.`)) return
      const p = cur.p, title = bookTitle
      syncActive(); await flush()
      // Chụp lại mọi thứ của truyện trước khi xóa để hoàn tác được: nội dung, danh sách kệ, bản RAW/QT/DỊCH, gõ tắt, bảng tên
      const rowKeys = await keysWhere((k) => typeof k === 'string' && (k.startsWith(`desk:zh:${p}:`) || k.startsWith(`desk:en:${p}:`)))
      const snap = await snapshot(['book:' + p, 'libIndex', ...rowKeys])
      await loadAbbr(); const abbr = { ...abbrNow(p) }; const names = await loadBookNames(p)
      cancelSave()
      for (const ch of chapters) { await deleteRows('zh', p, ch.id); await deleteRows('en', p, ch.id) }
      await removeBookEverywhere(p)
      pushUndo(`xóa truyện "${title}"`, async () => {
        await serial(() => restore(snap))
        if (Object.keys(abbr).length) await saveAbbr(p, abbr)
        await saveBookNames(p, names)
      }, { p })
      loadAll({})
    },
    deleteChapter: async () => {
      if (!window.confirm(`Xóa chương "${chapTitle}"? Chương sẽ bị xóa khỏi truyện (cả nội dung trong Novel Library) cùng bản RAW/QT/DỊCH ở cả hai bàn dịch. Vừa xóa xong, nhấn Ctrl+Z (hoặc nút "hoàn tác") để lấy lại.`)) return
      const p = cur.p, c = cur.c, title = chapTitle
      syncActive(); await flush()
      const snap = await snapshot(['book:' + p, 'libIndex', rowsKey('zh', p, c), rowsKey('en', p, c)])
      cancelSave(); await deleteRows('zh', p, c); await deleteRows('en', p, c)
      await removeChapter(p, c)
      pushUndo(`xóa chương "${title}"`, () => serial(() => restore(snap)), { p, c })
      loadAll({ p })
    },
  }
  const [open, setOpen] = useState(null)   // 'raw' | 'qt' | null: khung dán nào đang mở
  const [rev, setRev] = useState(0)       // đổi số này để vẽ lại toàn bộ các hàng (sau khi nhập file Word)
  const [busy, setBusy] = useState(false)
  const wordInput = useRef(null), splitPlan = useRef(null)
  const [done, setDone] = useState({})     // số đoạn đã nhập mỗi cột (dùng làm khóa để vẽ lại các hàng sau khi nhập)
  const [chips, setChips] = useState({})   // thông báo "✓ RAW: N đoạn": chỉ hiện 10 giây rồi tự tắt
  const chipTimers = useRef({})
  useEffect(() => () => Object.values(chipTimers.current).forEach(clearTimeout), [])
  const [msg, setMsg] = useState('')
  const box = useRef(null)

  // Đổ các đoạn vào đúng cột; mỗi đoạn một hàng, thêm hàng nếu thiếu. Cột khác giữ nguyên.
  const importCol = (col, paras) => {
    setRows((prev) => {
      const n = Math.max(prev.length, paras.length)
      return Array.from({ length: n }, (_, i) => ({ ...(prev[i] || blankRow()), [col]: paras[i] || '' }))
    })
    setDone((d) => ({ ...d, [col]: paras.length }))
    setChips((d) => ({ ...d, [col]: paras.length }))
    clearTimeout(chipTimers.current[col])
    chipTimers.current[col] = setTimeout(() => setChips((d) => { const n = { ...d }; delete n[col]; return n }), 10000)
    setOpen(null)
  }
  const changeCell = (i, col, html) => setRows((prev) => prev.map((r, k) => (k === i ? { ...r, [col]: html } : r)))

  // ---- Thao tác hàng: thêm / xóa / gộp / tách. Mỗi thao tác chỉ đụng vào hàng được chọn. ----
  const [notice, setNotice] = useState(null)
  const [fabNote, setFabNote] = useState(null), fabArmed = useRef(false), [fabBusy, setFabBusy] = useState(false)
  const [fabSlot, setFabSlot] = useState(null)
  useEffect(() => { setFabSlot(document.getElementById('fab-slot')) }, [])
  const tell = (m, ok = false) => {
    if (fabArmed.current) { fabArmed.current = false; setFabNote({ m, ok }); setTimeout(() => setFabNote(null), Math.max(3500, m.length * 70)) } // nút S nổi: cho thấy kết quả dù đang cuộn xa
    setNotice({ m, ok }); setTimeout(() => setNotice(null), Math.max(3500, m.length * 70)) }
  // Ghi nội dung ô đang gõ dở vào dữ liệu trước khi thao tác (vì ô chỉ lưu khi rời đi)
  const syncActive = () => {
    const a = document.activeElement
    if (!a || a.dataset.col === undefined) return
    const i = +a.dataset.row, col = a.dataset.col, html = cellHtml(a)
    if (dataRef.current.rows[i] && dataRef.current.rows[i][col] !== html) setRows((r) => r.map((x, k) => (k === i ? { ...x, [col]: html } : x)))
  }
  const ops = {
    add: (i) => { syncActive(); setRows((r) => [...r.slice(0, i + 1), blankRow(), ...r.slice(i + 1)]) },
    addTop: () => { syncActive(); setRows((r) => [blankRow(), ...r]) }, // thêm hàng trống lên trên hàng đầu tiên
    del: (i) => {
      syncActive()
      const row = dataRef.current.rows[i]
      if (cols.some((c) => hasText(row[c])) && !window.confirm(`Xóa hàng ${i + 1} cùng nội dung của nó?`)) return
      setRows((r) => (r.length === 1 ? [blankRow()] : r.filter((_, k) => k !== i)))
    },
    // Gộp hàng i với hàng i+1, từng cột nối vào nhau
    merge: (i) => {
      syncActive()
      setRows((r) => {
        if (i >= r.length - 1) return r
        const merged = {}
        ;['raw', 'qt', 'vi'].forEach((c) => {
          const a = r[i][c], b = r[i + 1][c], han = /\p{Script=Han}/u
          const sep = han.test(plain(a).trim().slice(-1)) && han.test(plain(b).trim().charAt(0)) ? '' : ' ' // chữ Hán nối liền, còn lại cách một dấu cách
          merged[c] = a && b ? a + sep + b : a || b
        })
        return [...r.slice(0, i), merged, ...r.slice(i + 2)]
      })
    },
    // Tách theo con trỏ trong ô: phần sau con trỏ của ô đó chuyển xuống hàng mới; các ô khác giữ nguyên ở hàng trên.
    split: (i) => {
      const sel = window.getSelection()
      const node = sel.rangeCount && sel.anchorNode && (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode)
      const cell = node && node.closest && node.closest('.t-cell')
      if (!cell || +cell.dataset.row !== i) { tell('Hãy bấm đặt con trỏ vào chỗ cần tách trong một ô của hàng này, rồi bấm ✂.'); return }
      const rg = sel.getRangeAt(0), col = cell.dataset.col
      const before = document.createRange(); before.selectNodeContents(cell); before.setEnd(rg.startContainer, rg.startOffset)
      const after = document.createRange(); after.selectNodeContents(cell); after.setStart(rg.endContainer, rg.endOffset)
      const html = (r) => { const d = document.createElement('div'); d.appendChild(r.cloneContents()); return d.innerHTML }
      const h1 = html(before).replace(/\s+((?:<\/[bius]>)*)$/, '$1'), h2 = html(after).replace(/^((?:<[bius]>)*)\s+/, '$1')
      if (!hasText(h1) || !hasText(h2)) { tell('Con trỏ đang ở đầu hoặc cuối ô, không có gì để tách.'); return }
      syncActive()
      setRows((r) => [...r.slice(0, i), { ...r[i], [col]: h1 }, { ...blankRow(), [col]: h2 }, ...r.slice(i + 1)])
    },
  }

  // ---- Định dạng heading ở ô DỊCH: mỗi chương chỉ có 1 H0 và 1 H1 ----
  // H0 (<h1>): đã có H0 ở ô khác thì không cho thêm.
  // H1 (<h2>): đã có H1 ở ô phía TRÊN thì hỏi xác nhận rồi tách từ ô này trở xuống (RAW - QT - DỊCH) thành chương mới.
  //            đã có H1 ở ô phía DƯỚI thì không cho thêm (tách chương phải bấm H1 ở ô bên dưới H1 hiện có).
  const newChapterTitle = () => {
    const used = chapters.map((c) => /^Chương mới (\d+)$/i.exec(c.title)).filter(Boolean).map((m) => +m[1])
    return 'Chương mới ' + (Math.max(0, ...used) + 1)
  }
  const beforeBlock = (tag) => {
    splitPlan.current = null
    if (tag !== 'h1' && tag !== 'h2') return
    const a = document.activeElement
    if (!a || a.dataset.row === undefined || a.dataset.col !== 'vi') return
    const i = +a.dataset.row, blk = blockAt(a), name = tag === 'h1' ? 'H0' : 'H1'
    if (blk && blk.tagName.toLowerCase() === tag) return // dòng này vốn đã là heading đó
    if ([...a.querySelectorAll(tag)].some((e) => e.textContent.trim())) { tell(`Ô này đã có ${name} ở một dòng khác. Mỗi chương chỉ có 1 ${tag === 'h1' ? 'H0' : 'H1'}.`); return false }
    const live = liveRows()
    const others = live.map((r, j) => (j !== i && headsIn(r.vi, tag).length ? j : -1)).filter((j) => j >= 0)
    if (tag === 'h1') {
      if (others.length) { tell(`Chương này đã có H0 ở hàng ${others[0] + 1}. Mỗi chương chỉ có 1 H0, hãy đổi dòng đó về "Thường" trước nếu muốn đặt H0 ở đây.`); return false }
      return
    }
    if (others.some((j) => j > i)) { tell(`Chương này đã có H1 ở hàng ${others.find((j) => j > i) + 1} (bên dưới). Mỗi chương chỉ có 1 H1; muốn tách chương hãy bấm H1 ở ô nằm bên dưới H1 hiện có.`); return false }
    if (!others.length) return
    const title = ((blk || a).textContent || '').trim()
    const n = live.length - i
    if (!window.confirm(`Chương "${chapTitle}" đã có heading H1 ở hàng ${others[0] + 1}.\n\nTách từ hàng ${i + 1} trở xuống (${n} hàng, gồm cả RAW - QT - DỊCH) thành chương mới "${title || '(chưa có tên)'}"?\n\nCác hàng phía trên vẫn ở lại chương hiện tại.`)) return false
    splitPlan.current = { i, title }
  }
  const afterBlock = () => {
    const plan = splitPlan.current; splitPlan.current = null
    pending.current = true; setStatus('dirty'); scheduleHeadSync()
    if (plan) splitChapter(plan.i)
  }
  const splitChapter = async (i) => {
    const d = dataRef.current, p = d.p, c = d.c
    const live = liveRows()
    const keep = live.slice(0, i), moved = live.slice(i)
    const title = (headsIn(live[i].vi, 'h2')[0] || { textContent: '' }).textContent.trim() || newChapterTitle()
    clearTimeout(timer.current); clearTimeout(headTimer.current); pending.current = false
    try {
      // Thứ tự an toàn: tạo chương mới + chép phần tách ra TRƯỚC, rồi mới cắt bớt chương cũ (lỗi giữa chừng không mất dữ liệu)
      const id = await insertChapterAfter(p, c, title)
      await saveRows(lang, p, id, moved)
      await saveRows(lang, p, c, keep)
      const volOld = firstHead(keep.map((r) => r.vi), 'h1'), volNew = firstHead(moved.map((r) => r.vi), 'h1')
      await syncChapterVol(p, c, volOld); await syncChapterVol(p, id, volNew)
      lastVol.current[p + ':' + c] = volOld; lastVol.current[p + ':' + id] = volNew
      await loadAll({ p, c: id })
      tell(`Đã tách ${moved.length} hàng thành chương mới "${title}" và mở chương đó. Nhớ bấm "lưu chương vào kệ" cho cả hai chương để nội dung ở Novel Library khớp lại.`, true)
    } catch (e) { tell('Tách chương thất bại: ' + e.message); loadAll({ p, c }) }
  }

  // ---- Nhập file Word: bảng 3 cột RAW | QT | DỊCH, mỗi ô của bảng = một ô ở đây; ô trắng giữ nguyên trắng ----
  const importWord = async (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    if (!/\.docx$/i.test(f.name)) { tell('Chỉ nhận file Word .docx.'); return }
    setBusy(true)
    try {
      const { rows: nr, skippedHeader } = await docxTableToRows(f)
      const filled = dataRef.current.rows.some((r) => ['raw', 'qt', 'vi'].some((c) => hasText(r[c])))
      if (filled && !window.confirm(`Chương "${chapTitle}" đã có nội dung. Nhập file Word sẽ THAY toàn bộ RAW, QT, DỊCH của chương này bằng ${nr.length} hàng trong bảng. Tiếp tục?`)) return
      cancelSave()
      setRows(() => nr)
      setRev((r) => r + 1); setDone({}); setChips({}); setOpen(null)
      const n = (c) => nr.filter((r) => hasText(r[c])).length
      if (n('qt') > 0 && !qt) updateSettings('deskQt', true) // có dữ liệu QT thì bật cột QT để thấy
      const h1 = nr.reduce((k, r) => k + headsIn(r.vi, 'h2').length, 0), h0 = nr.reduce((k, r) => k + headsIn(r.vi, 'h1').length, 0)
      let m = `Đã nhập ${nr.length} hàng từ "${f.name}": RAW ${n('raw')} ô, QT ${n('qt')} ô, DỊCH ${n('vi')} ô có chữ` + (skippedHeader ? ' (đã bỏ hàng tiêu đề).' : '.')
      if (h1 > 1 || h0 > 1) m += ` Lưu ý: cột DỊCH có ${h0} H0 và ${h1} H1, trong khi mỗi chương chỉ nên có 1 H0 và 1 H1.`
      tell(m, h1 <= 1 && h0 <= 1)
    } catch (x) { tell('Không nhập được file Word: ' + x.message) }
    finally { setBusy(false) }
  }

  // ---- Lưu chương vào kệ: chép cột DỊCH vào truyện, dưới heading của chương ----
  // Ô H1 đầu tiên thành tên chương trong mục lục; ô H0 thành heading quyển; Quote và ô thường thành nội dung.
  // RAW, QT, DỊCH ở đây vẫn giữ nguyên để đối chiếu về sau. Xuống dòng trong một ô DỊCH được tách thành các đoạn riêng.
  const saveToShelf = async () => {
    syncActive()
    const items = dataRef.current.rows.map((r) => r.vi).filter(hasText)
    if (!items.length) { tell('Cột DỊCH đang trống, chưa có gì để lưu.'); return }
    await flush()
    try {
      const had = await chapterHasBody(cur.p, cur.c)
      if (had === null) { tell('Không tìm thấy chương trong truyện (có thể đã bị xóa ở Novel Library).'); return }
      if (had === 'img' && !items.some((h) => /<img/i.test(h)) && !window.confirm('Chương này có ẢNH trong truyện. Cột DỊCH ở đây chưa có ảnh nào nên lưu từ đây sẽ làm MẤT ảnh của chương (hãy chèn lại ảnh bằng nút "＋ ảnh" nếu cần). Tiếp tục?')) return
      if (had === true && !window.confirm('Chương này đã có nội dung trong truyện. Lưu lại sẽ THAY nội dung đó (kể cả những chỉnh sửa bạn đã làm ở Novel Library). RAW, QT, DỊCH ở đây vẫn được giữ nguyên. Tiếp tục?')) return
      const p = cur.p, c = cur.c, title = chapTitle, prevSaved = stRef.current.saved[c]
      const snap = await snapshot(['book:' + p, 'libIndex']) // bản truyện TRƯỚC khi lưu, để hoàn tác được
      const { hasTitle } = await putChapterContent(cur.p, cur.c, items)
      pushUndo(`lưu chương "${title}" vào kệ`, async () => {
        await serial(() => restore(snap))
        const s0 = await loadDeskState(lang), saved = { ...s0.saved }
        if (prevSaved) saved[c] = prevSaved; else delete saved[c]
        await saveDeskState(lang, { ...s0, saved })
      }, { p, c })
      setChapters(await ensureChapterIds(cur.p)) // tên chương có thể vừa đổi
      setSt((s) => ({ ...s, saved: { ...s.saved, [cur.c]: Date.now() } }))
      tell('Đã lưu chương vào kệ sách.' + (hasTitle ? '' : ' Chưa có ô định dạng H1 nên tên chương giữ nguyên trong mục lục.'), true)
    } catch (e) { tell('Lưu vào kệ thất bại: ' + e.message) }
  }

  // Nút tròn "S" nổi (xuyên suốt khi cuộn): lưu chương vào kệ, giống nút "lưu chương vào kệ" trên thanh dự án
  const fabSave = async () => {
    if (fabBusy) return
    fabArmed.current = true; setFabBusy(true)
    try { await saveToShelf() } finally { fabArmed.current = false; setFabBusy(false) }
  }

  // ---- Ảnh trong cột DỊCH: chèn (＋ ảnh), bấm vào ảnh để chỉnh cỡ / căn lề / xóa. Lưu chương vào kệ thì ảnh vào Novel Library đúng vị trí. ----
  const selectImg = (el) => {
    box.current && box.current.querySelectorAll('img.sel').forEach((i) => i.classList.remove('sel'))
    if (el) { el.classList.add('sel'); setImgW(parseInt(el.style.width) || 100) }
    setImg(el)
  }
  const commitImg = () => { const cell = img && img.closest('.t-cell'); if (cell) changeCell(+cell.dataset.row, cell.dataset.col, cellHtml(cell)) }
  const resizeImg = (v) => { setImgW(v); if (img) { img.style.width = v + '%'; commitImg() } }
  const alignImg = (a) => { if (!img) return; img.style.display = 'block'; img.style.marginLeft = a === 'left' ? '0' : 'auto'; img.style.marginRight = a === 'right' ? '0' : 'auto'; commitImg() }
  const removeImg = () => { if (!img) return; const cell = img.closest('.t-cell'); img.remove(); if (cell) changeCell(+cell.dataset.row, cell.dataset.col, cellHtml(cell)); setImg(null) }
  // Nhớ chỗ con trỏ (trong ô DỊCH) trước khi mở hộp chọn file, vì mở hộp thoại làm mất con trỏ
  const pickImage = (e) => {
    e.preventDefault()
    const sel = window.getSelection(); let t = null
    if (sel.rangeCount) {
      const n = sel.anchorNode, el = n && (n.nodeType === 3 ? n.parentElement : n), cell = el && el.closest && el.closest('.t-cell.vi')
      if (cell && box.current && box.current.contains(cell)) t = { cell, range: sel.getRangeAt(0).cloneRange() }
    }
    imgTarget.current = t
    imgFile.current.click()
  }
  const insertImage = async (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    if (!/^image\//.test(f.type)) { tell('Chỉ nhận file ảnh.'); return }
    try {
      const src = await shrinkImage(f, 1600)
      const html = `<img src="${src}" style="display:block;width:60%;margin:8px auto">`
      const t = imgTarget.current
      if (t && t.cell.isConnected) { // chèn tại con trỏ trong ô DỊCH
        t.cell.focus({ preventScroll: true })
        const s0 = window.getSelection(); s0.removeAllRanges(); s0.addRange(t.range)
        document.execCommand('insertHTML', false, html)
        syncActive()
      } else { // không có con trỏ trong ô DỊCH: thêm hàng mới chứa ảnh, ngay dưới hàng đang làm việc (hoặc cuối chương)
        const d = dataRef.current, k = caret.current && caret.current.p === d.p && caret.current.c === d.c ? caret.current.row : d.rows.length - 1
        setRows((r) => [...r.slice(0, k + 1), { ...blankRow(), vi: html }, ...r.slice(k + 1)])
      }
      tell('Đã chèn ảnh vào cột DỊCH. Bấm vào ảnh để chỉnh cỡ / căn lề.', true)
    } catch (x) { tell('Không chèn được ảnh: ' + x.message) }
  }

  const nRaw = rows.filter((r) => hasText(r.raw)).length
  const nQt = rows.filter((r) => hasText(r.qt)).length
  const mismatch = qt && nRaw > 0 && nQt > 0 && nRaw !== nQt

  // Copy cột DỊCH: chữ thuần (mỗi đoạn một dòng, bỏ ô trống) + kèm HTML mang định dạng của bàn dịch (font, cỡ chữ, giãn dòng,
  // căn lề, H1/H2/Quote, đậm/nghiêng/gạch chân) để dán vào Word là đúng kiểu đã chỉnh ở đây.
  const copyVi = async () => {
    const cells = [...box.current.querySelectorAll('.t-cell.vi')]
    const text = cells.map((c) => c.innerText.trim()).filter(Boolean).join('\n')
    const t = settings.typo.vi
    const html = viToWordHtml(cells.map((c) => c.innerHTML), t, fonts.find((f) => f.id === t.font)?.name)
    try { await copyRich(html, text); setMsg('Đã copy bản dịch!') } catch { setMsg('Copy thất bại') }
    setTimeout(() => setMsg(''), 2000)
  }
  const importCols = cols // nhập được cả RAW, QT (nếu bật) và DỊCH
  // Bộ đếm: RAW có chữ Hán thì đếm chữ Hán, không thì đếm từ; DỊCH đếm từ (tách theo khoảng trắng, như Word)
  const counts = useMemo(() => {
    const han = rows.reduce((n, r) => n + countHan(plain(r.raw)), 0)
    return {
      raw: han > 0 ? { n: han, unit: 'chữ' } : { n: rows.reduce((n, r) => n + countWords(plain(r.raw)), 0), unit: 'từ' },
      vi: { n: rows.reduce((n, r) => n + countWords(plain(r.vi)), 0), unit: 'từ' },
    }
  }, [rows])
  const fmt = (n) => n.toLocaleString('vi-VN')
  if (!books) return <p className="note">đang tải dữ liệu…</p>
  return (
    <>
      <h1 className="page-title">translation desk</h1>
      <ProjectBar books={books} chapters={chapters} cur={cur} onGoto={goto} actions={actions} status={status} onSaveShelf={saveToShelf} savedAt={st.saved} />
      {notice && <p className={notice.ok ? 'ok-box' : 'warn-box'}>{notice.m}</p>}
      {!books.length && <p className="note">chưa có truyện nào, bấm "＋ truyện mới" để bắt đầu.</p>}
      {!!books.length && !data && <p className="note">truyện này chưa có chương nào, bấm "＋ chương mới".</p>}
      {data && (
        <>
          <div className="import-bar">
            <label className="check"><input type="checkbox" checked={qt} onChange={(e) => updateSettings('deskQt', e.target.checked)} /> cột QT</label>
            {importCols.map((c) => (
              <button key={c} className="btn small" onClick={() => setOpen(open === c ? null : c)}>nhập {titles[c].toLowerCase()}</button>
            ))}
            <button className="btn small" disabled={busy} onClick={() => wordInput.current.click()} title="Nhập file Word có 1 bảng 3 cột: RAW | QT | DỊCH">{busy ? 'đang đọc file…' : 'nhập file word'}</button>
            <input ref={wordInput} type="file" accept=".docx" hidden onChange={importWord} />
            {importCols.filter((c) => chips[c] && open !== c).map((c) => (
              <span key={c} className="chip">✓ {titles[c]}: {chips[c]} đoạn</span>
            ))}
          </div>
          {open && <ImportPanel key={open} label={titles[open]} hasData={rows.some((r) => hasText(r[open]))} onImport={(p) => importCol(open, p)} onClose={() => setOpen(null)} />}
          {mismatch && <p className="warn-box">⚠ Số đoạn RAW ({nRaw}) và QT ({nQt}) không khớp. Các đoạn được xếp theo thứ tự hàng, hãy kiểm tra và chỉnh tay chỗ bị lệch.</p>}
          <FormatToolbar className="desk-bar" scope=".t-cell.vi" blocks onBeforeBlock={beforeBlock} onAfterBlock={afterBlock}>
            <button className="btn small" onMouseDown={pickImage} title="Chèn ảnh vào ô DỊCH tại con trỏ (không có con trỏ thì thêm hàng mới chứa ảnh)">＋ ảnh</button>
            <input ref={imgFile} type="file" accept="image/*" hidden onChange={insertImage} />
            {img && (
              <span className="img-bar">
                ảnh đang chọn:
                <input type="range" min="10" max="100" value={imgW} onChange={(e) => resizeImg(+e.target.value)} /> {imgW}%
                <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); alignImg('left') }} title="Căn trái">⇤</button>
                <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); alignImg('center') }} title="Căn giữa">↔</button>
                <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); alignImg('right') }} title="Căn phải">⇥</button>
                <button className="fmt-btn" onMouseDown={(e) => { e.preventDefault(); removeImg() }} title="Xóa ảnh">✕ xóa ảnh</button>
              </span>
            )}
            <button className="btn small copy-btn" onClick={copyVi}>{msg || 'copy bản dịch'}</button>
            <button className="btn small ghost" onClick={() => setNamesOpen(true)}>bảng tên</button>
            <button className="btn small ghost" onClick={() => setAbbrOpen(true)}>gõ tắt</button>
            <button className="btn small ghost" onClick={() => setTypoOpen(true)}>font &amp; chữ</button>
          </FormatToolbar>
          <div ref={box} data-chap={data.c} onClick={(e) => selectImg(e.target.tagName === 'IMG' && e.target.closest('.t-cell.vi') ? e.target : null)} style={{ '--n': cols.length, ...typoVars(settings.typo, cols) }} onInput={() => { pending.current = true; setStatus('dirty'); scheduleHeadSync() }}>
            <div className="t-head"><div />{cols.map((c) => (
              <div key={c} className="t-title">{titles[c]}{c !== 'qt' && <span className="count">{fmt(counts[c].n)} {counts[c].unit}</span>}</div>
            ))}</div>
            {rows.map((r, i) => <TranslationRow key={data.c + ':' + i + ':' + rev + ':' + (done.raw || 0) + ':' + (done.qt || 0)} index={i} row={r} cols={cols} onCellChange={changeCell} ops={ops} isLast={i === rows.length - 1} />)}
            <div className="add-row"><button className="btn small ghost" onClick={() => ops.add(rows.length - 1)}>＋ thêm hàng</button></div>
          </div>
        </>
      )}
      {active && cur.c && fabSlot && createPortal(
        <div className="fab-wrap">
          {fabNote && <div className={'fab-note ' + (fabNote.ok ? 'ok' : 'warn')}>{fabNote.m}</div>}
          <button className="fab fab-s" title="Lưu chương vào kệ" aria-label="Lưu chương vào kệ" disabled={fabBusy} onClick={fabSave}>{fabBusy ? '…' : 'S'}</button>
        </div>, fabSlot)}
      {find && <FindReplace open={find} scopes={cols.map((c) => ({ id: c, label: titles[c], selector: `.t-cell.${c}` }))} onClose={() => setFind(null)} />}
      {typoOpen && <TypographyPanel areas={cols} onClose={() => setTypoOpen(false)} />}
      {namesOpen && <NamesPanel books={books} curBook={cur.p} onClose={() => setNamesOpen(false)} />}
      {abbrOpen && <AbbrPanel books={books} curBook={cur.p} onClose={() => setAbbrOpen(false)} />}
    </>
  )
}
