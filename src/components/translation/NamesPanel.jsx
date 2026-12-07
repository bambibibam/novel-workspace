import { useEffect, useRef, useState } from 'react'
import { loadBookNames, saveBookNames, countNames, preloadNames, bookNameCount } from '../../services/namesStore.js'
import CharactersTab from './names/CharactersTab.jsx'
import AddressTab from './names/AddressTab.jsx'
import OtherTab from './names/OtherTab.jsx'

// Bảng tên của truyện: nhân vật | xưng hô | khác (địa danh, tổ chức, câu nói, thuật ngữ, sinh vật).
// Mỗi truyện có bảng riêng; chọn truyện ở thanh thả xuống. Mọi thay đổi tự lưu sau 0,4 giây.
export default function NamesPanel({ books, curBook, onClose }) {
  const [bookId, setBookId] = useState(curBook || (books[0] && books[0].id))
  const [names, setNames] = useState(null)
  const [tab, setTab] = useState('chars')
  const [status, setStatus] = useState('saved')
  const ref = useRef({ bookId, names: null, dirty: false }), timer = useRef(null)

  const flush = async () => {
    clearTimeout(timer.current)
    const r = ref.current
    if (!r.dirty || !r.names) return
    r.dirty = false; setStatus('saving')
    try { await saveBookNames(r.bookId, r.names); setStatus(r.dirty ? 'dirty' : 'saved') } catch { setStatus('error') }
  }
  const update = (fn) => {
    const r = ref.current
    r.names = fn(r.names); r.dirty = true
    setNames(r.names); setStatus('dirty')
    clearTimeout(timer.current); timer.current = setTimeout(flush, 400)
  }
  const open = async (id) => {
    await flush()
    await preloadNames()
    const n = await loadBookNames(id)
    ref.current = { bookId: id, names: n, dirty: false }
    setBookId(id); setNames(n); setStatus('saved')
  }
  useEffect(() => { if (bookId) open(bookId); else setNames(null); return () => { flush() } }, [])

  const c = names ? countNames(names) : { chars: 0, addr: 0, other: 0 }
  const tabs = [['chars', 'Nhân vật', c.chars], ['addr', 'Xưng hô', c.addr], ['other', 'Khác', c.other]]
  const label = { dirty: '● chưa lưu', saving: '… đang lưu', saved: '✓ đã lưu', error: '⚠ lưu lỗi' }[status]
  const close = async () => { await flush(); onClose() }

  return (
    <div className="modal-bg" onClick={close}>
      <div className="modal names-modal" onClick={(e) => e.stopPropagation()}>
        <div className="nm-head">
          <h2>bảng tên</h2>
          {books.length > 0 && (
            <select className="nm-select big" value={bookId || ''} onChange={(e) => open(e.target.value)}>
              {books.map((b) => <option key={b.id} value={b.id}>{b.title}{bookNameCount(b.id) ? ` · ${bookNameCount(b.id)} mục` : ''}</option>)}
            </select>
          )}
          <span className={'save-state ' + status}>{label}</span>
        </div>
        <div className="nm-tabs" role="tablist">
          {tabs.map(([k, t, n]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={'nm-tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>
              {t}<span className="nm-badge">{n}</span>
            </button>
          ))}
        </div>
        <div className="nm-body">
          {!bookId && <p className="note-inline">Hãy tạo truyện trước để dùng bảng tên.</p>}
          {names && tab === 'chars' && <CharactersTab names={names} update={update} />}
          {names && tab === 'addr' && <AddressTab key={bookId} names={names} update={update} />}
          {names && tab === 'other' && <OtherTab key={bookId} names={names} update={update} />}
        </div>
        <div className="actions"><span className="note-inline">Mỗi truyện có bảng tên riêng · tự lưu, nằm trong file sao lưu</span><button className="btn small" onClick={close}>xong</button></div>
      </div>
    </div>
  )
}
