import { createContext, useContext, useEffect, useState } from 'react'
import { defaultSettings } from '../data/defaultSettings.js'

const KEY = 'novel-workspace-settings' // tên ngăn lưu trong trình duyệt
const Ctx = createContext(null)
export const useSettings = () => useContext(Ctx)

function load() {
  try { return { ...defaultSettings, ...JSON.parse(localStorage.getItem(KEY) || '{}') } }
  catch { return defaultSettings }
}

// Giữ và tự lưu các tùy chỉnh giao diện; áp font cho toàn trang.
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* bỏ qua */ }
    const custom = settings.fontCustom.trim()
    document.documentElement.style.setProperty('--font', custom ? `'${custom}', ${settings.font}` : settings.font)
  }, [settings])
  const update = (k, v) => setSettings((s) => ({ ...s, [k]: v }))
  const reset = () => setSettings(defaultSettings)
  return <Ctx.Provider value={{ settings, update, reset }}>{children}</Ctx.Provider>
}
export { KEY as SETTINGS_KEY }
