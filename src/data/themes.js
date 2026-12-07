import { contrast, luminance, mix, normHex, rgba } from '../utils/color.js'

// ====== TẤT CẢ MÀU CỦA WEB nằm ở đây: 11 "vai trò" màu. Mỗi theme có sẵn là một bộ 11 mã hex đã chỉnh tay. ======
// Riêng chế độ Custom chỉ cần 5 màu (CUSTOM_ROLES); 6 màu còn lại web tự pha đậm/nhạt từ 5 màu đó (xem deriveColors).
// Màu chữ trên từng loại nền KHÔNG cần chọn: web tự tính (xem themeVars) để nền tối luôn có chữ sáng, nền sáng có chữ tối.
export const ROLES = [
  ['page', 'Nền ngoài cùng (quanh khung)', 'phần nền bao quanh khung chính'],
  ['frame', 'Nền khung chính', 'nền của cả trang web'],
  ['surface', 'Nền bảng & thẻ nhỏ', 'các bảng trong Novel Library, hashtag, khung nhập RAW/QT'],
  ['field', 'Nền ô soạn thảo / ô nhập', 'khung soạn thảo, ô RAW, ô nhập chữ, nút định dạng'],
  ['soft', 'Nền phụ nhạt', 'ô DỊCH, thanh điều hướng, khối chào'],
  ['alt', 'Nền phụ thứ hai', 'ô QT, thẻ thứ 2, hashtag thứ 2'],
  ['btn', 'Nền nút bấm', 'các nút "btn" (nền tối thì chữ tự đổi sang sáng)'],
  ['accent', 'Màu nhấn chính', 'viền, liên kết, tiêu đề nhỏ'],
  ['accent2', 'Màu nhấn phụ', 'viền thẻ 2, dòng chữ nhỏ phía trên'],
  ['text', 'Màu chữ', 'màu chữ ưu tiên (tự đổi nếu nền quá khó đọc)'],
  ['line', 'Màu viền nhạt', 'đường kẻ, viền ô, viền bảng'],
]

// 5 màu người dùng tự chọn ở chế độ Custom
export const CUSTOM_ROLES = [
  ['page', 'Nền ngoài cùng', 'phần nền bao quanh khung chính'],
  ['frame', 'Nền khung chính', 'nền của cả trang web'],
  ['soft', 'Nền phụ 1', 'ô DỊCH, thanh điều hướng, khối chào, hashtag 1'],
  ['alt', 'Nền phụ 2', 'ô QT, thẻ thứ 2, hashtag 2, khối chào'],
  ['accent', 'Màu nhấn', 'viền, nút bấm, liên kết, tiêu đề nhỏ'],
]

export const THEMES = [
  {
    id: 'default', name: 'Mặc định (như hiện tại)', light: '#ffffff',
    colors: { page: '#cac6c2', frame: '#eeeae0', surface: '#f6f3ec', field: '#ffffff', soft: '#e3dfd6', alt: '#e2e5d3', btn: '#cac6c2', accent: '#304b7b', accent2: '#697247', text: '#242a34', line: '#cac6c2' },
    x: { shadow: '#aab4c8', shadow2: '#c3c9a8', frameShadow: '#b3afaa', lineStrong: '#b9b4a8' }, // giữ đúng như bản cũ
  },
  {
    id: 'blue', name: 'Xanh dương', light: '#f3f5f9', // palette: Ephemeral Blue, Shallow Sea, Sailing, Inkjet, Blue Whale
    colors: { page: '#405974', frame: '#ccd3e0', surface: '#dde2eb', field: '#f3f5f9', soft: '#a3b6ca', alt: '#bfcadb', btn: '#405974', accent: '#1e3347', accent2: '#405974', text: '#1e3347', line: '#899fbc' },
    x: {},
  },
  {
    id: 'mono', name: 'Đen – xám – trắng', light: '#ffffff', // palette: Midnight Mist, Silver Slate, Clouded Pearl, Pure Snow
    colors: { page: '#8c8889', frame: '#ffffff', surface: '#f3f3f5', field: '#ffffff', soft: '#cfcfd3', alt: '#e4e4e7', btn: '#000000', accent: '#000000', accent2: '#8c8889', text: '#000000', line: '#cfcfd3' },
    x: {},
  },
  {
    id: 'red', name: 'Đỏ lãng mạn', light: '#fff5f0', // palette: Blush Red, Cherry Red, Burgundy, Cream, Deep Maroon
    colors: { page: '#7a1e2b', frame: '#fff5f0', surface: '#fbe6e1', field: '#fffbf9', soft: '#fad9d5', alt: '#f4a7a3', btn: '#c1272d', accent: '#7a1e2b', accent2: '#c1272d', text: '#4a0e16', line: '#f4a7a3' },
    x: {},
  },
]
export const DEFAULT_COLORS = THEMES[0].colors
// Theme riêng do người dùng lưu từ Custom: tối đa 10 theme tính cả các theme có sẵn
export const MAX_THEMES = 10
export const MAX_SAVED = MAX_THEMES - THEMES.length
export const SAVED_PREFIX = 'saved:'

