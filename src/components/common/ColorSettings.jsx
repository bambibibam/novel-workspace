import { useState } from 'react'
import { useSettings } from '../../context/SettingsContext.jsx'
import { CUSTOM_ROLES, THEMES, DEFAULT_COLORS, MAX_SAVED, MAX_THEMES, SAVED_PREFIX, resolveTheme, deriveColors } from '../../data/themes.js'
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

// Chỉ giữ 5 màu Custom (bỏ các màu khác nếu bộ cũ còn lưu đủ 11 màu)
const pick5 = (c) => Object.fromEntries(CUSTOM_ROLES.map(([k]) => [k, c[k]]))

const Swatches = ({ colors }) => (
  <span className="swatches">{['frame', 'soft', 'alt', 'btn', 'accent'].map((k) => <i key={k} style={{ background: colors[k] }} />)}</span>
)

// Mục "Tùy chỉnh màu": chọn 1 trong 4 theme có sẵn hoặc "Custom" để tự chọn 5 màu (các màu còn lại web tự pha đậm/nhạt).
export default function ColorSettings() {
  const { settings, update } = useSettings()
  const { theme, customColors } = settings
  const saved = settings.savedThemes || []
  const [name, setName] = useState('')
  const full = saved.length >= MAX_SAVED
  const activeSaved = saved.find((t) => SAVED_PREFIX + t.id === theme)
  const custom = pick5({ ...DEFAULT_COLORS, ...(customColors || {}) })

  const pick = (id) => {
    // Lần đầu bấm Custom: lấy sẵn bộ màu đang dùng làm điểm xuất phát để chỉnh tiếp, đỡ phải điền từ đầu
    if (id === 'custom' && !customColors) update('customColors', pick5(resolveTheme(theme, null).colors))
    update('theme', id)
  }
  const setColor = (k, v) => update('customColors', { ...custom, [k]: v })
  // Lưu 5 màu Custom hiện tại thành theme riêng (tối đa MAX_SAVED theme; cùng 4 theme có sẵn là 10)
  const saveTheme = () => {
    if (full) return
    const nm = name.trim() || 'Theme của tôi ' + (saved.length + 1)
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
    update('savedThemes', [...saved, { id, name: nm, colors: { ...custom } }])
    update('theme', SAVED_PREFIX + id); setName('')
  }
  const renameSaved = () => {
    const nm = window.prompt('Tên theme:', activeSaved.name); if (!nm || !nm.trim()) return
    update('savedThemes', saved.map((t) => (t.id === activeSaved.id ? { ...t, name: nm.trim() } : t)))
  }
  const deleteSaved = () => {
    if (!window.confirm(`Xóa theme "${activeSaved.name}"? Không thể hoàn tác.`)) return
    update('savedThemes', saved.filter((t) => t.id !== activeSaved.id)); update('theme', 'default')
  }
  const editSaved = () => { update('customColors', { ...activeSaved.colors }); update('theme', 'custom') } // chép vào Custom để chỉnh, rồi lưu thành theme mới
  const copyFrom = (id) => {
    if (!window.confirm('Chép bộ màu của theme này vào Custom? Các màu Custom hiện có sẽ bị thay.')) return
    update('customColors', pick5(THEMES.find((t) => t.id === id).colors))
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
        {saved.map((t) => (
          <button key={t.id} className={'theme-card' + (theme === SAVED_PREFIX + t.id ? ' on' : '')} onClick={() => update('theme', SAVED_PREFIX + t.id)}>
            <Swatches colors={deriveColors(t.colors)} /><span>{t.name}</span>
          </button>
        ))}
        <button className={'theme-card' + (theme === 'custom' ? ' on' : '')} onClick={() => pick('custom')}>
          <Swatches colors={deriveColors(custom)} /><span>Custom (tự chỉnh)</span>
        </button>
      </div>
      <p className="note-inline">đã dùng {THEMES.length + saved.length}/{MAX_THEMES} theme (gồm {THEMES.length} theme có sẵn)</p>
      {activeSaved && (
        <div className="custom-box">
          <div className="group">THEME RIÊNG: {activeSaved.name}</div>
          <div className="export-row">
            <button className="btn small" onClick={editSaved}>chép vào Custom để chỉnh</button>
            <button className="btn small ghost" onClick={renameSaved}>đổi tên</button>
            <button className="btn small ghost" onClick={deleteSaved}>xóa theme</button>
          </div>
        </div>
      )}
      {theme === 'custom' && (
        <div className="custom-box">
          <div className="group">MÃ MÀU CỦA BẠN ({CUSTOM_ROLES.length} màu)</div>
          <p className="note-inline">Chỉ cần chọn 5 màu này. Nền ô nhập, nền bảng, màu nút, màu viền, màu chữ... web tự pha đậm hoặc nhạt từ 5 màu đó, và chữ luôn được chỉnh để đọc được trên từng nền.</p>
          {CUSTOM_ROLES.map(([k, label, hint]) => <ColorRow key={k} label={label} hint={hint} value={custom[k]} onChange={(v) => setColor(k, v)} />)}
          <div className="color-save">
            <input value={name} maxLength={30} placeholder="tên theme (ví dụ: Hồng navy)" disabled={full}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveTheme()} />
            <button className="btn small" disabled={full} onClick={saveTheme}>lưu thành theme riêng</button>
          </div>
          {full && <p className="note-inline">Đã đủ {MAX_THEMES} theme. Hãy xóa bớt một theme riêng để lưu thêm.</p>}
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
