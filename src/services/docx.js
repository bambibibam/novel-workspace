import mammoth from 'mammoth/mammoth.browser.js'

// Đọc một file DOCX và đổi sang HTML (giữ đoạn, đậm, nghiêng, gạch chân, heading, danh sách, bảng, ảnh).
// Ảnh được nhúng thẳng vào HTML dạng data (nên file lưu sẽ nặng nếu có nhiều ảnh).
// Không giữ: font, màu, cỡ chữ, chú thích cuối trang, hộp văn bản.
export async function docxToHtml(file) {
  const arrayBuffer = await file.arrayBuffer()
  const { value } = await mammoth.convertToHtml({ arrayBuffer })
  return value
}
