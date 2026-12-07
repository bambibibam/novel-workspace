import { useEffect, useMemo, useState } from 'react'
import { useSettings } from '../context/SettingsContext.jsx'
import { loadLibIndex } from '../services/libraryStore.js'
import { buildSchedule, dateKey, dayStatus, daysIn, loadSchedule, monthKey, parseKey, saveSchedule, streaks, todayKey, weekdayMon } from '../services/scheduleStore.js'
import DayModal, { groupByBook } from '../components/schedule/DayModal.jsx'
import PlanModal from '../components/schedule/PlanModal.jsx'

const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

// Vòng tròn tiến độ (màu lấy từ theme qua biến CSS)
function Ring({ pct }) {
  const r = 52, c = 2 * Math.PI * r
  return (
    <svg className="sch-ring" viewBox="0 0 120 120" role="img" aria-label={`Tiến độ ${pct}%`}>
      <circle cx="60" cy="60" r={r} className="sch-ring-track" />
      <circle cx="60" cy="60" r={r} className="sch-ring-bar" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 60 60)" />
      <text x="60" y="60" textAnchor="middle" dominantBaseline="central" className="sch-ring-text">{pct}%</text>
    </svg>
  )
}

// Trang Translation Schedule: lịch tháng, việc hôm nay, mục tiêu tháng, thống kê ngày/chuỗi.
export default function SchedulePage() {
  const { settings: s } = useSettings()
  const [data, setData] = useState({ plans: [], done: {} })
  const [loaded, setLoaded] = useState(false)
  const [books, setBooks] = useState([])
  const [today, setToday] = useState(todayKey)
  const [view, setView] = useState(() => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() } })
  const [openDay, setOpenDay] = useState(null) // số ngày (trong tháng đang xem)
  const [planModal, setPlanModal] = useState(null) // { plan } | null
  const [err, setErr] = useState('')

  useEffect(() => { Promise.all([loadSchedule(), loadLibIndex()]).then(([d, b]) => { setData(d); setBooks(b); setLoaded(true) }).catch((e) => setErr('Không đọc được lịch: ' + e.message)) }, [])
  useEffect(() => { if (loaded) saveSchedule(data).catch((e) => setErr('Không lưu được: ' + e.message)) }, [data, loaded])

  // Cập nhật theo thời gian thực: tự đổi "hôm nay" khi qua nửa đêm hoặc khi quay lại tab
  useEffect(() => {
    const tick = () => setToday(todayKey())
    const id = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick) }
  }, [])

  const { y, m } = view
  const mk = monthKey(y, m), dim = daysIn(y, m)
  const sched = useMemo(() => buildSchedule(data.plans), [data.plans])
  const done = data.done
  const nameOf = (t) => books.find((b) => b.id === t.bookId)?.title || t.title

  const monthPlans = data.plans.filter((p) => p.month === mk)
  const monthDays = Array.from({ length: dim }, (_, i) => i + 1)
  const monthTasks = monthDays.flatMap((d) => sched.get(dateKey(y, m, d)) || [])
  const total = monthTasks.length
  const finished = monthTasks.filter((t) => done[t.id]).length
  const pct = total ? Math.round((finished / total) * 100) : 0
  const workDaysN = monthDays.filter((d) => sched.has(dateKey(y, m, d))).length
  const doneDaysN = monthDays.filter((d) => dayStatus(sched.get(dateKey(y, m, d)), done) === 'done').length
  const { current, best } = useMemo(() => streaks(sched, done, today), [sched, done, today])
  const todayTasks = sched.get(today) || []
  const todayLeft = todayTasks.filter((t) => !done[t.id])
  const thisMonth = today.slice(0, 7) === mk
  const mkToday = parseKey(today)

  const toggle = (id) => setData((d) => { const done = { ...d.done }; if (done[id]) delete done[id]; else done[id] = true; return { ...d, done } })
  const setAll = (ids, val) => setData((d) => { const done = { ...d.done }; ids.forEach((id) => { if (val) done[id] = true; else delete done[id] }); return { ...d, done } })
  const savePlan = (plan) => { setData((d) => ({ ...d, plans: d.plans.some((p) => p.id === plan.id) ? d.plans.map((p) => (p.id === plan.id ? plan : p)) : [...d.plans, plan] })); setPlanModal(null) }
  const delPlan = (plan) => {
    if (!window.confirm('Xóa công việc này? Các chương đã tick của nó cũng sẽ bị xóa.')) return
    setData((d) => ({ plans: d.plans.filter((p) => p.id !== plan.id), done: Object.fromEntries(Object.entries(d.done).filter(([k]) => !k.startsWith(plan.id + ':'))) }))
  }
  const shift = (n) => setView(({ y, m }) => { const t = new Date(y, m + n, 1); return { y: t.getFullYear(), m: t.getMonth() } })
  const goToday = () => { const n = new Date(); setView({ y: n.getFullYear(), m: n.getMonth() }) }

  const lead = weekdayMon(y, m, 1)
  const cells = [...Array(lead).fill(null), ...monthDays]
  const planLabel = (p) => p.items.map((it) => `${books.find((b) => b.id === it.bookId)?.title || it.title} ch.${it.chFrom}–${it.chTo}`).join(', ')
  const defaultFrom = thisMonth ? Math.min(mkToday.d, dim) : 1

  const renderTasks = (tasks) => groupByBook(tasks, nameOf).map((g, i) => (
    <div key={i} className="sch-group">
      <div className="sch-group-title">{g.name}</div>
      {g.list.map((t) => (
        <label key={t.id} className={'sch-task' + (done[t.id] ? ' is-done' : '')}>
          <input type="checkbox" checked={!!done[t.id]} onChange={() => toggle(t.id)} /><span>chương {t.n}</span>
        </label>
      ))}
    </div>
  ))

  return (
    <>
      <h1 className="page-title">{s.scheduleTitle}</h1>
      <p className="note">theo dõi tiến độ dịch mỗi ngày{err && <span className="toast warn"> {err}</span>}</p>

      <div className="sch-layout">
        <div className="sch-col">
          {/* ===== Lịch tháng ===== */}
          <section className="sch-card">
            <div className="sch-cal-head">
              <button className="btn small" onClick={() => shift(-1)} aria-label="Tháng trước">‹</button>
              <h2>tháng {m + 1} / {y}</h2>
              <button className="btn small" onClick={() => shift(1)} aria-label="Tháng sau">›</button>
              {!thisMonth && <button className="btn small ghost" onClick={goToday}>về hôm nay</button>}
            </div>
            <div className="sch-grid">
              {WD.map((w) => <div key={w} className="sch-wd">{w}</div>)}
              {cells.map((d, i) => {
                if (!d) return <div key={'b' + i} />
                const k = dateKey(y, m, d), st = dayStatus(sched.get(k), done)
                return (
                  <button key={k} className={'sch-cell' + (k === today ? ' today' : '')} onClick={() => setOpenDay(d)}
                    aria-label={`Ngày ${d}: ${st === 'done' ? 'đã hoàn thành' : st === 'todo' ? 'chưa hoàn thành' : 'không có công việc'}`}>
                    <span className="sch-num">{d}</span>
                    {st !== 'none' && <i className={'sch-dot ' + st} />}
                  </button>
                )
              })}
            </div>
            <div className="sch-legend">
              <span><i className="sch-dot todo" /> chưa hoàn thành</span>
              <span><i className="sch-dot done" /> đã hoàn thành</span>
              <span><i className="sch-dot none" /> không có việc</span>
            </div>
          </section>

          {/* ===== Thống kê ===== */}
          <section className="sch-card soft">
            <h2>ngày hoàn thành</h2>
            <div className="sch-stats">
              <div><b>{doneDaysN}<small>/{workDaysN}</small></b><span>ngày xong trong tháng {m + 1}</span></div>
              <div><b>{current}</b><span>ngày liên tiếp (hiện tại)</span></div>
              <div><b>{best}</b><span>chuỗi dài nhất</span></div>
            </div>
            <div className="sch-bar"><i style={{ width: workDaysN ? `${(doneDaysN / workDaysN) * 100}%` : '0%' }} /></div>
          </section>
        </div>

        <div className="sch-col">
          {/* ===== Công việc hôm nay ===== */}
          <section className="sch-card alt">
            <h2>công việc hôm nay <span className="count">{mkToday.d}/{mkToday.m + 1}</span></h2>
            {!todayTasks.length ? <p className="sch-empty">hôm nay không có công việc ♡</p> : (
              <>
                {renderTasks(todayTasks)}
                <button className="btn small" onClick={() => setAll(todayTasks.map((t) => t.id), todayLeft.length > 0)}>
                  {todayLeft.length ? '✓ hoàn thành cả ngày' : 'bỏ hoàn thành cả ngày'}
                </button>
              </>
            )}
          </section>

          {/* ===== Mục tiêu tháng ===== */}
          <section className="sch-card">
            <h2>mục tiêu tháng {m + 1}</h2>
            <div className="sch-goal">
              <Ring pct={pct} />
              <div>
                <div className="sch-big">{finished}<small>/{total}</small></div>
                <div className="sch-sub">chương đã hoàn thành</div>
              </div>
            </div>
            <div className="sch-track">
              <div><b>hôm nay còn chưa dịch:</b> {!todayTasks.length ? 'không có công việc' : todayLeft.length ? todayLeft.map((t) => `${nameOf(t)} ch.${t.n}`).join(', ') : 'đã xong hết ✓'}</div>
              <div><b>trong tháng {m + 1} còn:</b> {total - finished} chương chưa dịch</div>
            </div>

            <div className="sch-plans">
              {monthPlans.map((p) => (
                <div key={p.id} className="sch-plan">
                  <span><b>ngày {p.from}–{p.to}</b>{p.skip.length ? ` (nghỉ ${p.skip.length})` : ''} · {planLabel(p)}</span>
                  <span className="mini"><button onClick={() => setPlanModal({ plan: p })}>sửa</button><button className="danger" onClick={() => delPlan(p)}>xóa</button></span>
                </div>
              ))}
            </div>
            <button className="btn small" onClick={() => setPlanModal({ plan: null })} disabled={!loaded}>+ nhập công việc</button>
          </section>
        </div>
      </div>

      {openDay && (
        <DayModal date={{ y, m, d: openDay }} weekday={weekdayMon(y, m, openDay)} tasks={sched.get(dateKey(y, m, openDay)) || []} done={done}
          nameOf={nameOf} onToggle={toggle} onSetAll={setAll} onClose={() => setOpenDay(null)} />
      )}
      {planModal && <PlanModal month={mk} plan={planModal.plan} books={books} defaultFrom={defaultFrom} onSave={savePlan} onClose={() => setPlanModal(null)} />}
    </>
  )
}
