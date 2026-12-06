import { useEffect, useMemo, useRef, useState } from 'react'
import TranslationRow from '../components/translation/TranslationRow.jsx'
import ImportPanel from '../components/translation/ImportPanel.jsx'
import TypographyPanel from '../components/common/TypographyPanel.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { typoVars } from '../utils/typography.js'
import AbbrPanel from '../components/translation/AbbrPanel.jsx'
import ProjectBar from '../components/translation/ProjectBar.jsx'
import { loadAbbr, setAbbrBook } from '../services/abbrStore.js'
import { loadLibIndex, createBook, removeBookEverywhere } from '../services/libraryStore.js'
import { chapterAsCells } from '../services/bookChapters.js'
import { ensureChapterIds, chapterHasBody, putChapterContent, addChapterHeading, removeChapter, renameBookTitle } from '../services/bookChapters.js'
import { migrateDesk, mergeLangDesks } from '../services/deskMigrate.js'
import { blankRow, loadDeskState, saveDeskState, loadRows, saveRows, deleteRows } from '../services/deskStore.js'
import FormatToolbar from '../components/common/FormatToolbar.jsx'

const hasText = (html) => html.replace(/<[^>]+>/g, '').trim() !== ''
// Bộ đếm: RAW tiếng Trung đếm chữ Hán; các cột còn lại đếm từ (tách theo khoảng trắng, như Word)
const plain = (h) => h.replace(/<(?:br|\/?(?:p|div|h[1-6]|blockquote))\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const countHan = (t) => (t.match(/\p{Script=Han}/gu) || []).length
const countWords = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

// Bàn dịch: RAW | DỊCH, và cột QT ở giữa nếu bật (ô "QT"). Dữ liệu vẫn lưu dưới khóa 'zh' như bản cũ để không phải chuyển đổi.
const DESK_KEY = 'zh'
// Truyện = truyện trên kệ sách; chương = heading H1 của truyện (dữ liệu RAW/QT/DỊCH gắn theo mã của heading).
export default function TranslationDeskPage({ active }) {
  const lang = DESK_KEY
  const { settings, update: updateSettings } = useSettings()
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
  }
  const schedule = () => { pending.current = true; setStatus('dirty'); clearTimeout(timer.current); timer.current = setTimeout(flush, 500) }
  const cancelSave = () => { clearTimeout(timer.current); pending.current = false }
  const setRows = (fn) => { const next = { ...dataRef.current, rows: fn(dataRef.current.rows) }; dataRef.current = next; setData(next); schedule() }
  const showData = (d) => { dataRef.current = d; setData(d); setDone({}); setChips({}); setOpen(null) }
  const setSt = (fn) => { const n = fn(stRef.current); stRef.current = n; setStRaw(n); saveDeskState(lang, n) }

  const [abbrOpen, setAbbrOpen] = useState(false)
  const [typoOpen, setTypoOpen] = useState(false)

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
  // Mỗi lần mở lại trang: lưu phần dở, rồi nạp lại để thấy truyện/chương mới tạo ở nơi khác
  useEffect(() => { if (active && ready.current) flush().then(() => loadAll(cur)) }, [active])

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
      if (!window.confirm(`Xóa truyện "${bookTitle}"? Truyện sẽ bị xóa khỏi kệ sách và Novel Library cùng toàn bộ nội dung và bản RAW/QT/DỊCH ở cả hai bàn dịch. Không thể hoàn tác.`)) return
      cancelSave()
      for (const ch of chapters) { await deleteRows('zh', cur.p, ch.id); await deleteRows('en', cur.p, ch.id) }
      await removeBookEverywhere(cur.p); loadAll({})
    },
    deleteChapter: async () => {
      if (!window.confirm(`Xóa chương "${chapTitle}"? Chương sẽ bị xóa khỏi truyện (cả nội dung trong Novel Library) cùng bản RAW/QT/DỊCH ở cả hai bàn dịch. Không thể hoàn tác.`)) return
      cancelSave(); await deleteRows('zh', cur.p, cur.c); await deleteRows('en', cur.p, cur.c)
      await removeChapter(cur.p, cur.c); loadAll({ p: cur.p })
    },
  }
  const [open, setOpen] = useState(null)   // 'raw' | 'qt' | null: khung dán nào đang mở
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
  const tell = (m, ok = false) => { setNotice({ m, ok }); setTimeout(() => setNotice(null), 3500) }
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
      if (had === 'img' && !window.confirm('Chương này có ẢNH trong truyện. Bàn dịch chỉ chứa chữ nên lưu từ đây sẽ làm MẤT ảnh của chương. Tiếp tục?')) return
      if (had === true && !window.confirm('Chương này đã có nội dung trong truyện. Lưu lại sẽ THAY nội dung đó (kể cả những chỉnh sửa bạn đã làm ở Novel Library). RAW, QT, DỊCH ở đây vẫn được giữ nguyên. Tiếp tục?')) return
      const { hasTitle } = await putChapterContent(cur.p, cur.c, items)
      setChapters(await ensureChapterIds(cur.p)) // tên chương có thể vừa đổi
      setSt((s) => ({ ...s, saved: { ...s.saved, [cur.c]: Date.now() } }))
      tell('Đã lưu chương vào kệ sách.' + (hasTitle ? '' : ' Chưa có ô định dạng H1 nên tên chương giữ nguyên trong mục lục.'), true)
    } catch (e) { tell('Lưu vào kệ thất bại: ' + e.message) }
  }

  const nRaw = rows.filter((r) => hasText(r.raw)).length
  const nQt = rows.filter((r) => hasText(r.qt)).length
  const mismatch = qt && nRaw > 0 && nQt > 0 && nRaw !== nQt

  // Copy cột DỊCH: chỉ chữ thuần, mỗi đoạn một dòng, bỏ ô trống.
  const copyVi = async () => {
    const text = [...box.current.querySelectorAll('.t-cell.vi')].map((c) => c.innerText.trim()).filter(Boolean).join('\n')
    try { await navigator.clipboard.writeText(text); setMsg('Đã copy bản dịch!') } catch { setMsg('Copy thất bại') }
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
            {importCols.filter((c) => chips[c] && open !== c).map((c) => (
              <span key={c} className="chip">✓ {titles[c]}: {chips[c]} đoạn</span>
            ))}
          </div>
          {open && <ImportPanel key={open} label={titles[open]} hasData={rows.some((r) => hasText(r[open]))} onImport={(p) => importCol(open, p)} onClose={() => setOpen(null)} />}
          {mismatch && <p className="warn-box">⚠ Số đoạn RAW ({nRaw}) và QT ({nQt}) không khớp. Các đoạn được xếp theo thứ tự hàng, hãy kiểm tra và chỉnh tay chỗ bị lệch.</p>}
          <FormatToolbar scope=".t-cell.vi" blocks>
            <span className="note-inline">định dạng ô DỊCH đang chọn</span>
            <button className="btn small" onClick={copyVi}>copy bản dịch</button><button className="btn small ghost" onClick={() => setAbbrOpen(true)}>gõ tắt</button><button className="btn small ghost" onClick={() => setTypoOpen(true)}>font &amp; chữ</button>{msg && <span className="toast">{msg}</span>}
          </FormatToolbar>
          <div ref={box} style={{ '--n': cols.length, ...typoVars(settings.typo, cols) }} onInput={() => { pending.current = true; setStatus('dirty') }}>
            <div className="t-head"><div />{cols.map((c) => (
              <div key={c} className="t-title">{titles[c]}{c !== 'qt' && <span className="count">{fmt(counts[c].n)} {counts[c].unit}</span>}</div>
            ))}</div>
            {rows.map((r, i) => <TranslationRow key={data.c + ':' + i + ':' + (done.raw || 0) + ':' + (done.qt || 0)} index={i} row={r} cols={cols} onCellChange={changeCell} ops={ops} isLast={i === rows.length - 1} />)}
            <div className="add-row"><button className="btn small ghost" onClick={() => ops.add(rows.length - 1)}>＋ thêm hàng</button></div>
          </div>
        </>
      )}
      {typoOpen && <TypographyPanel areas={cols} onClose={() => setTypoOpen(false)} />}
      {abbrOpen && <AbbrPanel books={books} curBook={cur.p} onClose={() => setAbbrOpen(false)} />}
    </>
  )
}
