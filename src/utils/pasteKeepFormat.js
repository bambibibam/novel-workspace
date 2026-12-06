// Khi dán vào ô RAW/QT/DỊCH hoặc trình soạn thảo: giữ lại CHỈ in đậm, in nghiêng, gạch chân và xuống dòng.
// Bỏ font, màu, cỡ chữ của nơi khác. Dán chữ thường (không có định dạng) thì để trình duyệt tự xử lý.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const BLOCKS = ['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr']

function walk(n) {
  if (n.nodeType === 3) return esc(n.textContent)
  if (n.nodeType !== 1) return ''
  const t = n.tagName.toLowerCase()
  if (['style', 'script', 'head', 'meta', 'title'].includes(t)) return ''
  if (t === 'br') return '<br>'
  const st = n.style || {}
  let inner = [...n.childNodes].map(walk).join('')
  if (t === 'b' || t === 'strong' || /^(bold|[6-9]00)$/.test(st.fontWeight)) inner = `<b>${inner}</b>`
  if (t === 'i' || t === 'em' || st.fontStyle === 'italic') inner = `<i>${inner}</i>`
  if (t === 'u' || (st.textDecorationLine || st.textDecoration || '').includes('underline')) inner = `<u>${inner}</u>`
  if (t === 's' || t === 'strike' || t === 'del' || (st.textDecorationLine || st.textDecoration || '').includes('line-through')) inner = `<s>${inner}</s>`
  return BLOCKS.includes(t) ? inner + '<br>' : inner
}

export function onPasteKeepFormat(e) {
  const html = e.clipboardData.getData('text/html')
  if (!html) return
  e.preventDefault()
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out = walk(doc.body).replace(/(<br>)+$/, '')
  document.execCommand('insertHTML', false, out)
}
