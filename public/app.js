import { dates, jst, addEvent, nextEvent } from './trip.js'
const $ = (s) => document.querySelector(s),
  dialog = $('dialog'),
  actions = {}
const state = JSON.parse(localStorage.getItem('gati') || 'null') || {
  events: [],
  saved: [],
  profile: {},
  messages: [],
}
function save() {
  localStorage.setItem('gati', JSON.stringify(state))
  summary()
}
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const icons = () => lucide.createIcons()
const btn = (action, label, value = '', cls = 'outline') =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  action +
  '" data-value="' +
  esc(value) +
  '">' +
  label +
  '</button>'
const input = (label, key, type = 'text', value = '', attrs = '') =>
  '<label>' +
  label +
  '<input name="' +
  key +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  attrs +
  '></label>'
const select = (label, key, opts, current) =>
  '<label>' +
  label +
  '<select name="' +
  key +
  '">' +
  opts
    .map(
      (x) =>
        '<option ' +
        (x === current ? 'selected' : '') +
        '>' +
        esc(x) +
        '</option>',
    )
    .join('') +
  '</select></label>'
const link = (label, url) =>
  '<a class="link" target="_blank" rel="noopener noreferrer" href="' +
  esc(url) +
  '">' +
  label +
  '</a>'
function modal(title, html, submit, label = '저장') {
  dialog.innerHTML =
    '<div class="heading"><h2>' +
    esc(title) +
    '</h2>' +
    btn('close', icon('x'), '', '') +
    '</div><form>' +
    html +
    '<div id="error" role="alert"></div>' +
    (submit ? '<button class="primary">' + label + '</button>' : '') +
    '</form>'
  dialog.querySelector('form').onsubmit = async (e) => {
    e.preventDefault()
    try {
      await submit?.(Object.fromEntries(new FormData(e.target)), e.target)
      if (dialog.contains(e.target)) closeModal()
    } catch (err) {
      $('#error').textContent = err.message
    }
  }
  icons()
  dialog.querySelector('[data-do=close]')?.setAttribute('aria-label', '닫기')
  dialog.showModal()
}
function clearModal() {
  dialog.replaceChildren()
  delete actions.analyze
  delete actions.draft
}
function closeModal() {
  // Native close is queued for a later frame. Drop the previous controls and
  // any image data immediately, including when a new dialog opens this frame.
  dialog.close()
  clearModal()
}
dialog.addEventListener('cancel', () => clearModal())
let timer
function toast(msg) {
  if (dialog.open) {
    $('#error').textContent = msg
    return
  }
  $('output').textContent = msg
  $('output').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('output').hidden = true), 4200)
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-do]')
  if (!b) return
  try {
    await actions[b.dataset.do](b.dataset.value, b)
  } catch (err) {
    console.error(err)
    toast(err.message)
  }
})
function summary() {
  $('#range').textContent = state.start
    ? state.start.replaceAll('-', '.') + ' – ' + state.end.replaceAll('-', '.')
    : '출발일과 돌아오는 날'
  $('#who').textContent =
    [
      state.profile.age && state.profile.age + '세',
      state.profile.group,
      state.profile.gender,
      state.profile.likes,
    ]
      .filter(Boolean)
      .join(' · ') || '나이 · 연령대 · 성별'
}
Object.assign(actions, {
  close: () => closeModal(),
  home: () => location.assign('/?view=home'),
  reset: () =>
    modal(
      '여행 데이터 삭제',
      '이 기기에 저장된 가티 일정과 대화, 설정을 모두 지울까요?',
      async () => {
        await photoStore(null, 'clear')
        localStorage.removeItem('gati')
        location.assign('/')
      },
      '모두 삭제',
    ),
  start: () => actions.browse(),
  browse: () => {
    closeModal()
    history.replaceState(null, '', '/?view=map')
    document.body.classList.add('explore')
    initMap()
    refresh()
    monitor()
  },
  menu: () => panelOpen(!$('aside').getClientRects().length),
  closeMenu: () => {
    panelOpen(false)
    $('[data-do=menu]').focus()
  },
  expand: () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : $('#workspace').requestFullscreen(),
})
function clock() {
  const now = jst(),
    day = new Date(now.slice(0, 10)).getUTCDay()
  $('#clock').innerHTML =
    '<small>' +
    Number(now.slice(5, 7)) +
    '. ' +
    Number(now.slice(8, 10)) +
    '. (' +
    '일월화수목금토'[day] +
    ')</small>' +
    now.slice(11)
}

import {
  places,
  areas,
  findPlace,
  nearby,
  routeUrl,
  searchUrl,
  distance,
} from './places.js'
let map,
  tiles,
  pin,
  circle,
  markers,
  watch,
  route,
  origin = areas.난바,
  originName = '기본 지도 위치 · 난바'
let tab = '추천',
  category = '전체',
  radius = 1,
  results = [],
  destination = '',
  mode = 'walking',
  auto = false
