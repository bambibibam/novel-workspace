import { cellToBlocks } from './cellBlocks.js'

// Dựng HTML "mang định dạng của bàn dịch" để dán vào Word giữ nguyên kiểu chữ.
// Word đọc style nội tuyến khi dán (chế độ giữ định dạng nguồn), nên mọi thứ đều viết thẳng vào từng đoạn.
// Theo đúng cách ô DỊCH hiển thị: font / cỡ chữ / độ đậm / giãn dòng lấy từ "font & chữ" của DỊCH,
// đoạn thường căn đều hai bên, H1 = IN HOA đậm 1,5 lần, H2 = đậm nghiêng 1,5 lần (cả hai căn trái), Quote = nghiêng căn giữa.
// Tên chương/quyển ở đây là đoạn thường có style (không dùng thẻ heading) để Word không áp kiểu Heading riêng của nó.
const BASE_FONT = 'Palatino Linotype' // font mặc định của trang (theme.css)
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const num = (n) => +n.toFixed(2)

// In hoa chữ (không đụng tới thẻ) — Word không luôn hiểu text-transform nên đổi thẳng chữ
function upper(html) {
  const d = document.createElement('div'); d.innerHTML = html
  const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) n.textContent = n.textContent.toLocaleUpperCase('vi')
  return d.innerHTML
}

// cells: các chuỗi innerHTML của ô DỊCH (theo thứ tự). typo: settings.typo.vi. fontName: tên font đã tải lên (nếu có)
export function viToWordHtml(cells, typo, fontName) {
  const family = `'${(fontName || BASE_FONT).replace(/'/g, '')}'`
  const px = typo.size || 16
  const bold = (typo.weight || 400) >= 600
  const line = Math.round((typo.line || 1.7) * 100)
  const mk = (tag, inner, style) => {
    const own = /text-align:\s*(left|right|center|justify)/i.exec(style || '')
    let align = 'justify', size = px, b = bold, i = false
    if (tag === 'h1') { align = 'left'; size = px * 1.5; b = true; inner = upper(inner) }
    else if (tag === 'h2') { align = 'left'; size = px * 1.5; b = true; i = true }
    else if (tag === 'blockquote') { align = 'center'; i = true }
    if (own) align = own[1].toLowerCase()
    const css = [
      `font-family:${family}`, `font-size:${num(size * 0.75)}pt`, `font-weight:${b ? 700 : 400}`,
      i && 'font-style:italic', `line-height:${line}%`, `text-align:${align}`, 'margin:0',
    ].filter(Boolean).join(';')
    return `<p style="${css}">${inner}</p>`
  }
  const out = []
  for (const html of cells) {
    for (const blk of cellToBlocks(html)) {
      const m = /^<(p|h1|h2|h3|h4|h5|h6|blockquote)(?: style="([^"]*)")?>([\s\S]*)<\/\1>$/.exec(blk)
      if (!m) continue
      const inner = m[3].replace(/<img\b[^>]*>/gi, '') // ảnh không đi theo khi copy sang Word (chỉ chữ)
      if (inner.replace(/<[^>]+>/g, '').trim()) out.push(mk(m[1], inner, m[2]))
    }
  }
  return out.join('')
}

// Chép vào clipboard cả HTML (cho Word) lẫn chữ thuần (cho nơi chỉ nhận chữ). Trình duyệt không hỗ trợ HTML thì chỉ chép chữ.
export async function copyRich(html, text) {
  if (html && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      })])
      return true
    } catch { /* thử cách chép chữ thuần bên dưới */ }
  }
  await navigator.clipboard.writeText(text)
  return false
}
