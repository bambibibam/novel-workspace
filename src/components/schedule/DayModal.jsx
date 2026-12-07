// Cửa sổ công việc của một ngày: liệt kê từng chương (gom theo truyện), tick từng chương hoặc cả ngày.
const WD = ['thứ hai', 'thứ ba', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy', 'chủ nhật']

export function groupByBook(tasks, nameOf) {
  const groups = []
  tasks.forEach((t) => {
    const last = groups[groups.length - 1]
    if (last && last.bookId === t.bookId && last.title === t.title) last.list.push(t)
    else groups.push({ bookId: t.bookId, title: t.title, name: nameOf(t), list: [t] })
  })
  return groups
}

export default function DayModal({ date, weekday, tasks, done, nameOf, onToggle, onSetAll, onClose }) {
  const finished = tasks.filter((t) => done[t.id]).length
  const all = tasks.length > 0 && finished === tasks.length
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{date.d}/{date.m + 1}/{date.y} <span className="count">{WD[weekday]}</span></h2>
        {!tasks.length ? <p className="note" style={{ margin: 0 }}>ngày này không có công việc, nghỉ ngơi nhé ♡</p> : (
          <>
            <div className="sch-day-sum">
              <span>{finished}/{tasks.length} chương</span>
              <div className="sch-bar"><i style={{ width: `${(finished / tasks.length) * 100}%` }} /></div>
            </div>
            {groupByBook(tasks, nameOf).map((g, i) => (
              <div key={i} className="sch-group">
                <div className="sch-group-title">{g.name}</div>
                {g.list.map((t) => (
                  <label key={t.id} className={'sch-task' + (done[t.id] ? ' is-done' : '')}>
                    <input type="checkbox" checked={!!done[t.id]} onChange={() => onToggle(t.id)} />
                    <span>chương {t.n}</span>
                  </label>
                ))}
              </div>
            ))}
          </>
        )}
        <div className="actions">
          {tasks.length > 0 ? <button className="btn small" onClick={() => onSetAll(tasks.map((t) => t.id), !all)}>{all ? 'bỏ hoàn thành cả ngày' : '✓ hoàn thành cả ngày'}</button> : <span />}
          <button className="btn small ghost" onClick={onClose}>đóng</button>
        </div>
      </div>
    </div>
  )
}
