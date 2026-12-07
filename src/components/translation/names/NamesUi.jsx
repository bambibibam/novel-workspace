import { useLayoutEffect, useRef } from 'react'

// Ô nhập nhiều dòng tự co giãn chiều cao theo nội dung, nền trong suốt để trông như ô của bảng.
// single: Enter không xuống dòng (dùng cho tên ngắn).
export function Cell({ value, onChange, placeholder, single, autoFocus, noCap, className = '' }) {
  const ref = useRef(null)
  const fit = () => { const e = ref.current; if (e) { e.style.height = 'auto'; e.style.height = e.scrollHeight + 'px' } }
  useLayoutEffect(fit, [value])
  useLayoutEffect(() => { if (autoFocus && ref.current) ref.current.focus() }, [])
  return (
    <textarea
      ref={ref} rows={1} spellCheck={false} data-nocap={noCap ? '1' : undefined}
      className={'nm-cell ' + className}
      value={value || ''} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={single ? (e) => { if (e.key === 'Enter') e.preventDefault() } : undefined}
    />
  )
}

export const DelBtn = ({ onClick, title = 'Xóa dòng này' }) => <button className="nm-del" title={title} onClick={onClick}>✕</button>

export const Empty = ({ children }) => <div className="nm-empty">{children}</div>

export const SearchBox = ({ value, onChange, placeholder = 'tìm…' }) => (
  <input className="nm-search" type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
)

// Chuẩn hóa để tìm không phân biệt hoa thường / dấu
export const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
export const matches = (q, ...fields) => { const n = norm(q.trim()); return !n || fields.some((f) => norm(f).includes(n)) }