const compact = () => innerWidth <= 760
function panelOpen(show) {
  $('#workspace').classList.toggle('closed', !show && !compact())
  $('#workspace').classList.toggle('opened', show && compact())
}
let satelliteOn = false
function changeTiles(satellite = false) {
  satelliteOn = satellite
  if (tiles) tiles.remove()
  const url = satellite
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
  tiles = L.tileLayer(url, {
    maxZoom: 19,
    attribution: satellite
      ? 'Tiles © Esri, Maxar, Earthstar Geographics'
      : '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
}
import { installDividers } from './dividers.js'
function initMap() {
  if (map) return
  map = L.map('map', { zoomControl: false }).setView(origin, 19)
  changeTiles()
  installDividers($('#workspace'))
  circle = L.circle(origin, {
    radius: 50,
    color: '#111',
    stroke: false,
    fillOpacity: 0.14,
  }).addTo(map)
  pin = L.marker(origin, {
    title: '가이드 · 지도 기준점 · 반경 선택',
    alt: '가이드 · 지도 기준점 · 반경 선택',
    icon: L.icon({
      iconUrl: '/gati.svg',
      iconSize: [50, 50],
      iconAnchor: [25, 44],
    }),
  }).addTo(map)
  pin.bindPopup(
    '<label>지도 표시 반경<select aria-label="지도 표시 반경">' +
      [30, 50, 100, 300]
        .map(
          (n) =>
            '<option value="' +
            n +
            '" ' +
            (n === 50 ? 'selected' : '') +
            '>' +
            n +
            'm</option>',
        )
        .join('') +
      '</select></label>',
    { offset: [0, -44], autoPan: false },
  )
  pin.on('popupopen', ({ popup }) => {
    const picker = popup.getElement().querySelector('select')
    picker.value = circle.getRadius()
    picker.onchange = () => {
      circle.setRadius(Number(picker.value))
      map.setView(
        origin,
        Math.min(19, map.getBoundsZoom(circle.getBounds(), false, [36, 70])),
        { animate: false },
      )
    }
    picker.focus({ preventScroll: true })
  })
  markers = L.layerGroup().addTo(map)
  new ResizeObserver(() => map.invalidateSize()).observe($('.canvas'))
  map.on('click', () => {
    if (compact()) panelOpen(false)
  })
}
function setOrigin(point, label) {
  origin = point
  originName = label
  $('#origin').textContent = label
  circle.setLatLng(point)
  pin.setLatLng(point)
  map.panTo(point)
  if (auto && tab === '추천') recommend()
  else if (tab === '길찾기') {
    if (routeOrigin === 'auto') routePoint = origin
    refresh()
  } else {
    results = []
    markers.clearLayers()
    refresh()
  }
}
function stopGps() {
  if (watch != null) navigator.geolocation.clearWatch(watch)
  watch = null
}
function savedButton(name) {
  const saved = state.saved.includes(name)
  return (
    '<button type="button" aria-pressed="' +
    saved +
    '" class="bookmark" data-do="favorite" data-value="' +
    esc(name) +
    '">' +
    icon('bookmark') +
    '<span>' +
    (saved ? '저장됨' : '저장') +
    '</span></button>'
  )
}
function placeHeader(p) {
  return (
    '<div class="place-title"><div><b>' +
    esc(p.name) +
    '</b><small>' +
    esc(p.category) +
    '</small>' +
    link(esc(p.jp), searchUrl(p.name)) +
    '</div>' +
    savedButton(p.name) +
    '</div>'
  )
}
function visitDetails(p) {
  return (
    '<dl class="visit"><dt>📍 거리</dt><dd>직선 약 ' +
    Math.round(distance(origin, p.point) * 1000) +
    'm</dd><dt>💬 특징</dt><dd>' +
    esc(p.desc) +
    '</dd></dl>'
  )
}
function listing(p) {
  return (
    '<article class="listing">' +
    placeHeader(p) +
    visitDetails(p) +
    '<div class="place-options">' +
    btn('route', '길찾기', p.name, '') +
    btn('add', '일정에 추가', p.name, '') +
    btn('detail', '장소 보기', p.name, '') +
    btn('askPlace', '이 장소 더 묻기', p.name, '') +
    link('Google Maps에서 열기', searchUrl(p.name)) +
    '</div><details><summary>방문 정보 · 출처</summary><p>가티에 등록된 장소로 지도 위치는 근사치예요. 영업시간과 휴무일은 방문 전 확인해 주세요.</p>' +
    link('영업시간 · 리뷰 확인', searchUrl(p.name)) +
    '</details></article>'
  )
}
function card(p) {
  return (
    '<article><b>' +
    esc(p.name) +
    '</b><small>' +
    esc(p.jp) +
    ' · 직선 ' +
    Math.round(distance(origin, p.point) * 1000) +
    'm</small><p>' +
    p.desc +
    '</p>' +
    btn('detail', '상세', p.name) +
    btn('route', '길찾기', p.name) +
    btn('favorite', state.saved.includes(p.name) ? '저장됨' : '저장', p.name) +
    btn('add', '일정 추가', p.name) +
    '</article>'
  )
}
document.addEventListener(
  'wheel',
  (e) => {
    const bar = e.target.closest('.chips')
    if (!bar || !e.deltaY || bar.scrollWidth <= bar.clientWidth) return
    const before = bar.scrollLeft
    bar.scrollLeft += e.deltaY
    if (before !== bar.scrollLeft) e.preventDefault()
  },
  { passive: false },
)
function recommend(exclude = []) {
  results =
    category === '저장장소'
      ? state.saved.map(findPlace).filter(Boolean)
      : nearby(origin, category, radius, exclude).slice(0, 3)
  refresh()
  if (results.length)
    map.fitBounds([origin, ...results.map((p) => p.point)], {
      padding: [55, 85],
      maxZoom: 17,
    })
}
function showRecommendations() {
  let next = nextEvent(state)
  $('#panel').innerHTML =
    '<h2>추천 장소</h2><div class="chips">' +
    ['전체', '맛집', '카페', '쇼핑', '관광', '즐길거리', '저장장소']
      .map((x) => btn('category', x, x, x === category ? 'active' : ''))
      .join('') +
    '</div>' +
    btn('near', '주변 추천 받기', '', 'primary') +
    '<label class="auto"><input type="checkbox" id="auto" ' +
    (auto ? 'checked' : '') +
    '> 주변 추천 자동 갱신</label>' +
    (results.length && category !== '저장장소'
      ? btn('more', '다른 추천 받기')
      : '') +
    results.map(listing).join('') +
    (category === '저장장소'
      ? results.length
        ? ''
        : '<p>저장한 장소가 없어요.</p>'
      : (radius < 60 && (results.length || category !== '전체' || radius > 1)
          ? btn(
              'widen',
              radius === 1 ? '반경 2km로 넓히기' : '오사카 전역 보기',
            )
          : '') +
        (findPlace(next?.name) ? btn('nextArea', '다음 일정 주변 보기') : ''))
  $('#panel .chips .active')?.scrollIntoView({
    block: 'nearest',
    inline: 'nearest',
  })
  $('#auto').onchange = (e) => {
    auto = e.target.checked
    if (auto) recommend()
  }
  results.forEach((p) =>
    L.marker(p.point, {
      title: p.name,
      icon: L.divIcon({
        className: 'place-label',
        html: '<span>' + esc(p.name) + '</span>',
        iconSize: [120, 30],
        iconAnchor: [60, 15],
      }),
    })
      .addTo(markers)
      .on('click', () => actions.detail(p.name)),
  )
}
function refresh() {
  if (!map) return
  markers.clearLayers()
  if (route) route.remove()
  $('#panel').scrollTop = 0
  $('nav').innerHTML = ['추천', '길찾기', '일정']
    .map((x, i) =>
      btn(
        'tab',
        icon(['compass', 'move-up-right', 'calendar-days'][i]) + x,
        x,
        tab === x ? 'active' : 'outline',
      ),
    )
    .join('')
  $('nav').insertAdjacentHTML(
    'beforeend',
    '<button data-do="closeMenu" class="outline" aria-label="메뉴 닫기">' +
      icon('x') +
      '</button>',
  )
  if (tab === '추천') showRecommendations()
  if (tab === '길찾기') directions()
  if (tab === '일정') schedule()
  icons()
}
Object.assign(actions, {
  tab: (x) => {
    tab = x
    panelOpen(true)
    refresh()
  },
  layers: () => {
    modal(
      '지도 레이어',
      '<div class="segments" id="layers">' +
        btn('tiles', '기본 지도', '', satelliteOn ? '' : 'active') +
        btn('tiles', '위성 지도', 'sat', satelliteOn ? 'active' : '') +
        '</div>' +
        btn('close', '닫기'),
    )
    dialog
      .querySelectorAll('[data-do=tiles]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', b.classList.contains('active')),
      )
  },
  tiles: (x) => {
    changeTiles(!!x)
    actions.layers()
  },
  center: () => {
    stopGps()
    let p = map.getCenter()
    setOrigin([p.lat, p.lng], '지도의 현재 중심')
  },
  gps: () => {
    if (watch != null) {
      stopGps()
      setOrigin(areas.난바, '기본 지도 위치 · 난바')
      return
    }
    if (!navigator.geolocation) return toast('위치를 사용할 수 없어요.')
    watch = navigator.geolocation.watchPosition(
      ({ coords: c }) => {
        if (watch == null) return
        const point = [c.latitude, c.longitude]
        if (
          originName !== '내 위치 · 다시 눌러 끄기' ||
          distance(origin, point) > 0.04
        )
          setOrigin(point, '내 위치 · 다시 눌러 끄기')
      },
      () => {
        stopGps()
        toast('현재 위치를 확인할 수 없어요. 지도 중심을 사용해 주세요.')
      },
      { timeout: 12000, enableHighAccuracy: true },
    )
  },
  near: () => {
    if (category === '저장장소') category = '전체'
    radius = 1
    recommend()
    if (!results.length) {
      radius = 2
      recommend()
      toast('주변 등록 장소가 적어 반경을 넓혔어요.')
    }
  },
  category: (x) => {
    category = x
    recommend()
  },
  more: () => {
    const old = results
    recommend(old.map((p) => p.name))
    if (!results.length) {
      results = old
      refresh()
      toast('주변에 다른 후보가 없어요. 범위를 넓혀 보세요.')
    }
  },
  widen: () => {
    radius = radius === 1 ? 2 : 60
    recommend()
  },
  nextArea: () => {
    stopGps()
    const p = findPlace(nextEvent(state).name)
    setOrigin(p.point, p.name + ' 주변')
    recommend()
  },
  favorite: (name, b) => {
    if (state.saved.includes(name))
      state.saved = state.saved.filter((x) => x !== name)
    else state.saved.push(name)
    save()
    if (category === '저장장소' && tab === '추천') recommend()
    for (const item of document.querySelectorAll('[data-do=favorite]')) {
      if (item.dataset.value !== name) continue
      if (item.classList.contains('bookmark'))
        item.outerHTML = savedButton(name)
      else item.textContent = state.saved.includes(name) ? '저장됨' : '저장'
    }
    icons()
  },
  detail: (name) => {
    const p = findPlace(name)
    if (!$('#chat').hidden) chatUI.hide()
    if (compact()) panelOpen(false)
    map.setView(p.point, 18, { animate: false })
    const place = $('#place')
    place.hidden = false
    place.dataset.name = name
    if (!compact() && map.getSize().x > 620)
      map.panBy([-place.offsetWidth / 2, 0], { animate: false })
    place.innerHTML =
      '<div class="detail-bar"><button class="outline" data-do="backPlace" aria-label="장소 닫기">' +
      icon('chevron-left') +
      '</button>' +
      btn('sharePlace', icon('share'), name) +
      '<img src="/gati.svg" alt=""></div>' +
      placeHeader(p) +
      visitDetails(p) +
      '<p>지도 위치는 근사치예요. 방문 전 영업시간과 입구를 확인해 주세요.</p>' +
      modePicker('placeMode', mode) +
      '<div class="stack">' +
      btn('beginRoute', '경로 안내 시작', name, 'primary') +
      btn('add', '일정에 추가', name) +
      link('Google 지도에서 보기', searchUrl(name)) +
      btn('askPlace', '이 장소 더 묻기', name) +
      '</div>'
    place
      .querySelector('[data-do=sharePlace]')
      .setAttribute('aria-label', '장소 링크 복사')
    place.querySelector('[data-do=backPlace]').focus({ preventScroll: true })
    icons()
  },
  placeMode: (value, b) => {
    b.parentElement
      .querySelectorAll('button')
      .forEach((el) => el.classList.toggle('active', el === b))
  },
  sharePlace: async (name) => {
    try {
      await navigator.clipboard.writeText(searchUrl(name))
      toast('장소 링크를 복사했어요.')
    } catch {
      toast('링크 복사가 지원되지 않아요. Google 지도에서 공유해 주세요.')
    }
  },
  backPlace: () => {
    $('#place').hidden = true
    if (compact() && tab === '추천') panelOpen(true)
  },
  beginRoute: (name) => {
    mode = $('#place .segments .active').dataset.value
    actions.route(name)
  },
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open && !$('#place').hidden)
    actions.backPlace()
})
document.addEventListener(
  'click',
  (e) => {
    const action = e.target.closest('[data-do]')?.dataset.do
    if (
      [
        'tab',
        'route',
        'menu',
        'askPlace',
        'chat',
        'schedule',
        'closeMenu',
      ].includes(action)
    )
      $('#place').hidden = true
  },
  true,
)
let routeOrigin = 'auto',
  routePoint,
  routeDraft = '',
  candidates = []
