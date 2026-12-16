import { dates, jst } from './trip.js'

const weekdays = '일월화수목금토'
const longDate = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'Asia/Tokyo',
})

function monthGrid(container, initial, selected, state, actions) {
  const cursor = new Date(initial.slice(0, 7) + '-01T00:00Z')
  const counts = new Map()
  for (const { date } of state.events)
    counts.set(date, (counts.get(date) || 0) + 1)

  function render() {
    const year = cursor.getUTCFullYear()
    const month = cursor.getUTCMonth()
    const key = cursor.toISOString().slice(0, 7)
    const cells = ['<span></span>'.repeat(cursor.getUTCDay())]
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    for (let day = 1; day <= last; day++) {
      const date = key + '-' + String(day).padStart(2, '0')
      const count = counts.get(date) || 0
      const disabled = state.start && (date < state.start || date > state.end)
      const description =
        longDate.format(new Date(date)) +
        (count ? ', 일정 ' + count + '개' : '')
      cells.push(
        '<button type="button" data-date="' +
          date +
          '" aria-label="' +
          description +
          '" aria-pressed="' +
          (date === selected) +
          '"' +
          (disabled ? ' disabled' : '') +
          (count ? ' class="has-events"' : '') +
          '>' +
          day +
          '</button>',
      )
    }
    container.innerHTML =
      '<div class="trip-month-heading">' +
      '<button type="button" data-shift="-1" aria-label="이전 달">‹</button>' +
      '<b aria-live="polite">' +
      year +
      '년 ' +
      (month + 1) +
      '월</b>' +
      '<button type="button" data-shift="1" aria-label="다음 달">›</button>' +
      '</div><div class="trip-month-grid">' +
      Array.from(
        weekdays,
        (day) => '<span aria-hidden="true">' + day + '</span>',
      ).join('') +
      cells.join('') +
      '</div>'
    container.querySelector('[data-shift="-1"]').disabled = state.start
      ? key <= state.start.slice(0, 7)
      : year <= 1 && month === 0
    container.querySelector('[data-shift="1"]').disabled = state.end
      ? key >= state.end.slice(0, 7)
      : year === 9999 && month === 11
  }
  container.onclick = (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    const { shift, date } = button.dataset
    if (shift) {
      cursor.setUTCMonth(cursor.getUTCMonth() + Number(shift))
      render()
      container
        .querySelector('[data-shift="' + shift + '"]')
        .focus({ preventScroll: true })
    } else {
      actions.day(date)
      document
        .querySelector('.trip-month-grid [aria-pressed="true"]')
        ?.focus({ preventScroll: true })
      const firstEvent = document.querySelector('.trip-day article')
      firstEvent?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
  render()
}

function eventRow(event, btn, esc) {
  return (
    '<article><small>' +
    esc(event.time || '시간 미정') +
    esc(event.until ? ' – ' + event.until : '') +
    ' · ' +
    esc(event.type) +
    (event.reserved ? ' · 예약' : '') +
    '</small><b>' +
    esc(event.name) +
    '</b>' +
    (event.address ? '<small>' + esc(event.address) + '</small>' : '') +
    '<div>' +
    btn('route', '길찾기', event.address || event.name) +
    btn('edit', '수정', event.id) +
    btn('remove', '삭제', event.id) +
    '</div></article>'
  )
}

export function renderCalendar({ panel, state, selected, actions, btn, esc }) {
  const open = panel.querySelector('details.trip-calendar')?.open
  const today = jst().slice(0, 10)
  const days = state.start ? dates(state.start, state.end) : []
  if (state.start && !days.includes(selected)) {
    selected = days.includes(today) ? today : state.start
  }
  const events = state.events.filter((event) => event.date === selected)
  const choices = days
    .map((day) =>
      btn(
        'day',
        day.slice(5).replace('-', '/') +
          ' ' +
          weekdays[new Date(day).getUTCDay()],
        day,
        day === selected ? 'active' : '',
      ),
    )
    .join('')
  panel.innerHTML =
    '<div class="trip-heading"><h2>내 여행</h2><img src="/gati.svg" alt=""></div>' +
    (state.start
      ? '<div class="trip-meta"><small>' +
        esc(state.start) +
        ' ~ ' +
        esc(state.end) +
        ' · 일본 현지 시간</small>' +
        btn('info', '여행 정보') +
        '</div>' +
        '<div class="chips">' +
        choices +
        '</div>' +
        '<div class="trip-controls">' +
        btn('add', '일정 추가', '', 'primary') +
        btn('plan', '하루 코스 제안') +
        '</div>'
      : '<div class="trip-intro"><p>여행을 등록하면 달력에 일정을 추가할 수 있어요.</p>' +
        '<button type="button" class="outline">여행 등록하기</button></div>') +
    '<details class="trip-calendar"' +
    (open ? ' open' : '') +
    '>' +
    '<summary>달력으로 날짜 선택</summary><div class="trip-month"></div></details>' +
    '<section class="trip-day" aria-live="polite"><b>' +
    (selected
      ? longDate.format(new Date(selected))
      : '날짜를 선택해 일정을 확인하세요.') +
    '</b>' +
    (events.length
      ? events.map((event) => eventRow(event, btn, esc)).join('')
      : selected
        ? '<small>등록된 일정이 없어요.</small>'
        : '') +
    '</section>'
  const register = panel.querySelector('.trip-intro button')
  if (register)
    register.onclick = () => {
      history.replaceState(null, '', '/?view=home')
      document.body.classList.remove('explore')
      document.querySelector('#workspace').classList.remove('opened', 'closed')
      actions.period()
    }
  monthGrid(
    panel.querySelector('.trip-month'),
    selected || today,
    selected,
    state,
    actions,
  )
  const active = panel.querySelector('.chips .active')
  if (active) {
    const bar = active.parentElement
    bar.scrollLeft =
      active.offsetLeft -
      bar.offsetLeft -
      (bar.clientWidth - active.offsetWidth) / 2
  }
  return selected
}
