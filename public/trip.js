export function jst(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 16)
}
export function dates(start, end) {
  if (
    !start ||
    !end ||
    isNaN(Date.parse(start)) ||
    isNaN(Date.parse(end)) ||
    start > end
  )
    throw Error('출발일과 귀국일을 순서대로 선택해 주세요.')
  const days = []
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000)
    days.push(new Date(t).toISOString().slice(0, 10))
  return days
}
export function addEvent(trip, event) {
  const { date, time, until, name } = event
  if (!name.trim() || !dates(trip.start, trip.end).includes(date))
    throw Error('여행 기간 안의 날짜와 장소를 입력해 주세요.')
  if (until && (!time || time >= until))
    throw Error('종료 시간은 시작 시간 이후여야 해요.')
  if (
    time &&
    trip.events.some(
      (e) =>
        e.date === date &&
        e.time &&
        (time === e.time ||
          (time < (e.until || e.time) && (until || time) > e.time)),
    )
  )
    throw Error('기존 일정과 시간이 겹쳐요. 시간을 조정해 주세요.')
  trip.events.push({ ...event, id: crypto.randomUUID() })
  trip.events.sort((a, b) =>
    (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')),
  )
}
export function nextEvent(trip, now = jst()) {
  return trip.events.find((e) => e.time && e.date + 'T' + e.time >= now)
}
