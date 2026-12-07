import { dbGet, dbSet } from './db.js'

// Lưu lịch dịch (trong IndexedDB, nên được sao lưu cùng mọi dữ liệu khác):
//   'schedule' → { plans: [Plan], done: { [taskId]: true } }
//   Plan = { id, month: 'YYYY-MM', from, to, skip: [ngày nghỉ], items: [{ id, bookId, title, chFrom, chTo }] }
// Việc từng ngày KHÔNG được lưu: nó luôn được tính lại từ Plan (buildSchedule), nên sửa kế hoạch là lịch tự chia lại,
// còn chương đã tick vẫn giữ nguyên (tick gắn theo mã kế hoạch + mã truyện + số chương).
export const loadSchedule = async () => {
  const s = await dbGet('schedule')
  return { plans: Array.isArray(s?.plans) ? s.plans : [], done: s?.done && typeof s.done === 'object' ? s.done : {} }
}
export const saveSchedule = (s) => dbSet('schedule', s)

export const sid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

// ---- Ngày tháng ----
const p2 = (n) => String(n).padStart(2, '0')
export const monthKey = (y, m) => `${y}-${p2(m + 1)}` // m: 0..11
export const dateKey = (y, m, d) => `${y}-${p2(m + 1)}-${p2(d)}`
export const todayKey = () => { const n = new Date(); return dateKey(n.getFullYear(), n.getMonth(), n.getDate()) }
export const daysIn = (y, m) => new Date(y, m + 1, 0).getDate()
// Thứ trong tuần, tuần bắt đầu từ thứ Hai: 0 = T2 ... 6 = CN
export const weekdayMon = (y, m, d) => (new Date(y, m, d).getDay() + 6) % 7
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return { y, m: m - 1, d } }
export const addDays = (k, n) => { const { y, m, d } = parseKey(k); const t = new Date(y, m, d + n); return dateKey(t.getFullYear(), t.getMonth(), t.getDate()) }

// Các ngày làm việc của kế hoạch (từ → đến, trừ ngày nghỉ)
export const workDays = (from, to, skip = []) => {
  const out = []
  for (let d = from; d <= to; d++) if (!skip.includes(d)) out.push(d)
  return out
}

// Chia n chương cho k ngày thật đều: ngày i nhận floor((i+1)n/k) - floor(i·n/k) chương
// => hai ngày bất kỳ chỉ hơn kém nhau tối đa 1 chương (yêu cầu là không quá 2).
export const splitCounts = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(((i + 1) * n) / k) - Math.floor((i * n) / k))

// Danh sách chương phẳng của một kế hoạch, theo thứ tự các đầu truyện đã thêm
export function planChapters(plan) {
  const out = []
  plan.items.forEach((it) => { for (let n = it.chFrom; n <= it.chTo; n++) out.push({ id: `${plan.id}:${it.id}:${n}`, planId: plan.id, itemId: it.id, bookId: it.bookId, title: it.title, n }) })
  return out
}

// Toàn bộ lịch: Map 'YYYY-MM-DD' → [chương]
export function buildSchedule(plans) {
  const map = new Map()
  for (const plan of plans) {
    const days = workDays(plan.from, plan.to, plan.skip)
    const chs = planChapters(plan)
    if (!days.length || !chs.length) continue
    const counts = splitCounts(chs.length, days.length)
    let at = 0
    days.forEach((d, i) => {
      const { y, m } = parseKey(plan.month + '-01')
      const k = dateKey(y, m, d)
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(...chs.slice(at, at + counts[i]))
      at += counts[i]
    })
  }
  return map
}

// 'none' = không có việc, 'done' = xong hết, 'todo' = còn việc
export function dayStatus(tasks, done) {
  if (!tasks || !tasks.length) return 'none'
  return tasks.every((t) => done[t.id]) ? 'done' : 'todo'
}

// Chuỗi ngày hoàn thành liên tiếp. Ngày không có việc (nghỉ) không làm đứt chuỗi và không được đếm.
// Hôm nay còn việc thì chưa tính là đứt (còn cả ngày để làm): chuỗi tính tới hôm qua.
export function streaks(sched, done, today) {
  const keys = [...sched.keys()].sort()
  if (!keys.length) return { current: 0, best: 0 }
  const st = (k) => dayStatus(sched.get(k), done)
  let current = 0
  for (let k = today, guard = 0; k >= keys[0] && guard < 4000; k = addDays(k, -1), guard++) {
    const s = st(k)
    if (s === 'done') current++
    else if (s === 'todo' && k !== today) break
  }
  let best = 0, run = 0
  for (const k of keys) {
    if (k > today) break
    const s = st(k)
    if (s === 'done') { run++; best = Math.max(best, run) } else if (s === 'todo' && k !== today) run = 0
  }
  return { current, best: Math.max(best, current) }
}
