import { useEffect, useState } from 'react'
import { useSettings } from '../context/SettingsContext.jsx'
import { loadLibIndex, saveLibIndex, loadBook } from '../services/libraryStore.js'
import { statsOf } from '../utils/segments.js'

// Trang kệ sách: bìa 3:4, tên truyện (in hoa, đậm), tác giả (in nghiêng), số chương + số ngoại truyện.
export default function ShelfPage() {
  const { settings: s } = useSettings()
  const [books, setBooks] = useState([])
  useEffect(() => {
    (async () => {
      let list = await loadLibIndex()
      setBooks(list)
      // Truyện chưa có số liệu (tạo từ bản cũ): tính một lần rồi lưu lại
      if (list.some((b) => b.chapters === undefined || b.author === undefined)) {
        const next = []
        for (const b of list) {
          if (b.chapters !== undefined && b.author !== undefined) { next.push(b); continue }
          const full = await loadBook(b.id)
          next.push(full ? { ...b, author: full.author || '', ...statsOf(full.content) } : b)
        }
        await saveLibIndex(next); setBooks(next)
      }
    })()
  }, [])
  return (
    <>
      <h1 className="page-title">{s.shelfTitle}</h1>
      <section className="books">
        {books.map((b) => (
          <div key={b.id}>
            <div className="book-cover">{b.cover ? <img src={b.cover} alt={b.title} /> : '♡'}</div>
            <p className="book-title">{b.title}</p>
            {b.author && <p className="book-author">{b.author}</p>}
            {b.chapters !== undefined && <p className="book-count">{b.chapters} chương{b.extras ? ` + ${b.extras} ngoại truyện` : ''}</p>}
          </div>
        ))}
      </section>
      {!books.length && <p className="note">chưa có truyện nào, hãy tạo truyện trong Novel Library.</p>}
    </>
  )
}
