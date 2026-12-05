import { dbAll, dbReplaceAll } from './db.js'
import { SETTINGS_KEY } from '../context/SettingsContext.jsx'

// Xuất toàn bộ dữ liệu (bản dịch + tùy chỉnh giao diện) ra một file .json để cất giữ.
export async function exportBackup() {
  const payload = { app: 'novel-workspace', version: 1, exportedAt: new Date().toISOString(), settings: localStorage.getItem(SETTINGS_KEY), db: await dbAll() }
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `novel-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// Đọc lại file sao lưu. Kiểm tra hợp lệ TRƯỚC khi ghi để không làm hỏng dữ liệu đang có.
export async function importBackup(file) {
  const data = JSON.parse(await file.text())
  if (data.app !== 'novel-workspace' || typeof data.db !== 'object' || data.db === null) throw new Error('Đây không phải file sao lưu của website này.')
  await dbReplaceAll(data.db)
  if (data.settings) localStorage.setItem(SETTINGS_KEY, data.settings)
}
