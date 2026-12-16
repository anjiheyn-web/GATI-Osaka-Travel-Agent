import { forecast } from './weather.js'
import { areas } from './places.js'

export function chatPanel({
  actions,
  icon,
  btn,
  esc,
  toast,
  ask,
  state,
  messageHtml,
  options,
}) {
  const box = document.querySelector('#chat')
  const launcher = document.querySelector('#launcher')
  const field = () => box.querySelector('[name=q]')
  let draft = '',
    recognition,
    weather = null,
    weatherHidden = false,
    topic = ''
  const suggestions = [
    '오사카 입국 전에 무엇을 준비해야 해요?',
    '간사이공항에서 난바까지 어떻게 가요?',
    '오사카 여행 일정을 어떻게 등록해요?',
  ]
  const tools = (command, name, glyph) =>
    '<button type="button" data-do="' +
    command +
    '" aria-label="' +
    name +
    '" title="' +
    name +
    '">' +
    icon(glyph) +
    '</button>'
  const sync = () => {
    box.querySelector('[aria-label="전송"]').disabled =
      options().busy || !field().value.trim()
  }
  function render() {
    const { busy } = options()
    const prompts = topic
      ? [
          topic + ' 혼자 방문해도 괜찮아요?',
          '지금 내 주변에 어디가 갈 만해요?',
          suggestions[0],
        ]
      : suggestions
    const initial = !state.messages.length
    const focus = document.activeElement === field()
    box.innerHTML =
      '<div class="chat-top">' +
      tools('hideChat', '채팅 닫기', 'chevron-left') +
      '<img src="/gati.svg" alt=""><div class="agent-name"><b>가티</b><small>오사카 현지 가이드</small></div>' +
      (weatherHidden
        ? ''
        : '<div class="chat-weather"><button data-do="weather" id="chat-weather">' +
          esc(weather || '날씨 확인 중…') +
          '</button>' +
          tools('dismissWeather', '날씨 숨기기', 'x') +
          '</div>') +
      '</div><div id="log" aria-live="polite">' +
      (initial
        ? messageHtml({
            text: '안녕하세요, 가티예요!\n오사카 여행을 함께 준비해 볼까요?',
          })
        : state.messages.map(messageHtml).join('')) +
      (busy ? messageHtml({ text: '답변을 준비하고 있어요…' }) : '') +
      '</div>' +
      '<div class="chat-footer">' +
      (initial || topic
        ? '<div class="prompts">' +
          prompts.map((q) => btn('quick', esc(q), q, '')).join('') +
          '</div>'
        : '') +
      '<form id="send" class="ask">' +
      tools('chatMenu', '첨부 및 설정', 'plus') +
      '<input aria-label="메시지" name="q" placeholder="메시지 입력" autocomplete="off" required maxlength="8000">' +
      tools('dictate', '음성 입력', 'mic') +
      '<button aria-label="전송">' +
      icon('arrow-right') +
      '</button></form></div>'
    field().value = draft
    field().oninput = () => {
      draft = field().value
      sync()
    }
    sync()
    box.querySelector('form').onsubmit = (e) => {
      e.preventDefault()
      if (!options().busy) ask(field().value)
    }
    const log = box.querySelector('#log')
    const last = log.lastElementChild
    if (last)
      log.scrollTop =
        last.offsetHeight + 48 > log.clientHeight
          ? last.offsetTop - 15
          : log.scrollHeight
    lucide.createIcons()
    if (focus && !box.hidden) field().focus({ preventScroll: true })
  }
  function mobileState() {
    const mobile = matchMedia('(max-width:1000px)').matches && !box.hidden
    box.setAttribute('role', mobile ? 'dialog' : 'region')
    box.setAttribute('aria-label', '가티 채팅')
    for (const el of document.querySelectorAll('header,aside,.canvas'))
      el.inert = mobile
    if (!box.hidden) field()?.focus({ preventScroll: true })
  }
  matchMedia('(max-width:1000px)').addEventListener('change', mobileState)
  function open() {
    box.hidden = false
    render()
    mobileState()
    if (!weather && !weatherHidden) {
      // Default chat weather uses Osaka only. Precise location requires an explicit request.
      forecast(areas.난바)
        .then((w) => {
          weather = '난바 ' + w.temp + '°C' + (w.rain ? ' · 비 예보' : '')
        })
        .catch(() => {
          weather = '날씨 조회 실패'
        })
        .finally(() => {
          const node = box.querySelector('#chat-weather')
          if (node) node.textContent = weather
        })
    }
  }
  function hide() {
    recognition?.abort()
    box.hidden = true
    mobileState()
    window.speechSynthesis?.cancel()
    launcher.focus({ preventScroll: true })
  }
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      !document.querySelector('dialog').open &&
      !box.hidden
    )
      hide()
  })
  document.querySelector('.chat-shade').onclick = hide
  Object.assign(actions, {
    dismissWeather: () => {
      weatherHidden = true
      box.querySelector('.chat-weather')?.remove()
    },
    hideChat: hide,
    quick: (q) => {
      if (!options().busy) ask(q)
    },
    askPlace: (name) => {
      topic = name
      draft = name + ' 혼자 방문해도 괜찮아요?'
      actions.chat(name)
    },
    dictate: () => {
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!Speech)
        return toast('이 브라우저에서는 음성 입력을 지원하지 않아요.')
      if (recognition) {
        recognition.stop()
        return
      }
      const r = (recognition = new Speech())
      r.lang = 'ko-KR'
      r.onresult = (e) => {
        draft = e.results[0][0].transcript
        field().value = draft
        sync()
        field().focus()
      }
      r.onerror = (e) => {
        if (e.error !== 'aborted')
          toast('음성을 인식하지 못했어요. 마이크 권한을 확인하세요.')
      }
      r.onend = () => {
        recognition = null
        box.querySelector('[data-do=dictate]')?.classList.remove('listening')
      }
      r.start()
      box.querySelector('[data-do=dictate]').classList.add('listening')
    },
    chatMenu: () => {
      const { modal } = options()
      modal(
        '첨부 및 설정',
        btn('photo', '사진 번역', '번역') +
          btn('ai', 'AI 설정 · ' + (options().ai ? 'OpenAI' : '기본 모드')) +
          btn('voice', state.voice ? '답변 읽기 끄기' : '답변 읽기 켜기') +
          btn('clear', '대화 삭제'),
      )
    },
  })
  return {
    render,
    open,
    hide,
    reset() {
      draft = ''
      topic = ''
    },
  }
}
