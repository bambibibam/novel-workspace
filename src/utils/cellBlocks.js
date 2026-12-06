import { splitParagraphs } from './splitParagraphs.js'

// Đổi nội dung một ô DỊCH thành các khối (đoạn / heading / quote) để đưa vào truyện.
// Xuống dòng trong ô được tách thành các đoạn riêng; heading, quote và căn lề được giữ.
const BLOCK = /^(DIV|P|H[1-6]|BLOCKQUOTE)$/
export function cellToBlocks(html) {
  const root = document.createElement('div')
  root.innerHTML = html
  const out = []
  let buf = []
  const flush = () => {
    if (!buf.length) return
    const holder = document.createElement('div')
    buf.forEach((n) => holder.appendChild(n.cloneNode(true)))
    splitParagraphs(holder).forEach((p) => out.push(`<p>${p}</p>`))
    buf = []
  }
  for (const n of root.childNodes) {
    if (n.nodeType === 1 && BLOCK.test(n.tagName)) {
      flush()
      const tag = n.tagName === 'DIV' ? 'p' : n.tagName.toLowerCase()
      const style = n.getAttribute('style')
      splitParagraphs(n).forEach((p) => out.push(`<${tag}${style ? ` style="${style}"` : ''}>${p}</${tag}>`))
    } else buf.push(n)
  }
  flush()
  return out
}
