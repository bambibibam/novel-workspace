import { useEffect, useState } from 'react'
import { useSettings } from '../context/SettingsContext.jsx'
import { loadLibIndex } from '../services/libraryStore.js'

// Trang kệ sách: lấy danh sách truyện thật từ Novel Library. Bìa tỉ lệ 3:4 (ảnh bìa sẽ làm sau).
export default function ShelfPage() {
  const { settings: s } = useSettings()
  const [books, setBooks] = useState([])
  useEffect(() => { loadLibIndex().then(setBooks) }, [])
  return (
    <>
      <h1 className="page-title">{s.shelfTitle}</h1>
      <section className="books">
        {books.map((b) => (<div key={b.id}><div className="book-cover">{b.cover ? <img src={b.cover} alt={b.title} /> : '♡'}</div><p className="book-title">{b.title}</p></div>))}
      </section>
      {!books.length && <p className="note">chưa có truyện nào, hãy tạo truyện trong Novel Library.</p>}
    </>
  )
}
