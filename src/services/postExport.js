import { normalize, parseBody } from './bookChapters.js'

// Chuẩn bị nội dung để đăng lên web đăng truyện (VT).
// Web đăng tự tách chương khi dòng tiêu đề có dạng "Chương x: tên chương" (và không cần là heading).
// Ở đây: cắt các chương từ → đến, đổi tên chương nếu cần (thêm trung tố / hậu tố), rồi đổi tên chương thành đoạn văn thường.
const COLON = /[:：]/
const clean = (s) => s.replace(/\s+/g, ' ').trim()

// "Chương 5: Gặp gỡ" → { head: "Chương 5", name: "Gặp gỡ" };  "Chương 5" → { head: "Chương 5", name: "" }
export function splitTitle(title) {
  const s = clean(title)
  const m = COLON.exec(s)
  if (!m) return { head: s, name: '' }
  return { head: s.slice(0, m.index).trim(), name: s.slice(m.index + 1).trim() }
}

// Tiêu đề sau khi sửa: "Chương x: [trung tố] - [tên cũ] - [hậu tố]" (phần nào trống thì bỏ qua).
//  - hậu tố trên "Chương 1"        → "Chương 1: hậu tố"
//  - trung tố trên "Chương 1: abc" → "Chương 1: trung tố - abc"
// Không bật cả hai (hoặc ô nhập trống) → giữ nguyên tiêu đề cũ.
// Trong trung tố / hậu tố, cú pháp (number) được thay bằng số thứ tự của chương trong khoảng đã chọn (chương đầu tiên = 1).
const NUMBER = /\(number\)/gi
export function buildTitle(title, { infix = '', suffix = '' } = {}, n = 1) {
  const i = clean(infix).replace(NUMBER, `(${n})`), s = clean(suffix).replace(NUMBER, `(${n})`)
  if (!i && !s) return clean(title)
  const { head, name } = splitTitle(title)
  const parts = [i, name, s].filter(Boolean)
  return `${head}: ${parts.join(' - ')}`
}

// Số chương đầu tiên trong tiêu đề (dùng đặt tên file); không có thì null
export const chapterNo = (title) => { const m = /\d+/.exec(title); return m ? m[0] : null }

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Danh sách chương (heading cấp H1 = thẻ <h2>) theo đúng thứ tự trong mục lục
export function listChapterTitles(content) {
  const body = parseBody(content); normalize(body)
  return [...body.querySelectorAll('h2')].map((h) => h.textContent.trim()).filter(Boolean)
}

// from, to = vị trí chương (tính từ 0, gồm cả hai đầu). opts = { infix, suffix } (đã nhận giá trị rỗng nếu không bật).
// Trả về { html, titles }: html chỉ gồm các chương được chọn; tên chương là đoạn thường, không phải heading.
// Bỏ: nội dung trước chương đầu tiên và heading quyển (H0), vì web đăng không cần.
export function prepareVtHtml(content, from, to, opts = {}) {
  const body = parseBody(content); normalize(body)
  const doc = body.ownerDocument
  const out = doc.createElement('div')
  const titles = []
  let k = -1, on = false
  for (const n of [...body.childNodes]) {
    if (n.nodeType === 1 && n.tagName === 'H2') {
      const text = n.textContent.trim()
      if (!text) continue
      k++; on = k >= from && k <= to
      if (on) {
        const t = buildTitle(text, opts, titles.length + 1)
        titles.push(t)
        const p = doc.createElement('p'); p.setAttribute('style', 'text-align:left'); p.innerHTML = esc(t)
        out.appendChild(p)
      }
      continue
    }
    if (n.nodeType === 1 && n.tagName === 'H1') continue
    if (on) out.appendChild(n.cloneNode(true))
  }
  return { html: out.innerHTML, titles }
}
