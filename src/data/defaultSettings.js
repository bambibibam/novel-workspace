// Giá trị mặc định của mọi dòng chữ có thể tùy chỉnh. Muốn thêm ô tùy chỉnh mới: thêm vào đây và vào FIELDS.
export const defaultSettings = {
  navHome: 'trang chủ', navLibrary: 'novel library', navDesk: 'translation desk', navSchedule: 'translation schedule', navShelf: 'kệ sách',
  eyebrow: 'THƯ VIỆN CỦA BAMBI',
  heroTitle: 'bambibibam',
  heroIntro: 'giới thiệu....',
  tag1: 'hashtag #1', tag2: 'hashtag #2', tag3: 'hashtag #3',
  enterButton: 'kệ sách',
  card1Title: 'novel library', card1Link: 'mở kho truyện →',
  card2Title: 'translation desk', card2Link: 'mở bàn dịch →',
  card3Title: 'translation schedule', card3Link: 'mở lịch dịch →',
  scheduleTitle: 'translation schedule',
  shelfTitle: 'kệ sách',
  deskQt: false, // bật cột QT ở Translation Desk
  autoCap: true,       // gõ: tự viết hoa đầu đoạn / sau dấu chấm
  smartQuotes: true,   // gõ: tự đổi " ' thành “ ” ‘ ’
  theme: 'default',    // 'default' | 'blue' | 'mono' | 'red' | 'custom' | 'saved:id' (xem data/themes.js)
  customColors: null,  // bộ 5 màu tự chỉnh (khi theme = 'custom')
  savedThemes: [],     // theme riêng đã lưu từ Custom: [{ id, name, colors: {5 màu} }], tối đa 6 (cùng 4 theme có sẵn = 10); chọn bằng theme = 'saved:' + id
  font: "'Palatino Linotype', Palatino, serif", // font có sẵn trong máy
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
  ['navHome', 'Nút: trang chủ', 'THANH ĐIỀU HƯỚNG'], ['navLibrary', 'Nút: kho truyện'], ['navDesk', 'Nút: bàn dịch'], ['navSchedule', 'Nút: lịch dịch'], ['navShelf', 'Nút: kệ sách'],
  ['eyebrow', 'Dòng nhỏ phía trên', 'KHỐI CHÀO'],
  ['heroTitle', 'Tiêu đề lớn'], ['heroIntro', 'Giới thiệu'],
  ['tag1', 'Hashtag 1'], ['tag2', 'Hashtag 2'], ['tag3', 'Hashtag 3'],
  ['enterButton', 'Chữ trên nút lớn'],
  ['card1Title', 'Thẻ 1: tiêu đề', 'BA THẺ'], ['card1Link', 'Thẻ 1: chữ liên kết'],
  ['card2Title', 'Thẻ 2: tiêu đề'], ['card2Link', 'Thẻ 2: chữ liên kết'],
  ['card3Title', 'Thẻ 3: tiêu đề'], ['card3Link', 'Thẻ 3: chữ liên kết'],
  ['shelfTitle', 'Tiêu đề trang kệ sách', 'KỆ SÁCH'],
  ['scheduleTitle', 'Tiêu đề trang lịch dịch', 'LỊCH DỊCH'],
]

// Các nhóm trong mục "Tùy chỉnh nội dung hiển thị" (cùng thứ tự với FIELDS)
export const FIELD_GROUPS = ['THANH ĐIỀU HƯỚNG', 'KHỐI CHÀO', 'BA THẺ', 'KỆ SÁCH', 'LỊCH DỊCH']

export const FONT_CHOICES = [
  ['Palatino (serif)', "'Palatino Linotype', Palatino, serif"],
  ['Times New Roman (serif)', "'Times New Roman', Times, serif"],
  ['Arial (sans)', 'Arial, Helvetica, sans-serif'],
  ['Tahoma (sans)', 'Tahoma, Verdana, sans-serif'],
  ['Verdana (sans)', 'Verdana, sans-serif'],
  ['Courier New (mono)', "'Courier New', monospace"],
]
