// Đổi thiết lập chữ ({font,size,weight,line,para}) thành biến CSS / style.
// font = '' nghĩa là dùng font mặc định của trang; còn lại là id của font đã tải lên (đăng ký tên 'uf-{id}').
const family = (id) => (id ? `"uf-${id}", var(--font)` : 'var(--font)')

// Biến CSS cho các vùng (lib | raw | qt | vi); gắn vào phần tử cha, CSS trong pages.css sẽ đọc.
export function typoVars(typo, keys) {
  const v = {}
  keys.forEach((k) => {
    const t = typo[k]
    v[`--f-${k}`] = family(t.font); v[`--s-${k}`] = t.size + 'px'; v[`--w-${k}`] = t.weight; v[`--l-${k}`] = t.line
    if (k === 'lib') v['--p-lib'] = t.para + 'em'
  })
  return v
}
// Dùng cho khung xem trước
export const typoStyle = (t) => ({ fontFamily: family(t.font), fontSize: t.size, fontWeight: t.weight, lineHeight: t.line })