const normalizeName = (text) =>
  text.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
function searchDestinations(text) {
  const q = normalizeName(text)
  if (!q) return toast('장소 이름이나 주소를 입력해 주세요.')
  const names = (p) => [p.name, p.jp].map(normalizeName)
  const match = places.find((p) => names(p).includes(q))
  if (match) return actions.route(match.name)
  candidates = places.filter((p) => names(p).some((n) => n.includes(q)))
  if (!candidates.length) return actions.route(text)
  destination = ''
  refresh()
}
function routeChoices() {
  if (!candidates.length) return ''
  return (
    '<section id="route-choices"><p>목적지를 선택해 주세요.</p>' +
    candidates
      .map((p) =>
        btn(
          'route',
          '<b>' +
            esc(p.name) +
            '</b><small>' +
            esc(p.jp) +
            ' · ' +
            p.category +
            '</small>',
          p.name,
        ),
      )
      .join('') +
    link('Google 지도에서 더 찾기', searchUrl(routeDraft)) +
    '</section>'
  )
}
function getDeparture() {
  if (routeOrigin === 'center') {
    const { lat, lng } = map.getCenter()
    return [lat, lng]
  }
  return origin
}
function modePicker(action, value) {
  return (
    '<div class="segments" role="group" aria-label="이동 수단">' +
    btn(action, '도보', 'walking', value === 'walking' ? 'active' : '') +
    btn(action, '대중교통', 'transit', value === 'transit' ? 'active' : '') +
    '</div>'
  )
}
function directions() {
  const p = findPlace(destination)
  $('#panel').innerHTML =
    '<h2>길찾기</h2><form id="route" class="stack"><label>출발지<select name="departure" aria-label="출발지"><option value="auto">내 위치 · 미확인 시 지도 중심</option><option value="center">지도의 현재 중심</option></select></label>' +
    input(
      '목적지',
      'dest',
      'text',
      routeDraft,
      'required list="names" placeholder="장소 이름 또는 주소"',
    ) +
    '<datalist id="names">' +
    places.map((x) => '<option>' + x.name + '</option>').join('') +
    '</datalist>' +
    modePicker('mode', mode) +
    '<button class="primary">목적지 찾기</button></form>' +
    routeChoices() +
    (destination
      ? '<article><b>' +
        esc(destination) +
        '</b><div class="stack">' +
        (mode === 'walking' && p
          ? btn('walk', '도보 경로 보기') +
            '<small>출발지와 도착 좌표를 경로 서비스에 전송합니다.</small>'
          : '') +
        link(
          'Google Maps에서 길찾기',
          routeUrl(routePoint, '大阪 ' + (p?.jp || destination), mode),
        ) +
        '<small>시간과 요금, 실제 운행 정보는 Google 지도에서 확인하세요.</small><div id="steps"></div></div></article>'
      : '')
  const form = $('#route')
  form.elements.dest.oninput = (e) => {
    routeDraft = e.target.value
    if (!destination && !candidates.length) return
    destination = ''
    candidates = []
    $('#route-choices')?.remove()
    $('#panel article')?.remove()
    route?.remove()
    markers.clearLayers()
  }
  form.elements.departure.value = routeOrigin
  form.elements.departure.onchange = (e) => {
    routeOrigin = e.target.value
    routePoint = getDeparture()
    if (destination) refresh()
  }
  $('#route').onsubmit = (e) => {
    e.preventDefault()
    searchDestinations(e.target.elements.dest.value.trim())
  }
  if (p) {
    L.marker(p.point).addTo(markers)
    map.fitBounds([routePoint, p.point], { padding: [45, 70], maxZoom: 17 })
  }
}
Object.assign(actions, {
  route: (name) => {
    closeModal()
    if (!$('#chat').hidden) chatUI.hide()
    $('#place').hidden = true
    routePoint = getDeparture()
    candidates = []
    destination = routeDraft = name
    actions.tab('길찾기')
  },
  mode: (x) => {
    mode = x
    refresh()
  },
  walk: async (_, b) => {
    const p = findPlace(destination)
    b.disabled = true
    b.textContent = '경로 찾는 중…'
    try {
      const coords = [routePoint, p.point]
        .map((x) => [x[1], x[0]].join(','))
        .join(';')
      const data = await fetch(
        'https://routing.openstreetmap.de/routed-foot/route/v1/driving/' +
          coords +
          '?overview=full&geometries=geojson&steps=true',
        { signal: AbortSignal.timeout(9000) },
      ).then((r) => r.json())
      if (!b.isConnected) return
      const r = data.routes[0]
      route?.remove()
      route = L.geoJSON(r.geometry, {
        style: { color: '#2158c8', weight: 5 },
      }).addTo(map)
      map.fitBounds(route.getBounds(), { padding: [48, 80] })
      const turns = {
        left: '좌회전',
        right: '우회전',
        straight: '직진',
        'slight left': '왼쪽으로',
        'slight right': '오른쪽으로',
        'sharp left': '왼쪽으로 크게',
        'sharp right': '오른쪽으로 크게',
        uturn: '유턴',
      }
      $('#steps').innerHTML =
        '<b>도보 약 ' +
        Math.ceil(r.duration / 60) +
        '분 · ' +
        Math.round(r.distance) +
        'm</b><small>OSRM · OpenStreetMap 기준 예상</small>' +
        r.legs[0].steps
          .map(
            (s) =>
              '<p>' +
              esc(
                turns[s.maneuver.modifier] ||
                  { depart: '출발', arrive: '도착' }[s.maneuver.type] ||
                  '이동',
              ) +
              ' ' +
              esc(s.name) +
              ' · ' +
              Math.round(s.distance) +
              'm</p>',
          )
          .join('') +
        btn('end', '안내 종료')
    } catch {
      toast('경로 조회 실패 · Google 지도에서 확인해 주세요.')
    } finally {
      b.disabled = false
      b.textContent = '도보 경로 다시 찾기'
    }
  },
  end: () => {
    destination = routeDraft = ''
    refresh()
  },
})
let selected = ''
import { renderCalendar } from './calendar.js'
function schedule() {
  selected = renderCalendar({
    panel: $('#panel'),
    state,
    selected,
    actions,
    btn,
    esc,
  })
}
function eventForm(e) {
  if (!state.start) return actions.period(() => eventForm(e))
  const p = findPlace(e.name)
  modal(
    e.id ? '일정 수정' : '일정 추가',
    select(
      '일정 종류',
      'type',
      ['방문', '항공편', '숙소', '식사', '쇼핑', '교통', '휴식'],
      e.type,
    ) +
      input(
        '장소 또는 항공편',
        'name',
        'text',
        e.name,
        'required maxlength="120"',
      ) +
      input(
        '방문 날짜',
        'date',
        'date',
        e.date || selected || state.start,
        'required min="' + state.start + '" max="' + state.end + '"',
      ) +
      '<div class="pair">' +
      input('시작 시간', 'time', 'time', e.time) +
      input('종료 시간', 'until', 'time', e.until) +
      '</div>' +
      '<div id="arrival"></div>' +
      input('주소 · 터미널', 'address', 'text', e.address) +
      select(
        '장소 유형',
        'setting',
        ['자동 판단', '실내', '야외'],
        e.setting || (p?.outdoor ? '야외' : '자동 판단'),
      ) +
      '<label><input name="reserved" type="checkbox" ' +
      (e.reserved ? 'checked' : '') +
      '> 예약 확정</label>',
    (d) => {
      const draft = {
        ...state,
        events: state.events.filter((x) => x.id !== e.id),
      }
      const { finishDay, finishTime, ...start } = d
      addEvent(draft, start)
      if (finishDay || finishTime) {
        if (
          !finishDay ||
          finishDay < start.date ||
          (finishDay === start.date && finishTime && finishTime <= start.time)
        )
          throw Error('도착 또는 체크아웃 일시를 확인해 주세요.')
        addEvent(draft, {
          ...start,
          date: finishDay,
          time: finishTime,
          until: '',
          name: start.name + (d.type === '숙소' ? ' 체크아웃' : ' 도착'),
          address: d.type === '숙소' ? start.address : '',
        })
      }
      state.events = draft.events
      selected = d.date
      save()
      actions.schedule()
    },
    '일정 저장',
  )
  const kind = dialog.querySelector('[name=type]')
  kind.onchange = () => {
    const paired = !e.id && ['항공편', '숙소'].includes(kind.value)
    const title = kind.value === '숙소' ? '체크아웃' : '도착'
    const until = dialog.querySelector('[name=until]')
    until.disabled = paired
    until.parentElement.hidden = paired
    $('#arrival').innerHTML = paired
      ? '<div class="pair">' +
        input(
          title + ' 날짜',
          'finishDay',
          'date',
          '',
          'min="' + state.start + '" max="' + state.end + '"',
        ) +
        input(title + ' 시간', 'finishTime', 'time') +
        '</div><small>입력하면 별도 일정으로 저장되며 각각 수정할 수 있어요.</small>'
      : ''
  }
  kind.onchange()
}
const courses = [
  ['도톤보리 글리코상', '미즈노', '아라비야 커피', '난바 파크스'],
  [
    '우메다 스카이 빌딩',
    '키지 본점',
    '블루보틀 우메다 차야마치',
    '한큐백화점 우메다 본점',
  ],
  ['쓰텐카쿠', '쿠시카츠 다루마 신세카이 본점', '아베노 하루카스', '덴덴타운'],
]
Object.assign(actions, {
  schedule: () => {
    $('#place').hidden = true
    actions.browse()
    if (!$('#chat').hidden) chatUI.hide()
    actions.tab('일정')
  },
  day: (d) => {
    selected = d
    refresh()
  },
  add: (name) => eventForm({ name }),
  edit: (id) => eventForm(state.events.find((x) => x.id === id)),
  remove: (id) =>
    modal(
      '일정 삭제',
      '선택한 일정을 삭제할까요?',
      () => {
        state.events = state.events.filter((x) => x.id !== id)
        save()
        refresh()
      },
      '삭제 확인',
    ),
  plan: () => {
    const draft = { ...state, events: [...state.events] }
    const course =
      courses[dates(state.start, state.end).indexOf(selected) % courses.length]
    const proposed = []
    course.forEach((name, i) => {
      const time = ['10:00', '12:00', '15:00', '17:00'][i]
      if (state.events.some((e) => e.date === selected && e.name === name))
        return
      try {
        addEvent(draft, {
          date: selected,
          time,
          until: Number(time.slice(0, 2)) + 1 + ':00',
          name,
          type: findPlace(name).category,
        })
        proposed.push(name)
      } catch {
        /* Occupied slot */
      }
    })
    modal(
      '하루 코스 제안',
      '<small>' +
        selected +
        ' · 영업시간과 이동 여유를 확인해 주세요.</small>' +
        draft.events
          .filter((e) => e.date === selected)
          .map(
            (e) =>
              '<div>' +
              esc(e.time || '미정') +
              ' · ' +
              esc(e.name) +
              (proposed.includes(e.name) ? '' : ' (기존)') +
              '</div>',
          )
          .join('') +
        (proposed.length ? '' : '추가할 빈 시간이 없어요.'),
      proposed.length
        ? () => {
            state.events = draft.events
            save()
            refresh()
          }
        : null,
      '제안 일정 추가',
    )
  },
  review: () => {
    let r = state.review || {}
    modal(
      '여행 후기',
      select('만족도', 'score', ['5점', '4점', '3점', '2점', '1점'], r.score) +
        input('기억에 남는 장소', 'best', 'text', r.best) +
        input('불편했던 점', 'note', 'text', r.note) +
        '<label><input type="checkbox" required> 후기를 이 기기에 저장하고 다음 추천에 활용하는 데 동의해요.</label>',
      (d) => {
        state.review = d
        save()
      },
      '후기 저장',
    )
  },
})
import { respond } from './guide.js'
let aiEnabled = false,
  busy = false
