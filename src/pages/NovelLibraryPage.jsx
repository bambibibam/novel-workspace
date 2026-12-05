import { useEffect, useRef, useState } from 'react'
import RichEditor from '../components/library/RichEditor.jsx'
import { docxToHtml } from '../services/docx.js'
import { loadLibIndex, saveLibIndex, loadBook, saveBook, deleteBook, newBook } from '../services/libraryStore.js'
import { buildEpub, downloadBlob } from '../services/epub.js'
import { buildDocx } from '../services/docxExport.js'
import TypographyPanel from '../components/common/TypographyPanel.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { useFonts } from '../context/FontsContext.jsx'
import { getFontData } from '../services/fontStore.js'
import { typoVars } from '../utils/typography.js'
import { shrinkImage, coverThumb } from '../utils/image.js'
import { uid } from '../services/deskStore.js'

const hasText = (html) => html.replace(/<(?!img)[^>]+>/g, '').trim() !== '' || /<img/.test(html)
const headingsOf = (html) => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('h1,h2')]
  .map((h) => ({ level: h.tagName === 'H1' ? 1 : 2, text: h.textContent.trim() })).filter((h) => h.text)

// Novel Library: nhập DOCX → sắp xếp → gộp → chỉnh heading/nội dung → (giai đoạn 4B) xuất EPUB.
export default function NovelLibraryPage() {
  const { settings, update: updateSettings } = useSettings()
  const { fonts } = useFonts()
  const [typoOpen, setTypoOpen] = useState(false)
  const [list, setList] = useState(null)      // [{id,title}]
  const [book, setBook] = useState(null)
  const [headings, setHeadings] = useState([])
  const [editorKey, setEditorKey] = useState(0) // đổi số này để khung soạn thảo nạp lại nội dung
  const [status, setStatus] = useState('saved')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const bookRef = useRef(null)
  const timer = useRef(null), pending = useRef(false), hTimer = useRef(null)
  const fileInput = useRef(null)
  const coverInput = useRef(null)

  const tell = (m) => { setNotice(m); setTimeout(() => setNotice(''), 4000) }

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
  const show = (b) => { bookRef.current = b; setBook(b); setHeadings(headingsOf(b.content)); setEditorKey((k) => k + 1) }

  useEffect(() => {
    (async () => {
      let idx = await loadLibIndex()
      if (!idx.length) { const b = newBook(uid(), 'truyện mới'); await saveBook(b); idx = [{ id: b.id, title: b.title }]; await saveLibIndex(idx) }
      setList(idx); show(await loadBook(idx[0].id))
    })()
  }, [])

  // Rời trang thì lưu ngay phần chưa lưu (tránh ghi đè muộn lên dữ liệu mới từ nơi khác)
  useEffect(() => () => { flush() }, [])

  // ---- Chọn / thêm / xóa sách ----
  const goto = async (id) => { await flush(); show(await loadBook(id)) }
  const addBook = async () => {
    const title = window.prompt('Tên truyện mới:'); if (!title || !title.trim()) return
    await flush()
    const b = newBook(uid(), title.trim()); await saveBook(b)
    const idx = [...list, { id: b.id, title: b.title }]; setList(idx); await saveLibIndex(idx); show(b)
  }
  const removeBook = async () => {
    if (!window.confirm(`Xóa truyện "${book.title}" cùng toàn bộ file và nội dung? Không thể hoàn tác.`)) return
    cancelSave(); await deleteBook(book.id)
    let idx = list.filter((x) => x.id !== book.id)
    if (!idx.length) { const b = newBook(uid(), 'truyện mới'); await saveBook(b); idx = [{ id: b.id, title: b.title }] }
    setList(idx); await saveLibIndex(idx); show(await loadBook(idx[0].id))
  }
  const setInfo = (field, value) => {
    update({ [field]: value })
    if (field === 'title') { const idx = list.map((x) => (x.id === book.id ? { ...x, title: value } : x)); setList(idx); saveLibIndex(idx) }
  }

  // ---- Ảnh bìa: bản đầy đủ lưu trong sách (dùng khi xuất), bản thu nhỏ 3:4 lưu ở danh sách để kệ sách tải nhanh ----
  const pickCover = async (e) => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { tell('Hãy chọn một file ảnh.'); return }
    try {
      const [full, thumb] = await Promise.all([shrinkImage(file, 1200), coverThumb(file)])
      update({ cover: full })
      const idx = list.map((x) => (x.id === book.id ? { ...x, cover: thumb } : x)); setList(idx); saveLibIndex(idx)
    } catch (x) { tell('Không tải được ảnh bìa: ' + x.message) }
  }
  const removeCover = () => {
    if (!window.confirm('Xóa ảnh bìa của truyện này?')) return
    update({ cover: '' })
    const idx = list.map((x) => (x.id === book.id ? { ...x, cover: undefined } : x)); setList(idx); saveLibIndex(idx)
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
    if (hasText(book.content) && !window.confirm('Gộp sẽ THAY toàn bộ nội dung đang có trong khung soạn thảo. Tiếp tục?')) return
    const content = book.files.map((f) => f.html).join('\n')
    update({ content }); setHeadings(headingsOf(content)); setEditorKey((k) => k + 1)
    tell(`Đã gộp ${book.files.length} file.`)
  }
  // Nội dung sửa trong khung soạn thảo → lưu, và cập nhật mục lục (chờ 0,5 giây để không giật)
  const onEditorChange = (html) => {
    update({ content: html })
    clearTimeout(hTimer.current); hTimer.current = setTimeout(() => setHeadings(headingsOf(html)), 500)
  }

  // ---- Xuất EPUB (dùng nội dung mới nhất trong khung soạn thảo) ----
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
      tell('Đã xuất EPUB.' + (meta ? ' Đã nhúng font.' : '') + (skipped ? ` ${skipped} ảnh dẫn từ web không nhúng được nên đã bị bỏ.` : '') + (headings.length ? '' : ' Lưu ý: truyện chưa có heading nên mục lục chỉ có một mục.'))
    } catch (e) { tell('Xuất EPUB thất bại: ' + e.message) }
    setBusy(false)
  }

  // ---- Xuất Word (.docx) ----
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

  if (!list || !book) return <p className="note">đang tải dữ liệu…</p>
  const label = { dirty: '● chưa lưu', saving: '… đang lưu', saved: '✓ đã lưu', error: '⚠ lưu lỗi' }[status]
  return (
    <div style={typoVars(settings.typo, ['lib'])}>
      <h1 className="page-title">novel library</h1>
      <div className="project-bar">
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
          <label>giới thiệu<textarea rows="4" value={book.description} onChange={(e) => setInfo('description', e.target.value)} /></label>
          <label className="check"><input type="checkbox" disabled={!settings.typo.lib.font} checked={!!settings.typo.lib.embed && !!settings.typo.lib.font}
            onChange={(e) => updateSettings('typo', { ...settings.typo, lib: { ...settings.typo.lib, embed: e.target.checked } })} /> nhúng font vào EPUB</label>
          <p className="note-inline">{settings.typo.lib.font ? 'Chỉ nhúng khi giấy phép font cho phép. Kindle có thể bỏ qua font nhúng.' : 'chọn font riêng ở "font & chữ" để bật nhúng font.'}</p>
          <div className="export-row">
            <button className="btn small" disabled={busy} onClick={exportEpub}>xuất EPUB</button>
            <button className="btn small" disabled={busy} onClick={exportDocx}>xuất DOCX</button>
          </div>
        </section>
        <section className="panel">
          <h3>mục lục (heading)</h3>
          <ul className="toc">
            {headings.map((h, i) => (<li key={i} className={'lv' + h.level}>{h.text}</li>))}
          </ul>
          {!headings.length && <p className="note-inline">chưa có heading. chọn một dòng trong khung soạn thảo rồi bấm H1 hoặc H2.</p>}
        </section>
      </div>
      <RichEditor key={book.id + ':' + editorKey} initialHtml={book.content} onChange={onEditorChange} />
      {typoOpen && <TypographyPanel areas={['lib']} onClose={() => setTypoOpen(false)} />}
    </div>
  )
}
