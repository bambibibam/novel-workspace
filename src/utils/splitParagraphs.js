// Chia văn bản đã dán thành các đoạn (mỗi đoạn là một chuỗi HTML nhỏ chỉ có <b>, <i>, <u>).
// - Mỗi lần xuống dòng = một đoạn mới; các dòng trống liên tiếp bị bỏ (không để lại đoạn rỗng).
// - Xóa khoảng trắng/thụt đầu dòng ở đầu và cuối mỗi đoạn (kể cả dấu cách toàn góc của tiếng Trung).
// - Không đổi chữ, dấu câu hay thứ tự. Định dạng đậm/nghiêng/gạch chân được giữ, kể cả khi trải qua nhiều đoạn.
const BLOCKS = ['div', 'p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr']
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function splitParagraphs(root) {
  const paras = ['']
  const brk = () => paras.push('')
  // Bọc chữ bằng các thẻ <b>/<i>/<u> tương ứng (b ngoài cùng, u trong cùng)
  const wrap = (t, f) => [f.b && 'b', f.i && 'i', f.u && 'u', f.s && 's'].filter(Boolean).reduceRight((acc, tag) => `<${tag}>${acc}</${tag}>`, t)

  const walk = (n, f) => {
    if (n.nodeType === 3) {
      // Giống cách trình duyệt hiển thị: xuống dòng "ẩn" trong mã nguồn (thường gặp khi dán tiếng Anh từ Word/web)
      // chỉ là khoảng trắng, KHÔNG phải ngắt đoạn. Chỉ tách theo \n khi ô thật sự giữ nguyên dòng (white-space: pre).
      const keepLines = /^pre/.test(getComputedStyle(n.parentElement).whiteSpace)
      const text = keepLines ? n.textContent : n.textContent.replace(/[\r\n\t ]+/g, ' ')
      text.split(/\r?\n/).forEach((part, i) => {
        if (i > 0) brk()
        if (part) paras[paras.length - 1] += wrap(esc(part), f)
      })
      return
    }
    if (n.nodeType !== 1) return
    const t = n.tagName.toLowerCase()
    if (t === 'br') return brk()
    const nf = { b: f.b || t === 'b' || t === 'strong', i: f.i || t === 'i' || t === 'em', u: f.u || t === 'u', s: f.s || t === 's' || t === 'strike' || t === 'del' }
    const block = BLOCKS.includes(t)
    if (block) brk()
    n.childNodes.forEach((c) => walk(c, nf))
    if (block) brk()
  }
  walk(root, {})

  const lead = /^((?:<[bius]>)*)\s+/, trail = /\s+((?:<\/[bius]>)*)$/
  return paras
    .map((p) => { let s = p.replace(/ {2,}/g, ' '); while (lead.test(s)) s = s.replace(lead, '$1'); while (trail.test(s)) s = s.replace(trail, '$1'); return s })
    .filter((p) => p.replace(/<[^>]+>/g, '').trim() !== '')
}
