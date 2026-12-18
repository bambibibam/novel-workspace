import { splitParagraphs } from './splitParagraphs.js'

// Đổi nội dung một ô DỊCH thành các khối (đoạn / heading / quote / ảnh) để đưa vào truyện.
// Xuống dòng trong ô được tách thành các đoạn riêng; heading, quote, căn lề và ẢNH được giữ (ảnh thành một khối riêng, đúng vị trí).
const BLOCK = /^(DIV|P|H[1-6]|BLOCKQUOTE)$/
const mark = (k) => `\u0001IMG${k}\u0001`
const imgHtml = (img) => { const c = img.cloneNode(true); c.classList.remove('sel'); if (!c.getAttribute('class')) c.removeAttribute('class'); return c.outerHTML }

// Tách một phần tử (hoặc khung chứa nhiều node) thành các mục theo thứ tự: { html } = một đoạn chữ, { img } = một ảnh.
export function splitWithImages(node) {
  const clone = node.cloneNode(true)
  const imgs = clone.nodeType === 1 ? [...clone.querySelectorAll('img')] : []
  const outs = imgs.map(imgHtml)
  imgs.forEach((im, k) => { const d = im.ownerDocument; im.replaceWith(d.createElement('br'), d.createTextNode(mark(k)), d.createElement('br')) })
  return splitParagraphs(clone).map((p) => {
    const m = /^\u0001IMG(\d+)\u0001$/.exec(p.replace(/<[^>]+>/g, ''))
    return m ? { img: outs[+m[1]] } : { html: p }
  })
}

export function cellToBlocks(html) {
  const root = document.createElement('div')
  root.innerHTML = html
  const out = []
  let buf = []
  const emit = (node, tag, style) => splitWithImages(node).forEach((it) => {
    if (it.img) out.push(`<p>${it.img}</p>`)
    else out.push(`<${tag}${style ? ` style="${style}"` : ''}>${it.html}</${tag}>`)
  })
  const flush = () => {
    if (!buf.length) return
    const holder = document.createElement('div')
    buf.forEach((n) => holder.appendChild(n.cloneNode(true)))
    emit(holder, 'p', null)
    buf = []
  }
  for (const n of root.childNodes) {
    if (n.nodeType === 1 && BLOCK.test(n.tagName)) {
      flush()
      emit(n, n.tagName === 'DIV' ? 'p' : n.tagName.toLowerCase(), n.getAttribute('style'))
    } else buf.push(n)
  }
  flush()
  return out
}
