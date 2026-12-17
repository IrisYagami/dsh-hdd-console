/* global EOUS, EousDesktop */
(function () {
  'use strict'
  var host = document.getElementById('pet')
  var pet = null
  var dragging = false
  var lastHostMessage = { state: 'idle', running: false }
  var nativeReducedMotion = false
  var mediaReduced = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false }
  var roamNotice = null
  var roamNoticeTimer = 0

  function insidePainted(event) {
    var target = event.target
    if (!target || !target.closest) return false
    var svg = target.closest('.eous')
    if (!svg) return false
    return String(target.tagName || '').toLowerCase() !== 'svg'
  }

  function hostState() {
    return lastHostMessage.running ? 'thinking' : (lastHostMessage.state || 'idle')
  }

  function applyReducedMotion() {
    if (!pet) return
    var reduced = nativeReducedMotion || mediaReduced.matches
    pet.svg.classList.toggle('still', reduced)
    if (reduced && pet.setWalkPose) pet.setWalkPose(0)
  }

  function showRoamNotice(message) {
    var enabled = !!(message && message.enabled)
    var reduced = !!(message && message.reducedMotion)
    if (!roamNotice) {
      roamNotice = document.createElement('div')
      roamNotice.setAttribute('role', 'status')
      roamNotice.setAttribute('aria-live', 'polite')
      roamNotice.style.cssText = [
        'position:fixed',
        'left:50%',
        'bottom:2px',
        'transform:translateX(-50%)',
        'max-width:122px',
        'box-sizing:border-box',
        'padding:3px 7px',
        'border:1px solid rgba(215,238,87,.48)',
        'border-radius:4px',
        'background:rgba(12,16,22,.92)',
        'color:#e8fb83',
        'font:600 10px/1.25 -apple-system,BlinkMacSystemFont,sans-serif',
        'text-align:center',
        'white-space:normal',
        'pointer-events:none',
        'z-index:2',
      ].join(';')
      document.body.appendChild(roamNotice)
    }
    roamNotice.textContent = enabled
      ? (reduced ? '漫游已恢复 · 减少动态' : '漫游已恢复')
      : '漫游已暂停'
    roamNotice.hidden = false
    if (roamNoticeTimer) window.clearTimeout(roamNoticeTimer)
    // Static text is deliberate: feedback remains clear with reduced motion.
    roamNoticeTimer = window.setTimeout(function () {
      if (roamNotice) roamNotice.hidden = true
      roamNoticeTimer = 0
    }, 1600)
  }

  function init() {
    try {
      pet = EOUS.create({
        width: 104,
        state: hostState(),
        reducedMotion: mediaReduced.matches,
        bounds: function () { return { left: 0, top: 0, width: 104, height: 146 } },
      })
    } catch (error) {
      EousDesktop.rendererError('EOUS.create failed: ' + String(error && error.message ? error.message : error))
      return
    }
    host.replaceChildren(pet.el)
    pet.pauseWander(true)

    EousDesktop.onCursor(function (point) {
      if (!pet || dragging) return
      pet.lookAt(point.x, point.y)
    })
    EousDesktop.onWalk(function (dir) {
      if (dir) dragging = false
      if (pet && pet.setWalkPose) pet.setWalkPose(dir)
    })
    EousDesktop.onState(function (message) {
      lastHostMessage = message || { state: 'idle', running: false }
      if (!pet || dragging) return
      pet.setState(hostState())
      if (lastHostMessage.running && pet.setWalkPose) pet.setWalkPose(0)
    })
    EousDesktop.onRoam(function (message) {
      if (message && message.notify) showRoamNotice(message)
    })
    EousDesktop.onReducedMotion(function (value) {
      nativeReducedMotion = !!value
      applyReducedMotion()
    })
    if (mediaReduced.addEventListener) mediaReduced.addEventListener('change', applyReducedMotion)

    document.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || !insidePainted(event)) return
      dragging = true
      pet.setState('dragging')
      EousDesktop.dragStart()
      try { event.target.setPointerCapture(event.pointerId) } catch { /* SVG 节点可能不支持捕获 */ }
    }, true)

    document.addEventListener('pointermove', function () {
      if (dragging) EousDesktop.dragMove()
    }, true)

    function endDrag() {
      if (!dragging) return
      dragging = false
      EousDesktop.dragEnd()
      pet.setState(hostState())
      if (lastHostMessage.running && pet.setWalkPose) pet.setWalkPose(0)
    }
    document.addEventListener('pointerup', endDrag, true)
    document.addEventListener('pointercancel', endDrag, true)
    document.addEventListener('contextmenu', function (event) {
      if (!insidePainted(event)) return
      event.preventDefault()
      EousDesktop.roamToggle()
    }, true)

    // Native replies with the latest host, roam and reduced-motion snapshots.
    EousDesktop.ready()
  }

  var script = document.createElement('script')
  script.src = '../assets/eous.js'
  script.onload = init
  script.onerror = function () {
    EousDesktop.rendererError('无法加载伊埃斯造型资产')
  }
  document.head.appendChild(script)
})()
