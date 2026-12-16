const disaster =
  'https://www.city.osaka.lg.jp/keizaisenryaku/page/0000457750.html'
const customs = 'https://www.customs.go.jp/english/summary/passenger.htm'

const preparation = [
  [
    '✈️ 1. 한국 출국',
    '전자 항공권에서 출발 공항과 터미널을 확인하세요. 수하물 접수 마감 시간은 탑승 항공사의 안내를 따르세요.',
    '인천공항 출국 절차',
    'https://iasc.airport.kr/ap_ko/886/subview.do',
  ],
  [
    '🛂 2. 일본 입국',
    '입국 심사와 세관 신고에 사용할 여행 정보를 미리 등록할 수 있어요. 항공편과 첫 숙소 정보를 준비하세요.',
    'Visit Japan Web',
    'https://services.digital.go.jp/ko/visit-japan-web',
  ],
  [
    '🧾 3. 일본 출국과 면세 환급',
    '구매한 매장의 환급 안내를 확인하고 출국 전 여권, 구매 물품과 영수증을 챙기세요.',
    '일본 관광청 면세 안내',
    'https://www.mlit.go.jp/kankocho/tax-free/index.html',
  ],
  [
    '🇰🇷 4. 한국 귀국',
    '구매한 물품의 신고 대상 여부와 면세 범위를 관세청에서 확인하세요.',
    '한국 관세청 여행자 통관',
    'https://www.customs.go.kr/kcs/cm/cntnts/cntntsView.do?cntntsId=829&mi=2837',
  ],
  [
    '🧳 기내 반입 제한 물품',
    '기내에 가져갈 짐과 부치는 짐을 구분하고 공항과 항공사의 제한 물품 안내를 확인하세요.',
    '인천공항 제한 물품 검색',
    'https://www.airport.kr/ap_ko/905/subview.do',
  ],
]

const faq = [
  [
    '🧳 일본 세관과 반입 물품',
    '신고 절차와 반입이 제한되는 물품은 일본 세관에서 확인하세요.',
    '일본 세관 여행자 안내',
    customs,
  ],
  [
    '💴 현금 인출과 카드 결제',
    '해외 카드 사용 가능 여부는 카드사에서, 현금 인출 수수료는 ATM 화면에서 확인하세요.',
    '일본정부관광국 환전 안내',
    'https://www.japan.travel/en/plan/currency/',
  ],
  [
    '🚭 오사카의 흡연 구역',
    '가까운 지정 장소는 오사카시의 지도에서 찾을 수 있어요.',
    '오사카시 흡연 장소 지도',
    'https://www.city.osaka.lg.jp/kankyo/page/0000607135.html',
  ],
  [
    '🚉 역에서 출구와 환승 묻기',
    '가장 가까운 출구가 어디예요? 一番近い出口はどこですか？\n어디서 갈아타나요? どこで乗り換えますか？',
  ],
  [
    '🚆 간사이공항에서 난바로',
    '난카이 전철의 공항 급행과 특급 라피트를 비교해 보세요. 출발 방향과 평일·주말 시간표를 구분해 확인하세요.',
    '난카이 전철 시간표',
    'https://www.nankai.co.jp/en_railway/access-timetable',
  ],
  [
    '🚇 대중교통 이용 예절',
    '승강장에서는 줄을 서고 내리는 승객에게 길을 양보해 주세요. 열차 안에서는 휴대전화를 진동으로 설정해 주세요.',
  ],
  [
    '🛟 오사카의 재난과 대피 안내',
    '오사카시의 재난 정보에서 언어를 선택해 지역별 안내를 확인하세요.',
    '오사카시 다국어 재난 정보',
    disaster,
  ],
]

const official = [
  [
    '🏥 일본정부관광국 의료기관 검색',
    'https://www.jnto.go.jp/emergency/kor/mi_guide.html',
  ],
  [
    '🛟 일본 국토지리원 지정 대피소 자료',
    'https://www.gsi.go.jp/bousaichiri/hinanbasho.html',
  ],
  ['📢 오사카시 다국어 재난 정보', disaster],
  [
    '☎️ 일본정부관광국 긴급 연락처',
    'https://www.japan.travel/en/plan/hotline/',
  ],
]

