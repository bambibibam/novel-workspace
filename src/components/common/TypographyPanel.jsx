import { useState } from 'react'
import { useSettings } from '../../context/SettingsContext.jsx'
import { useFonts } from '../../context/FontsContext.jsx'
import { defaultSettings } from '../../data/defaultSettings.js'
import { typoStyle } from '../../utils/typography.js'

const LABEL = { lib: 'Novel Library', raw: 'RAW', qt: 'QT', vi: 'DỊCH' }
const SAMPLE = { raw: '他站在雨里，看着那个熟悉的背影。', qt: 'Hắn đứng ở trong mưa, nhìn cái kia quen thuộc bóng lưng.', vi: 'Anh đứng trong mưa, nhìn bóng lưng quen thuộc ấy.' }
const WEIGHTS = [[300, 'nhẹ'], [400, 'thường'], [500, 'vừa'], [600, 'khá đậm'], [700, 'đậm']]

// Bảng font & chữ: quản lý font đã tải lên + chỉnh font, cỡ chữ, độ đậm, giãn dòng cho từng vùng (areas).
// Thay đổi áp dụng ngay và tự lưu; chỉ đổi cách hiển thị, không đụng tới nội dung văn bản.
export default function TypographyPanel({ areas, onClose }) {
  const { settings, update } = useSettings()
  const { fonts, add, rename, remove } = useFonts()
  const typo = settings.typo
  const [msg, setMsg] = useState('')
  const set = (k, f, v) => update('typo', { ...typo, [k]: { ...typo[k], [f]: v } })

  const upload = async (e) => {
    const files = [...e.target.files]; e.target.value = ''
    for (const f of files) { try { await add(f); setMsg('') } catch (err) { setMsg(`Không dùng được "${f.name}": ${err.message}`) } }
  }
  const delFont = async (m) => {
    if (!window.confirm(`Xóa font "${m.name}"? Những chỗ đang dùng font này sẽ quay về font mặc định.`)) return
    await remove(m.id)
    const nt = {}; Object.keys(typo).forEach((k) => { nt[k] = typo[k].font === m.id ? { ...typo[k], font: '' } : typo[k] })
    update('typo', nt)
  }
  const renameFont = (m) => { const n = window.prompt('Tên font:', m.name); if (n && n.trim()) rename(m.id, n.trim()) }
  const applySame = () => { const f = typo[areas[0]].font; const nt = { ...typo }; areas.forEach((k) => { nt[k] = { ...typo[k], font: f } }); update('typo', nt) }
  const reset = () => {
    if (!window.confirm('Khôi phục font, cỡ chữ, độ đậm, giãn dòng của mục này về mặc định?')) return
    const nt = { ...typo }; areas.forEach((k) => { nt[k] = defaultSettings.typo[k] }); update('typo', nt)
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <h2>font &amp; chữ</h2>

        <div className="group">FONT ĐÃ TẢI LÊN</div>
        <label className="btn small" style={{ flexDirection: 'row', cursor: 'pointer', alignSelf: 'flex-start' }}>
          + tải font (TTF, OTF, WOFF, WOFF2)<input type="file" accept=".ttf,.otf,.woff,.woff2" multiple hidden onChange={upload} />
        </label>
        {msg && <span className="toast warn">{msg}</span>}
        <ul className="font-list">
          {fonts.map((m) => (
            <li key={m.id}>
              <span className="font-name" onClick={() => renameFont(m)} title="Bấm để đổi tên">{m.name}</span>
              <span className="font-sample" style={{ fontFamily: `"uf-${m.id}", var(--font)` }}>Aa Bb 你好 Việt Nam</span>
              <span className="note-inline">{(m.bytes / 1048576).toFixed(1)} MB</span>
              <button className="mini-x" onClick={() => delFont(m)}>✕</button>
            </li>
          ))}
        </ul>
        {!fonts.length && <p className="note-inline">chưa có font nào, đang dùng font mặc định của trang. Font tiếng Trung thường rất nặng (vài chục MB).</p>}

        {areas.map((k) => {
          const t = typo[k]
          return (
            <div key={k} className="typo-block">
              <div className="group">{LABEL[k].toUpperCase()}</div>
              <div className="typo-grid">
                <label>Font
                  <select value={t.font} onChange={(e) => set(k, 'font', e.target.value)}>
                    <option value="">mặc định của trang</option>
                    {fonts.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
                <label>Độ đậm
                  <select value={t.weight} onChange={(e) => set(k, 'weight', +e.target.value)}>{WEIGHTS.map(([w, n]) => <option key={w} value={w}>{n} ({w})</option>)}</select>
                </label>
                <label>Cỡ chữ: {t.size}px<input type="range" min="12" max="40" value={t.size} onChange={(e) => set(k, 'size', +e.target.value)} /></label>
                <label>Giãn dòng: {t.line}<input type="range" min="1.2" max="3" step="0.1" value={t.line} onChange={(e) => set(k, 'line', +e.target.value)} /></label>
                {k === 'lib' && <label>Khoảng cách giữa các đoạn: {t.para}em<input type="range" min="0" max="3" step="0.1" value={t.para} onChange={(e) => set(k, 'para', +e.target.value)} /></label>}
              </div>
              <div className="typo-preview" style={typoStyle(t)}>
                {k === 'lib' ? (<><h1>Phần 1</h1><h2>Chương 1</h2><p style={{ margin: `0 0 ${t.para}em` }}>Anh đứng trong mưa, nhìn bóng lưng quen thuộc ấy.</p><p style={{ margin: 0 }}>Người kia quay đầu lại, mỉm cười.</p></>) : SAMPLE[k]}
              </div>
            </div>
          )
        })}
        {areas.length > 1 && <button className="btn small ghost" style={{ alignSelf: 'flex-start' }} onClick={applySame}>dùng font của {LABEL[areas[0]]} cho tất cả các cột</button>}

        <div className="actions">
          <button className="btn small ghost" onClick={reset}>khôi phục mặc định</button>
          <button className="btn small" onClick={onClose}>xong</button>
        </div>
      </div>
    </div>
  )
}
