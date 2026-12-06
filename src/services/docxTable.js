import { docxToHtml } from './docx.js'
import { splitParagraphs } from '../utils/splitParagraphs.js'

// Đọc file Word có một bảng 3 cột (RAW | QT | DỊCH) và đổi thành các hàng của bàn dịch.
// Mỗi ô của bảng = một ô của bàn dịch, đúng vị trí hàng/cột. Ô trắng giữ nguyên trắng, KHÔNG kéo phần sau lên lấp.
// Heading trong ô theo quy ước của web: <h1> = H0, <h2> = H1 (xem docx.js). Ô có nhiều đoạn → các đoạn nằm trong cùng một ô.
const HEAD_LABEL = /^(raw|qt|quick\s*translate|dịch|bản\s*dịch|vi|vn|translation|tiếng\s*việt|convert)$/i

// Đổi nội dung một ô <td> thành HTML dùng trong ô bàn dịch
function cellHtml(td) {
  const blocks = []
  const add = (tag, html) => { if (html.replace(/<[^>]+>/g, '').trim()) blocks.push({ tag, html }) }
  const walk = (parent) => {
    for (const n of parent.childNodes) {
      if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) add('p', t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')); continue }
      if (n.nodeType !== 1) continue
      const tag = n.tagName
      if (tag === 'UL' || tag === 'OL') { n.querySelectorAll('li').forEach((li) => splitParagraphs(li).forEach((p) => add('p', p))); continue }
      if (tag === 'TABLE') { n.querySelectorAll('tr').forEach((tr) => splitParagraphs(tr).forEach((p) => add('p', p))); continue }
      const t = /^H1$/.test(tag) ? 'h1' : /^H2$/.test(tag) ? 'h2' : tag === 'BLOCKQUOTE' ? 'blockquote' : 'p'
      splitParagraphs(n).forEach((p) => add(t, p))
    }
  }
  walk(td)
  if (!blocks.length) return ''
  // Đoạn thường đầu tiên để trần (đúng cách trình duyệt lưu ô), các đoạn sau bọc <div>; heading/quote giữ thẻ của chúng
  return blocks.map((b, i) => (b.tag === 'p' ? (i === 0 ? b.html : `<div>${b.html}</div>`) : `<${b.tag}>${b.html}</${b.tag}>`)).join('')
}

// Trả về { rows: [{raw, qt, vi}], skippedHeader, tables }  — ném lỗi (Error) với thông báo tiếng Việt nếu file không hợp lệ
export async function docxTableToRows(file) {
  const html = await docxToHtml(file)
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body
  const tables = [...body.querySelectorAll('table')].filter((t) => !t.parentElement.closest('table'))
  if (!tables.length) throw new Error('Không tìm thấy bảng nào trong file Word.')
  const rows = []
  let skippedHeader = false
  for (const table of tables) {
    const trs = [...table.querySelectorAll('tr')].filter((tr) => tr.closest('table') === table)
    for (const tr of trs) {
      const tds = [...tr.children].filter((c) => /^T[DH]$/.test(c.tagName))
      if (tds.length < 3) { if (tds.length) throw new Error(`Bảng phải có 3 cột (RAW | QT | DỊCH), nhưng có hàng chỉ có ${tds.length} cột.`); continue }
      const [raw, qt, vi] = tds.slice(0, 3).map(cellHtml)
      // Hàng tiêu đề đầu bảng (RAW | QT | DỊCH): bỏ qua
      if (!rows.length && !skippedHeader) {
        const labels = tds.slice(0, 3).map((c) => c.textContent.trim())
        if (labels.filter((l) => HEAD_LABEL.test(l)).length >= 2) { skippedHeader = true; continue }
      }
      rows.push({ raw, qt, vi })
    }
  }
  if (!rows.length) throw new Error('Bảng trong file Word không có hàng nào.')
  return { rows, skippedHeader, tables: tables.length }
}
