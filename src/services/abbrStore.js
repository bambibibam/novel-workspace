import { dbGet, dbSet } from './db.js'

// Từ điển gõ tắt dùng chung cho các bàn dịch: { 'htt': 'Hà Thiếu Trinh', ... } (khóa viết thường).
// Lưu trong IndexedDB (khóa 'abbr') nên cũng nằm trong file sao lưu.
let cache = {}
let loading = null
export const loadAbbr = () => (loading ||= dbGet('abbr').then((v) => (cache = v || {})))
export const abbrNow = () => cache // dùng đồng bộ khi đang gõ phím
export async function saveAbbr(obj) { cache = obj; await dbSet('abbr', obj) }
