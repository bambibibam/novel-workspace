import { useLayoutEffect, useRef } from 'react'
import { onPasteKeepFormat } from '../../utils/pasteKeepFormat.js'
import { expandAbbr } from '../../utils/abbrExpand.js'
import { ellipsis, capsAfterQuote, capsAfterCompose } from '../../utils/autocorrect.js'
import { cellNav } from '../../utils/cellNav.js'
import { cellHtml, stripSel } from '../../utils/cellHtml.js'

// Ô soạn thảo: nội dung được ghi vào ô bằng tay và CHỈ khi khác với nội dung đang hiển thị. Nhờ vậy khi trạng thái được cập nhật
// (rời ô, chuyển tab trình duyệt, chuyển trang) nội dung ô không bị ghi lại, nên con trỏ giữ nguyên vị trí.
function Cell({ html, ...props }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (stripSel(el.innerHTML) === html) return // (dấu "đang chọn" của ảnh không tính)
    if (!html && !el.innerText.trim() && !el.querySelector('img')) return // ô trống mà trình duyệt để lại <br>: giữ nguyên
    el.innerHTML = html
  }, [html])
  return <div ref={ref} contentEditable suppressContentEditableWarning spellCheck={false} {...props} />
}

// Một hàng = một đoạn. 'cols' = ['raw','qt','vi'] hoặc ['raw','vi'].
// Cột đầu: số thứ tự + các nút thao tác hàng (hiện khi rê chuột vào hàng).
// Mọi ô sửa được; rời ô thì lưu nội dung vào trạng thái của trang (onCellChange).
// Phím mũi tên chuyển giữa các ô khi con trỏ chạm mép ô (xem utils/cellNav.js).
export default function TranslationRow({ index, row, cols, onCellChange, ops, isLast }) {
  return (
    <div className="t-row">
      {/* Chỉ hàng đầu tiên: rê chuột vào hàng thì hiện nút thêm hàng mới Ở TRÊN (các hàng khác đã có nút ＋ thêm bên dưới) */}
      {index === 0 && <button className="t-add-top" title="Thêm hàng mới lên trên hàng đầu tiên" onClick={() => ops.addTop()}>＋ thêm hàng ở trên</button>}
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
        <Cell key={c} className={'t-cell ' + c} html={row[c] || ''}
          data-row={index} data-col={c}
          onPaste={onPasteKeepFormat}
          onKeyDown={(e) => { if (cellNav(e)) return; if (c === 'vi') { ellipsis(e); expandAbbr(e) } }}
          onInput={c === 'vi' ? capsAfterQuote : undefined}
          onCompositionEnd={c === 'vi' ? capsAfterCompose : undefined}
          onBlur={(e) => onCellChange(index, c, cellHtml(e.currentTarget))} />
      ))}
    </div>
  )
}
