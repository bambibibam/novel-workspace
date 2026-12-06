// Đặt ảnh đại diện (ở trang chủ) làm icon của tab trình duyệt.
// Ảnh được cắt vuông ở giữa, thu về 128×128 px rồi gắn vào thẻ <link rel="icon">.
// Không có ảnh (hoặc lỗi) thì trả về icon mặc định trong public/favicon.svg.
const SIZE = 128
const original = (document.querySelector('link[rel~="icon"]') || {}).href // icon mặc định khai báo trong index.html

function square(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const s = Math.min(img.width, img.height)
      const c = document.createElement('canvas')
      c.width = c.height = SIZE
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, SIZE, SIZE)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('không đọc được ảnh'))
    img.src = dataUrl
  })
}

function setIcon(href, type) {
  document.querySelectorAll('link[rel~="icon"]').forEach((l) => l.remove()) // thay hẳn thẻ để trình duyệt chịu tải lại icon
  if (!href) return
  const l = document.createElement('link')
  l.rel = 'icon'
  if (type) l.type = type
  l.href = href
  document.head.appendChild(l)
}

export async function applyFavicon(avatarDataUrl) {
  if (!avatarDataUrl) return setIcon(original, 'image/svg+xml')
  try { setIcon(await square(avatarDataUrl), 'image/png') } catch { setIcon(original, 'image/svg+xml') }
}
