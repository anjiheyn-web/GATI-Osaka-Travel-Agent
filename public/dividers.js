// Keep the handles inside the gaps, outside the scrollable panels.
export function installDividers(workspace) {
  const canvas = workspace.querySelector('.canvas')
  for (const [selector, label, dir] of [
    ['aside', '메뉴', 1],
    ['#chat', '채팅', -1],
  ]) {
    const panel = workspace.querySelector(selector)
    const bar = document.createElement('div')
    bar.className = 'divider'
    bar.tabIndex = 0
    bar.setAttribute('role', 'separator')
    bar.setAttribute('aria-orientation', 'vertical')
    bar.setAttribute('aria-label', label + ' 너비 조절')
    workspace.append(bar)
    const min = 300
    const max = () =>
      Math.max(min, Math.min(530, panel.offsetWidth + canvas.offsetWidth - 320))
    function update() {
      bar.hidden = !panel.offsetWidth
      bar.style.left =
        (dir === 1
          ? panel.offsetLeft + panel.offsetWidth
          : panel.offsetLeft - 16) + 'px'
      bar.setAttribute('aria-valuenow', panel.offsetWidth)
      bar.setAttribute('aria-valuemin', min)
      bar.setAttribute('aria-valuemax', max())
    }
    const resize = (width) => {
      panel.style.width = Math.min(max(), Math.max(min, width)) + 'px'
    }
    bar.onpointerdown = (e) => {
      if (e.button !== 0) return
      const x = e.clientX,
        start = panel.offsetWidth
      bar.setPointerCapture(e.pointerId)
      bar.onpointermove = (ev) => resize(start + dir * (ev.clientX - x))
      bar.onlostpointercapture = () => {
        bar.onpointermove = null
      }
    }
    bar.ondblclick = () => panel.style.removeProperty('width')
    bar.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
      e.preventDefault()
      resize(panel.offsetWidth + dir * (e.key === 'ArrowLeft' ? -16 : 16))
    }
    const observer = new ResizeObserver(update)
    for (const node of [panel, canvas, workspace]) observer.observe(node)
    window.addEventListener('resize', () => panel.style.removeProperty('width'))
    update()
  }
}
