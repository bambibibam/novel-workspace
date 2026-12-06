// Chia nội dung truyện theo heading để soạn thảo từng phần (không phải nạp cả truyện vào khung soạn thảo).
// Quy ước heading trong HTML:  <h1> = H0 (tên quyển/phần, lớn nhất)   <h2> = H1 (tên chương)
// Một "đoạn lớn" (segment) bắt đầu ở mỗi heading và kéo dài tới trước heading kế tiếp.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const HEAD = /^H[12]$/
const headsIn = (n) => (n.nodeType !== 1 ? [] : HEAD.test(n.tagName) ? [n] : [...n.querySelectorAll('h1,h2')])

// Trả về { segs: [{html, title}], heads: [{level (0 = H0, 1 = H1), text, seg}] }
export function parseBook(html) {
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body
  const segs = [], heads = []
  for (const n of body.childNodes) {
    if (n.nodeType === 3 && !n.textContent.trim()) continue
    const hs = headsIn(n).filter((h) => h.textContent.trim())
    if (hs.length || !segs.length) segs.push({ html: '', title: null })
    const s = segs[segs.length - 1]
    s.html += n.nodeType === 1 ? n.outerHTML : n.nodeType === 3 ? esc(n.textContent) : ''
    hs.forEach((h) => {
      const text = h.textContent.trim()
      if (!s.title) s.title = text
      heads.push({ level: h.tagName === 'H1' ? 0 : 1, text, seg: segs.length - 1 })
    })
  }
  return { segs, heads }
}

// Đếm số chương ("Chương ...") và ngoại truyện ("Ngoại truyện ...") dựa trên heading H1 (<h2>)
export function statsFrom(heads) {
  const t = (h) => h.text.normalize('NFC')
  const level1 = heads.filter((h) => h.level === 1)
  return {
    chapters: level1.filter((h) => /^\s*chương(\s|$|\d)/i.test(t(h))).length,
    extras: level1.filter((h) => /^\s*ngoại\s+truyện(\s|$|\d)/i.test(t(h))).length,
  }
}
export const statsOf = (html) => statsFrom(parseBook(html).heads)

// Tên chương ("Chương ..." hoặc "Ngoại truyện ...") luôn là H1 (<h2>), dù trong file Word nó được đặt ở Heading 1.
// Nhờ vậy chương nhập từ Word và chương tạo ở Translation Desk có cùng vị thế. Trả về số heading đã sửa.
const CHAPTER = /^\s*(chương|ngoại\s+truyện)(?![\p{L}])/iu
export function fixChapterLevelsDom(body) {
  let n = 0
  body.querySelectorAll('h1').forEach((h) => {
    if (!CHAPTER.test(h.textContent.normalize('NFC'))) return
    const e = h.ownerDocument.createElement('h2')
    ;[...h.attributes].forEach((a) => e.setAttribute(a.name, a.value))
    while (h.firstChild) e.appendChild(h.firstChild)
    h.replaceWith(e); n++
  })
  return n
}
export function fixChapterLevels(html) {
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body
  return fixChapterLevelsDom(body) ? body.innerHTML : html
}
