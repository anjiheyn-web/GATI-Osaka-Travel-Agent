import { dates, jst } from './trip.js'

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const fullDay = (value) =>
  new Date(value + 'T00:00:00Z').toLocaleDateString('ko-KR', {
    dateStyle: 'full',
    timeZone: 'UTC',
  })

function rangeCalendar(form) {
  const { start, end } = form.elements
  const grid = form.querySelector('.onboard-days')
  const submit = form.querySelector('[type="submit"]')
  const month = new Date((start.value || jst()).slice(0, 7) + '-01T00:00:00Z')
  function paint() {
    const first = start.value,
      last = end.value
    const year = month.getUTCFullYear(),
      m = month.getUTCMonth()
    const count = new Date(Date.UTC(year, m + 1, 0)).getUTCDate()
    form.querySelector('strong').textContent = year + '년 ' + (m + 1) + '월'
    submit.disabled = Boolean(first) !== Boolean(last) || first > last
    const hint = form.querySelector('[role=status]')
    hint.textContent = !first
      ? '출발일과 돌아오는 날을 순서대로 선택해 주세요.'
      : !last
        ? fullDay(first) + ' 출발 · 돌아오는 날을 선택해 주세요.'
        : first > last
          ? '귀국일은 출발일 이후여야 해요.'
          : fullDay(first) + ' ~ ' + fullDay(last)
    grid.replaceChildren()
    for (let n = 1; n <= count; n++) {
      const key = month.toISOString().slice(0, 8) + String(n).padStart(2, '0')
      const day = document.createElement('button')
      day.type = 'button'
      day.textContent = n
      day.dataset.day = key
      day.ariaLabel = fullDay(key)
      day.setAttribute(
        'aria-pressed',
        String(
          key === first ||
            key === last ||
            Boolean(first && key > first && key < last),
        ),
      )
      if (key === first || key === last) day.classList.add('edge')
      if (n === 1) day.style.gridColumnStart = month.getUTCDay() + 1
      grid.append(day)
    }
  }
  grid.onclick = (e) => {
    const key = e.target.dataset.day
    if (!key) return
    if (!start.value || end.value || key < start.value) {
      start.value = key
      end.value = ''
    } else end.value = key
    paint()
    grid
      .querySelector('[data-day="' + key + '"]')
      .focus({ preventScroll: true })
  }
  for (const field of [start, end]) {
    field.oninput = () => {
      if (field.value)
        month.setTime(Date.parse(field.value.slice(0, 7) + '-01T00:00:00Z'))
      paint()
    }
  }
  form.querySelectorAll('[data-offset]').forEach((button) => {
    button.onclick = () => {
      month.setUTCMonth(month.getUTCMonth() + Number(button.dataset.offset))
      paint()
    }
  })
  form.querySelector('.clear').onclick = () => {
    start.value = end.value = ''
    paint()
  }
  paint()
}

function prepareDialog(dialog, kind, clear) {
  const form = dialog.querySelector('form')
  form.classList.add('onboarding-form', kind)
  const close = dialog.querySelector('[data-do=close]')
  close.setAttribute('aria-label', '닫기')
  const footer = document.createElement('footer')
  if (clear)
    footer.innerHTML =
      '<button type="button" class="outline clear">' + clear + '</button>'
  const submit = form.querySelector('button.primary')
  submit.type = 'submit'
  footer.append(submit)
  form.append(footer)
  return form
}

function setupDrop(form, kind) {
  const file = form.querySelector('input[type=file]')
  const zone = file.parentElement
  zone.className = 'onboard-file'
  zone.insertAdjacentHTML(
    'beforebegin',
    '<small>' + kind + ' 사진 · PNG, JPG, WebP, 최대 12MB</small>',
  )
  zone.firstChild.remove()
  zone.insertAdjacentHTML(
    'afterbegin',
    '<span class=choose-file>사진 선택</span><span class=drop-hint>사진을 놓아 첨부</span>',
  )
  zone.ondragover = (e) => {
    e.preventDefault()
    zone.classList.add('over')
  }
  zone.ondragleave = () => zone.classList.remove('over')
  zone.ondrop = (e) => {
    e.preventDefault()
    zone.classList.remove('over')
    if (!e.dataTransfer.files.length) return
    file.files = e.dataTransfer.files
    file.dispatchEvent(new Event('change', { bubbles: true }))
  }
}

export function registerOnboarding({
  actions,
  state,
  modal,
  save,
  refresh,
  input,
  select,
  dialog,
}) {
  actions.period = (afterSave) => {
    modal(
      '여행 기간',
      '<small role="status"></small>' +
        '<div class="onboard-month"><button type="button" aria-label="이전 달" data-offset="-1">‹</button><strong aria-live="polite"></strong><button type="button" aria-label="다음 달" data-offset="1">›</button></div>' +
        '<div class="onboard-week">' +
        weekdays.map((w) => '<small>' + w + '</small>').join('') +
        '</div>' +
        '<div class="onboard-days"></div>' +
        '<div class="onboard-manual">' +
        input('출발일', 'start', 'date', state.start) +
        input('귀국일', 'end', 'date', state.end) +
        '</div>',
      ({ start, end }) => {
        const days = !start && !end ? [] : dates(start, end)
        if (state.events.some((event) => !days.includes(event.date)))
          throw Error('기간 밖의 일정을 먼저 변경해 주세요.')
        state.start = start
        state.end = end
        save()
        refresh()
        if (start && end && typeof afterSave === 'function') afterSave()
      },
      '확인',
    )
    rangeCalendar(prepareDialog(dialog, 'onboard-calendar', '날짜 지우기'))
  }
  actions.profile = () => {
    const p = state.profile
    modal(
      '여행자 정보',
      '<small>원하는 항목만 입력해 주세요.</small>' +
        input(
          '나이',
          'age',
          'number',
          p.age,
          'min="0" max="120" placeholder="예: 27"',
        ) +
        select(
          '연령대',
          'group',
          [
            '',
            '10대 미만',
            '10대',
            '20대',
            '30대',
            '40대',
            '50대',
            '60대',
            '70대 이상',
          ],
          p.group,
        ) +
        select(
          '성별',
          'gender',
          ['', '여성', '남성', '논바이너리', '기타'],
          p.gender,
        ) +
        '<details><summary>동행 · 취향 · 예산</summary>' +
        input('동행 · 취향 · 이동 조건', 'likes', 'text', p.likes) +
        input('식이 제한 · 알레르기', 'avoid', 'text', p.avoid) +
        input('하루 예산 (엔)', 'budget', 'number', p.budget, 'min="0"') +
        '</details>',
      (data) => {
        state.profile = data
        save()
      },
    )
    const form = prepareDialog(dialog, 'onboard-profile', '입력 지우기')
    for (const select of form.querySelectorAll('select')) {
      select.options[0].value = ''
      select.options[0].textContent = '선택 안 함'
    }
    form.querySelector('.clear').onclick = () => {
      form.querySelectorAll('input,select').forEach((el) => (el.value = ''))
    }
  }
  const photo = actions.photo
  actions.photo = async (kind) => {
    await photo(kind)
    if (kind === '번역') return
    dialog.querySelector('h2').textContent = '사진을 첨부하세요'
    setupDrop(prepareDialog(dialog, 'onboard-photo'), kind)
  }
}
