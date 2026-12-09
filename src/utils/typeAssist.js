// Tự sửa khi gõ, áp dụng cho MỌI khung soạn thảo (ô DỊCH/RAW/QT, khung soạn Novel Library, khung dán...) và ô nhiều dòng (textarea):
//  1. Tự viết hoa chữ cái đầu đoạn và chữ cái đầu câu (sau . ! ? rồi dấu cách; sau : "; sau . " mở nháy; sau ." / ?" đóng nháy rồi dấu cách).
//  2. Tự đổi dấu nháy thẳng " ' thành nháy cong “ ” ‘ ’ như Word.
// Bật/tắt trong Tùy chỉnh → Gõ tự động (xem setTypeAssist). Chỉ tác dụng khi GÕ, không đổi chữ dán vào hay chữ đã có sẵn.
let cfg = { autoCap: true, smartQuotes: true }
export const setTypeAssist = (c) => { cfg = { ...cfg, ...c } }

const BLOCK = 'p,div,h1,h2,h3,h4,h5,h6,blockquote,li'
const OPENERS = /[\s(\[{<\-–—“‘]/      // đứng trước dấu nháy → đây là nháy MỞ
const isLower = (ch) => /^\p{Ll}$/u.test(ch)
let busy = false

// Đoạn chữ từ đầu "đoạn hiện tại" tới con trỏ ('\n' đánh dấu xuống dòng / đầu đoạn).
function beforeText(root, node, off) {
  let blk = node.nodeType === 3 ? node.parentElement : node
  while (blk && blk !== root && !blk.matches(BLOCK)) blk = blk.parentElement
  if (!blk) blk = root
  const r = document.createRange()
  r.selectNodeContents(blk); r.setEnd(node, off)
  const tmp = document.createElement('div')
  tmp.appendChild(r.cloneContents())
  tmp.querySelectorAll('br').forEach((b) => b.replaceWith('\n'))
  return tmp.textContent
}

function atSentenceStart(before) {
  if (/(^|\n)[\s“‘"'(\[\-–—]*$/.test(before)) return true // đầu đoạn (cho phép mở ngoặc/nháy/gạch thoại ở trước)
  // Thêm: viết hoa cả ở các chỗ sau (như ô DỊCH):
  if (/:\s*["“]\s*$/.test(before)) return true                       //   : "Tôi        (sau dấu hai chấm + nháy mở)
  const q = /([.!?…])(?:\s+["“]\s*|["”»]\s+)$/.exec(before)           //   . "Bao năm    (dấu kết câu + dấu cách + nháy mở)  và   ?" Tôi   (dấu kết câu + nháy đóng + dấu cách)
  if (q) return !(q[1] === '.' && /\.\.$/.test(before.slice(0, q.index + 1)))
  const m = /([.!?])\s+$/.exec(before)                    // sau dấu câu + dấu cách
  if (!m) return false
  if (m[1] === '.' && /\.\.$/.test(before.slice(0, m.index + 1))) return false // "..." là dấu lửng, không phải hết câu
  return true
}

// Ngữ cảnh tại con trỏ: { before, editable } hoặc null nếu không phải nơi được áp dụng.
function context(e) {
  const t = e.target
  if (!t || t.nodeType !== 1) return null
  if (t.tagName === 'TEXTAREA') { if (t.selectionStart == null) return null; return { before: t.value.slice(0, t.selectionStart) } }
  if (t.tagName === 'INPUT') return null
  if (!t.isContentEditable) return null
  const sel = window.getSelection()
  if (!sel.rangeCount) return null
  const r = sel.getRangeAt(0)
  const root = t.closest('[contenteditable]') || t
  return { before: beforeText(root, r.startContainer, r.startOffset) }
}

function insert(text) {
  busy = true
  try { return document.execCommand('insertText', false, text) } finally { busy = false }
}

// Ô có data-nocap (vd. ngôi xưng, xưng hô, ghi chú trong bảng tên) mặc định viết thường: không tự viết hoa đầu câu
const noCap = (t) => !!(t && t.closest && t.closest('[data-nocap]'))

function onBeforeInput(e) {
  if (busy || e.inputType !== 'insertText' || e.isComposing || !e.data || e.data.length !== 1) return
  const ch = e.data
  const wantQuote = cfg.smartQuotes && (ch === '"' || ch === "'")
  const wantCap = cfg.autoCap && isLower(ch) && !noCap(e.target)
  if (!wantQuote && !wantCap) return
  let ctx
  try { ctx = context(e) } catch { return }
  if (!ctx) return
  let out = null
  if (wantQuote) {
    const prev = ctx.before.slice(-1)
    const open = !prev || OPENERS.test(prev)
    out = ch === '"' ? (open ? '“' : '”') : (open ? '‘' : '’')
  } else if (atSentenceStart(ctx.before)) {
    const up = ch.toLocaleUpperCase()
    if (up !== ch && up.length === 1) out = up
  }
  if (out === null) return
  e.preventDefault()
  insert(out)
}

// Bộ gõ tiếng Việt kiểu "composition" (Telex của Windows/macOS, bàn phím điện thoại) không đi qua đường trên;
// khi chốt xong một từ, kiểm tra chữ cái đầu của từ đó và viết hoa nếu nó đứng đầu câu.
function onCompositionEnd(e) {
  if (!cfg.autoCap) return
  const t = e.target
  if (!t || t.nodeType !== 1 || t.tagName === 'INPUT' || noCap(t)) return
  setTimeout(() => {
    try {
      if (t.tagName === 'TEXTAREA') {
        const pos = t.selectionStart
        if (pos == null || pos !== t.selectionEnd) return
        const m = /[\p{L}\p{M}]+$/u.exec(t.value.slice(0, pos))
        if (!m) return
        const start = pos - m[0].length, first = t.value[start]
        const up = first.toLocaleUpperCase()
        if (!isLower(first) || up.length !== 1 || !atSentenceStart(t.value.slice(0, start))) return
        t.setSelectionRange(start, start + 1); insert(up); t.setSelectionRange(pos, pos)
        return
      }
      if (!t.isContentEditable) return
      const sel = window.getSelection()
      if (!sel.rangeCount || !sel.isCollapsed) return
      const node = sel.anchorNode, off = sel.anchorOffset
      if (!node || node.nodeType !== 3) return
      const m = /[\p{L}\p{M}]+$/u.exec(node.data.slice(0, off))
      if (!m) return
      const start = off - m[0].length, first = node.data[start]
      const up = first.toLocaleUpperCase()
      if (!isLower(first) || up.length !== 1) return
      if (!atSentenceStart(beforeText(t.closest('[contenteditable]') || t, node, start))) return
      const rg = document.createRange(); rg.setStart(node, start); rg.setEnd(node, start + 1)
      sel.removeAllRanges(); sel.addRange(rg)
      insert(up)
      if (node.isConnected && off <= node.data.length) sel.collapse(node, off)
    } catch { /* không làm gì nếu trình duyệt không hỗ trợ */ }
  }, 0)
}

export function installTypeAssist() {
  document.addEventListener('beforeinput', onBeforeInput, true)
  document.addEventListener('compositionend', onCompositionEnd, true)
}
