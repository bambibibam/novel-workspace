import mammoth from 'mammoth/mammoth.browser.js'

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
// File có cả Heading 1 và Heading 2 → giữ nguyên (thành H0, H1). File chỉ có Heading 1 → coi là tên chương (H1).
function shiftHeadings(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  if (doc.body.querySelector('h2')) return html
  doc.body.querySelectorAll('h1').forEach((h) => { const n = doc.createElement('h2'); n.innerHTML = h.innerHTML; h.replaceWith(n) })
  return doc.body.innerHTML
}