fetch('/api/config')
  .then((r) => r.json())
  .then((config) => {
    aiEnabled = config.ai
  })
  .catch(() => {})
const api = async (body) => {
  const r = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw Error('AI 연결 실패 · 서버 설정을 확인해 주세요.')
  return (await r.json()).answer
}
function messageHtml(m) {
  return (
    '<div class="bubble ' +
    (m.mine ? 'mine' : '') +
    '">' +
    esc(m.text) +
    (m.names || []).map(findPlace).filter(Boolean).map(card).join('') +
    (m.destination ? btn('route', '길찾기', m.destination) : '') +
    (m.action
      ? btn(
          m.action,
          {
            weather: '날씨 확인',
            help: '긴급 도움',
            schedule: '내 일정',
            info: '여행 정보 보기',
          }[m.action],
        )
      : '') +
    '</div>'
  )
}
import { chatPanel } from './chat.js'
const chatUI = chatPanel({
  actions,
  icon,
  btn,
  esc,
  toast,
  ask,
  state,
  messageHtml,
  options: () => ({ busy, modal, ai: aiEnabled && state.useAI }),
})
const renderChat = chatUI.render
function reply(m) {
  state.messages.push(m)
  state.messages = state.messages.slice(-40)
  save()
  renderChat()
  if (state.voice && window.speechSynthesis) {
    const utterance = new SpeechSynthesisUtterance(m.text)
    utterance.lang = 'ko-KR'
    speechSynthesis.speak(utterance)
  }
}
async function ask(q) {
  if (!q.trim() || busy) return
  chatUI.reset()
  if ($('#chat').hidden) actions.chat()
  const answer = respond(q, state, origin, originName)
  busy = true
  state.messages.push({ mine: true, text: q })
  renderChat()
  let text = answer.text
  try {
    if (aiEnabled && state.useAI && !answer.action && !answer.destination) {
      const context = {
        time: jst(),
        region: originName,
        profile: state.profile,
        next: nextEvent(state),
        dates: [state.start, state.end],
        review: state.review,
        history: state.messages
          .slice(-7, -1)
          .map((m) => [m.mine ? 'user' : 'guide', m.text]),
        candidates: answer.items?.map(({ name, desc, km }) => ({
          name,
          desc,
          km,
        })),
      }
      text = await api({ question: q, context })
    }
  } catch {
    text = 'AI 연결이 어려워 기본 모드로 안내해요.\n' + answer.text
  } finally {
    busy = false
  }
  reply({
    text,
    action: answer.action,
    destination: answer.destination,
    names: answer.items?.map((p) => p.name),
  })
}
$('#ask').onsubmit = (e) => {
  e.preventDefault()
  if (!busy) {
    ask(e.target.elements.question.value)
    e.target.reset()
  }
}
Object.assign(actions, {
  chat: (name) => {
    $('#place').hidden = true
    if (compact()) panelOpen(false)
    chatUI.open()
    const venue = findPlace(name)
    if (venue && innerWidth > 1000) {
      map.invalidateSize({animate:false})
      map.panTo(venue.point, {animate:false})
    }
  },
  voice: () => {
    closeModal()
    state.voice = !state.voice
    if (!state.voice) window.speechSynthesis?.cancel()
    save()
    renderChat()
    toast(state.voice ? '음성 켬' : '음성 끔')
  },
  clear: () =>
    modal(
      '대화 삭제',
      '저장한 대화 기록을 모두 지울까요?',
      () => {
        chatUI.reset()
        state.messages = []
        save()
        renderChat()
      },
      '삭제 확인',
    ),
  ai: () =>
    modal(
      'AI 설정',
      aiEnabled
        ? '<label><input type="checkbox" name="enabled" ' +
            (state.useAI ? 'checked' : '') +
            '> OpenAI 대화 사용</label><p>질문, 최근 대화, 여행자 설정, 후기, 다음 일정과 장소 후보가 OpenAI로 전송돼요. 정확한 GPS 좌표는 보내지 않아요.</p>'
        : '서버에 OPENAI_API_KEY가 없어 기본 가이드로 동작해요. 주변 추천, 길찾기, 일정과 간단한 일본어를 이용하세요.',
      aiEnabled
        ? (d) => {
            state.useAI = !!d.enabled
            save()
            renderChat()
          }
        : null,
    ),
})
import { photoStore, normalize } from './photos.js'
async function photoSummary() {
  for (const kind of ['항공권', '숙소']) {
    const small = $('[data-value="' + kind + '"] small')
    small.textContent = (await photoStore(kind)) ? '사진 첨부됨' : '사진 첨부'
  }
}
photoSummary().catch(() =>
  toast('이 브라우저에서는 사진 저장을 사용할 수 없어요.'),
)
actions.photo = async (kind) => {
  const temporary = kind === '번역'
  let image = temporary ? '' : await photoStore(kind)
  let reading
  modal(
    kind + ' 사진',
    input(
      '사진 선택',
      'photo',
      'file',
      '',
      'accept="image/png,image/jpeg,image/webp"',
    ) +
      '<img id="preview" style="width:100%;max-height:240px;object-fit:contain" ' +
      (image ? 'src="' + image + '"' : 'hidden') +
      '><small>' +
      (temporary
        ? '대화 첨부는 기기에 저장하지 않아요.'
        : '사진은 이 브라우저에만 저장해요.') +
      ' 민감한 정보는 미리 가려 주세요.</small>' +
      (aiEnabled
        ? btn('analyze', 'OpenAI에 사진 전송 및 분석')
        : '<small>AI 분석은 서버에 OpenAI 키를 설정하면 사용할 수 있어요.</small>') +
      '<div id="analysis" style="white-space:pre-wrap"></div>' +
      (image ? btn('deletePhoto', '사진 삭제', kind) : '') +
      (temporary ? '' : btn('manual', '직접 일정 입력', kind)),
    temporary
      ? null
      : async () => {
          if (reading) await reading
          if (!image) throw Error('사진을 먼저 선택해 주세요.')
          await photoStore(kind, 'put', image)
          await photoSummary()
        },
    '첨부 완료',
  )
  const preview = $('#preview'),
    analysis = $('#analysis')
  dialog.querySelector('input').onchange = (e) => {
    const submitButton = dialog.querySelector('.primary')
    if (submitButton) submitButton.disabled = true
    image = ''
    preview.hidden = true
    analysis.textContent = ''
    reading = normalize(e.target.files[0])
      .then((data) => {
        image = data
        preview.src = data
        preview.hidden = false
      })
      .catch((err) => toast(err.message))
      .finally(() => {
        if (submitButton) submitButton.disabled = false
      })
  }
  actions.analyze = async (_, b) => {
    await reading
    if (!image) return toast('사진을 선택해 주세요.')
    b.disabled = true
    analysis.textContent = '분석 중…'
    try {
      const answer = await api({
        question: temporary
          ? '사진 속 일본어를 한국어로 번역해 주세요.'
          : kind +
            '의 정보와 주의사항을 요약하고 첫 일정 후보를 마지막 줄에 JSON 한 줄로 작성하세요. {"name":"","date":"YYYY-MM-DD","time":"HH:mm","address":""}. 미확인 값은 빈 문자열.',
        image,
      })
      const line = answer.split('\n').find((s) => s.trim().startsWith('{'))
      analysis.textContent = answer.replace(line || '', '').trim()
      if (!temporary && line && analysis.isConnected) {
        let d
        try {
          d = JSON.parse(line)
        } catch {
          analysis.textContent = answer
          return
        }
        actions.draft = () =>
          eventForm({
            type: kind === '숙소' ? '숙소' : '항공편',
            name: d.name,
            date: d.date,
            time: d.time,
            address: d.address,
          })
        analysis.insertAdjacentHTML(
          'beforeend',
          '<br>' + btn('draft', '일정 초안 확인'),
        )
      }
    } catch (e) {
      analysis.textContent = e.message
    } finally {
      b.disabled = false
    }
  }
}
actions.deletePhoto = async (kind) => {
  await photoStore(kind, 'delete')
  await photoSummary()
  closeModal()
}
actions.manual = (kind) =>
  eventForm({ type: kind === '숙소' ? '숙소' : '항공편' })
