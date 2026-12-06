import { useState } from 'react'
import { useSettings } from '../../context/SettingsContext.jsx'
import { ROLES, THEMES, DEFAULT_COLORS, resolveTheme } from '../../data/themes.js'
import { normHex } from '../../utils/color.js'

// Một dòng chỉnh màu: ô chọn màu + ô gõ mã hex. Mã chỉ được ghi nhận khi hợp lệ (#abc hoặc #aabbcc, có hoặc không có dấu #).
function ColorRow({ label, hint, value, onChange }) {
  const [draft, setDraft] = useState(null) // null = đang hiện đúng giá trị đã lưu
  const shown = draft ?? value
  const bad = draft !== null && !normHex(draft)
  const type = (v) => { setDraft(v); const h = normHex(v); if (h) onChange(h) }
  return (
    <div className="color-row">
      <input type="color" value={value} onChange={(e) => { setDraft(null); onChange(e.target.value) }} aria-label={label} />
      <input className={'hex' + (bad ? ' bad' : '')} value={shown} maxLength={7} spellCheck={false}
        onChange={(e) => type(e.target.value)} onBlur={() => setDraft(null)} placeholder="#aabbcc" />
      <span className="color-label"><b>{label}</b><small>{hint}</small></span>
    </div>
  )
}

const Swatches = ({ colors }) => (
  <span className="swatches">{['frame', 'soft', 'alt', 'btn', 'accent'].map((k) => <i key={k} style={{ background: colors[k] }} />)}</span>
)

// Mục "Tùy chỉnh màu": chọn 1 trong 4 theme có sẵn hoặc "Custom" để tự điền mã hex cho từng vai trò màu.
export default function ColorSettings() {
  const { settings, update } = useSettings()
  const { theme, customColors } = settings
  const custom = { ...DEFAULT_COLORS, ...(customColors || {}) }

  const pick = (id) => {
    // Lần đầu bấm Custom: lấy sẵn bộ màu đang dùng làm điểm xuất phát để chỉnh tiếp, đỡ phải điền từ đầu
    if (id === 'custom' && !customColors) update('customColors', { ...resolveTheme(theme, null).colors })
    update('theme', id)
  }
  const setColor = (k, v) => update('customColors', { ...custom, [k]: v })
  const copyFrom = (id) => {
    if (!window.confirm('Chép bộ màu của theme này vào Custom? Các màu Custom hiện có sẽ bị thay.')) return
    update('customColors', { ...THEMES.find((t) => t.id === id).colors })
  }

  return (
    <div className="color-settings">
      <p className="note-inline">Chữ trên nền tối tự đổi sang màu sáng, trên nền sáng tự đổi sang màu tối, nên bạn chỉ cần chọn màu nền.</p>
      <div className="theme-grid">
        {THEMES.map((t) => (
          <button key={t.id} className={'theme-card' + (theme === t.id ? ' on' : '')} onClick={() => pick(t.id)}>
            <Swatches colors={t.colors} /><span>{t.name}</span>
          </button>
        ))}
        <button className={'theme-card' + (theme === 'custom' ? ' on' : '')} onClick={() => pick('custom')}>
          <Swatches colors={custom} /><span>Custom (tự chỉnh)</span>
        </button>
      </div>
      {theme === 'custom' && (
        <div className="custom-box">
          <div className="group">MÃ MÀU CỦA BẠN ({ROLES.length} màu)</div>
          {ROLES.map(([k, label, hint]) => <ColorRow key={k} label={label} hint={hint} value={custom[k]} onChange={(v) => setColor(k, v)} />)}
          <label>Bắt đầu lại từ một theme có sẵn
            <select value="" onChange={(e) => e.target.value && copyFrom(e.target.value)}>
              <option value="">chọn theme để chép màu…</option>
              {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}
