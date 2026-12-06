// Các hàm nhỏ xử lý mã màu hex (#rgb hoặc #rrggbb) và độ tương phản chữ/nền.

// Chuẩn hóa mã người dùng gõ ("abc", "#ABC", "#aabbcc") thành "#aabbcc". Sai định dạng thì trả null.
export function normHex(s) {
  let h = String(s || '').trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('')
  return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toLowerCase() : null
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const toHex = (a) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

// Pha hai màu: t = tỉ lệ của màu a (0..1), phần còn lại là màu b.
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v * t + y[i] * (1 - t))) }
export const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`

// Độ sáng tương đối và tỉ số tương phản theo chuẩn WCAG (4.5 trở lên là dễ đọc với chữ thường).
export const luminance = (h) => {
  const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => {
  const l1 = luminance(a), l2 = luminance(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}
