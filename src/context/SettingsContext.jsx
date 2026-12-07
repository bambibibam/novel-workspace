import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { defaultSettings } from '../data/defaultSettings.js'
import { applyTheme } from '../data/themes.js'
import { setTypeAssist } from '../utils/typeAssist.js'

const KEY = 'novel-workspace-settings' // tên ngăn lưu trong trình duyệt
const Ctx = createContext(null)
export const useSettings = () => useContext(Ctx)

// Giá trị mặc định CŨ: nếu trình duyệt còn lưu đúng các giá trị này (do bản trước lưu cả mặc định), bỏ đi để dùng mặc định mới.
const OLD_DEFAULTS = { brand: ['♡ lin’s garden', 'THƯ VIỆN CỦA BAMBI'], eyebrow: ['WELCOME TO MY LITTLE GARDEN', ''], heroTitle: ['hello, i’m lin'], enterButton: ['enter the garden →'], card2Title: ['translation desk (trung)'], shelfTitle: ['✦ kệ sách ✦'],
  navSchedule: ['translate schedule'], card3Title: ['translate schedule'], scheduleTitle: ['translate schedule'],
  // Ba font đã bị bỏ khỏi danh sách (lỗi tiếng Việt): ai đã chọn thì quay về font mặc định
  font: ["Georgia, 'Times New Roman', serif", "'Garamond Premr Pro', 'Adobe Garamond Pro', Garamond, serif", "'Trebuchet MS', sans-serif"] }
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    Object.keys(OLD_DEFAULTS).forEach((k) => { if (OLD_DEFAULTS[k].includes(saved[k])) delete saved[k] })
    return { ...defaultSettings, ...saved }
  } catch { return defaultSettings }
}

// Giữ và tự lưu các tùy chỉnh giao diện; áp font cho toàn trang.
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load)
  useEffect(() => {
    // Chỉ lưu những mục KHÁC mặc định, nhờ đó khi mặc định đổi ở bản cập nhật, các mục bạn chưa tự sửa sẽ tự đổi theo.
    const changed = Object.fromEntries(Object.entries(settings).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(defaultSettings[k])))
    try { localStorage.setItem(KEY, JSON.stringify(changed)) } catch { /* bỏ qua */ }
    const custom = settings.fontCustom.trim()
    document.documentElement.style.setProperty('--font', custom ? `'${custom}', ${settings.font}` : settings.font)
  }, [settings])
  // Áp màu + bật/tắt gõ tự động ngay khi có thay đổi (useLayoutEffect: tránh nháy màu cũ lúc mở web)
  useLayoutEffect(() => { applyTheme(settings.theme, settings.customColors, settings.savedThemes) }, [settings.theme, settings.customColors, settings.savedThemes])
  useEffect(() => { setTypeAssist({ autoCap: settings.autoCap, smartQuotes: settings.smartQuotes }) }, [settings.autoCap, settings.smartQuotes])
  const update = (k, v) => setSettings((s) => ({ ...s, [k]: v }))
  const reset = () => setSettings((s) => ({ ...defaultSettings, savedThemes: s.savedThemes })) // theme riêng đã lưu được giữ lại
  return <Ctx.Provider value={{ settings, update, reset }}>{children}</Ctx.Provider>
}
export { KEY as SETTINGS_KEY }
