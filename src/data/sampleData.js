// DỮ LIỆU MẪU – chỉ để minh họa bố cục ở Giai đoạn 1. Sẽ được thay bằng dữ liệu thật sau.
export const sampleFiles = ['Phần 1 - Chương 1-10.docx', 'Phần 1 - Chương 11-20.docx', 'Phần 2 - Chương 21-30.docx']

export const sampleHeadings = [
  { level: 1, text: 'Phần 1' },
  { level: 2, text: 'Chương 1' },
  { level: 2, text: 'Chương 2' },
  { level: 1, text: 'Phần 2' },
  { level: 2, text: 'Chương 3' },
]

export const sampleRows = [
  { raw: '第一章 重逢', qt: 'Đệ nhất chương trùng phùng', vi: 'Chương 1: Gặp lại' },
  { raw: '他站在雨里，看着那个熟悉的背影，忽然不知道该说些什么，只觉得胸口像被什么东西轻轻攥住了。', qt: 'Hắn đứng ở trong mưa, nhìn cái kia quen thuộc bóng lưng, chợt không biết nên nói chút cái gì, chỉ cảm thấy ngực giống như bị thứ gì đó nhẹ nhàng nắm chặt.', vi: 'Anh đứng trong mưa, nhìn bóng lưng quen thuộc ấy, bỗng không biết nên nói gì, chỉ thấy lồng ngực như bị thứ gì đó khẽ siết lại.' },
  { raw: '“好久不见。”', qt: '“Lâu không gặp.”', vi: '' },
  { raw: '对方回过头，笑了笑。', qt: 'Đối phương quay đầu lại, cười cười.', vi: 'Người kia quay đầu lại, mỉm cười.' },
]

// Sách mẫu cho kệ sách (sau này lấy từ Novel Library)
export const sampleBooks = ['tên truyện 1', 'tên truyện 2', 'tên truyện 3', 'tên truyện 4']
// Thêm bản tiếng Anh mẫu cho Translation Desk (anh)
const en = ['Chapter 1: Reunion', 'He stood in the rain, watching the familiar figure, and suddenly had no idea what to say.', '“Long time no see.”', 'The other turned around and smiled.']
sampleRows.forEach((r, i) => { r.en = en[i] })
