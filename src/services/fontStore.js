import { dbGet, dbSet, dbDel } from './db.js'

// Lưu font người dùng tải lên:
//   'fontIndex'   → [{ id, name, ext, bytes }]
//   'font:{id}'   → chuỗi data URL (base64) của file font. Dùng chuỗi thay vì dữ liệu nhị phân để file sao lưu .json đọc được.
export const loadFontIndex = async () => (await dbGet('fontIndex')) || []
export const getFontData = (id) => dbGet('font:' + id)
export async function saveFont(meta, dataUrl) {
  await dbSet('font:' + meta.id, dataUrl)
  await dbSet('fontIndex', [...(await loadFontIndex()), meta])
}
export async function renameFontMeta(id, name) {
  await dbSet('fontIndex', (await loadFontIndex()).map((m) => (m.id === id ? { ...m, name } : m)))
}
export async function deleteFont(id) {
  await dbDel('font:' + id)
  await dbSet('fontIndex', (await loadFontIndex()).filter((m) => m.id !== id))
}