// Đẩy màu `col` về phía đậm hơn (nền sáng) hoặc nhạt hơn (nền tối), giữ nguyên sắc, cho tới khi đủ tương phản `min` với mọi nền trong `bgs`.
function readable(col, bgs, min, dark) {
  const end = dark ? '#ffffff' : '#000000'
  for (let i = 0; i <= 10; i++) {
    const c = mix(col, end, 1 - i / 10) // i = 0: giữ nguyên màu gốc
    if (Math.min(...bgs.map((b) => contrast(b, c))) >= min) return c
  }
  return end
}

// 5 màu (page, frame, soft, alt, accent) → đủ 11 màu. Các màu thiếu được pha từ 5 màu này:
//  surface/field = nền khung nhạt dần về phía trắng (nền tối thì đậm dần về phía đen), btn = màu nhấn,
//  accent2 = pha giữa màu nhấn và nền phụ 2, line = pha giữa nền phụ 1 và màu nhấn,
//  text = màu nhấn được làm đậm (hoặc nhạt, nếu nền tối) cho tới khi dễ đọc trên nền khung.
export function deriveColors(i) {
  const { page, frame, soft, alt, accent } = i
  const dark = luminance(frame) < 0.18
  const pale = dark ? '#000000' : '#ffffff'
  const surface = mix(frame, pale, 0.6), field = mix(frame, pale, 0.2)
  return {
    page, frame, surface, field, soft, alt, btn: accent, accent,
    accent2: mix(accent, alt, 0.55),
    text: readable(accent, [frame, surface, field], 7, dark),
    line: mix(soft, accent, 0.7),
  }
}

// Lấy bộ màu đang dùng (theme có sẵn hoặc custom). Mã custom sai định dạng thì lấy màu mặc định của vai trò đó.
export function resolveTheme(theme, custom, saved = []) {
  const fromFive = (src, id) => {
    const five = {}
    CUSTOM_ROLES.forEach(([k]) => { five[k] = normHex(src && src[k]) || DEFAULT_COLORS[k] })
    return { id, colors: deriveColors(five), light: '#ffffff', x: {} }
  }
  if (theme === 'custom') return fromFive(custom, 'custom')
  if (typeof theme === 'string' && theme.startsWith(SAVED_PREFIX)) {
    const t = saved.find((x) => SAVED_PREFIX + x.id === theme)
    return t ? fromFive(t.colors, theme) : THEMES[0] // theme đã bị xóa thì về mặc định
  }
  return THEMES.find((t) => t.id === theme) || THEMES[0]
}

