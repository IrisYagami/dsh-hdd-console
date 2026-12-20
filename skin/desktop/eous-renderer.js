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
  var hitMaskInFlight = false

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

  // Windows 使用 SVG 当前 alpha 像素构造原生 window region。
  // region 在操作系统层同时负责绘制与命中，所以透明处穿透，首次按下无需等待异步 hover。
  function publishHitMask() {
    if (!pet || typeof EousDesktop.hitMask !== 'function' || hitMaskInFlight) return
    hitMaskInFlight = true
    try {
      var clone = pet.svg.cloneNode(true)
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      clone.setAttribute('width', '104')
      clone.setAttribute('height', '146')
      var styleSource = document.getElementById('eous-pet-style')
      if (styleSource) {
        var style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
        style.textContent = styleSource.textContent || ''
        clone.insertBefore(style, clone.firstChild)
      }
      var image = new Image()
      image.onerror = function () { hitMaskInFlight = false }
      image.onload = function () {
        try {
          var scale = Math.max(1, window.devicePixelRatio || 1)
          var width = Math.round(132 * scale)
          var height = Math.round(172 * scale)
          var canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          var context = canvas.getContext('2d', { willReadFrequently: true })
          context.scale(scale, scale)
          context.drawImage(image, 14, 9, 104, 146)
          var rgba = context.getImageData(0, 0, width, height).data
          var packed = new Uint8Array(Math.ceil((width * height) / 8))
          for (var index = 0; index < width * height; index += 1) {
            if (rgba[(index * 4) + 3] >= 24) packed[index >> 3] |= 1 << (index & 7)
          }
          var binary = ''
          for (var offset = 0; offset < packed.length; offset += 1) binary += String.fromCharCode(packed[offset])
          EousDesktop.hitMask({ width: width, height: height, data: btoa(binary) })
        } catch (_) {
          // 命中掩码失败只保留原生默认区域，不让可选优化终止角色。
        } finally {
          hitMaskInFlight = false
        }
      }
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone))
    } catch (_) {
      hitMaskInFlight = false
    }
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
    if (typeof EousDesktop.onNativeDragEnd === 'function') {
      EousDesktop.onNativeDragEnd(function () {
        // 原生端已确认左键释放：只清本地状态，绝不回发 dragEnd。
        clearLocalDrag(false)
      })
    }
    if (typeof EousDesktop.onNativeDragStart === 'function') {
      EousDesktop.onNativeDragStart(function () {
        // 原生端已完成像素命中：只更新表现，不回发 dragStart。
        if (dragging) return
        dragging = true
        pet.setState('dragging')
      })
    }
    if (mediaReduced.addEventListener) mediaReduced.addEventListener('change', applyReducedMotion)

    document.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || !insidePainted(event)) return
      event.preventDefault()
      dragging = true
      pet.setState('dragging')
      EousDesktop.dragStart()
      try { event.target.setPointerCapture(event.pointerId) } catch { /* SVG 节点可能不支持捕获 */ }
    }, true)

    document.addEventListener('pointermove', function () {
      if (dragging) EousDesktop.dragMove()
    }, true)

    function clearLocalDrag(notifyNative) {
      if (!dragging) return
      dragging = false
      if (notifyNative) EousDesktop.dragEnd()
      pet.setState(hostState())
      if (lastHostMessage.running && pet.setWalkPose) pet.setWalkPose(0)
    }
    function endDrag() { clearLocalDrag(true) }
    document.addEventListener('pointerup', endDrag, true)
    document.addEventListener('pointercancel', endDrag, true)
    // 右键暂停直接走 pointerup：Windows WebView2 禁用系统上下文菜单时，
    // 不同运行时的 contextmenu 派发时机并不一致，不能把功能绑在系统菜单上。
    document.addEventListener('pointerup', function (event) {
      if (event.button !== 2 || !insidePainted(event)) return
      event.preventDefault()
      EousDesktop.roamToggle()
    }, true)
    document.addEventListener('contextmenu', function (event) {
      if (!insidePainted(event)) return
      event.preventDefault()
    }, true)

    if (typeof EousDesktop.hitMask === 'function') {
      publishHitMask()
      window.addEventListener('resize', publishHitMask)
      window.setInterval(publishHitMask, 160)
    }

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
