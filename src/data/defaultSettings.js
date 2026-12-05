// Giá trị mặc định của mọi dòng chữ có thể tùy chỉnh. Muốn thêm ô tùy chỉnh mới: thêm vào đây và vào FIELDS.
export const defaultSettings = {
  brand: '♡ lin’s garden',
  navHome: 'trang chủ', navLibrary: 'novel library', navDeskZh: 'translation desk (trung)', navDeskEn: 'translation desk (anh)', navShelf: 'kệ sách',
  eyebrow: 'WELCOME TO MY LITTLE GARDEN',
  heroTitle: 'hello, i’m lin',
  heroIntro: 'giới thiệu....',
  tag1: 'hashtag #1', tag2: 'hashtag #2', tag3: 'hashtag #3',
  enterButton: 'enter the garden →',
  card1Title: 'novel library', card1Link: 'mở kho truyện →',
  card2Title: 'translation desk (trung)', card2Link: 'mở bàn dịch →',
  card3Title: 'translation desk (anh)', card3Link: 'mở bàn dịch →',
  shelfTitle: '✦ kệ sách ✦',
  font: "Georgia, 'Times New Roman', serif", // font có sẵn trong máy
  fontCustom: '',                            // tên font riêng (nếu có)
  // Font & chữ cho từng vùng. font: '' = mặc định, còn lại là id font đã tải lên.
  typo: {
    lib: { font: '', size: 16, weight: 400, line: 1.8, para: 0.8, embed: false },
    raw: { font: '', size: 16, weight: 400, line: 1.7 },
    qt: { font: '', size: 16, weight: 400, line: 1.7 },
    vi: { font: '', size: 16, weight: 400, line: 1.7 },
  },
}

// Danh sách ô hiển thị trong bảng Tùy chỉnh: [khóa, nhãn, nhóm]
export const FIELDS = [
  ['brand', 'Tên góc trái thanh trên', 'THANH ĐIỀU HƯỚNG'],
  ['navHome', 'Nút: trang chủ'], ['navLibrary', 'Nút: kho truyện'], ['navDeskZh', 'Nút: bàn dịch (trung)'], ['navDeskEn', 'Nút: bàn dịch (anh)'], ['navShelf', 'Nút: kệ sách'],
  ['eyebrow', 'Dòng nhỏ phía trên', 'KHỐI CHÀO'],
  ['heroTitle', 'Tiêu đề lớn'], ['heroIntro', 'Giới thiệu'],
  ['tag1', 'Hashtag 1'], ['tag2', 'Hashtag 2'], ['tag3', 'Hashtag 3'],
  ['enterButton', 'Chữ trên nút lớn'],
  ['card1Title', 'Thẻ 1: tiêu đề', 'BA THẺ'], ['card1Link', 'Thẻ 1: chữ liên kết'],
  ['card2Title', 'Thẻ 2: tiêu đề'], ['card2Link', 'Thẻ 2: chữ liên kết'],
  ['card3Title', 'Thẻ 3: tiêu đề'], ['card3Link', 'Thẻ 3: chữ liên kết'],
  ['shelfTitle', 'Tiêu đề trang kệ sách', 'KỆ SÁCH'],
]

export const FONT_CHOICES = [
  ['Garamond Premier Pro (serif)', "'Garamond Premr Pro', 'Adobe Garamond Pro', Garamond, serif"],
  ['Georgia (serif)', "Georgia, 'Times New Roman', serif"],
  ['Palatino (serif)', "'Palatino Linotype', Palatino, serif"],
  ['Times New Roman (serif)', "'Times New Roman', Times, serif"],
  ['Arial (sans)', 'Arial, Helvetica, sans-serif'],
  ['Tahoma (sans)', 'Tahoma, Verdana, sans-serif'],
  ['Trebuchet MS (sans)', "'Trebuchet MS', sans-serif"],
  ['Verdana (sans)', 'Verdana, sans-serif'],
  ['Courier New (mono)', "'Courier New', monospace"],
]