// Từ 11 mã màu (đã có đủ, hoặc được pha từ 5 màu Custom) → toàn bộ biến CSS. Chữ trên mỗi loại nền được tự chọn:
//  - dùng màu chữ của theme nếu đủ tương phản (>= 4.5),
//  - nếu không (nền tối) thì dùng chữ sáng của theme; nền sáng mà chữ quá nhạt thì dùng chữ tối.
export function themeVars(c, light = '#ffffff', x = {}) {
  const dark = '#111111'
  const on = (bg) => {
    if (contrast(bg, c.text) >= 4.5) return c.text
    return contrast(bg, light) >= contrast(bg, dark) ? light : dark
  }
  const isDark = luminance(c.frame) < 0.18
  // Thanh điều hướng và khối chào là dải chuyển màu soft → alt (hoặc line → soft → alt) nhưng chữ trên đó chọn theo nền soft.
  // Nếu đầu dải quá khác soft (ví dụ soft hồng nhạt, alt xanh đậm) thì chữ chìm mất ở đầu kia, nên kéo đầu dải về phía soft
  // (làm nhạt/đậm vừa đủ) cho tới khi chữ đọc được trên toàn dải.
  const tSoft = on(c.soft)
  const fit = (col) => { for (let i = 0; i <= 10; i++) { const m = mix(col, c.soft, 1 - i / 10); if (contrast(m, tSoft) >= 4.5) return m } return c.soft }
  const gradA = fit(c.line), gradB = fit(c.alt)
  // Màu nhấn dùng làm CHỮ (liên kết, tiêu đề): phải đọc được trên các nền nó nằm; không đủ thì làm đậm/nhạt màu đó (giữ nguyên sắc).
  // (Chữ trên nền alt dùng --t-alt, không dùng màu nhấn.)
  const bgs = [c.frame, c.surface, c.soft, c.field, gradB]
  const ink = (col) => readable(col, bgs, 3, isDark)
  const warn = contrast(c.frame, '#8a3b2e') >= 4 ? '#8a3b2e' : '#ff9d8f'
  const v = {
    '--c-page': c.page, '--c-frame': c.frame, '--c-surface': c.surface, '--c-field': c.field, '--c-soft': c.soft, '--c-alt': c.alt,
    '--c-btn': c.btn, '--c-accent': c.accent, '--c-accent2': c.accent2, '--c-text': c.text, '--c-line': c.line,
    '--t-page': on(c.page), '--t-frame': on(c.frame), '--t-surface': on(c.surface), '--t-field': on(c.field),
    '--t-soft': tSoft, '--t-alt': on(c.alt), '--t-btn': on(c.btn),
    '--ink-accent': ink(c.accent), '--ink-accent2': ink(c.accent2),
    '--c-grad-a': gradA, '--c-grad-b': gradB,
    '--c-line-strong': x.lineStrong || mix(c.line, '#000000', 0.9),
    '--c-shadow': x.shadow || mix(c.accent, c.frame, 0.35),
    '--c-shadow2': x.shadow2 || mix(c.accent2, c.frame, 0.35),
    '--c-frame-shadow': x.frameShadow || mix(c.page, '#000000', 0.92),
    '--c-field-a': rgba(c.field, 0.35),
    '--warn-text': warn,
    // Chấm trạng thái lịch: vẫn là đỏ / xanh lá để dễ nhận ra, nhưng pha nhẹ màu nhấn của theme và tự chỉnh cho đủ rõ trên nền ô lịch
    '--dot-todo': readable(mix('#d0453b', c.accent, 0.85), [c.field, c.surface], 3, isDark),
    '--dot-done': readable(mix('#3f9460', c.accent, 0.85), [c.field, c.surface], 3, isDark),
  }
  return v
}

// Áp theme vào toàn trang (gọi mỗi khi đổi theme hoặc chỉnh màu).
export function applyTheme(theme, custom, saved) {
  const t = resolveTheme(theme, custom, saved)
  const root = document.documentElement
  const vars = themeVars(t.colors, t.light, t.x)
  Object.entries(vars).forEach(([k, val]) => root.style.setProperty(k, val))
  root.style.colorScheme = luminance(t.colors.frame) < 0.3 ? 'dark' : 'light' // thanh cuộn, ô chọn của trình duyệt theo nền tối/sáng
}