import { forecast, due } from './weather.js'
function showHistory() {
  const history = $('#history')
  if (history)
    history.innerHTML =
      state.alertHistory
        ?.map(
          (x) =>
            '<article><small>' +
            esc(x.at.replace('T', ' ')) +
            '</small>' +
            esc(x.text) +
            '</article>',
        )
        .join('') || '<small>아직 여행 알림이 없어요.</small>'
}
function notifyUser(text) {
  state.alertHistory = [
    { text, at: jst() },
    ...(state.alertHistory || []),
  ].slice(0, 20)
  state.messages.push({ text })
  state.messages = state.messages.slice(-40)
  save()
  if (!$('#chat').hidden) renderChat()
  if (!dialog.open) toast(text)
  if (state.notify && window.Notification?.permission === 'granted') {
    try {
      new Notification('가티 · 여행 알림', { body: text, icon: '/gati.svg' })
    } catch {
      /* Chat remains available */
    }
  }
}
let lastWeatherCheck = 0
async function monitor() {
  if (!map) return
  const now = jst()
  if (state.reminders) {
    for (const e of state.events.filter(
      (e) => e.time && !e.notified && due(e, now),
    )) {
      e.notified = true
      notifyUser(
        (e.reserved ? '예약 ' : '') +
          e.time +
          ' ' +
          e.name +
          ' 일정까지 30분 이내예요. 이동 시간을 확인하세요.',
      )
    }
  }
  if (state.rain && Date.now() - lastWeatherCheck > 900000) {
    lastWeatherCheck = Date.now()
    try {
      const w = await forecast(origin)
      if (
        state.rain &&
        w.rain &&
        Date.now() - (state.lastRain || 0) > 3600000
      ) {
        state.lastRain = Date.now()
        notifyUser(
          originName +
            ' 근처 30분 이내 강수 예상 · 야외 일정과 우산을 확인하세요.',
        )
      }
    } catch {
      toast('날씨 알림 조회 실패 · 시계에서 다시 확인해 주세요.')
    }
  }
}
Object.assign(actions, {
  testAlert: (kind) => {
    notifyUser(
      kind === 'rain'
        ? '날씨 테스트 알림 · 비 예보가 있을 때 이렇게 알려드려요. 실제 예보가 아니에요.'
        : '채팅 테스트 알림 · 여행 알림을 받을 수 있어요.',
    )
    showHistory()
  },
  alerts: () => {
    modal(
      '여행 알림',
      '<details class="alert-settings"><summary>알림 설정</summary><small>지도 화면을 열어 둔 동안 채팅에 안내해요. 백그라운드에서는 지연될 수 있어요.</small>' +
        [
          ['reminders', '일정 · 예약 30분 전'],
          ['rain', '지도 기준점 주변 30분 강수 예보'],
          ['notify', '브라우저 알림도 받기'],
        ]
          .map(
            ([key, title]) =>
              '<label><input type="checkbox" name="' +
              key +
              '" ' +
              (state[key] ? 'checked' : '') +
              '> ' +
              title +
              '</label>',
          )
          .join('') +
        '<small>강수 알림은 반올림한 좌표를 15분마다 Open-Meteo에 전송합니다.</small></details><div class="alert-tests">' +
        btn('testAlert', '채팅 알림 테스트') +
        btn('testAlert', '날씨 알림 테스트', 'rain') +
        '</div><div id="history" aria-live="polite"></div>',
      async (d) => {
        if (
          d.notify &&
          (!window.Notification ||
            (await Notification.requestPermission()) !== 'granted')
        )
          throw Error(
            '브라우저 알림 권한이 없어요. 체크를 해제하고 저장해 주세요.',
          )
        state.reminders = !!d.reminders
        state.rain = !!d.rain
        state.notify = !!d.notify
        save()
        lastWeatherCheck = 0
        monitor()
      },
    )
    $('.alert-settings').append(dialog.querySelector('button.primary'))
    showHistory()
  },
  weather: async () => {
    modal(
      '현재 날씨',
      '<div id="forecast">' +
        esc(originName) +
        ' · 날씨 불러오는 중…</div>' +
        link('날씨 데이터 · Open-Meteo', 'https://open-meteo.com/'),
    )
    const target = $('#forecast')
    try {
      const w = await forecast(origin)
      target.innerHTML =
        '<small>' +
        esc(originName) +
        ' · ' +
        esc(w.time) +
        ' JST</small><h2>' +
        esc(w.temp) +
        '°C</h2><p>강수량 ' +
        esc(w.current) +
        'mm · 풍속 ' +
        esc(w.wind) +
        'km/h</p><p>' +
        (w.rain
          ? '30분 내 강수 예상 · 우산을 챙기세요.'
          : '30분 내 강수 예보가 없어요.') +
        '</p>' +
        btn('indoor', '실내 장소 추천')
    } catch {
      target.innerHTML =
        '날씨를 조회할 수 없어요. ' + btn('weather', '다시 시도')
    }
  },
  indoor: () => {
    closeModal()
    actions.browse()
    ask('실내 장소 추천')
  },
})
setInterval(monitor, 60000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) monitor()
})
import { registerOnboarding } from './onboarding.js'
registerOnboarding({
  actions,
  state,
  modal,
  save,
  refresh,
  input,
  select,
  btn,
  dialog,
})
import { registerInfo } from './info.js'
registerInfo({
  actions,
  modal,
  dialog,
  btn,
  esc,
  state,
  getOrigin: () => ({ point: origin, name: originName }),
})
summary()
clock()
setInterval(clock, 10000)
icons()
if (location.search.includes('view=map')) actions.browse()
