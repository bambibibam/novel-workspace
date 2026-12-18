import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import RichEditor from '../components/library/RichEditor.jsx'
import { docxToHtml } from '../services/docx.js'
import { loadLibIndex, saveLibIndex, loadBook, saveBook, deleteBook, newBook } from '../services/libraryStore.js'
import { buildEpub, downloadBlob } from '../services/epub.js'
import { buildDocx, buildPostDocx } from '../services/docxExport.js'
import { prepareVtHtml, listChapterTitles, chapterNo } from '../services/postExport.js'
import VtExportModal from '../components/library/VtExportModal.jsx'
import TypographyPanel from '../components/common/TypographyPanel.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { useFonts } from '../context/FontsContext.jsx'
import { getFontData } from '../services/fontStore.js'
import { typoVars } from '../utils/typography.js'
import { shrinkImage, coverThumb } from '../utils/image.js'
import { parseBook, statsFrom, fixChapterLevels } from '../utils/segments.js'
import { uid, deleteRows, rowsKey } from '../services/deskStore.js'
import { pushUndo, snapshot, restore } from '../services/undoStack.js'
import { loadAbbr, abbrNow, saveAbbr } from '../services/abbrStore.js'
import { loadBookNames, saveBookNames } from '../services/namesStore.js'
import { dbGet, dbSet, dbDel } from '../services/db.js'

// Mã chương (data-hid trên heading <h2>) của một đoạn lớn, nếu có
const segHid = (html) => { const m = /<h2\b[^>]*\bdata-hid="([^"]+)"/.exec(html); return m ? m[1] : null }

const hasText = (html) => html.replace(/<(?!img)[^>]+>/g, '').trim() !== '' || /<img/.test(html)

