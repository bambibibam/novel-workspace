import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, ImageRun, PageBreak, Table, TableRow, TableCell, WidthType } from 'docx'

// Tạo file Word (.docx) từ nội dung HTML trong khung soạn thảo.
// Giữ: đoạn, đậm/nghiêng/gạch chân, căn lề, H1/H2, danh sách (dạng đơn giản), bảng cơ bản, ảnh (kèm cỡ và căn lề).
// Mặc định: H0 (<h1>) in hoa + đậm, H1 (<h2>) đậm + nghiêng, cùng cỡ lớn; đoạn văn căn đều; Quote in nghiêng, căn giữa.
// Cỡ chữ, giãn dòng và khoảng cách đoạn lấy từ thiết lập "font & chữ" của Novel Library; tên font không được nhúng vào Word.
const IMG_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/bmp': 'bmp' }
const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED }
const MAX_W = 600 // bề ngang tối đa của ảnh (px) vừa khổ A4
const BLOCK = /^(P|H[1-6]|DIV|SECTION|UL|OL|TABLE|BLOCKQUOTE)$/

const hasBlock = (n) => [...n.children].some((c) => BLOCK.test(c.tagName))
// Mở các khung bọc (div, section) có chứa khối con để mọi đoạn nằm cùng cấp
const flat = (nodes) => nodes.flatMap((n) => (n.nodeType === 1 && /^(DIV|SECTION)$/.test(n.tagName) && hasBlock(n) ? flat([...n.childNodes]) : [n]))
const dimsOf = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = src })
const alignOf = (n) => ALIGN[n.style && n.style.textAlign]
const imgAlign = (img) => (img.style.marginLeft === 'auto' ? (img.style.marginRight === 'auto' ? AlignmentType.CENTER : AlignmentType.RIGHT) : AlignmentType.LEFT)

async function imageRun(img, ctx) {
  const src = img.getAttribute('src') || ''
  const i = src.indexOf(';base64,')
  const type = IMG_TYPES[src.slice(5, i)]
  const dims = src.startsWith('data:image/') && i > 0 && type ? await dimsOf(src) : null
  if (!dims) { ctx.skipped++; return null }
  const w = Math.min(MAX_W, Math.round((MAX_W * (parseFloat(img.style.width) || 100)) / 100))
  const h = Math.round((w * dims[1]) / dims[0])
  const data = Uint8Array.from(atob(src.slice(i + 8)), (c) => c.charCodeAt(0))
  return new ImageRun({ type, data, transformation: { width: w, height: h } })
}

// Các đoạn chữ (run) bên trong một khối, mang theo trạng thái đậm/nghiêng/gạch chân
async function runs(node, f, ctx) {
  const out = []
  for (const c of node.childNodes) {
    if (c.nodeType === 3) {
      const text = c.textContent.replace(/[\r\n\t ]+/g, ' ')
      if (text) out.push(new TextRun({ text, bold: f.b || undefined, italics: f.i || undefined, underline: f.u ? {} : undefined, strike: f.s || undefined }))
    } else if (c.nodeType === 1) {
      const t = c.tagName.toLowerCase()
      if (t === 'br') out.push(new TextRun({ break: 1 }))
      else if (t === 'img') { const r = await imageRun(c, ctx); if (r) out.push(r) }
      else out.push(...(await runs(c, { b: f.b || t === 'b' || t === 'strong', i: f.i || t === 'i' || t === 'em', u: f.u || t === 'u', s: f.s || t === 's' || t === 'strike' || t === 'del' }, ctx)))
    }
  }
  return out
}

