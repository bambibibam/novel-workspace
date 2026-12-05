import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { loadFontIndex, getFontData, saveFont, renameFontMeta, deleteFont } from '../services/fontStore.js'
import { uid } from '../services/deskStore.js'

const Ctx = createContext(null)
export const useFonts = () => useContext(Ctx)
const EXTS = ['ttf', 'otf', 'woff', 'woff2']

// Quản lý font đã tải lên. Mỗi font được đăng ký với trình duyệt dưới tên 'uf-{id}'
// (xem utils/typography.js), nên mọi nơi chỉ cần biết id của font.
export function FontsProvider({ children }) {
  const [fonts, setFonts] = useState([])
  const faces = useRef({})

  const register = async (id, dataUrl) => {
    const face = new FontFace('uf-' + id, `url(${dataUrl})`)
    await face.load() // lỗi nếu file không phải font hợp lệ
    document.fonts.add(face); faces.current[id] = face
  }
  useEffect(() => {
    (async () => {
      const idx = await loadFontIndex()
      setFonts(idx)
      for (const m of idx) { try { await register(m.id, await getFontData(m.id)) } catch { /* bỏ qua font hỏng */ } }
    })()
  }, [])

  const add = async (file) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase()
    if (!EXTS.includes(ext)) throw new Error('chỉ nhận TTF, OTF, WOFF, WOFF2')
    const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('không đọc được file')); r.readAsDataURL(file) })
    const id = uid()
    await register(id, dataUrl)
    const meta = { id, name: file.name.replace(/\.[^.]+$/, ''), ext, bytes: file.size }
    await saveFont(meta, dataUrl)
    setFonts((f) => [...f, meta])
  }
  const rename = async (id, name) => { await renameFontMeta(id, name); setFonts((f) => f.map((m) => (m.id === id ? { ...m, name } : m))) }
  const remove = async (id) => {
    await deleteFont(id)
    if (faces.current[id]) { document.fonts.delete(faces.current[id]); delete faces.current[id] }
    setFonts((f) => f.filter((m) => m.id !== id))
  }
  return <Ctx.Provider value={{ fonts, add, rename, remove }}>{children}</Ctx.Provider>
}