// Novel Library: nhập DOCX → sắp xếp → gộp → chỉnh nội dung theo từng heading → xuất EPUB / DOCX.
// Khung soạn thảo chỉ nạp MỘT phần (heading được chọn + nội dung của nó) cho nhẹ; bấm "soạn thảo toàn bộ" để nạp cả truyện.
export default function NovelLibraryPage() {
  const { settings, update: updateSettings } = useSettings()
  const { fonts } = useFonts()
  const [typoOpen, setTypoOpen] = useState(false)
  const [vt, setVt] = useState(null) // cửa sổ xuất file đăng VT: null = đóng, mảng = danh sách tên chương
  const [list, setList] = useState(null)      // [{id,title,author,cover,chapters,extras}]
  const [book, setBook] = useState(null)
  const [toc, setToc] = useState({ heads: [], front: false })
  const [view, setViewState] = useState({ mode: 'all', seg: 0, title: '' }) // phần đang soạn
  const [editorHtml, setEditorHtml] = useState('')
  const [editorKey, setEditorKey] = useState(0) // đổi số này để khung soạn thảo nạp lại nội dung
  const [status, setStatus] = useState('saved')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const bookRef = useRef(null), listRef = useRef([]), viewRef = useRef(view), partsRef = useRef([])
  const lastRef = useRef({ b: null, pos: {} }) // nơi mở gần nhất: truyện nào, và trong mỗi truyện là phần nào (lưu ở IndexedDB, khóa 'libLast')
  const timer = useRef(null), pending = useRef(false), hTimer = useRef(null)
  const fileInput = useRef(null)
  const coverInput = useRef(null)

  // Nút tròn "S" nổi (cùng cụm với nút về đầu trang): lưu ngay truyện đang mở, không hỏi xác nhận
  const [fabSlot, setFabSlot] = useState(null), [fabNote, setFabNote] = useState(null), [fabBusy, setFabBusy] = useState(false), fabTimer = useRef(null)
  useEffect(() => { setFabSlot(document.getElementById('fab-slot')); return () => clearTimeout(fabTimer.current) }, [])
  const saveNow = async () => {
    if (fabBusy || !bookRef.current) return
    setFabBusy(true); clearTimeout(timer.current); pending.current = false; setStatus('saving')
    let note
    try { await saveBook(bookRef.current); setStatus('saved'); note = { m: 'Đã lưu.', ok: true } }
    catch (e) { setStatus('error'); note = { m: 'Lưu thất bại: ' + (e && e.message ? e.message : 'lỗi không rõ') + '.', ok: false } }
    setFabBusy(false); setFabNote(note)
    clearTimeout(fabTimer.current); fabTimer.current = setTimeout(() => setFabNote(null), 2500)
  }
  const tell = (m) => { setNotice(m); setTimeout(() => setNotice(''), 4000) }
  const setView = (v) => { viewRef.current = v; setViewState(v) }
  const putList = (l) => { listRef.current = l; setList(l); saveLibIndex(l) }
  const patchEntry = (id, patch) => putList(listRef.current.map((x) => (x.id === id ? { ...x, ...patch } : x)))

  // ---- Lưu tự động (giống Translation Desk) ----
  const flush = async () => {
    clearTimeout(timer.current)
    if (!pending.current || !bookRef.current) return
    pending.current = false; setStatus('saving')
    try { await saveBook(bookRef.current); setStatus(pending.current ? 'dirty' : 'saved') } catch { setStatus('error') }
  }
  const schedule = () => { pending.current = true; setStatus('dirty'); clearTimeout(timer.current); timer.current = setTimeout(flush, 600) }
  const cancelSave = () => { clearTimeout(timer.current); pending.current = false }
  const update = (patch) => { const nb = { ...bookRef.current, ...patch }; bookRef.current = nb; setBook(nb); schedule() }

  // ---- Mục lục và các phần soạn thảo ----
  // Đọc heading của nội dung → cập nhật mục lục và số chương/ngoại truyện trên kệ sách
  const refreshToc = (content) => {
    const { segs, heads } = parseBook(content)
    setToc({ heads, front: segs.length > 0 && !segs[0].title && hasText(segs[0].html) })
    const b = bookRef.current, st = statsFrom(heads), cur = listRef.current.find((x) => x.id === b.id)
    if (cur && (cur.chapters !== st.chapters || cur.extras !== st.extras || cur.author !== b.author || cur.title !== b.title)) patchEntry(b.id, { title: b.title, author: b.author, ...st })
    return heads
  }
  // Ghi nhớ truyện + phần đang soạn để lần sau vào lại thì mở đúng chỗ đó
  const remember = (pos) => {
    const b = bookRef.current.id
    lastRef.current = { b, pos: { ...lastRef.current.pos, [b]: pos } }
    dbSet('libLast', lastRef.current).catch(() => {})
  }
  const openAll = () => { setView({ mode: 'all', seg: 0, title: '' }); setEditorHtml(bookRef.current.content); setEditorKey((k) => k + 1); remember({ mode: 'all' }) }
  const openSeg = (i) => {
    const { segs } = parseBook(bookRef.current.content)
    if (!segs[i]) return openAll()
    partsRef.current = segs.map((s) => s.html)
    setView({ mode: 'seg', seg: i, title: segs[i].title || 'mở đầu' })
    setEditorHtml(segs[i].html); setEditorKey((k) => k + 1)
    remember({ mode: 'seg', hid: segHid(segs[i].html), title: segs[i].title, front: !segs[i].title })
  }
  const openHeading = (k) => { const { heads } = parseBook(bookRef.current.content); if (heads[k]) openSeg(heads[k].seg) }
  // Truyện không có heading → hiện cả truyện; có heading → hiện heading đầu tiên và nội dung của nó
  const showInitial = (content) => { const heads = refreshToc(content); if (heads.length) openSeg(parseBook(content).heads[0].seg); else openAll() }
  // Mở lại đúng phần đã soạn lần trước (theo mã chương; không thấy thì theo tên; không còn nữa thì mở heading đầu tiên)
  const restore = (content, pos) => {
    if (!pos || pos.mode === 'all') return showInitial(content)
    const heads = refreshToc(content)
    const { segs } = parseBook(content)
    let i = pos.hid ? segs.findIndex((x) => segHid(x.html) === pos.hid) : -1
    if (i < 0 && pos.front && segs[0] && !segs[0].title) i = 0
    if (i < 0 && pos.title) i = segs.findIndex((x) => x.title === pos.title)
    if (i >= 0) openSeg(i); else if (heads.length) openSeg(heads[0].seg); else openAll()
  }
  // Mở một truyện. Tên chương ("Chương...") luôn được đưa về H1 để chương nhập từ Word và từ bàn dịch cùng vị thế.
  const show = (b, pos) => {
    bookRef.current = b; setBook(b)
    const fixed = fixChapterLevels(b.content)
    if (fixed !== b.content) update({ content: fixed })
    if (pos) restore(bookRef.current.content, pos); else showInitial(bookRef.current.content)
  }

  useEffect(() => {
    (async () => {
      let idx = await loadLibIndex()
      if (!idx.length) { const b = newBook(uid(), 'truyện mới'); await saveBook(b); idx = [{ id: b.id, title: b.title }]; await saveLibIndex(idx) }
      // Vào lại thì mở truyện (và chương) mở gần nhất, không phải lúc nào cũng truyện đầu tiên
      lastRef.current = { b: null, pos: {}, ...((await dbGet('libLast')) || {}) }
      const id = idx.some((x) => x.id === lastRef.current.b) ? lastRef.current.b : idx[0].id
      listRef.current = idx; setList(idx); show(await loadBook(id), lastRef.current.pos[id])
    })()
  }, [])

  // Sau khi hoàn tác một thao tác (Ctrl+Z toàn web): nạp lại danh sách + truyện đang mở từ kho
  useEffect(() => {
    const h = async (e) => {
      cancelSave()
      const idx = await loadLibIndex()
      if (!idx.length) return
      listRef.current = idx; setList(idx)
      const f = e.detail && e.detail.focus, want = (f && f.p) || (bookRef.current && bookRef.current.id)
      const id = idx.some((x) => x.id === want) ? want : idx[0].id
      const b = await loadBook(id)
      if (b) show(b, lastRef.current.pos[id])
    }
    window.addEventListener('app-undo', h)
    return () => window.removeEventListener('app-undo', h)
  }, [])

  // Rời trang thì lưu ngay phần chưa lưu (tránh ghi đè muộn lên dữ liệu mới từ nơi khác)
  useEffect(() => () => { flush() }, [])

  // ---- Chọn / thêm / xóa sách ----
  const goto = async (id) => { await flush(); show(await loadBook(id), lastRef.current.pos[id]) }
  const addBook = async () => {
    const title = window.prompt('Tên truyện mới:'); if (!title || !title.trim()) return
    await flush()
    const b = newBook(uid(), title.trim()); await saveBook(b)
    putList([...listRef.current, { id: b.id, title: b.title }]); show(b)
  }
  const removeBook = async () => {
    if (!window.confirm(`Xóa truyện "${book.title}" cùng toàn bộ file và nội dung? Vừa xóa xong, nhấn Ctrl+Z (hoặc nút "hoàn tác") để lấy lại.`)) return
    await flush()
    const id = book.id, title = book.title
    const snap = await snapshot(['book:' + id, 'libIndex'])
    await loadAbbr(); const abbr = { ...abbrNow(id) }; const names = await loadBookNames(id)
    cancelSave(); await deleteBook(id)
    let idx = listRef.current.filter((x) => x.id !== id), created = null
    if (!idx.length) { const b = newBook(uid(), 'truyện mới'); created = b.id; await saveBook(b); idx = [{ id: b.id, title: b.title }] }
    putList(idx); show(await loadBook(idx[0].id))
    pushUndo(`xóa truyện "${title}"`, async () => {
      await restore(snap)
      if (created) await dbDel('book:' + created) // truyện trống tạo thay thế khi xóa truyện cuối cùng
      if (Object.keys(abbr).length) await saveAbbr(id, abbr)
      await saveBookNames(id, names)
    }, { p: id })
  }
  const setInfo = (field, value) => {
    update({ [field]: value })
    if (field === 'title' || field === 'author') patchEntry(book.id, { [field]: value })
  }

  // ---- Ảnh bìa: bản đầy đủ lưu trong sách (dùng khi xuất), bản thu nhỏ 3:4 lưu ở danh sách để kệ sách tải nhanh ----
  const pickCover = async (e) => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { tell('Hãy chọn một file ảnh.'); return }
    try {
      const [full, thumb] = await Promise.all([shrinkImage(file, 1200), coverThumb(file)])
      update({ cover: full }); patchEntry(book.id, { cover: thumb })
    } catch (x) { tell('Không tải được ảnh bìa: ' + x.message) }
  }
  const removeCover = () => {
    if (!window.confirm('Xóa ảnh bìa của truyện này?')) return
    update({ cover: '' }); patchEntry(book.id, { cover: undefined })
  }

  // ---- File DOCX: nhập, sắp xếp, xóa, gộp ----
  const addFiles = async (e) => {
    const picked = [...e.target.files]; e.target.value = ''
    if (!picked.length) return
    setBusy(true)
    const added = []
    for (const f of picked) {
      if (!/\.docx$/i.test(f.name)) { tell(`Bỏ qua "${f.name}": chỉ nhận file .docx`); continue }
      try { added.push({ id: uid(), name: f.name, html: await docxToHtml(f) }) } catch { tell(`Không đọc được "${f.name}".`) }
    }
    setBusy(false)
    if (added.length) update({ files: [...bookRef.current.files, ...added] })
  }
  const moveFile = (i, d) => { const f = [...book.files]; const j = i + d; if (j < 0 || j >= f.length) return; [f[i], f[j]] = [f[j], f[i]]; update({ files: f }) }
  const removeFile = (i) => { if (window.confirm(`Bỏ file "${book.files[i].name}" khỏi danh sách? (Nội dung đã gộp trong khung soạn thảo không bị ảnh hưởng)`)) update({ files: book.files.filter((_, k) => k !== i) }) }
  const merge = () => {
    if (!book.files.length) { tell('Chưa có file nào để gộp.'); return }
    if (hasText(book.content) && !window.confirm('Gộp sẽ THAY toàn bộ nội dung đang có của truyện (kể cả các chương đã lưu từ bàn dịch). Tiếp tục?')) return
    update({ content: book.files.map((f) => f.html).join('\n') })
    showInitial(bookRef.current.content)
    tell(`Đã gộp ${book.files.length} file.`)
  }
  // Đổi chỗ một heading (cả phần nội dung của nó) với phần liền trước/sau trong mục lục
  const moveHeading = (k, dir) => {
    const { segs, heads } = parseBook(bookRef.current.content)
    const s = heads[k].seg, t = s + dir
    if (!segs[t] || !segs[t].title) return // đầu/cuối truyện, hoặc sát phần "mở đầu"
    ;[segs[s], segs[t]] = [segs[t], segs[s]]
    const v = viewRef.current
    const content = segs.map((x) => x.html).join('')
    update({ content })
    refreshToc(content)
    if (v.mode === 'seg') openSeg(v.seg === s ? t : v.seg === t ? s : v.seg); else openAll()
  }
  // Xóa một heading của mục lục cùng phần nội dung bên dưới nó (chương: kèm heading quyển gắn riêng cho chương và bản RAW/QT/DỊCH ở bàn dịch)
  const removeHeading = async (k) => {
    const { segs, heads } = parseBook(bookRef.current.content)
    const h = heads[k]; if (!h) return
    const chap = h.level === 1
    const hid = chap ? segHid(segs[h.seg].html) : null
    const ask = chap
      ? `Xóa chương "${h.text}"? Toàn bộ nội dung của chương này sẽ bị xóa khỏi truyện, cùng bản RAW/QT/DỊCH của nó ở Translation Desk. Vừa xóa xong, nhấn Ctrl+Z (hoặc nút "hoàn tác") để lấy lại.`
      : `Xóa heading quyển "${h.text}"? Chỉ heading này và phần nội dung ngay dưới nó bị xóa, các chương bên dưới vẫn giữ nguyên. Vừa xóa xong, nhấn Ctrl+Z (hoặc nút "hoàn tác") để lấy lại.`
    if (!window.confirm(ask)) return
    await flush()
    const bid = bookRef.current.id, label = `${chap ? 'chương' : 'heading'} "${h.text}"`
    const snap = await snapshot(['book:' + bid, 'libIndex', ...(hid ? [rowsKey('zh', bid, hid), rowsKey('en', bid, hid)] : [])])
    const gone = new Set([h.seg])
    if (hid) segs.forEach((x, i) => { // heading quyển gắn riêng cho chương này (data-for) đi theo chương
      if (i === h.seg || !x.html.includes(`data-for="${hid}"`)) return
      const d = new DOMParser().parseFromString(`<body>${x.html}</body>`, 'text/html').body
      d.querySelectorAll(`h1[data-for="${hid}"]`).forEach((e) => e.remove())
      if (hasText(d.innerHTML)) x.html = d.innerHTML; else gone.add(i)
    })
    const keep = segs.map((x, i) => i).filter((i) => !gone.has(i))
    const v = viewRef.current
    clearTimeout(hTimer.current)
    const content = keep.map((i) => segs[i].html).join('')
    update({ content })
    if (hid) { try { await deleteRows('zh', bookRef.current.id, hid); await deleteRows('en', bookRef.current.id, hid) } catch { tell('Đã xóa chương nhưng chưa xóa hết bản RAW/QT/DỊCH ở bàn dịch.') } }
    pushUndo(`xóa ${label}`, () => restore(snap), { p: bid })
    refreshToc(content)
    if (v.mode === 'all' || !keep.length) return openAll()
    // Đang soạn phần nào thì giữ nguyên phần đó; nếu chính phần đó bị xóa thì chuyển sang phần liền sau (hoặc phần cuối)
    const at = keep.indexOf(v.seg)
    const next = keep.findIndex((i) => i > v.seg)
    openSeg(at >= 0 ? at : next >= 0 ? next : keep.length - 1)
  }
  // Nội dung sửa trong khung soạn thảo → ghép lại vào truyện, lưu, và cập nhật mục lục (chờ để không giật)
  const onEditorChange = (html) => {
    const v = viewRef.current
    let content = html
    if (v.mode === 'seg') { partsRef.current[v.seg] = html; content = partsRef.current.join('') }
    update({ content })
    clearTimeout(hTimer.current); hTimer.current = setTimeout(() => refreshToc(content), 800)
  }

  // ---- Xuất EPUB (dùng nội dung mới nhất) ----
  const exportEpub = async () => {
    const lt = settings.typo.lib
    const meta = lt.embed && lt.font ? fonts.find((f) => f.id === lt.font) : null
    if (lt.embed && lt.font && !meta) { tell('Font đã chọn không còn. Hãy chọn lại hoặc tắt nhúng font.'); return }
    if (meta && !window.confirm(`Chỉ nhúng font "${meta.name}" nếu giấy phép của font cho phép nhúng vào sách. Kindle cũng có thể bỏ qua font nhúng tùy thiết bị. Tiếp tục xuất?`)) return
    await flush(); setBusy(true)
    try {
      const b = bookRef.current
      const opts = { typo: lt }
      if (meta) { const du = await getFontData(meta.id); opts.font = { ext: meta.ext, base64: du.slice(du.indexOf(',') + 1) } }
      const { blob, skipped } = await buildEpub(b, opts)
      downloadBlob(blob, (b.title.replace(/[\\/:*?"<>|]+/g, '').trim() || 'truyen') + '.epub')
      tell('Đã xuất EPUB.' + (meta ? ' Đã nhúng font.' : '') + (skipped ? ` ${skipped} ảnh dẫn từ web không nhúng được nên đã bị bỏ.` : '') + (toc.heads.length ? '' : ' Lưu ý: truyện chưa có heading nên mục lục chỉ có một mục.'))
    } catch (e) { tell('Xuất EPUB thất bại: ' + e.message) }
    setBusy(false)
  }

  // ---- Xuất DOCX ----
  const exportDocx = async () => {
    await flush(); setBusy(true)
    try {
      const b = bookRef.current
      const { blob, skipped } = await buildDocx(b, { typo: settings.typo.lib })
      downloadBlob(blob, (b.title.replace(/[\\/:*?"<>|]+/g, '').trim() || 'truyen') + '.docx')
      tell('Đã xuất file DOCX.' + (skipped ? ` ${skipped} ảnh không nhúng được nên đã bị bỏ.` : ''))
    } catch (e) { tell('Xuất DOCX thất bại: ' + e.message) }
    setBusy(false)
  }

  // ---- Xuất DOCX để đăng VT: cắt khoảng chương, sửa tiêu đề, không heading ----
  const openVt = async () => { await flush(); setVt(listChapterTitles(bookRef.current.content)) }
  const exportVt = async ({ from, to, opts }) => {
    setBusy(true)
    try {
      const b = bookRef.current
      const { html, titles } = prepareVtHtml(b.content, from, to, opts)
      const { blob, skipped } = await buildPostDocx(html, { typo: settings.typo.lib, title: b.title })
      const a = chapterNo(titles[0] || '') || from + 1, z = chapterNo(titles[titles.length - 1] || '') || to + 1
      downloadBlob(blob, `${b.title.replace(/[\\/:*?"<>|]+/g, '').trim() || 'truyen'} - VT ${a}-${z}.docx`)
      tell(`Đã xuất ${titles.length} chương để đăng VT.` + (skipped ? ` ${skipped} ảnh không nhúng được nên đã bị bỏ.` : ''))
      setVt(null)
    } catch (e) { tell('Xuất file đăng VT thất bại: ' + e.message) }
    setBusy(false)
  }

  if (!list || !book) return <p className="note">đang tải dữ liệu…</p>
  const label = { dirty: '● chưa lưu', saving: '… đang lưu', saved: '✓ đã lưu', error: '⚠ lưu lỗi' }[status]
  return (
    <div style={typoVars(settings.typo, ['lib'])}>
      <h1 className="page-title">novel library</h1>
      <div className="project-bar lib-bar">
        <select value={book.id} onChange={(e) => goto(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
        <button className="btn small" onClick={addBook}>＋ truyện</button>
        <button className="btn small ghost" onClick={removeBook}>xóa truyện</button>
        <button className="btn small" onClick={() => setTypoOpen(true)}>font &amp; chữ</button>
        <span className={'save-state ' + status}>{label}</span>
      </div>
      {notice && <p className="warn-box">{notice}</p>}
      <div className="library-grid">
        <section className="panel">
          <h3>file đã tải lên</h3>
          <button className="btn small" disabled={busy} onClick={() => fileInput.current.click()}>{busy ? 'đang đọc file…' : '+ tải file DOCX'}</button>
          <input ref={fileInput} type="file" accept=".docx" multiple hidden onChange={addFiles} />
          <ol className="file-list">
            {book.files.map((f, i) => (
              <li key={f.id}><span>{f.name}</span><span className="mini"><button onClick={() => moveFile(i, -1)}>↑</button><button onClick={() => moveFile(i, 1)}>↓</button><button onClick={() => removeFile(i)}>✕</button></span></li>
            ))}
          </ol>
          {!book.files.length && <p className="note-inline">chưa có file nào</p>}
          <button className="btn small" onClick={merge}>gộp file → khung soạn thảo</button>
        </section>
        <section className="panel">
          <h3>thông tin sách</h3>
          <div className="cover-edit">
            <div className="book-cover small">{book.cover ? <img src={book.cover} alt="ảnh bìa" /> : '♡'}</div>
            <div className="cover-buttons">
              <button className="btn small" onClick={() => coverInput.current.click()}>{book.cover ? 'đổi ảnh bìa' : 'tải ảnh bìa'}</button>
              {book.cover && <button className="btn small ghost" onClick={removeCover}>xóa bìa</button>}
              <span className="note-inline">tỉ lệ 3:4. Ảnh khác tỉ lệ sẽ được cắt giữa khi hiện trên kệ sách.</span>
            </div>
            <input ref={coverInput} type="file" accept="image/*" hidden onChange={pickCover} />
          </div>
          <label>tên truyện<input value={book.title} onChange={(e) => setInfo('title', e.target.value)} /></label>
          <label>tác giả<input value={book.author} onChange={(e) => setInfo('author', e.target.value)} /></label>
          <label>giới thiệu<textarea rows="4" spellCheck={false} value={book.description} onChange={(e) => setInfo('description', e.target.value)} /></label>
          <label className="check"><input type="checkbox" disabled={!settings.typo.lib.font} checked={!!settings.typo.lib.embed && !!settings.typo.lib.font}
            onChange={(e) => updateSettings('typo', { ...settings.typo, lib: { ...settings.typo.lib, embed: e.target.checked } })} /> nhúng font vào EPUB</label>
          <p className="note-inline">{settings.typo.lib.font ? 'Chỉ nhúng khi giấy phép font cho phép. Kindle có thể bỏ qua font nhúng.' : 'chọn font riêng ở "font & chữ" để bật nhúng font.'}</p>
          <div className="export-row">
            <button className="btn small" disabled={busy} onClick={exportEpub}>xuất EPUB</button>
            <button className="btn small" disabled={busy} onClick={exportDocx}>xuất DOCX</button>
            <button className="btn small" disabled={busy} onClick={openVt}>xuất file để đăng VT</button>
          </div>
        </section>
        <section className="panel">
          <h3>mục lục</h3>
          <ul className="toc">
            {toc.front && <li className="click"><span onClick={() => openSeg(0)}>mở đầu (chưa có heading)</span></li>}
            {(() => {
              let under = false // đang nằm dưới một heading H0 (quyển)?
              return toc.heads.map((h, i) => {
                if (h.level === 0) under = true
                return (
                  <li key={i} className={'click toc-h' + h.level + (h.level === 1 && under ? ' indent' : '')}>
                    <span onClick={() => openHeading(i)}>{h.text}</span>
                    <span className="mini"><button title="Đưa lên" onClick={() => moveHeading(i, -1)}>↑</button><button title="Đưa xuống" onClick={() => moveHeading(i, 1)}>↓</button><button className="danger" title={h.level === 1 ? 'Xóa chương' : 'Xóa heading quyển'} onClick={() => removeHeading(i)}>✕</button></span>
                  </li>
                )
              })
            })()}
          </ul>
          {!toc.heads.length && <p className="note-inline">chưa có heading. chọn một dòng trong khung soạn thảo rồi bấm H0 hoặc H1.</p>}
          {!!toc.heads.length && <p className="note-inline">bấm vào một heading để soạn phần đó; ↑ ↓ để đổi thứ tự; ✕ để xóa.</p>}
        </section>
      </div>
      <RichEditor key={book.id + ':' + editorKey} initialHtml={editorHtml} onChange={onEditorChange}
        toolbarExtra={(
          <>
            <span className="note-inline">đang soạn: {view.mode === 'all' ? 'toàn bộ' : view.title}</span>
            <button className="fmt-btn" disabled={view.mode === 'all'} onClick={openAll}>soạn thảo toàn bộ</button>
          </>
        )} />
      {book && fabSlot && createPortal(
        <div className="fab-wrap">
          {fabNote && <div className={'fab-note ' + (fabNote.ok ? 'ok' : 'warn')}>{fabNote.m}</div>}
          <button className="fab fab-s" title="Lưu ngay" aria-label="Lưu ngay" disabled={fabBusy} onClick={saveNow}>{fabBusy ? '…' : 'S'}</button>
        </div>, fabSlot)}
      {vt && <VtExportModal bookId={book.id} chapters={vt} busy={busy} onExport={exportVt} onClose={() => setVt(null)} />}
      {typoOpen && <TypographyPanel areas={['lib']} onClose={() => setTypoOpen(false)} />}
    </div>
  )
}