async function blocks(n, ctx) {
  if (n.nodeType === 3) return n.textContent.trim() ? [new Paragraph({ children: [new TextRun(n.textContent.trim())] })] : []
  if (n.nodeType !== 1) return []
  const t = n.tagName.toLowerCase()
  if (t === 'h1' || t === 'h2') {
    const children = await runs(n, {}, ctx)
    return children.length ? [new Paragraph({ heading: t === 'h1' ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2, alignment: alignOf(n), children })] : []
  }
  if (t === 'img') { const r = await imageRun(n, ctx); return r ? [new Paragraph({ alignment: imgAlign(n), children: [r] })] : [] }
  if (t === 'ul' || t === 'ol') {
    const out = []
    let k = 0
    for (const li of n.children) {
      const children = await runs(li, {}, ctx); k++
      if (t === 'ul') out.push(new Paragraph({ bullet: { level: 0 }, alignment: AlignmentType.JUSTIFIED, children }))
      else out.push(new Paragraph({ indent: { left: 720, hanging: 360 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun(`${k}. `), ...children] }))
    }
    return out
  }
  if (t === 'table') {
    const rows = []
    for (const tr of n.rows) {
      const cells = []
      for (const td of tr.cells) {
        const ps = []
        for (const c of hasBlock(td) ? flat([...td.childNodes]) : [td]) ps.push(...(await blocks(c === td ? Object.assign(document.createElement('p'), { innerHTML: td.innerHTML }) : c, ctx)))
        cells.push(new TableCell({ children: ps.length ? ps : [new Paragraph('')] }))
      }
      if (cells.length) rows.push(new TableRow({ children: cells }))
    }
    return rows.length ? [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows })] : []
  }
  if (t === 'hr') return []
  // p, div, blockquote và các khối khác → một đoạn (blockquote: in nghiêng, căn giữa)
  const bq = t === 'blockquote'
  const children = await runs(n, { i: bq }, ctx)
  if (!children.length) return []
  const onlyImg = n.querySelectorAll('img').length === 1 && !n.textContent.trim()
  return [new Paragraph({ alignment: onlyImg ? imgAlign(n.querySelector('img')) : alignOf(n) || (bq ? AlignmentType.CENTER : AlignmentType.JUSTIFIED), children })]
}

// Kiểu mặc định của file Word (cỡ chữ, giãn dòng, khoảng cách đoạn lấy từ thiết lập "font & chữ")
function docStyles(t) {
  const px = t.size || 16
  const base = Math.round(px * 1.5)
  return {
    default: {
      document: { run: { size: base }, paragraph: { spacing: { line: Math.round((t.line || 1.6) * 240), after: Math.round((t.para ?? 0.8) * px * 0.75 * 20) } } },
      heading1: { run: { size: base * 2, bold: true, italics: false, allCaps: true, color: '000000' }, paragraph: { alignment: AlignmentType.LEFT, spacing: { before: 360, after: 200 } } },
      heading2: { run: { size: base * 2, bold: true, italics: true, color: '000000' }, paragraph: { alignment: AlignmentType.LEFT, spacing: { before: 300, after: 160 } } },
    },
  }
}

// Xuất file Word để đăng web: KHÔNG trang bìa, KHÔNG trang tựa, và tên chương nằm trong html là đoạn thường (không phải heading)
// để web đăng tự nhận diện chương theo dòng "Chương x: tên chương". html do postExport.js dựng sẵn.
export async function buildPostDocx(html, opts = {}) {
  const ctx = { skipped: 0 }
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body
  const children = []
  for (const n of flat([...body.childNodes])) children.push(...(await blocks(n, ctx)))
  if (!children.length) throw new Error('Không có nội dung để xuất.')
  const doc = new Document({ title: opts.title || '', styles: docStyles(opts.typo || {}), sections: [{ children }] })
  return { blob: await Packer.toBlob(doc), skipped: ctx.skipped }
}

export async function buildDocx(book, opts = {}) {
  const t = opts.typo || {}
  const px = t.size || 16
  const base = Math.round(px * 1.5) // nửa-điểm (half-point): 16px ≈ 12pt = 24
  const ctx = { skipped: 0 }
  const body = new DOMParser().parseFromString(`<body>${book.content}</body>`, 'text/html').body

  const children = []
  for (const n of flat([...body.childNodes])) children.push(...(await blocks(n, ctx)))
  if (!children.length) throw new Error('Chưa có nội dung để xuất.')

  // Trang bìa (nếu có ảnh bìa)
  const coverParas = []
  if (book.cover) {
    const el = document.createElement('img')
    el.setAttribute('src', book.cover); el.style.width = '75%'
    const run = await imageRun(el, ctx)
    if (run) coverParas.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run] }), new Paragraph({ children: [new PageBreak()] }))
  }

  // Trang tựa
  const title = book.title || 'Truyện không tên'
  const front = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 3600, after: 300 }, children: [new TextRun({ text: title, bold: true, size: base * 3 })] }),
  ]
  if (book.author) front.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: book.author, size: Math.round(base * 1.3) })] }))
  if (book.description) front.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400 }, children: [new TextRun({ text: book.description, italics: true })] }))
  front.push(new Paragraph({ children: [new PageBreak()] }))

  const doc = new Document({
    creator: book.author || '',
    title,
    styles: docStyles(t),
    sections: [{ children: [...coverParas, ...front, ...children] }],
  })
  return { blob: await Packer.toBlob(doc), skipped: ctx.skipped }
}
