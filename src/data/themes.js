import { contrast, luminance, mix, normHex, rgba } from '../utils/color.js'

// ====== TẤT CẢ MÀU CỦA WEB nằm ở đây: 11 "vai trò" màu. Mỗi theme chỉ là một bộ 11 mã hex. ======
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

// Lấy bộ màu đang dùng (theme có sẵn hoặc custom). Mã custom sai định dạng thì lấy màu mặc định của vai trò đó.
export function resolveTheme(theme, custom) {
  if (theme === 'custom') {
    const colors = {}
    ROLES.forEach(([k]) => { colors[k] = normHex(custom && custom[k]) || DEFAULT_COLORS[k] })
    return { id: 'custom', colors, light: '#ffffff', x: {} }
  }
  return THEMES.find((t) => t.id === theme) || THEMES[0]
}

// Từ 11 mã màu → toàn bộ biến CSS. Chữ trên mỗi loại nền được tự chọn:
//  - dùng màu chữ của theme nếu đủ tương phản (>= 4.5),
//  - nếu không (nền tối) thì dùng chữ sáng của theme; nền sáng mà chữ quá nhạt thì dùng chữ tối.
export function themeVars(c, light = '#ffffff', x = {}) {
  const dark = '#111111'
  const on = (bg) => {
    if (contrast(bg, c.text) >= 4.5) return c.text
    return contrast(bg, light) >= contrast(bg, dark) ? light : dark
  }
  // Màu nhấn dùng làm CHỮ (liên kết, tiêu đề): phải đọc được trên mọi nền mà nó có thể nằm; không thì dùng màu chữ thường.
  const bgs = [c.frame, c.surface, c.soft, c.alt, c.field]
  const ink = (col) => (Math.min(...bgs.map((b) => contrast(b, col))) >= 3 ? col : on(c.frame))
  const warn = contrast(c.frame, '#8a3b2e') >= 4 ? '#8a3b2e' : '#ff9d8f'
  const v = {
    '--c-page': c.page, '--c-frame': c.frame, '--c-surface': c.surface, '--c-field': c.field, '--c-soft': c.soft, '--c-alt': c.alt,
    '--c-btn': c.btn, '--c-accent': c.accent, '--c-accent2': c.accent2, '--c-text': c.text, '--c-line': c.line,
    '--t-page': on(c.page), '--t-frame': on(c.frame), '--t-surface': on(c.surface), '--t-field': on(c.field),
    '--t-soft': on(c.soft), '--t-alt': on(c.alt), '--t-btn': on(c.btn),
    '--ink-accent': ink(c.accent), '--ink-accent2': ink(c.accent2),
    '--c-line-strong': x.lineStrong || mix(c.line, '#000000', 0.9),
    '--c-shadow': x.shadow || mix(c.accent, c.frame, 0.35),
    '--c-shadow2': x.shadow2 || mix(c.accent2, c.frame, 0.35),
    '--c-frame-shadow': x.frameShadow || mix(c.page, '#000000', 0.92),
    '--c-field-a': rgba(c.field, 0.35),
    '--warn-text': warn,
  }
  return v
}

// Áp theme vào toàn trang (gọi mỗi khi đổi theme hoặc chỉnh màu).
export function applyTheme(theme, custom) {
  const t = resolveTheme(theme, custom)
  const root = document.documentElement
  const vars = themeVars(t.colors, t.light, t.x)
  Object.entries(vars).forEach(([k, val]) => root.style.setProperty(k, val))
  root.style.colorScheme = luminance(t.colors.frame) < 0.3 ? 'dark' : 'light' // thanh cuộn, ô chọn của trình duyệt theo nền tối/sáng
}
