// Lõi tìm & thay thế trong các khung contentEditable (Novel Library, bàn dịch).
// Chữ của mỗi khung được trải phẳng thành một chuỗi (các đoạn cách nhau bằng '\n'), tìm trên chuỗi đó rồi đổi vị trí
// chuỗi về lại (nút chữ, vị trí) để dựng Range. Việc thay dùng execCommand nên giữ được định dạng và hoàn tác (Ctrl+Z) được.
const BLOCK = 'p,div,h1,h2,h3,h4,h5,h6,blockquote,li'

export function flatten(root) {
  let text = ''
  const segs = []
  let last
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 1) { if (n.tagName === 'BR') { text += '\n'; last = undefined } continue }
    const b = n.parentElement && n.parentElement.closest(BLOCK)
    if (last !== undefined && b !== last && text && !text.endsWith('\n')) text += '\n'
    last = b
    segs.push({ node: n, start: text.length, end: text.length + n.data.length })
    text += n.data
  }
  return { text, segs }
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Biểu thức tìm chữ nguyên văn. 'cả từ' dùng lookaround theo chữ cái Unicode (\b không hiểu chữ có dấu).
export function buildRegex(q, { cs = false, ww = false } = {}) {
  if (!q) return null
  const pre = ww ? '(?<![\\p{L}\\p{N}_])' : '', post = ww ? '(?![\\p{L}\\p{N}_])' : ''
  return new RegExp(pre + esc(q) + post, 'gu' + (cs ? '' : 'i'))
}

// Các vị trí khớp trong một khung: [{ start, end, flat }]
export function findIn(root, re) {
  if (!re) return []
  const flat = flatten(root)
  const out = []
  re.lastIndex = 0
  for (let m = re.exec(flat.text); m; m = re.exec(flat.text)) {
    if (m[0].length === 0) { re.lastIndex++; continue }
    out.push({ start: m.index, end: m.index + m[0].length, flat })
  }
  return out
}

export function rangeFor(m) {
  const { segs } = m.flat
  const a = segs.find((s) => s.end > m.start)
  const b = [...segs].reverse().find((s) => s.start < m.end)
  if (!a || !b) return null
  const r = document.createRange()
  r.setStart(a.node, m.start - a.start)
  r.setEnd(b.node, m.end - b.start)
  return r
}

// Thay đúng một chỗ khớp (Range) bằng chữ mới. Khung phải đang có focus thì execCommand mới tác dụng lên nó.
export function replaceRange(host, range, text) {
  host.focus({ preventScroll: true })
  const sel = window.getSelection()
  sel.removeAllRanges(); sel.addRange(range)
  if (text) document.execCommand('insertText', false, text)
  else document.execCommand('delete')
}

// Thay tất cả trong một khung: đi từ cuối lên đầu và tìm lại sau mỗi lần thay, nên chữ thay vào (dù chứa chính chữ cần tìm)
// không bị thay lặp. Trả về số chỗ đã thay.
export function replaceAllIn(host, re, text) {
  let limit = Infinity, n = 0
  for (;;) {
    const ms = findIn(host, re).filter((m) => m.end <= limit)
    if (!ms.length) break
    const m = ms[ms.length - 1]
    const r = rangeFor(m)
    if (!r) break
    replaceRange(host, r, text)
    limit = m.start; n++
  }
  if (n) host.blur()
  return n
}
