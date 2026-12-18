// Nội dung lưu của một ô: rỗng nếu ô không có chữ và không có ảnh. Dấu "đang chọn" của ảnh (class sel) chỉ để hiển thị nên bỏ đi.
const SEL = /\sclass="(?:sel)?"/g
export const stripSel = (html) => html.replace(SEL, '')
export const cellHtml = (el) => ((el.innerText.trim() || el.querySelector('img')) ? stripSel(el.innerHTML) : '')
