import mammoth from 'mammoth/mammoth.browser.js'
import { fixChapterLevelsDom } from '../utils/segments.js'

// Đọc một file DOCX và đổi sang HTML (giữ đoạn, đậm, nghiêng, gạch chân, heading, danh sách, bảng, ảnh).
// Ảnh được nhúng thẳng vào HTML dạng data (nên file lưu sẽ nặng nếu có nhiều ảnh).
// Không giữ: font, màu, cỡ chữ, chú thích cuối trang, hộp văn bản.
export async function docxToHtml(file) {
  const arrayBuffer = await file.arrayBuffer()
  const { value } = await mammoth.convertToHtml({ arrayBuffer }, {
    // Kiểu "Intense Quote" của Word → khối Quote
    styleMap: ["p[style-name='Intense Quote'] => blockquote:fresh"],
  })
  return shiftHeadings(value)
}

// Quy ước của web: <h1> = H0 (quyển), <h2> = H1 (chương).
// File chỉ có Heading 1 → coi là tên chương (H1). File có cả Heading 1 và 2 → giữ nguyên (H0, H1).
// Ngoài ra heading bắt đầu bằng "Chương"/"Ngoại truyện" luôn là H1 để cùng vị thế với chương tạo ở bàn dịch.
function shiftHeadings(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  if (!doc.body.querySelector('h2')) doc.body.querySelectorAll('h1').forEach((h) => { const n = doc.createElement('h2'); n.innerHTML = h.innerHTML; h.replaceWith(n) })
  fixChapterLevelsDom(doc.body)
  return doc.body.innerHTML
}
