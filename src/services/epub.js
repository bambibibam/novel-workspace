import JSZip from 'jszip'

// Tạo file EPUB 3 (kèm toc.ncx cho Kindle) từ nội dung HTML trong khung soạn thảo.
// - Cứ gặp H1 hoặc H2 là bắt đầu một file chương mới; chữ trước heading đầu tiên nằm ở file mở đầu.
// - Mục lục điều hướng 2 cấp: H1 là mục lớn, các H2 liền sau là mục con.
// - Ảnh (dạng data) được tách thành file ảnh riêng trong EPUB. Ảnh dẫn từ web (http...) không nhúng được nên bị bỏ.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg' }

// Kiểu mặc định: H0 (<h1>) in hoa + đậm, H1 (<h2>) đậm + nghiêng, cùng cỡ lớn; đoạn văn căn đều; Quote in nghiêng, căn giữa.
// t = thiết lập chữ của Novel Library (giãn dòng, khoảng cách đoạn). Cỡ chữ không đặt cứng để người đọc tự chỉnh trên Kindle.
const makeCss = (t = {}) => `body { line-height: ${t.line || 1.6}; }
p { margin: 0 0 ${t.para ?? 0.8}em 0; text-align: justify; }
h1 { font-size: 2em; font-weight: bold; font-style: normal; text-transform: uppercase; margin: 1em 0 .6em 0; }
h1, h2 { text-align: left; }
h2 { font-size: 2em; font-weight: bold; font-style: italic; margin: 1em 0 .6em 0; }
blockquote { font-style: italic; text-align: center; margin: 1em 0; }
img { max-width: 100%; }
.title-page { text-align: center; margin-top: 25%; }
.bt { font-size: 2em; font-weight: bold; }
.ba { font-size: 1.2em; margin-top: 1em; }
`
const page = (title, body) => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="vi" xml:lang="vi">
<head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
${body}
</body>
</html>`

// Mở các khung bọc (div...) chứa heading để heading nằm ngang cấp với các đoạn
const flatten = (nodes) => nodes.flatMap((n) => (n.nodeType === 1 && /^(DIV|SECTION)$/.test(n.tagName) && n.querySelector('h1,h2') ? flatten([...n.childNodes]) : [n]))
const ser = (n) => {
  if (n.nodeType === 3) return n.textContent.trim() ? `<p>${esc(n.textContent)}</p>` : ''
  if (n.nodeType !== 1) return ''
  return new XMLSerializer().serializeToString(n).replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, '').replace(/<(\/?)(strike|del)\b/g, '<$1s')
}

const FONT_MIME = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' }

// opts.typo: thiết lập chữ; opts.font: { ext, base64 } nếu người dùng chọn nhúng font.
export async function buildEpub(book, opts = {}) {
  const doc = new DOMParser().parseFromString(`<body>${book.content}</body>`, 'text/html')
  const zip = new JSZip()
  const images = []
  let skipped = 0

  // 1) Tách ảnh ra file riêng
  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') || ''
    const i = src.indexOf(';base64,')
    const type = src.slice(5, i)
    if (!src.startsWith('data:image/') || i < 0 || !EXT[type]) { img.remove(); skipped++; return }
    const n = images.length + 1
    const href = `images/img${n}.${EXT[type]}`
    zip.file('OEBPS/' + href, src.slice(i + 8), { base64: true })
    images.push({ id: 'img' + n, href, type })
    img.setAttribute('src', href); img.setAttribute('alt', ''); img.removeAttribute('class')
  })

  // 2) Chia chương theo heading
  const sections = []
  flatten([...doc.body.childNodes]).forEach((n) => {
    const isHead = n.nodeType === 1 && /^H[12]$/.test(n.tagName)
    if (isHead && n.textContent.trim()) sections.push({ level: n.tagName === 'H1' ? 1 : 2, title: n.textContent.trim(), html: ser(n) })
    else { if (!sections.length) sections.push({ level: 0, title: null, html: '' }); sections[sections.length - 1].html += ser(n) }
  })
  if (!sections.some((s) => s.html.replace(/<[^>]+>/g, '').trim() || s.html.includes('<img'))) throw new Error('Chưa có nội dung để xuất.')
  sections.forEach((s, k) => { s.file = `chap${k + 1}.xhtml` })

  // 3) Mục lục 2 cấp
  const toc = []
  sections.filter((s) => s.title).forEach((s) => {
    const last = toc[toc.length - 1]
    if (s.level === 2 && last && last.level === 1) last.children.push({ ...s, children: [] })
    else toc.push({ ...s, children: [] })
  })
  if (!toc.length) toc.push({ title: book.title || 'Nội dung', file: sections[0].file, children: [] })

  // 4) Ghi các file
  const title = book.title || 'Truyện không tên'
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' }) // phải là file đầu, không nén
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`)
  let css = makeCss(opts.typo)
  if (opts.font) {
    zip.file('OEBPS/fonts/book-font.' + opts.font.ext, opts.font.base64, { base64: true })
    css = `@font-face { font-family: "BookFont"; src: url(fonts/book-font.${opts.font.ext}); }\nbody { font-family: "BookFont", serif; }\n` + css
  }
  zip.file('OEBPS/style.css', css)

  // Ảnh bìa (nếu có): file ảnh đánh dấu cover-image + một trang bìa đặt đầu sách
  let cover = null
  if (book.cover) {
    const ci = book.cover.indexOf(';base64,')
    const ctype = book.cover.slice(5, ci)
    const cext = EXT[ctype]
    if (cext && cext !== 'svg') {
      cover = { ext: cext, type: cext === 'jpg' ? 'image/jpeg' : ctype }
      zip.file('OEBPS/images/cover.' + cext, book.cover.slice(ci + 8), { base64: true })
      zip.file('OEBPS/cover.xhtml', page('Bìa', `<div style="text-align:center"><img src="images/cover.${cext}" alt="Bìa" style="max-width:100%;max-height:100%"/></div>`))
    }
  }
  const desc = book.description ? `<p>${esc(book.description)}</p>` : ''
  zip.file('OEBPS/title.xhtml', page(title, `<div class="title-page"><p class="bt">${esc(title)}</p>${book.author ? `<p class="ba">${esc(book.author)}</p>` : ''}${desc}</div>`))
  sections.forEach((s) => zip.file('OEBPS/' + s.file, page(s.title || title, s.html)))

  const navLi = (t) => `<li><a href="${t.file}">${esc(t.title)}</a>${t.children.length ? `<ol>${t.children.map(navLi).join('')}</ol>` : ''}</li>`
  zip.file('OEBPS/nav.xhtml', page('Mục lục', `<nav epub:type="toc" id="toc"><h1>Mục lục</h1><ol>${toc.map(navLi).join('')}</ol></nav>`))

  let order = 0
  const ncxPoint = (t) => { const o = ++order; return `<navPoint id="np${o}" playOrder="${o}"><navLabel><text>${esc(t.title)}</text></navLabel><content src="${t.file}"/>${t.children.map(ncxPoint).join('')}</navPoint>` }
  const uuid = 'urn:uuid:' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(16))
  zip.file('OEBPS/toc.ncx', `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${uuid}"/></head><docTitle><text>${esc(title)}</text></docTitle><navMap>${toc.map(ncxPoint).join('')}</navMap></ncx>`)

  const manifest = [
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>',
    '<item id="css" href="style.css" media-type="text/css"/>',
    '<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>',
    ...(cover ? [`<item id="cover-image" href="images/cover.${cover.ext}" media-type="${cover.type}" properties="cover-image"/>`, '<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>'] : []),
    ...sections.map((s, k) => `<item id="c${k + 1}" href="${s.file}" media-type="application/xhtml+xml"/>`),
    ...(opts.font ? [`<item id="bookfont" href="fonts/book-font.${opts.font.ext}" media-type="${FONT_MIME[opts.font.ext]}"/>`] : []),
    ...images.map((im) => `<item id="${im.id}" href="${im.href}" media-type="${im.type}"/>`),
  ].join('')
  const spine = [...(cover ? ['<itemref idref="cover"/>'] : []), '<itemref idref="title"/>', ...sections.map((_, k) => `<itemref idref="c${k + 1}"/>`)].join('')
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${uuid}</dc:identifier><dc:title>${esc(title)}</dc:title>${book.author ? `<dc:creator>${esc(book.author)}</dc:creator>` : ''}<dc:language>vi</dc:language>${cover ? '<meta name="cover" content="cover-image"/>' : ''}${book.description ? `<dc:description>${esc(book.description)}</dc:description>` : ''}<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta></metadata>
<manifest>${manifest}</manifest><spine toc="ncx">${spine}</spine></package>`)

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' })
  return { blob, skipped }
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}
