import { onPasteKeepFormat } from '../../utils/pasteKeepFormat.js'
import { expandAbbr } from '../../utils/abbrExpand.js'
import { ellipsis } from '../../utils/autocorrect.js'

// Một hàng = một đoạn. 'cols' = ['raw','qt','vi'] hoặc ['raw','vi'].
// Cột đầu: số thứ tự + các nút thao tác hàng (hiện khi rê chuột vào hàng).
// Mọi ô sửa được; rời ô thì lưu nội dung vào trạng thái của trang (onCellChange).
export default function TranslationRow({ index, row, cols, onCellChange, ops, isLast }) {
  return (
    <div className="t-row">
      <div className="t-num">
        <span>{index + 1}</span>
        <div className="t-ops">
          <button title="Thêm hàng mới bên dưới" onClick={() => ops.add(index)}>＋</button>
          {/* onMouseDown + preventDefault: giữ con trỏ trong ô để biết cần tách ở đâu */}
          <button title="Tách hàng tại vị trí con trỏ (đặt con trỏ vào ô cần tách trước)" onMouseDown={(e) => { e.preventDefault(); ops.split(index) }}>✂</button>
          <button title="Gộp hàng này với hàng bên dưới" disabled={isLast} onClick={() => ops.merge(index)}>⤓</button>
          <button title="Xóa hàng" onClick={() => ops.del(index)}>✕</button>
        </div>
      </div>
      {cols.map((c) => (
        <div key={c} className={'t-cell ' + c} contentEditable suppressContentEditableWarning
          data-row={index} data-col={c}
          onPaste={onPasteKeepFormat}
          onKeyDown={c === 'vi' ? (e) => { ellipsis(e); expandAbbr(e) } : undefined}
          onBlur={(e) => onCellChange(index, c, e.currentTarget.innerText.trim() ? e.currentTarget.innerHTML : '')}
          dangerouslySetInnerHTML={{ __html: row[c] || '' }} />
      ))}
    </div>
  )
}
