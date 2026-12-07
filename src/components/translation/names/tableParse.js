import { newId } from '../../../services/namesStore.js'
import { norm } from './NamesUi.jsx'

// Đọc văn bản dán từ Excel / Google Sheets / bảng Word: các cột cách nhau bằng Tab, các hàng bằng xuống dòng.
// Ô có xuống dòng hoặc dấu " bên trong được Excel bọc trong "..." nên đọc theo đúng quy tắc đó.
export function parseTable(text) {
  const rows = []
  let row = [], cell = '', q = false
  const endCell = () => { row.push(cell); cell = '' }
  const endRow = () => { endCell(); rows.push(row); row = [] }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c
    } else if (c === '"' && cell === '') q = true
    else if (c === '\t') endCell()
    else if (c === '\n') endRow()
    else if (c !== '\r') cell += c
  }
  if (cell !== '' || row.length) endRow()
  return rows
    .map((r) => r.map((v) => v.replace(/\u00a0/g, ' ').trim()))
    .filter((r) => r.some((v) => v !== ''))
}

// Ghép dữ liệu dán vào danh sách có sẵn.
//  replace: thay toàn bộ (dòng cùng khóa vẫn giữ mã cũ nên các liên kết không mất)
//  merge: dòng trùng khóa thì cập nhật các ô có chữ, thay vì thêm dòng mới
export function applyRows({ existing, rows, keyOf, replace, merge }) {
  const exMap = new Map()
  existing.forEach((x) => { const k = keyOf(x); if (k && !exMap.has(k)) exMap.set(k, x) })
  const list = replace ? [] : existing.map((x) => ({ ...x }))
  const idx = new Map()
  list.forEach((x, i) => { const k = keyOf(x); if (k && !idx.has(k)) idx.set(k, i) })
  let added = 0, updated = 0
  rows.forEach((r) => {
    const k = keyOf(r)
    if (merge && k && idx.has(k)) {
      const i = idx.get(k), patch = {}
      Object.keys(r).forEach((f) => { if (r[f] !== '') patch[f] = r[f] })
      list[i] = { ...list[i], ...patch }; updated++; return
    }
    const old = replace && k ? exMap.get(k) : null
    list.push({ ...r, id: old ? old.id : newId() })
    if (k && !idx.has(k)) idx.set(k, list.length - 1)
    old ? updated++ : added++
  })
  return { list, added, updated }
}
export const nameKey = (s) => norm(s).replace(/\s+/g, ' ')
