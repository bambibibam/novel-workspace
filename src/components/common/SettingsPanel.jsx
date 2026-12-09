import { useState } from 'react'
import { exportBackup, importBackup } from '../../services/backup.js'
import { useSettings } from '../../context/SettingsContext.jsx'
import { FIELDS, FIELD_GROUPS, FONT_CHOICES } from '../../data/defaultSettings.js'
import ColorSettings from './ColorSettings.jsx'

// Mục có thể đóng/mở (dùng thẻ <details> của trình duyệt)
const Fold = ({ title, level = 1, children, open = false }) => (
  <details className={'fold fold-' + level} open={open}>
    <summary>{title}</summary>
    <div className="fold-body">{children}</div>
  </details>
)

// Gom FIELDS thành các nhóm theo thứ tự: [[tên nhóm, [[khóa, nhãn], ...]], ...]
function groupFields() {
  const out = []
  FIELDS.forEach(([key, label, group]) => {
    if (group) out.push([group, []])
    out[out.length - 1][1].push([key, label])
  })
  return out
}
const GROUPS = groupFields()

// Bảng tùy chỉnh. Gõ đến đâu lưu đến đó.
export default function SettingsPanel({ onClose }) {
  const { settings, update, reset } = useSettings()
  const [note, setNote] = useState('')
  const doExport = async () => { try { await exportBackup(); setNote('Đã tạo file sao lưu.') } catch { setNote('Sao lưu thất bại.') } }
  const doImport = async (e) => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file || !window.confirm('Khôi phục sẽ THAY TOÀN BỘ dữ liệu hiện có bằng bản sao lưu. Tiếp tục?')) return
    try { await importBackup(file); window.location.reload() } catch (err) { setNote('Khôi phục thất bại: ' + err.message) }
  }
  const doReset = () => { if (window.confirm('Khôi phục toàn bộ chữ, màu và font về mặc định? (Các theme riêng đã lưu vẫn được giữ lại.)')) reset() }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>tùy chỉnh</h2>

        <Fold title="Tùy chỉnh nội dung hiển thị">
          {GROUPS.map(([group, fields]) => (
            <Fold key={group} title={group} level={2}>
              {fields.map(([key, label]) => (
                <label key={key}>{label}<input value={settings[key]} onChange={(e) => update(key, e.target.value)} /></label>
              ))}
            </Fold>
          ))}
        </Fold>

        <Fold title="Tùy chỉnh màu">
          <ColorSettings />
        </Fold>

        <Fold title="Font chữ toàn trang">
          <label>Chọn font có sẵn
            <select value={settings.font} onChange={(e) => update('font', e.target.value)}>
              {FONT_CHOICES.map(([name, stack]) => <option key={name} value={stack}>{name}</option>)}
            </select>
          </label>
          <label>Hoặc gõ tên font riêng đã cài trong máy (để trống nếu không dùng)
            <input value={settings.fontCustom} onChange={(e) => update('fontCustom', e.target.value)} placeholder="ví dụ: Be Vietnam Pro" />
          </label>
        </Fold>

        <Fold title="Gõ tự động">
          <label className="check"><input type="checkbox" checked={settings.autoCap} onChange={(e) => update('autoCap', e.target.checked)} /> tự viết hoa chữ đầu đoạn và chữ đầu câu (sau dấu . ! ? ; sau : " ; sau . " ; sau ." ?" )</label>
          <label className="check"><input type="checkbox" checked={settings.smartQuotes} onChange={(e) => update('smartQuotes', e.target.checked)} /> tự đổi dấu nháy thẳng thành nháy cong: " → “ ”, ' → ‘ ’</label>
        </Fold>

        <Fold title="Sao lưu dữ liệu">
          <div className="actions" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <button className="btn small" onClick={doExport}>xuất sao lưu</button>
            <label className="btn small ghost" style={{ flexDirection: 'row', cursor: 'pointer' }}>nhập sao lưu<input type="file" accept=".json" hidden onChange={doImport} /></label>
            {note && <span className="toast">{note}</span>}
          </div>
        </Fold>

        <div className="actions">
          <button className="btn small ghost" onClick={doReset}>khôi phục mặc định</button>
          <button className="btn small" onClick={onClose}>xong</button>
        </div>
      </div>
    </div>
  )
}
