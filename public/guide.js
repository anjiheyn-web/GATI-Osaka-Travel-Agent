import { areas, nearby, places, distance } from './places.js'
import { jst, nextEvent } from './trip.js'
const phrases = [
  [
    /돼지고기/,
    '豚肉は入っていますか？\n부타니쿠와 하잇테이마스카? · 돼지고기가 들어가나요?',
  ],
  [
    /화장실/,
    'お手洗いはどこですか？\n오테아라이와 도코데스카? · 화장실이 어디인가요?',
  ],
  [
    /계산해|계산 부탁/,
    'お会計をお願いします。\n오카이케이오 오네가이시마스. · 계산 부탁드립니다.',
  ],
  [
    /한국어 메뉴/,
    '韓国語のメニューはありますか？\n칸코쿠고노 메뉴와 아리마스카? · 한국어 메뉴가 있나요?',
  ],
]
export function respond(question, state, point, source = '현재 기준점') {
  const q = question.trim(),
    now = jst(),
    next = nextEvent(state, now)
  const mins = next
    ? Math.floor(
        (Date.parse(next.date + 'T' + next.time + '+09:00') - Date.now()) /
          60000,
      )
    : Infinity
  if (/응급|긴급|사고|도난|분실|구급/.test(q))
    return {
      text: '위급하면 즉시 현지 긴급전화로 연락하세요. 경찰 110 · 구급 및 화재 119',
      action: 'help',
    }
  const topic = places.find((p) => q.includes(p.name))
  if (topic && q.includes('혼자 방문'))
    return {
      text:
        topic.name +
        ' · ' +
        topic.desc +
        ' 장소예요. 1인 이용 조건과 좌석은 Google 지도에서 매장에 확인해 주세요. 일본어로는 「一人でも大丈夫ですか？」라고 물어보세요.',
      items: [topic],
    }
  if (/입국|출입국/.test(q))
    return {
      text: '여권과 항공편, 일본 첫 숙소 정보를 준비해 주세요. 여행 정보에서 입국 절차와 Visit Japan Web을 확인할 수 있어요.',
      action: 'info',
    }
  if (/간사이공항에서 난바/.test(q))
    return {
      text: '간사이공항역에서 난카이 난바행 공항급행·특급 라피트를 비교해 보세요. 여행 정보의 난카이 전철 시간표에서 출발 시간을 확인하세요.',
      action: 'info',
    }
  if (/날씨|기온|강수/.test(q))
    return {
      text: '지도 기준점의 현재 기온과 강수 예보를 확인해 보세요.',
      action: 'weather',
    }
  if (/일정|코스|계획/.test(q) && !/추천.*근처/.test(q))
    return {
      text: next
        ? '다음 일정은 ' +
          next.date +
          ' ' +
          next.time +
          ' ' +
          next.name +
          '예요. 달력에서 빈 시간에 코스를 추가할 수 있어요.'
        : '여행 기간을 등록하고 원하는 날짜에서 하루 코스 제안을 선택해 주세요.',
      action: 'schedule',
    }
  const match = phrases.find(([pattern]) => pattern.test(q))
  if (match) return { text: match[1] }
  if (/가는 법|길찾기|가는법|어떻게 가|데려다|가고 싶/.test(q)) {
    const destination =
      places.find((p) => q.includes(p.name))?.name ||
      q
        .split(/가는 법|길찾기|가는법|어떻게 가|데려다|가고 싶/)[0]
        .trim()
        .replace(/(으로|까지|에|로)$/, '')
    return destination
      ? {
          text: destination + '까지 도보 또는 대중교통을 선택해 주세요.',
          destination,
        }
      : { text: '도착할 장소를 알려 주세요. 예) 오사카성 가는 법' }
  }
  const area = Object.keys(areas).find((a) => q.includes(a))
  const categories = {
    카페: /카페|커피|디저트|쉬고|피곤/,
    맛집: /배고|식당|점심|저녁|맛집|라멘|타코야키|먹|우동|식사/,
    쇼핑: /쇼핑|백화점|기념품/,
    관광: /관광|명소|야경/,
    즐길거리: /체험|즐길거리|놀거리/,
  }
  const cat = Object.keys(categories).find((c) => categories[c].test(q))
  const indoor = /비가|비 와|우천|실내/.test(q)
  if (
    !cat &&
    !area &&
    !indoor &&
    !/주변|추천|근처|갈까|어디|구경|뭐 하/.test(q)
  )
    return {
      text: '기본 가이드에서는 주변 장소, 길찾기, 일정과 간단한 일본어를 안내해요. 예) 난바 맛집 추천, 오사카성 가는 법, 다음 일정, 계산해 주세요.',
    }
  const base = areas[area] || point
  const words =
    (q + ' ' + (state.profile.likes || '')).match(
      /라멘|타코야키|우동|야경|산책|전망대|혼밥|디저트|패션|커피|간식|오코노미야키/g,
    ) || []
  const score = (p) =>
    p.km -
    words.filter((w) => (p.desc + p.name).includes(w)).length * 2 +
    (state.events.some((e) => e.name === p.name) ? 1 : 0)
  const items = nearby(base, cat || '전체', 5)
    .filter((p) => !indoor || !p.outdoor)
    .sort((a, b) => score(a) - score(b))
    .slice(0, 3)
  const limit =
    mins < 90
      ? '다음 일정 ' +
        next.name +
        '까지 약 ' +
        mins +
        '분 남았어요. 이동 시간을 먼저 확인하세요.\n'
      : ''
  return {
    items,
    text:
      limit +
      (area || source) +
      ' 주변 ' +
      (indoor ? '실내 위주 ' : '') +
      (cat || '장소') +
      (items.length
        ? ' 추천이에요. 거리 표시는 선택한 지도 기준점에서의 직선거리예요. 방문 전 영업시간을 확인하세요.'
        : ' 후보가 5km 안에 없어요. 다른 지역을 지정해 주세요.') +
      (cat === '맛집' && state.profile.avoid
        ? ' 식이 제한이 있어 주문 전 재료를 확인해 주세요.'
        : ''),
  }
}
