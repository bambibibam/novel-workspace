import { useEffect, useRef, useState } from 'react'
import TranslationRow from '../components/translation/TranslationRow.jsx'
import ImportPanel from '../components/translation/ImportPanel.jsx'
import TypographyPanel from '../components/common/TypographyPanel.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { typoVars } from '../utils/typography.js'
import AbbrPanel from '../components/translation/AbbrPanel.jsx'
import ProjectBar from '../components/translation/ProjectBar.jsx'
import { loadAbbr } from '../services/abbrStore.js'
import { loadLibIndex, chapterExists, putChapter } from '../services/libraryStore.js'
import { blankRow, uid, loadIndex, saveIndex, loadRows, saveRows, deleteRows } from '../services/deskStore.js'
import FormatToolbar from '../components/common/FormatToolbar.jsx'

const hasText = (html) => html.replace(/<[^>]+>/g, '').trim() !== ''

// Bàn dịch. lang='zh' → RAW | QT | DỊCH ; lang='en' → RAW | DỊCH.
export default function TranslationDeskPage({ lang, active }) {
  const zh = lang === 'zh'
  const cols = zh ? ['raw', 'qt', 'vi'] : ['raw', 'vi']
  const titles = { raw: 'RAW', qt: 'QT', vi: 'DỊCH' }
  const [index, setIndex] = useState(null)   // danh sách dự án + chương (null = đang tải)
  const [data, setData] = useState(null)       // { p, c, rows } của chương đang mở
  const [status, setStatus] = useState('saved') // 'dirty' | 'saving' | 'saved' | 'error'
  const dataRef = useRef(null)                  // bản mới nhất của data, dùng khi lưu
  const timer = useRef(null)
  const pending = useRef(false)                 // có thay đổi chưa lưu không
  const rows = data ? data.rows : []

  // ---- Lưu: gom thay đổi, 0,5 giây sau mới ghi vào IndexedDB ----
  const flush = async () => {
    clearTimeout(timer.current)
    if (!pending.current || !dataRef.current) return
    pending.current = false
    const d = dataRef.current
    setStatus('saving')
    try { await saveRows(lang, d.p, d.c, d.rows); setStatus(pending.current ? 'dirty' : 'saved') } catch { setStatus('error') }
  }
  const schedule = () => { pending.current = true; setStatus('dirty'); clearTimeout(timer.current); timer.current = setTimeout(flush, 500) }
  const cancelSave = () => { clearTimeout(timer.current); pending.current = false }
  const setRows = (fn) => { const next = { ...dataRef.current, rows: fn(dataRef.current.rows) }; dataRef.current = next; setData(next); schedule() }
  const showData = (d) => { dataRef.current = d; setData(d); setDone({}); setOpen(null) }

  const [books, setBooks] = useState([])      // truyện trên kệ (từ Novel Library)
  const [abbrOpen, setAbbrOpen] = useState(false)
  const [typoOpen, setTypoOpen] = useState(false)
  const { settings } = useSettings()
  useEffect(() => { loadAbbr() }, [])
  useEffect(() => { if (active) loadLibIndex().then(setBooks) }, [active]) // làm mới danh sách mỗi lần mở trang

  // Mở trang: nạp danh sách dự án và chương đang làm dở
  useEffect(() => {
    (async () => {
      const idx = await loadIndex(lang)
      setIndex(idx)
      showData({ p: idx.current.p, c: idx.current.c, rows: await loadRows(lang, idx.current.p, idx.current.c) })
    })()
  }, [])

  // ---- Dự án / chương ----
  const goto = async (p, c, idx = index) => {
    await flush() // lưu chương cũ trước khi chuyển
    const ni = { ...idx, current: { p, c } }
    setIndex(ni); saveIndex(lang, ni)
    showData({ p, c, rows: await loadRows(lang, p, c) })
  }
  const proj = index && index.projects.find((x) => x.id === index.current.p)
  const chap = proj && proj.chapters.find((x) => x.id === index.current.c)
  const withProject = (fn) => ({ ...index, projects: index.projects.map((x) => (x.id === proj.id ? fn(x) : x)) })
  const actions = {
    addProject: () => {
      const name = window.prompt('Tên dự án truyện mới:'); if (!name || !name.trim()) return
      const np = { id: uid(), name: name.trim(), chapters: [{ id: uid(), name: 'Chương 1' }] }
      goto(np.id, np.chapters[0].id, { ...index, projects: [...index.projects, np] })
    },
    addChapter: () => {
      const name = window.prompt('Tên chương mới:', 'Chương ' + (proj.chapters.length + 1)); if (!name || !name.trim()) return
      const nc = { id: uid(), name: name.trim() }
      goto(proj.id, nc.id, withProject((x) => ({ ...x, chapters: [...x.chapters, nc] })))
    },
    renameProject: () => {
      const name = window.prompt('Tên dự án:', proj.name); if (!name || !name.trim()) return
      const ni = withProject((x) => ({ ...x, name: name.trim() })); setIndex(ni); saveIndex(lang, ni)
    },
    renameChapter: () => {
      const name = window.prompt('Tên chương:', chap.name); if (!name || !name.trim()) return
      const ni = withProject((x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === chap.id ? { ...c, name: name.trim() } : c)) })); setIndex(ni); saveIndex(lang, ni)
    },
    deleteChapter: async () => {
      if (!window.confirm(`Xóa chương "${chap.name}" và toàn bộ nội dung của nó? Không thể hoàn tác.`)) return
      cancelSave(); await deleteRows(lang, proj.id, chap.id)
      let left = proj.chapters.filter((c) => c.id !== chap.id)
      if (!left.length) left = [{ id: uid(), name: 'Chương 1' }]
      goto(proj.id, left[0].id, withProject((x) => ({ ...x, chapters: left })))
    },
    deleteProject: async () => {
      if (!window.confirm(`Xóa dự án "${proj.name}" cùng TẤT CẢ các chương? Không thể hoàn tác.`)) return
      cancelSave(); await Promise.all(proj.chapters.map((c) => deleteRows(lang, proj.id, c.id)))
      let left = index.projects.filter((x) => x.id !== proj.id)
      if (!left.length) left = [{ id: uid(), name: 'Truyện 1', chapters: [{ id: uid(), name: 'Chương 1' }] }]
      goto(left[0].id, left[0].chapters[0].id, { ...index, projects: left })
    },
  }
  const [open, setOpen] = useState(null)   // 'raw' | 'qt' | null: khung dán nào đang mở
  const [done, setDone] = useState({})     // số đoạn đã nhập mỗi cột (hiện sau khi khung thu lại)
  const [msg, setMsg] = useState('')
  const box = useRef(null)

  // Đổ các đoạn vào đúng cột; mỗi đoạn một hàng, thêm hàng nếu thiếu. Cột khác giữ nguyên.
  const importCol = (col, paras) => {
    setRows((prev) => {
      const n = Math.max(prev.length, paras.length)
      return Array.from({ length: n }, (_, i) => ({ ...(prev[i] || blankRow()), [col]: paras[i] || '' }))
    })
    setDone((d) => ({ ...d, [col]: paras.length }))
    setOpen(null)
  }
  const changeCell = (i, col, html) => setRows((prev) => prev.map((r, k) => (k === i ? { ...r, [col]: html } : r)))

  // ---- Thao tác hàng: thêm / xóa / gộp / tách. Mỗi thao tác chỉ đụng vào hàng được chọn. ----
  const [notice, setNotice] = useState('')
  const tell = (m) => { setNotice(m); setTimeout(() => setNotice(''), 3000) }
  // Ghi nội dung ô đang gõ dở vào dữ liệu trước khi thao tác (vì ô chỉ lưu khi rời đi)
  const syncActive = () => {
    const a = document.activeElement
    if (!a || a.dataset.col === undefined) return
    const i = +a.dataset.row, col = a.dataset.col, html = a.innerText.trim() ? a.innerHTML : ''
    if (dataRef.current.rows[i] && dataRef.current.rows[i][col] !== html) setRows((r) => r.map((x, k) => (k === i ? { ...x, [col]: html } : x)))
  }
  const ops = {
    add: (i) => { syncActive(); setRows((r) => [...r.slice(0, i + 1), blankRow(), ...r.slice(i + 1)]) },
    del: (i) => {
      syncActive()
      const row = dataRef.current.rows[i]
      if (cols.some((c) => hasText(row[c])) && !window.confirm(`Xóa hàng ${i + 1} cùng nội dung của nó?`)) return
      setRows((r) => (r.length === 1 ? [blankRow()] : r.filter((_, k) => k !== i)))
    },
    // Gộp hàng i với hàng i+1, từng cột nối vào nhau (RAW tiếng Trung nối liền, còn lại cách một dấu cách)
    merge: (i) => {
      syncActive()
      setRows((r) => {
        if (i >= r.length - 1) return r
        const merged = {}
        ;['raw', 'qt', 'vi'].forEach((c) => {
          const a = r[i][c], b = r[i + 1][c], sep = zh && c === 'raw' ? '' : ' '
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
      const h1 = html(before).replace(/\s+((?:<\/[biu]>)*)$/, '$1'), h2 = html(after).replace(/^((?:<[biu]>)*)\s+/, '$1')
      if (!hasText(h1) || !hasText(h2)) { tell('Con trỏ đang ở đầu hoặc cuối ô, không có gì để tách.'); return }
      syncActive()
      setRows((r) => [...r.slice(0, i), { ...r[i], [col]: h1 }, { ...blankRow(), [col]: h2 }, ...r.slice(i + 1)])
    },
  }

  // ---- Gắn truyện trên kệ và lưu chương vào kệ ----
  const linkBook = (bookId) => {
    const ni = withProject((x) => ({ ...x, bookId: bookId || undefined, chapters: x.chapters.map(({ savedAt, ...c }) => c) }))
    setIndex(ni); saveIndex(lang, ni)
  }
  // Chỉ chép cột DỊCH sang truyện; RAW, QT, DỊCH ở đây vẫn giữ nguyên để đối chiếu về sau.
  const saveToShelf = async () => {
    if (!proj.bookId) { tell('Dự án này chưa gắn với truyện nào trên kệ. Hãy chọn truyện ở ô "truyện trên kệ".'); return }
    syncActive()
    const items = dataRef.current.rows.map((r) => r.vi).filter(hasText)
    if (!items.length) { tell('Cột DỊCH đang trống, chưa có gì để lưu.'); return }
    await flush()
    const key = `${lang}-${proj.id}-${chap.id}`
    try {
      const exists = await chapterExists(proj.bookId, key)
      if (exists === null) { tell('Không tìm thấy truyện trên kệ (có thể đã bị xóa).'); return }
      if (exists && !window.confirm('Chương này đã có trong kệ sách. Lưu lại sẽ THAY nội dung chương đó trong truyện (kể cả những chỉnh sửa bạn đã làm ở Novel Library). RAW, QT, DỊCH ở đây vẫn được giữ nguyên. Tiếp tục?')) return
      const hasHeading = await putChapter(proj.bookId, key, items)
      const ni = withProject((x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === chap.id ? { ...c, savedAt: Date.now() } : c)) }))
      setIndex(ni); saveIndex(lang, ni)
      tell('Đã lưu chương vào kệ sách.' + (hasHeading ? '' : ' Lưu ý: chương chưa có H1/H2 nên sẽ không có trong mục lục EPUB.'))
    } catch (e) { tell('Lưu vào kệ thất bại: ' + e.message) }
  }

  const nRaw = rows.filter((r) => hasText(r.raw)).length
  const nQt = rows.filter((r) => hasText(r.qt)).length
  const mismatch = zh && nRaw > 0 && nQt > 0 && nRaw !== nQt

  // Copy cột DỊCH: chỉ chữ thuần, mỗi đoạn một dòng, bỏ ô trống.
  const copyVi = async () => {
    const text = [...box.current.querySelectorAll('.t-cell.vi')].map((c) => c.innerText.trim()).filter(Boolean).join('\n')
    try { await navigator.clipboard.writeText(text); setMsg('Đã copy bản dịch!') } catch { setMsg('Copy thất bại') }
    setTimeout(() => setMsg(''), 2000)
  }
  const importCols = zh ? ['raw', 'qt'] : ['raw']
  if (!index || !data) return <p className="note">đang tải dữ liệu…</p>
  return (
    <>
      <h1 className="page-title">{zh ? 'translation desk (trung)' : 'translation desk (anh)'}</h1>
      <ProjectBar index={index} onGoto={goto} actions={actions} status={status} books={books} onLink={linkBook} onSaveShelf={saveToShelf} />
      <div className="import-bar">
        {importCols.map((c) => (
          <button key={c} className="btn small" onClick={() => setOpen(open === c ? null : c)}>nhập {titles[c].toLowerCase()}</button>
        ))}
        {importCols.filter((c) => done[c] && open !== c).map((c) => (
          <span key={c} className="chip">✓ {titles[c]}: {done[c]} đoạn</span>
        ))}
      </div>
      {open && <ImportPanel key={open} label={titles[open]} hasData={rows.some((r) => hasText(r[open]))} onImport={(p) => importCol(open, p)} onClose={() => setOpen(null)} />}
      {notice && <p className="warn-box">{notice}</p>}
      {mismatch && <p className="warn-box">⚠ Số đoạn RAW ({nRaw}) và QT ({nQt}) không khớp. Các đoạn được xếp theo thứ tự hàng, hãy kiểm tra và chỉnh tay chỗ bị lệch.</p>}
      <FormatToolbar scope=".t-cell.vi" blocks>
        <span className="note-inline">định dạng ô DỊCH đang chọn</span>
        <button className="btn small" onClick={copyVi}>copy bản dịch</button><button className="btn small ghost" onClick={() => setAbbrOpen(true)}>gõ tắt</button><button className="btn small ghost" onClick={() => setTypoOpen(true)}>font &amp; chữ</button>{msg && <span className="toast">{msg}</span>}
      </FormatToolbar>
      <div ref={box} style={{ '--n': cols.length, ...typoVars(settings.typo, cols) }} onInput={() => { pending.current = true; setStatus('dirty') }}>
        <div className="t-head"><div />{cols.map((c) => <div key={c} className="t-title">{titles[c]}</div>)}</div>
        {rows.map((r, i) => <TranslationRow key={data.c + ':' + i + ':' + (done.raw || 0) + ':' + (done.qt || 0)} index={i} row={r} cols={cols} onCellChange={changeCell} ops={ops} isLast={i === rows.length - 1} />)}
        <div className="add-row"><button className="btn small ghost" onClick={() => ops.add(rows.length - 1)}>＋ thêm hàng</button></div>
      </div>
      {typoOpen && <TypographyPanel areas={cols} onClose={() => setTypoOpen(false)} />}
      {abbrOpen && <AbbrPanel onClose={() => setAbbrOpen(false)} />}
    </>
  )
}
