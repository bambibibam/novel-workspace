// Xử lý ảnh phía trình duyệt (dùng cho ảnh đại diện và ảnh bìa).
const load = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('không đọc được ảnh')) }
  img.src = url
})
const keepsAlpha = (file) => /png|gif|webp/.test(file.type)

// Thu nhỏ ảnh sao cho cạnh dài nhất không quá 'max' px, giữ nguyên tỉ lệ. Trả về data URL.
export async function shrinkImage(file, max) {
  const img = await load(file)
  const s = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL(keepsAlpha(file) ? 'image/png' : 'image/jpeg', 0.9)
}

// Ảnh nhỏ cắt giữa theo tỉ lệ 3:4 (w×h) để hiện trên kệ sách; nền trắng cho ảnh trong suốt.
export async function coverThumb(file, w = 300, h = 400) {
  const img = await load(file)
  let sw = img.width, sh = img.height
  if (sw / sh > w / h) sw = sh * (w / h); else sh = sw / (w / h)
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h)
  return c.toDataURL('image/jpeg', 0.85)
}