export function registerInfo({
  actions,
  modal,
  dialog,
  btn,
  esc,
  state,
  getOrigin,
}) {
  const external = (label, url) =>
    '<a target="_blank" rel="noopener noreferrer" href="' +
    esc(url) +
    '">' +
    esc(label) +
    '</a>'

  function topics(title, rows) {
    return (
      '<section><h3>' +
      title +
      '</h3>' +
      rows
        .map(
          ([label, text, source, url]) =>
            '<details><summary>' +
            label +
            '</summary><p>' +
            esc(text) +
            '</p>' +
            (url ? external(source, url) : '') +
            '</details>',
        )
        .join('') +
      '</section>'
    )
  }

  function open(title, content) {
    modal(title, '<div class="info-guide">' + content + '</div>')
    const close = dialog.querySelector('[data-do="close"]')
    close.textContent = '닫기'
    close.classList.add('outline')
    dialog.scrollTop = 0
  }

  actions.info = () => {
    const period = state.start
      ? state.start + ' ~ ' + state.end
      : '출발일과 돌아오는 날'
    const profile = document.querySelector('#who').textContent
    open(
      '🧭 오사카 여행 정보',
      '<section><h3>🎫 항공권·숙소 검색</h3><div class="info-booking">' +
        external(
          '✈️ 오사카 항공권 찾기',
          'https://www.skyscanner.co.kr/flights-to/osaa/cheap-flights-to-osaka.html',
        ) +
        external(
          '🏨 오사카 숙소 찾기',
          'https://www.agoda.com/ko-kr/city/osaka-jp.html',
        ) +
        '</div></section>' +
        topics('출국·입국 준비', preparation) +
        topics('자주 묻는 질문', faq) +
        '<section class="info-settings"><h3>내 여행 설정</h3>' +
        btn('period', esc(period)) +
        btn('profile', esc(profile)) +
        btn('schedule', '내 여행 일정') +
        btn('review', '여행 후기') +
        btn('reset', '여행 데이터 삭제') +
        '</section>',
    )
  }

  actions.help = () => {
    const { point, name } = getOrigin()
    const approximate = point.map((x) => x.toFixed(3)).join(',')
    const nearby = [
      ['주변 병원', '病院'],
      ['주변 약국', '薬局'],
      ['주변 파출소', '交番'],
    ]
      .map(([label, category]) =>
        external(
          label,
          'https://www.google.com/maps/search/?' +
            new URLSearchParams({
              api: 1,
              query: category + ' near ' + approximate,
            }),
        ),
      )
      .join('')
    open(
      '🚨 오사카 긴급 도움',
      '<section class="info-phone" aria-label="일본 긴급 연락처">' +
        '<a href="tel:110">🚓 경찰 110</a>' +
        '<a href="tel:119">🚑 구급·소방 119</a>' +
        '<a href="tel:05038162787">☎️ 여행객 지원 한국어 050-3816-2787</a>' +
        '</section>' +
        '<button class="outline" type="button" aria-controls="nearby-facilities" aria-expanded="false">📍 내 위치·지도 중심 근처 시설 찾기</button>' +
        '<section id="nearby-facilities" hidden><small>검색 기준 · ' +
        esc(name) +
        '<br>시설을 선택하면 대략적인 위치를 Google 지도에 전달해요.</small>' +
        '<div class="info-booking" data-search></div></section>' +
        '<section class="info-official"><h3>📋 공식 안내</h3>' +
        official.map(([label, url]) => external(label, url)).join('') +
        '</section><section><small>도와주세요. 한국어 통역이 필요합니다.</small>' +
        '<span lang="ja">助けてください。韓国語の通訳が必要です。</span></section>',
    )
    const toggle = dialog.querySelector('[aria-controls="nearby-facilities"]')

    toggle.onclick = () => {
      const panel = dialog.querySelector('#nearby-facilities')
      panel.hidden = !panel.hidden
      panel.querySelector('[data-search]').innerHTML = panel.hidden
        ? ''
        : nearby
      toggle.setAttribute('aria-expanded', String(!panel.hidden))
    }
  }
}
