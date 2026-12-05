import { useState } from 'react'
import { exportBackup, importBackup } from '../../services/backup.js'
import { useSettings } from '../../context/SettingsContext.jsx'
import { FIELDS, FONT_CHOICES } from '../../data/defaultSettings.js'

// Bảng tùy chỉnh chữ và font. Gõ đến đâu lưu đến đó.
export default function SettingsPanel({ onClose }) {
  const { settings, update, reset } = useSettings()
  const [note, setNote] = useState('')
  const doExport = async () => { try { await exportBackup(); setNote('Đã tạo file sao lưu.') } catch { setNote('Sao lưu thất bại.') } }
  const doImport = async (e) => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file || !window.confirm('Khôi phục sẽ THAY TOÀN BỘ dữ liệu hiện có bằng bản sao lưu. Tiếp tục?')) return
    try { await importBackup(file); window.location.reload() } catch (err) { setNote('Khôi phục thất bại: ' + err.message) }
  }
  const doReset = () => { if (window.confirm('Khôi phục toàn bộ chữ và font về mặc định?')) reset() }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>tùy chỉnh</h2>
        {FIELDS.map(([key, label, group]) => (
          <div key={key} style={{ display: 'contents' }}>
            {group && <div className="group">{group}</div>}
            <label>{label}<input value={settings[key]} onChange={(e) => update(key, e.target.value)} /></label>
          </div>
        ))}
        <div className="group">FONT CHỮ TOÀN TRANG</div>
        <label>Chọn font có sẵn
          <select value={settings.font} onChange={(e) => update('font', e.target.value)}>
            {FONT_CHOICES.map(([name, stack]) => <option key={name} value={stack}>{name}</option>)}
          </select>
        </label>
        <label>Hoặc gõ tên font riêng đã cài trong máy (để trống nếu không dùng)
          <input value={settings.fontCustom} onChange={(e) => update('fontCustom', e.target.value)} placeholder="ví dụ: Be Vietnam Pro" />
        </label>
        <div className="group">SAO LƯU DỮ LIỆU</div>
        <div className="actions" style={{ justifyContent: 'flex-start', gap: 8 }}>
          <button className="btn small" onClick={doExport}>xuất sao lưu</button>
          <label className="btn small ghost" style={{ flexDirection: 'row', cursor: 'pointer' }}>nhập sao lưu<input type="file" accept=".json" hidden onChange={doImport} /></label>
          {note && <span className="toast">{note}</span>}
        </div>
        <div className="actions">
          <button className="btn small ghost" onClick={doReset}>khôi phục mặc định</button>
          <button className="btn small" onClick={onClose}>xong</button>
        </div>
      </div>
    </div>
  )
}
