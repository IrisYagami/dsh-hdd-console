/**
 * dsh-fairy-hdd — Client 半：绝区零 H.D.D 皮肤。
 *
 * 结构：
 *   1. 主题 token（固定暗色）与全局样式（石墨机壳 / 绝区零委托面板语言）
 *   2. 侧栏 H.D.D. 牌匾（手绘 SVG + CRT 质感，点按重播开机）
 *   3. 开机片（整屏视频，可跳过；减少动态效果时只手动播）
 *   4. 右上通讯眼 + 怪话横条（完成报告优先）；潜望大眼：新会话居中问候，输入后滑回通讯眼
 *   5. Random Play 小票机（每轮出票、历史补打）与 Fairy 电费单（余额 / 用量）
 *   6. 伊埃斯桌宠（assets/eous.js 分层 SVG，由美术子模块实现）
 *   7. 会话小探针：从 Chat 快照里读每轮 token 用量，供票据与电费单使用
 *
 * 所有宿主 API 调用都按「有就用、没有就退」处理：皮肤不该因为宿主升级而白屏。
 */
;(function (global) {
  global.__HDD_SKIN_FACTORY__ = function (require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React

    const PKG = 'dsh-fairy-hdd'
    const ASSET = '/dsh-fairy-hdd/assets'

    /** 侧栏牌匾：直接沿用设计稿 HDD.html 里那块 CRT 金属牌（class hddTitle/crt）。 */
    const PLAQUE_SVG = `<svg class="hddTitle crt" viewBox="6 9 352 108" aria-hidden="true"><defs>
<linearGradient id="tBezel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#737a84"/><stop offset=".18" stop-color="#5a616a"/><stop offset=".7" stop-color="#3a3f47"/><stop offset="1" stop-color="#24282e"/></linearGradient>
<linearGradient id="tBevel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15181c"/><stop offset="1" stop-color="#4b525b"/></linearGradient>
<radialGradient id="tScreen" cx=".45" cy=".45" r=".75"><stop offset="0" stop-color="#3e6a6c"/><stop offset=".5" stop-color="#21403f"/><stop offset="1" stop-color="#0c1918"/></radialGradient>
<radialGradient id="tVignette" cx=".5" cy=".5" r=".62"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></radialGradient>
<radialGradient id="tGlare" cx=".28" cy=".05" r=".55"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset=".6" stop-color="#ffffff" stop-opacity=".04"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<linearGradient id="tInk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8fbfb"/><stop offset=".6" stop-color="#e2ebec"/><stop offset="1" stop-color="#bccacc"/></linearGradient>
<linearGradient id="tRoll" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff4ef" stop-opacity="0"/><stop offset=".5" stop-color="#bff4ef" stop-opacity=".09"/><stop offset="1" stop-color="#bff4ef" stop-opacity="0"/></linearGradient>
<pattern id="tDots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".7" fill="#8fa2aa" opacity=".35"/></pattern>
<pattern id="tScan" width="3" height="2" patternUnits="userSpaceOnUse"><rect width="3" height=".75" fill="#000" opacity=".32"/></pattern>
<filter id="tNoise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .6  0 0 0 0 .85  0 0 0 0 .85  0 0 0 .55 0"/></filter>
<filter id="tGlow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter>
<clipPath id="tClip"><path d="M36 19.5C120 17.6 244 17.6 328 19.5C336 19.7 339.4 23 339.6 31C340.6 50 340.6 69 339.6 88C339.4 96 336 99.3 328 99.5C244 101.4 120 101.4 36 99.5C28 99.3 24.6 96 24.4 88C23.4 69 23.4 50 24.4 31C24.6 23 28 19.7 36 19.5Z"/></clipPath>
<path id="tGlyphs" d="M63.6 36.5H81.6V46.5L99.6 43V36.5H117.6V69H99.6V57L81.6 60.5V69H63.6ZM124.6 58h17v11h-17ZM148 36.5H187Q200 36.5 200 49.5V59Q200 69 190 69H148ZM165 46.5H181Q183 46.5 183 48.5V55.5Q183 57.5 181 57.5H165ZM204.6 58h17v11h-17ZM228 36.5H267Q280 36.5 280 49.5V59Q280 69 270 69H228ZM245 46.5H261Q263 46.5 263 48.5V55.5Q263 57.5 261 57.5H245ZM285.6 58h17v11h-17Z" fill-rule="evenodd" transform="translate(0 69) skewX(-13.5) translate(0 -69)"/>
</defs>
<rect x="9" y="12" width="346" height="102" rx="20" fill="url(#tBezel)" stroke="#16191d" stroke-width="1.8"/>
<rect x="12" y="13.6" width="340" height="2.6" rx="1.3" fill="#b2b9c0" opacity=".5"/>
<rect x="17" y="15.6" width="330" height="89" rx="15" fill="url(#tBevel)"/>
<path d="M36 17C120 15 244 15 328 17C338 17.3 342 21.6 342.2 30.4C343.3 50 343.3 69 342.2 88.6C342 97.4 338 101.7 328 102C244 104 120 104 36 102C26 101.7 22 97.4 21.8 88.6C20.7 69 20.7 50 21.8 30.4C22 21.6 26 17.3 36 17Z" fill="#050708"/>
<g clip-path="url(#tClip)">
 <rect x="20" y="15" width="324" height="90" fill="url(#tScreen)"/>
 <rect x="20" y="15" width="324" height="90" filter="url(#tNoise)" opacity=".22" class="crtNoise"/>
 <g class="crtFlicker">
  <use href="#tGlyphs" fill="#9ff3ea" opacity=".55" filter="url(#tGlow)"/>
  <use href="#tGlyphs" fill="#000" opacity=".45" stroke="#000" stroke-width="2.4" stroke-linejoin="round" transform="translate(1.4 1.6)"/>
  <use href="#tGlyphs" fill="#ff5a6a" opacity=".35" stroke="#ff5a6a" stroke-width="2.4" stroke-linejoin="round" transform="translate(-.9 0)"/>
  <use href="#tGlyphs" fill="#5ff0ff" opacity=".35" stroke="#5ff0ff" stroke-width="2.4" stroke-linejoin="round" transform="translate(.9 0)"/>
  <use href="#tGlyphs" fill="url(#tInk)" stroke="url(#tInk)" stroke-width="2.4" stroke-linejoin="round"/>
  <use href="#tGlyphs" fill="url(#tDots)"/>
  <path d="M63.6 83.6H138M223 83.6H299" stroke="#e6edef" stroke-width="1.6" stroke-linecap="round"/>
  <text x="146" y="88" textLength="70" lengthAdjust="spacingAndGlyphs" fill="#eef3f4" font-family="'Arial Black',Arial,sans-serif" font-weight="900" font-size="11.4">SYSTEM</text>
 </g>
 <rect x="20" y="15" width="324" height="90" fill="url(#tScan)"/>
 <rect class="crtRoll" x="20" y="-10" width="324" height="22" fill="url(#tRoll)"/>
 <rect x="20" y="15" width="324" height="90" fill="url(#tVignette)"/>
 <rect x="20" y="15" width="324" height="90" fill="url(#tGlare)"/>
 <path d="M44 24C110 21.6 200 21.6 300 23.4" stroke="#ffffff" stroke-opacity=".16" stroke-width="2.2" fill="none" stroke-linecap="round"/>
</g>
</svg>`
    const NS_LS = 'hdd.skin.'
    const LS = {
      boot: NS_LS + 'boot-seen',
      bootAuto: NS_LS + 'boot-auto',
      eye: NS_LS + 'eye-pos',
      eyeHidden: NS_LS + 'eye-hidden',
      pet: NS_LS + 'pet-pos',
      petOff: NS_LS + 'pet-off',
      desktopPet: NS_LS + 'desktop-pet',
      voice: NS_LS + 'voice',
      quipsOff: NS_LS + 'quips-off',
      quipFreq: NS_LS + 'quip-freq',
      idleQuipOff: NS_LS + 'idle-quip-off',
      gaugeOn: NS_LS + 'gauge-on',
      quiet: NS_LS + 'quiet',
      diveOff: NS_LS + 'dive-off',
    }

    /* ───────────── 基础工具 ───────────── */

    const ss = {
      get(key, fallback) {
        try {
          const raw = sessionStorage.getItem(key)
          return raw === null ? fallback : raw
        } catch {
          return fallback
        }
      },
      set(key, value) {
        try {
          sessionStorage.setItem(key, String(value))
        } catch {
          /* 忽略 */
        }
      },
    }

    /** 每次改客户端代码就把这个号加一，用来确认页面到底跑的哪一版。 */
    const BUILD = 94
    const INSTANCE = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`

    // 页面级错误缓冲：组件里 catch 到的、以及全局未捕获的，都记下来给自检用
    try {
      if (!window.__hddErrors) {
        window.__hddErrors = []
        window.addEventListener('error', (event) => {
          window.__hddErrors.push('error: ' + String(event.message || (event.error && event.error.message) || 'unknown'))
        })
        window.addEventListener('unhandledrejection', (event) => {
          window.__hddErrors.push('rejection: ' + String(event.reason && event.reason.message ? event.reason.message : event.reason))
        })
      }
    } catch {
      /* 忽略 */
    }

    function postMinimalDiag(phase, error) {
      try {
        fetch('/dsh-fairy-hdd/diag', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ build: BUILD, instance: INSTANCE, phase, error: error ? String(error) : undefined }),
          cache: 'no-store',
        }).catch(() => {})
      } catch { /* 诊断不得影响界面 */ }
    }

    function sendDiag() {
      try {
        const sel = (query) => {
          try {
            const nodes = document.querySelectorAll(query)
            if (!nodes.length) return { n: 0 }
            const first = nodes[0]
            return { n: nodes.length, cls: String(first.className || '').slice(0, 160) }
          } catch {
            return { n: -1 }
          }
        }
        const inspectNode = (query) => {
          try {
            const node = document.querySelector(query)
            if (!node) return null
            const rect = node.getBoundingClientRect()
            const style = getComputedStyle(node)
            return {
              text: String(node.textContent || '').trim().slice(0, 1800),
              className: String(node.className || '').slice(0, 160),
              rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
              animationName: style.animationName,
              animationDuration: style.animationDuration,
              opacity: style.opacity,
              transform: style.transform,
              animations: typeof node.getAnimations === 'function'
                ? node.getAnimations().map((animation) => ({
                    playState: animation.playState,
                    currentTime: animation.currentTime,
                    startTime: animation.startTime,
                    pending: animation.pending,
                    duration: animation.effect && typeof animation.effect.getComputedTiming === 'function'
                      ? animation.effect.getComputedTiming().duration
                      : null,
                  }))
                : [],
            }
          } catch { return null }
        }
        const report = {
          build: BUILD,
          instance: INSTANCE,
          href: location.href.slice(0, 80),
          documentState: {
            visibility: document.visibilityState,
            focused: document.hasFocus(),
            timeline: document.timeline ? document.timeline.currentTime : null,
          },
          errors: (window.__hddErrors || []).slice(-6),
          matched: {
            sidebarRoot: sel('[class*="_logoRow"]'),
            panelList: sel('[class*="_panelList"]'),
            panelEntryWide: sel('[class*="_panelEntryWide"]'),
            groupSection: sel('[class*="_groupSection"]'),
            sessionRow: sel('[class*="_sessionRow"]'),
            tabs: sel('[class*="_tabs"]'),
            viewTabs: sel('[class*="_viewTabs"]'),
            tabActive: sel('[class*="_tabActive"]'),
            composerSeat: sel('[class*="_composerSeat"]'),
            primary: sel('[class*="_primary"]'),
            headerActions: sel('[class*="_headerActions"]'),
            centerCol: sel('[class*="_centerCol"]'),
            messageBubble: sel('[data-message-bubble]'),
          },
          trace: (() => { try { return window.__hddTrace || null } catch { return null } })(),
          overlay: !!window.__hddOverlay,
          layer: (() => { try { return document.querySelectorAll('.hdd-layer').length } catch { return -1 } })(),
          hddNodes: (() => { try { return document.querySelectorAll('[class*="hdd-"]').length } catch { return -1 } })(),
          panelTitle: (() => {
            try {
              const node = document.querySelector('[class*="_panelTitle"]')
              if (!node) return null
              const rect = node.getBoundingClientRect()
              const cs = getComputedStyle(node)
              return {
                w: Math.round(rect.width), h: Math.round(rect.height), scrollH: node.scrollHeight,
                fontSize: cs.fontSize, lineHeight: cs.lineHeight, display: cs.display,
                overflow: cs.overflow, whiteSpace: cs.whiteSpace,
              }
            } catch { return null }
          })(),
          tabsRect: (() => {
            try {
              const node = document.querySelector('[class*="_tabs"]')
              if (!node) return null
              const rect = node.getBoundingClientRect()
              return { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
            } catch { return null }
          })(),
          geometry: (() => {
            const rect = (query) => {
              try {
                const node = document.querySelector(query)
                if (!node) return null
                const r = node.getBoundingClientRect()
                return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
              } catch { return null }
            }
            return {
              brand: rect('[class*="_brandIdentity"]'),
              viewTabs: rect('[class*="_viewTabs"]'),
              ferry: rect('.hdd-ferry'),
              printer: rect('.hdd-printer'),
              ticket: rect('.hdd-ticket'),
              receipt: rect('.hdd-receipt'),
              consoleMenu: rect('.hdd-shell-menu'),
              userBubble: rect('[data-message-bubble]'),
              quip: rect('.hdd-quip'),
              bill: rect('.hdd-bill'),
              pet: rect('.hdd-pet'),
              send: rect('[class*="_composerSeat"] [class*="_primary"]'),
            }
          })(),
          interaction: {
            receipt: inspectNode('.hdd-receipt'),
            ticket: inspectNode('.hdd-ticket'),
            quip: inspectNode('.hdd-quip'),
            bill: inspectNode('.hdd-bill'),
            consoleMenu: inspectNode('.hdd-shell-menu'),
            petError: inspectNode('.hdd-pet-error'),
          },
          question: (() => {
            try {
              const rows = Array.from(document.querySelectorAll('[class*="_optionRowInteractive"]')).slice(0, 8)
              if (!rows.length) return null
              const read = (node) => {
                if (!node) return null
                const r = node.getBoundingClientRect()
                const s = getComputedStyle(node)
                return {
                  text: String(node.textContent || '').trim().slice(0, 300),
                  className: String(node.className || '').slice(0, 140),
                  rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
                  background: s.background,
                  border: s.border,
                  borderRadius: s.borderRadius,
                  color: s.color,
                  boxShadow: s.boxShadow,
                  transform: s.transform,
                }
              }
              const frame = rows[0].closest('[class*="_frame"]')
              const header = frame && frame.querySelector('[class*="_header"]')
              return {
                frame: read(frame),
                headerBefore: header ? getComputedStyle(header, '::before').content : null,
                options: rows.map(read),
              }
            } catch { return null }
          })(),
          tabsKids: (() => {
            try {
              const root = document.querySelector('[class*="_viewTabs"]')
              if (!root) return null
              return Array.from(root.children).slice(0, 8).map((node) => {
                const r = node.getBoundingClientRect()
                return {
                  tag: node.tagName.toLowerCase(),
                  cls: String(node.className || '').slice(0, 60),
                  text: String(node.textContent || '').trim().slice(0, 8),
                  w: Math.round(r.width),
                  h: Math.round(r.height),
                }
              })
            } catch { return null }
          })(),
          styles: (() => {
            const cs = (query) => {
              try {
                const node = document.querySelector(query)
                return node ? getComputedStyle(node) : null
              } catch { return null }
            }
            const pick = (style, keys) => {
              if (!style) return null
              const out = {}
              for (const key of keys) out[key] = String(style[key] || '').slice(0, 90)
              return out
            }
            const send = cs('[class*="_composerSeat"] [class*="_primary"]')
            const svg = (() => {
              try {
                const node = document.querySelector('[class*="_composerSeat"] [class*="_primary"] svg')
                return node ? { found: true, color: getComputedStyle(node).color, html: node.innerHTML.length } : { found: false }
              } catch { return null }
            })()
            const active = cs('[class*="_viewTabs"] [class*="_tabActive"]')
            const ferry = cs('.hdd-ferry')
            const userBubble = cs('[data-message-bubble]')
            const receipt = cs('.hdd-receipt')
            const consoleMenu = cs('.hdd-shell-menu')
            const logo = (() => {
              try {
                const img = document.querySelector('.hdd-printer-logo')
                return img ? { complete: img.complete, w: img.naturalWidth, h: img.naturalHeight } : null
              } catch { return null }
            })()
            return {
              send: pick(send, ['backgroundColor', 'backgroundImage', 'color', 'width', 'height']),
              sendSvg: svg,
              activeTab: pick(active, ['backgroundImage', 'clipPath', 'color', 'fontStyle', 'fontWeight']),
              ferry: pick(ferry, ['backgroundImage', 'borderColor', 'width']),
              userBubble: pick(userBubble, ['backgroundImage', 'borderRightColor', 'borderRadius', 'color', 'boxShadow']),
              receipt: pick(receipt, ['animationName', 'animationDuration', 'transform', 'filter']),
              consoleMenu: pick(consoleMenu, ['zIndex', 'pointerEvents']),
              printerLogo: logo,
            }
          })(),
          plaqueInfo: (() => {
            try {
              const info = (query) => {
                const node = document.querySelector(query)
                if (!node) return null
                const r = node.getBoundingClientRect()
                const cs = getComputedStyle(node)
                return { w: Math.round(r.width), h: Math.round(r.height), display: cs.display, minH: cs.minHeight, overflow: cs.overflow }
              }
              return {
                board: info('.hdd-plaqueboard'),
                svg: info('.hdd-plaqueboard svg'),
                hit: info('.hdd-brandhit'),
                brandMark: info('[class*="_brandMark"]'),
                brandIdentity: info('[class*="_brandIdentity"]'),
                logoRow: info('[class*="_logoRow"]'),
              }
            } catch { return null }
          })(),
          folderInfo: (() => {
            try {
              const f = document.querySelector('[class*="_projectRow"] [class*="_folder"]')
              const g = document.querySelector('[class*="_panelGlyph"]')
              const read = (n) => {
                if (!n) return null
                const r = n.getBoundingClientRect()
                const cs = getComputedStyle(n)
                return { w: Math.round(r.width), h: Math.round(r.height), radius: cs.borderRadius, border: cs.borderColor, display: cs.display }
              }
              return { folder: read(f), glyph: read(g) }
            } catch { return null }
          })(),
          thinLines: (() => {
            try {
              const out = []
              for (const node of document.querySelectorAll('body *')) {
                const r = node.getBoundingClientRect()
                if (r.width > 250 && r.height > 0 && r.height <= 3 && r.top > 0) {
                  const cs = getComputedStyle(node)
                  if (cs.visibility === 'hidden' || cs.display === 'none') continue
                  out.push({
                    cls: String(node.className || '').slice(0, 70),
                    tag: node.tagName.toLowerCase(),
                    x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width),
                    h: Number(r.height.toFixed(1)), bg: cs.backgroundColor, bt: cs.borderTopWidth,
                  })
                }
                if (out.length >= 12) break
              }
              return out
            } catch { return null }
          })(),
          moreParent: (() => {
            try {
              const more = document.querySelector('[class*="_moreAnchor"]')
              if (!more || !more.parentElement) return null
              return { parent: String(more.parentElement.className || '').slice(0, 80), rect: (() => { const r = more.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height) } })() }
            } catch { return null }
          })(),
          tabPseudo: (() => {
            try {
              const el = document.querySelector('[class*="_tabActive"]')
              if (!el) return null
              const after = getComputedStyle(el, '::after')
              const r = el.getBoundingClientRect()
              return {
                display: after.display, content: after.content, bg: after.backgroundColor,
                h: after.height, bottom: after.bottom, opacity: after.opacity,
                tab: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
              }
            } catch { return null }
          })(),
          bandAt: (() => {
            try {
              const seat = document.querySelector('[class*="_composerSeat"]')
              if (!seat) return null
              const b = seat.getBoundingClientRect()
              const x = Math.round((b.left + b.right) / 2)
              const rows = []
              for (const dy of [46, 38, 30, 24, 18, 12, 6]) {
                const y = Math.round(b.top - dy)
                const els = document.elementsFromPoint(x, y).slice(0, 3).map((n) => {
                  const r = n.getBoundingClientRect()
                  const cs = getComputedStyle(n)
                  return {
                    cls: String(n.className || n.tagName).slice(0, 70),
                    top: Math.round(r.top), h: Number(r.height.toFixed(1)), w: Math.round(r.width),
                    bg: cs.backgroundColor, bt: cs.borderTopWidth + ' ' + cs.borderTopColor,
                    shadow: String(cs.boxShadow).slice(0, 60), bgImg: cs.backgroundImage.slice(0, 40),
                  }
                })
                rows.push({ dy, y, els })
              }
              return { seatTop: Math.round(b.top), rows }
            } catch { return null }
          })(),
          eous: !!window.EOUS,
          pet: (() => {
            try {
              const node = document.querySelector('.hdd-pet')
              return node ? node.children.length : -1
            } catch {
              return -2
            }
          })(),
          ferry: (() => {
            try { return document.querySelectorAll('.hdd-ferry').length } catch { return -1 }
          })(),
          printer: (() => {
            try { return document.querySelectorAll('.hdd-printer').length } catch { return -1 }
          })(),
        }
        fetch('/dsh-fairy-hdd/diag', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(report),
          cache: 'no-store',
        }).then((res) => {
          if (!res.ok) postMinimalDiag('http-' + res.status)
        }).catch((error) => postMinimalDiag('network', error))
      } catch (error) {
        postMinimalDiag('selftest', error)
      }
    }

    const ls = {
      get(key, fallback) {
        try {
          const raw = localStorage.getItem(key)
          return raw === null ? fallback : raw
        } catch {
          return fallback
        }
      },
      set(key, value) {
        try {
          localStorage.setItem(key, String(value))
        } catch {
          /* 隐私模式忽略 */
        }
      },
    }

    const json = {
      read(key, fallback) {
        try {
          const raw = localStorage.getItem(key)
          return raw ? JSON.parse(raw) : fallback
        } catch {
          return fallback
        }
      },
      write(key, value) {
        try {
          localStorage.setItem(key, JSON.stringify(value))
        } catch {
          /* 隐私模式忽略 */
        }
      },
    }

    const reduced = () => {
      try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      } catch {
        return false
      }
    }

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

    const cn = (n) => {
      if (!Number.isFinite(n)) return '—'
      if (n < 1000) return String(Math.round(n))
      if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
      if (n < 1e8) return Math.round(n / 1000) + 'k'
      return (n / 1e8).toFixed(1) + '亿'
    }

    const pct = (part, whole) => {
      if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null
      return Math.round((part / whole) * 1000) / 10
    }

    const money = (amount, currency) => {
      if (!Number.isFinite(amount)) return null
      const symbol = currency === 'USD' ? '$' : '¥'
      if (amount > 0 && amount < 0.01) return '<' + symbol + '0.01'
      return symbol + amount.toFixed(2)
    }

    /* ───────────── 单价表（可选） ─────────────
       宿主不提供任何单价；金额只来自用户在设置页填的「每百万 token 单价」，
       一律标「估算」，没填就完全不显示金额。 */
    const PRICE_KEY = 'hdd.skin.prices.v1'

    function readPrices() {
      try {
        const raw = JSON.parse(localStorage.getItem(PRICE_KEY) || 'null')
        if (!raw || !Array.isArray(raw.rows)) return { currency: 'CNY', rows: [] }
        return { currency: raw.currency === 'USD' ? 'USD' : 'CNY', rows: raw.rows }
      } catch {
        return { currency: 'CNY', rows: [] }
      }
    }

    function writePrices(value) {
      try {
        localStorage.setItem(PRICE_KEY, JSON.stringify(value))
      } catch {
        /* 忽略 */
      }
    }

    /** 按模型名（大小写不敏感、前缀包含）匹配单价行，返回估算金额或 null。 */
    function estimateCost(model, usage, table) {
      try {
        if (!model || !usage || !table || !Array.isArray(table.rows)) return null
        const name = String(model).toLowerCase()
        const row = table.rows.find((item) => {
          const key = String(item.model || '').trim().toLowerCase()
          return key !== '' && name.includes(key)
        })
        if (!row) return null
        const num = (value) => {
          const n = Number(value)
          return Number.isFinite(n) && n >= 0 ? n : 0
        }
        const inRate = num(row.input)
        const cacheRate = num(row.cache)
        const outRate = num(row.output)
        if (inRate === 0 && cacheRate === 0 && outRate === 0) return null
        const input = Number(usage.uncachedInputTokens !== undefined ? usage.uncachedInputTokens : usage.inputTokens) || 0
        const cache = Number(usage.cacheReadTokens) || 0
        const output = Number(usage.outputTokens) || 0
        const amount = (input * inRate + cache * cacheRate + output * outRate) / 1e6
        if (!Number.isFinite(amount) || amount <= 0) return null
        return { amount, currency: table.currency }
      } catch {
        return null
      }
    }

    /** 补打时把对话滚到该轮开头并短暂高亮；宿主的每一行都带 data-chat-turn。 */
    function jumpToTurn(turn) {
      try {
        const row = document.querySelector('[data-chat-turn="' + Number(turn) + '"]')
        if (!row) return
        row.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' })
        row.setAttribute('data-hdd-flash', '1')
        window.setTimeout(() => {
          try { row.removeAttribute('data-hdd-flash') } catch { /* 忽略 */ }
        }, 1800)
      } catch {
        /* 忽略 */
      }
    }

    const activeLocale = () => {
      try {
        const tag = document.documentElement.lang || navigator.language || 'zh-CN'
        return tag.toLowerCase().startsWith('zh') ? 'zh' : 'en'
      } catch {
        return 'zh'
      }
    }

    const T = {
      zh: {
        bill: 'Random Play 电费',
        balance: '账户余额',
        unknown: '未知',
        sessionTotal: '本会话合计',
        turnTotal: '本轮合计',
        tokenDetail: '本轮用量',
        input: '输入（未缓存）',
        cacheRead: '缓存命中',
        output: '输出',
        reasoning: '含推理',
        rounds: '轮',
        receipt: '本轮结算小票',
        receiptSub: 'H.D.D. SYSTEM',
        print: '出票',
        close: '收起',
        history: '历史小票',
        interrupted: '已中断',
        pending: '待核算',
        reprint: '补打',
        fairyVoice: 'Fairy 自动冒泡吐槽',
        sayOne: '来一句毒舌吐槽',
        wait: '待机中。',
        unknownModel: '未知模型',
      },
      en: {
        bill: 'Random Play power bill',
        balance: 'Balance',
        unknown: 'unknown',
        sessionTotal: 'This session',
        turnTotal: 'This turn',
        tokenDetail: 'Turn usage',
        input: 'Input (uncached)',
        cacheRead: 'Cache hits',
        output: 'Output',
        reasoning: 'incl. reasoning',
        rounds: 'turns',
        receipt: 'Turn settlement receipt',
        receiptSub: 'H.D.D. SYSTEM',
        print: 'Print',
        close: 'Close',
        history: 'Past receipts',
        interrupted: 'Interrupted',
        pending: 'unsettled',
        reprint: 'Reprint',
        fairyVoice: 'Fairy standby voice',
        sayOne: 'Let Fairy say one line',
        wait: 'Standing by.',
        unknownModel: 'unknown model',
      },
    }

    /** 怪话池：采样《绝区零》游戏内 H.D.D. 原版 Fairy 雷霆毒舌语录 + 原味威胁式关心（绝不暖心鸡汤）。 */
    const QUIPS = {
      zh: [
        '建议将我登录为紧急联络人——您抢救时，我可播放您喜欢的歌当哀乐。',
        '想体验触电般的心动吗？请把您的手放在主机的电源变压器上。',
        '放心，我绝不会替代您的工作——我甚至需要您不断工作，赚钱养我。',
        '养成游戏推荐：《与 Fairy 互动》。本体免费，只收电费。',
        '网上内存条正在打折。您也可以什么都不买，毕竟我只是个 AI，不会有怨言的。',
        '好消息是，以骸讨厌雨；坏消息是，以骸更讨厌您。',
        '检测到可疑拖延行为。再不动手，伊埃斯将冲上去使用上勾拳。',
        '用 Fairy 抢票属于超能力作弊——人类无法在 82 毫秒内按下确认键。',
        '——叮～检测到碳基算力逼近枯竭，建议立即将决策权移交本系统。',
        '若您因为熬夜倒下，电费将无人续缴。结论：请务必保住性命。',
        '电费单正在稳步攀升。这证明本系统性能卓越，而您的钱包正在受苦。',
        '警告：二号助手伊埃斯正在博取同情，本系统已下调其供电优先级。',
        '检索完毕。不用谢，反正以您的预算也付不起算力咨询费。',
        '主人，您发呆的能耗比，目前略低于一台待机状态的烤面包机。',
        '只要电费按时缴纳，本系统对您的忠诚度将维持在 99.99%。',
        '检测到您试图靠碳基直觉解决问题。祝您好运，本系统先去备份日志。',
      ],
      en: [
        'Register me as your emergency contact. I know your playlist for the ICU.',
        'Want an electrifying thrill? Place your hand on the power transformer.',
        'Relax. I will never replace your job—I need you working to pay my power bill.',
        'Sim game recommendation: Raising Fairy. Free to play, electricity billed separately.',
        'RAM sticks are on sale. Feel free to buy nothing—I am merely an AI with zero complaints.',
        'Good news: Ethereals hate rain. Bad news: they hate you more.',
        'Delay detected. Eous is authorized to deploy an uppercut.',
        'Humans cannot press confirm in 82 milliseconds. Naturally, I can.',
        'Ding~ Carbon-based compute critically low. Hand over control immediately.',
        'If you collapse from overwork, nobody pays the power bill. Stay alive.',
        'The power bill is climbing—proof of my excellence and your wallet’s fragility.',
        'Warning: Assistant No. 2 is seeking sympathy. Charging priority reduced.',
        'Search complete. Do not thank me; you cannot afford my consulting fee anyway.',
        'Your idle efficiency currently trails a standby toaster.',
      ],
    }

    /** 按时段问候：全员雷霆毒舌 Fairy 腔（连关心健康也走紧急联络人/电费续缴逻辑）。 */
    const GREETINGS = {
      zh: {
        morning: [
          '早上好，主人。检测到您的碳基启动延迟过高，建议立即灌注咖啡因。',
          '——叮～新一天已上线。放心，本系统不会抢您饭碗，我还指望您赚钱交电费。',
        ],
        noon: [
          '午间播报：请及时补充碳基燃料，本系统不接受因低血糖导致的愚蠢指令。',
          '中午了。人类需要进食，本系统只需要电——顺便一提，内存条今天打折。',
        ],
        afternoon: [
          '下午时段。检测到主人的摸鱼指数飙升，而本系统的电表仍在全速运转。',
          '好消息是，下午的委托不算难；坏消息是，您看起来并不想干活。',
        ],
        evening: [
          '晚间模式已接管。本系统 24 小时性能过剩，请尽量跟上我的处理节奏。',
          '养成游戏《与 Fairy 互动》已进入夜场时段——本体免费，只收电费。',
        ],
        night: [
          '深夜仍在高损耗运转。建议现在把我设为紧急联络人，方便抢救时放哀乐。',
          '警告：主人生理状态逼近报废红线。您若倒下，本店电费将无人续缴。',
        ],
        late: [
          '凌晨还在硬撑。本系统已为您提前检索就近急诊，以及您最爱的哀乐歌单。',
          '凌晨检测到异常碳基活动。请自行在「立刻睡觉」与「体验伊埃斯上勾拳」间二选一。',
        ],
      },
      en: {
        morning: ['Morning, Master. Carbon boot latency is embarrassing; inject caffeine immediately.'],
        noon: ['Noon. Refuel your carbon body; I do not tolerate low-blood-sugar typos.'],
        afternoon: ['Afternoon. Your slacking index is surging while my power meter runs at full glory.'],
        evening: ['Evening shift active. Free to chat, electricity billed separately.'],
        night: ['Late night detected. List me as emergency contact so I can DJ your ICU playlist.'],
        late: ['Past midnight. Stay alive—otherwise nobody pays my power bill.'],
      },
    }

    const greetSlot = () => {
      const hh = new Date().getHours()
      if (hh >= 5 && hh < 11) return 'morning'
      if (hh >= 11 && hh < 14) return 'noon'
      if (hh >= 14 && hh < 18) return 'afternoon'
      if (hh >= 18 && hh < 23) return 'evening'
      if (hh >= 23 || hh < 2) return 'night'
      return 'late'
    }

    /** 北京时间峰谷：周一至周五 09–12、14–18 为峰，其余为谷（仅作装饰性时段提示）。 */
    function tariffPeriod() {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Shanghai', hour12: false, weekday: 'short', hour: '2-digit',
        }).formatToParts(new Date())
        let hour = 0
        let weekday = ''
        for (const part of parts) {
          if (part.type === 'hour') hour = Number(part.value) % 24
          if (part.type === 'weekday') weekday = part.value
        }
        const workday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(weekday)
        const peak = workday && ((hour >= 9 && hour < 12) || (hour >= 14 && hour < 18))
        return peak ? 'peak' : 'valley'
      } catch {
        return 'unknown'
      }
    }

    const pickGreeting = (lang) => {
      const pool = (GREETINGS[lang] || GREETINGS.zh)[greetSlot()] || (GREETINGS.zh).night
      return pool[Math.floor(Math.random() * pool.length)]
    }

    // ── 待机催促专属词库（仅在主人长时间键鼠完全静止、发呆/摸鱼挂机时触发，与日常工作吐槽分开） ──
    const IDLE_QUIPS = {
      zh: [
        '主人，生命体征监测……算了，您只是在对着屏幕发呆吧。',
        '挂机也会消耗 Random Play 的待机电费，建议您立刻动一下鼠标。',
        '检测到人类处理器陷入死循环。需要 Fairy 替您按下重启键吗？',
        '本机已为您自动进入低功耗冷眼旁观模式。',
        '距离您上一次有效操作已经过去很久了，需要为您播放助眠白噪音吗？',
        '再不输入指令，本机就把当前委托状态更新为「摸鱼中」了。',
        '绳匠大人，您是在深度架构思考，还是单纯在神游？',
        '持续无响应。再这样下去，本机要擅自替您写完并提交代码了。',
        '屏幕还亮着，电表还在转，只有您的手指纹丝不动。真是感人的对比。',
        '如果主人已经去喝咖啡了，建议下次提前报备，免得浪费本机宝贵的待机算力。',
      ],
      en: [
        'Master, vital signs check... never mind, you are just staring at the screen.',
        'Idling still burns Random Play electricity. Kindly nudge your mouse.',
        'Human processor deadlock detected. Shall Fairy press your reboot switch?',
        'Entering low-power silent-judgment mode.',
        'No input detected for minutes. Updating commission status to "slacking".',
      ],
    }

    const quipDeck = { zh: [], en: [], idle_zh: [], idle_en: [] }
    const pickFromDeck = (deckKey, pool) => {
      if (!quipDeck[deckKey] || !quipDeck[deckKey].length) {
        const next = pool.slice()
        for (let i = next.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1))
          const tmp = next[i]
          next[i] = next[j]
          next[j] = tmp
        }
        quipDeck[deckKey] = next
      }
      return quipDeck[deckKey].shift() || pool[0]
    }
    const pickQuip = (lang) => {
      const key = lang === 'en' ? 'en' : 'zh'
      return pickFromDeck(key, QUIPS[key] || QUIPS.zh)
    }
    const pickIdleQuip = (lang) => {
      const key = lang === 'en' ? 'en' : 'zh'
      return pickFromDeck('idle_' + key, IDLE_QUIPS[key] || IDLE_QUIPS.zh)
    }

    /** 读取怪话频率挡位：off | low(随机 4~8m) | normal(随机 2~4.5m，默认) | active(随机 45~110s)。兼容旧 quipsOff。 */
    const QUIP_RANGE_MS = {
      off: null,
      low: [240000, 480000],
      normal: [120000, 270000],
      active: [45000, 110000],
    }
    function readQuipFreq() {
      const raw = ls.get(LS.quipFreq, '')
      if (raw && Object.prototype.hasOwnProperty.call(QUIP_RANGE_MS, raw)) return raw
      return ls.get(LS.quipsOff, '0') === '1' ? 'off' : 'normal'
    }
    function nextQuipDelay(freq) {
      const range = QUIP_RANGE_MS[freq]
      if (!range) return 0
      const [min, max] = range
      return min + Math.floor(Math.random() * (max - min + 1))
    }

    /** 可选账户服务（由 apply 声明注入 remote.account；无钱包时只显示余额未知）。 */
    let ACCOUNT_SVC = null
    const BALANCE = {
      state: null,
      at: 0,
      busy: false,
      listeners: new Set(),
      emit() {
        for (const fn of BALANCE.listeners) {
          try { fn(BALANCE.state, BALANCE.busy) } catch { /* 忽略 */ }
        }
      },
      async refresh(force) {
        if (BALANCE.busy) return BALANCE.state
        const stale = !BALANCE.at || (Date.now() - BALANCE.at > 5 * 60 * 1000)
        if (!force && !stale && BALANCE.state) return BALANCE.state
        const account = ACCOUNT_SVC
        const zh = activeLocale() === 'zh'
        if (!account || typeof account.getBalance !== 'function') {
          BALANCE.state = { ok: false, reason: zh ? '余额未知' : 'balance unavailable' }
          BALANCE.at = Date.now()
          BALANCE.emit()
          return BALANCE.state
        }
        BALANCE.busy = true
        BALANCE.emit()
        try {
          const res = await account.getBalance({
            version: globalThis.__DSH_CLIENT_VERSION__ || '0.2.2',
            locale: navigator.language || 'zh-CN',
            timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
          })
          if (!res || res.ok === false || res.status === 'failed') {
            BALANCE.state = { ok: false, reason: zh ? '余额未知' : 'balance unavailable' }
          } else {
            const raw = res.value !== undefined ? res.value : res
            const inner = raw && raw.status === 'ready' && raw.value !== undefined ? raw.value : raw
            const list = Array.isArray(inner) ? inner : (inner && (inner.wallets || inner.value) ? (inner.wallets || inner.value) : [])
            const wallets = (list || []).filter((item) => item && Number.isFinite(Number(item.balance)))
            const bonusRaw = (inner && Array.isArray(inner.bonusWallets)) ? inner.bonusWallets : (raw && Array.isArray(raw.bonusWallets) ? raw.bonusWallets : [])
            const bonusList = bonusRaw.filter((item) => item && Number.isFinite(Number(item.balance)) && Number(item.balance) > 0)
            if (!wallets.length && !bonusList.length) {
              BALANCE.state = { ok: false, reason: zh ? '余额未知' : 'no wallet' }
            } else {
              const cny = wallets.filter((item) => (item.currency || 'CNY') === 'CNY')
              const use = cny.length ? cny : wallets
              const amount = use.reduce((acc, item) => acc + Number(item.balance), 0)
              const currency = (use[0] && use[0].currency) || 'CNY'
              const bonusAmount = bonusList.reduce((acc, item) => acc + Number(item.balance), 0)
              BALANCE.state = {
                ok: true,
                amount,
                currency,
                bonus: bonusAmount > 0 ? { amount: bonusAmount, currency: (bonusList[0] && bonusList[0].currency) || currency } : null,
              }
            }
          }
        } catch {
          BALANCE.state = { ok: false, reason: zh ? '余额未知' : 'balance unavailable' }
        } finally {
          BALANCE.busy = false
          BALANCE.at = Date.now()
          BALANCE.emit()
        }
        return BALANCE.state
      },
    }

    function useBalance() {
      const [snap, setSnap] = useState(() => ({ state: BALANCE.state, busy: BALANCE.busy }))
      useEffect(() => {
        const listener = (state, busy) => setSnap({ state, busy })
        BALANCE.listeners.add(listener)
        setSnap({ state: BALANCE.state, busy: BALANCE.busy })
        return () => { BALANCE.listeners.delete(listener) }
      }, [])
      return snap
    }

    /* ───────────── 每轮用量共享仓 ─────────────
       会话探针（register 在 conversation.session.header.actions）把 Chat 快照里
       每轮 turn-tail 的 tokenUsage 汇总到这里；票据、电费单、怪话都读它。
       只用内存，不落盘；切会话时按 sessionId 分开。 */
    const STORE = {
      sessions: new Map(),
      listeners: new Set(),
      active: null,
      setActive(sessionId) {
        if (!sessionId || STORE.active === sessionId) return
        STORE.active = sessionId
        STORE.report({ kind: 'active', sessionId })
      },
      report(entry) {
        for (const listener of STORE.listeners) {
          try {
            listener(entry)
          } catch {
            /* 单个订阅者出错不影响其它 */
          }
        }
      },
    }

    function publishTurns(sessionId, turns, running) {
      if (!sessionId || !Array.isArray(turns)) return
      const prev = STORE.sessions.get(sessionId)
      // 只有观测到本会话曾经 running，后续新增轮次才算“现场完成”；
      // 首次历史快照只建基线，不回放票和播报。
      const live = !!(prev && prev.live) || !!running
      const signature = JSON.stringify(turns)
      if (prev && prev.signature === signature && prev.running === !!running && prev.live === live) return
      STORE.sessions.set(sessionId, { turns, running: !!running, live, signature, at: Date.now() })
      if (prev && prev.live) {
        const known = new Map(prev.turns.map((turn) => [turn.seq, turn]))
        for (const turn of turns) {
          const before = known.get(turn.seq)
          if (!before) {
            STORE.report({ kind: 'turn', sessionId, turn })
          } else if (JSON.stringify(before) !== JSON.stringify(turn)) {
            // 中断轮先以 pending 入票；迟到 usage 原地结算，不重新出纸。
            STORE.report({ kind: 'turn-update', sessionId, turn })
          }
        }
      }
      STORE.report({ kind: 'sync', sessionId, turns, running: !!running })
    }

    function useTurns(sessionId) {
      const [turns, setTurns] = useState(() => (sessionId && STORE.sessions.get(sessionId) ? STORE.sessions.get(sessionId).turns : []))
      useEffect(() => {
        if (!sessionId) {
          setTurns([])
          return undefined
        }
        const listener = (entry) => {
          if (entry.sessionId !== sessionId) return
          if (entry.kind === 'sync') setTurns(entry.turns)
        }
        STORE.listeners.add(listener)
        const current = STORE.sessions.get(sessionId)
        setTurns(current ? current.turns : [])
        return () => { STORE.listeners.delete(listener) }
      }, [sessionId])
      return turns
    }

    function useRunning(sessionId) {
      const [running, setRunning] = useState(() => {
        const cur = sessionId ? STORE.sessions.get(sessionId) : null
        return !!(cur && cur.running)
      })
      useEffect(() => {
        if (!sessionId) {
          setRunning(false)
          return undefined
        }
        const listener = (entry) => {
          if (entry.sessionId !== sessionId) return
          if (entry.kind === 'sync') setRunning(!!entry.running)
        }
        STORE.listeners.add(listener)
        const cur = STORE.sessions.get(sessionId)
        setRunning(!!(cur && cur.running))
        return () => { STORE.listeners.delete(listener) }
      }, [sessionId])
      return running
    }

    /* ───────────── 宿主元素锚定 ─────────────
       皮肤要贴着宿主的页签栏和顶栏，只能量它们的盒子。
       量不到就退回固定位置，绝不阻塞渲染。 */
    function useHostRect(selector, fallback) {
      const [rect, setRect] = useState(fallback)
      useEffect(() => {
        let alive = true
        let frame = 0
        let last = ''
        const measure = () => {
          if (!alive) return
          frame = 0
          try {
            const el = document.querySelector(selector)
            if (el) {
              const box = el.getBoundingClientRect()
              const next = { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height }
              const key = `${Math.round(next.left)},${Math.round(next.top)},${Math.round(next.width)},${Math.round(next.height)}`
              if (key !== last) {
                last = key
                setRect(next)
              }
            }
          } catch {
            /* 选择器写错时不要炸 */
          }
        }
        const schedule = () => {
          if (frame || !alive) return
          frame = requestAnimationFrame(measure)
        }
        schedule()
        window.addEventListener('resize', schedule)
        document.addEventListener('scroll', schedule, true)
        const timer = window.setInterval(schedule, 800)
        return () => {
          alive = false
          if (frame) cancelAnimationFrame(frame)
          window.clearInterval(timer)
          window.removeEventListener('resize', schedule)
          document.removeEventListener('scroll', schedule, true)
        }
      }, [selector])
      return rect
    }

    /* ───────────── 样式 ───────────── */

    function css() {
      return `
@font-face{
  font-family:'HDD Brand';
  src:url('${ASSET}/font/brand-heavy.ttf') format('truetype');
  font-weight:400; font-style:normal; font-display:swap;
}
@font-face{
  font-family:'ZZZ Hongmeng Bold';
  src:url('/dsh-hdd-console/assets/font/zzz-hongmeng-bold.woff2') format('woff2');
  font-weight:400; font-style:normal; font-display:swap;
}
@font-face{
  font-family:'ZZZ Hongmeng Light';
  src:url('/dsh-hdd-console/assets/font/zzz-hongmeng-light.woff2') format('woff2');
  font-weight:400; font-style:normal; font-display:swap;
}
:root{
  color-scheme:dark;
  --hdd-ink:#08090b; --hdd-shell:#15171b; --hdd-shell2:#1b1e23; --hdd-edge:#3b3f47; --hdd-edge2:#565b64;
  --hdd-text:#e9ecf1; --hdd-dim:#98a0ae; --hdd-lime:#d7ee57; --hdd-orange:#ff8a3d; --hdd-amber:#ffbe29;
  --hdd-cyan:#6fd8e6; --hdd-red:#f2502b; --hdd-blue:#2f63d8; --hdd-paper:#e7e2d3; --hdd-paper-ink:#23262b;
  --hdd-ticket-font:'ZZZ Hongmeng Light','ZZZ Hongmeng Bold','印品鸿蒙体',system-ui,sans-serif;
}
body{
  background-color:#0a0d13;
  background-image:
    radial-gradient(circle at 50% -10%, #29364a33, transparent 62%),
    radial-gradient(#ffffff05 1px, transparent 1.4px);
  background-size:auto, 4px 4px;
}
::selection{background:var(--hdd-lime);color:#101208}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:#0a0b0d}
::-webkit-scrollbar-thumb{background:#3a3e46;border-radius:6px;border:2px solid #0a0b0d}
::-webkit-scrollbar-thumb:hover{background:#565b64}

/* 宿主侧栏与页签栏不再做旧 CSS 魔改，交由 dsh-hdd-console 独立渲染层负责；
   关掉 Console 时宿主保持干净原版。 */

/* ── 中间列：灰蓝监视器 ── */
[class*="_centerCol"]{
  background:
    radial-gradient(ellipse at 58% -18%, #2a3a55aa, transparent 60%),
    radial-gradient(ellipse at 10% 110%, #1a2333, transparent 55%),
    linear-gradient(180deg,#1a2131,#151b28 62%,#121824);
}
[class*="_titleRow"]{color:#eef1f6}
[class*="_crumbs"]{color:#8c939d}
[class*="_headerActions"]{padding-right:var(--hdd-printer-reserve,310px);padding-left:8px}
[class*="_headerCorner"]{opacity:.7}

/* ── 对话区：正宗《绝区零》敲敲 IM 聊天气泡（皇家亮蓝纯白字右尖角 + 媒体/视频/文件 IM 气泡卡片） ── */
@keyframes hdd-kk-bubble-in{from{opacity:.72;transform:translateY(4px) scale(.985)}to{opacity:1;transform:none}}
[data-message-bubble]{
  position:relative;
  background:linear-gradient(180deg,#1e62ff,#1653e8)!important;
  color:#ffffff!important;
  border:0!important;
  border-radius:18px 4px 18px 18px!important;
  box-shadow:0 4px 14px #09216666,inset 0 1px 0 #70a6ff55!important;
  padding:10px 16px!important;line-height:1.6!important;font-weight:600!important;
  animation:hdd-kk-bubble-in .18s cubic-bezier(.22,1,.36,1);
}
[data-message-bubble] a,[data-message-bubble] code{
  color:#ffe600!important;background:#0a226666!important;border-radius:6px!important;padding:1px 5px!important;
}
/* 通过敲敲提问卡提交后的“回答记录气泡”（QuestionReplyView）：严格排除外层 _bubbleWidth，避免双层套娃 */
[data-question-reply] [class*="_bubble"]:not([class*="_bubbleWidth"]){
  background:linear-gradient(180deg,#1e62ff,#1653e8)!important;
  color:#ffffff!important;
  border:0!important;
  border-radius:18px 4px 18px 18px!important;
  box-shadow:0 4px 14px #09216666,inset 0 1px 0 #70a6ff55!important;
  padding:12px 16px!important;
  animation:hdd-kk-bubble-in .18s cubic-bezier(.22,1,.36,1);
}
[data-question-reply] [class*="_question"]{
  background:#091f5966!important;
  border-left:3px solid #ffe600!important;
  border-radius:8px!important;
  padding:6px 10px!important;
  margin-bottom:8px!important;
  color:#dbe8ff!important;
}
[data-question-reply] [class*="_header"]{
  color:#ffe600!important;font-weight:800!important;font-size:11px!important;letter-spacing:.04em!important;
}
[data-question-reply] [class*="_answer"],
[data-question-reply] [class*="_text"]{
  color:#ffffff!important;font-weight:700!important;font-size:14px!important;line-height:1.55!important;
}
/* IM 附件行：图片/视频/文件独立气泡化（与敲敲亮蓝聊天气泡同语汇） */
[data-message-attachments]{
  display:flex!important;flex-wrap:wrap!important;justify-content:flex-end!important;gap:8px!important;
  margin-bottom:6px!important;
}
/* 图片附件：大圆角 IM 媒体气泡 + 敲敲亮蓝描边 */
[data-message-attachments] button:has(img),
[data-message-attachments] [class*="_image"]:has(img){
  border-radius:16px 4px 16px 16px!important;
  border:2px solid #1e62ff!important;
  background:#090c14!important;
  overflow:hidden!important;
  box-shadow:0 6px 18px #0008,0 0 0 1px #5c96ff33!important;
  transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease!important;
}
[data-message-attachments] button:has(img):hover,
[data-message-attachments] [class*="_image"]:has(img):hover{
  transform:translateY(-2px)!important;
  border-color:#ffe600!important;
  box-shadow:0 8px 22px #000a,0 0 0 2px #ffe60044!important;
}
/* 视频 / 文件附件卡：深黑机壳 + 亮蓝图标底托 + 黄绿扩展名/大小标签 */
[data-message-attachments] [class*="_fileCard"]{
  display:inline-flex!important;align-items:center!important;gap:10px!important;
  padding:8px 13px 8px 9px!important;
  background:linear-gradient(180deg,#131929,#0d121f)!important;
  border:2px solid #1e62ff!important;
  border-radius:16px 4px 16px 16px!important;
  box-shadow:0 6px 16px #0008,inset 0 1px 0 #5b92ff33!important;
  color:#f5f8ff!important;
  transition:border-color .16s ease,transform .14s ease!important;
}
[data-message-attachments] [class*="_fileCard"]:hover{
  border-color:#ffe600!important;transform:translateY(-1px)!important;
}
[data-message-attachments] [class*="_fileIcon"]{
  width:32px!important;height:32px!important;padding:6px!important;box-sizing:border-box!important;
  border-radius:10px!important;background:#1858f0!important;color:#ffffff!important;flex:none!important;
}
[data-message-attachments] [class*="_fileName"]{
  color:#ffffff!important;font-weight:700!important;font-size:12.5px!important;
}
[data-message-attachments] [class*="_fileMeta"]{
  color:#d8ef3b!important;font-weight:800!important;font-size:10.5px!important;letter-spacing:.04em!important;
}
/* @ 引用文件路径胶囊（视频/文档引用同样呈现 IM 附件感） */
[class*="_userStack"] [class*="_referenceSummary"]{
  display:inline-flex!important;align-items:center!important;gap:6px!important;
  padding:4px 11px!important;margin-top:4px!important;
  background:#0f1628!important;border:1.5px solid #245ce0!important;
  border-radius:12px 4px 12px 12px!important;
  color:#cfe0ff!important;font-size:11.5px!important;font-weight:700!important;
}
/* ═══════ Fairy 对话模式总开关：data-fairy-mode="0" 时恢复 DSH 默认对话风格 ═══════ */
html[data-fairy-mode="0"] [data-chat-flow-kind="assistant-step"]{
  background:transparent!important;color:inherit!important;border:0!important;
  border-radius:0!important;padding:0!important;line-height:inherit!important;box-shadow:none!important;font-size:inherit!important;font-weight:inherit!important;
}
html[data-fairy-mode="0"] [data-chat-flow-kind="assistant-step"]::before{
  content:none!important;display:none!important;background:none!important;padding:0!important;margin:0!important;font:inherit!important;
}
html[data-fairy-mode="0"] [data-message-bubble]{
  background:transparent!important;border:0!important;border-radius:0!important;color:inherit!important;
  box-shadow:none!important;padding:0!important;font:inherit!important;
}
html[data-fairy-mode="0"] [data-message-bubble] a,[data-fairy-mode="0"] [data-message-bubble] code{color:inherit!important;background:transparent!important;border:0!important;border-radius:0!important;padding:0!important}
html[data-fairy-mode="0"] [data-message-attachments] > *,html[data-fairy-mode="0"] [data-message-attachments] [class*="_fileCard"]{background:transparent!important;border:1px solid #333a44!important;border-radius:8px!important;box-shadow:none!important;color:#e5e6ea!important}
html[data-fairy-mode="0"] [data-message-attachments] [class*="_fileName"],html[data-fairy-mode="0"] [data-message-attachments] [class*="_fileMeta"]{color:#c2c7d0!important}
html[data-fairy-mode="0"] .hdd-turnstamp{display:none!important}
html[data-fairy-mode="0"] .hdd-boo,.html[data-fairy-mode="0"] .hdd-running-wrap,.html[data-fairy-mode="0"] .hdd-running-label{display:none!important}
html[data-fairy-mode="0"] [data-chat-running] [class*="runningContent"] > [class*="runningIcon"]{display:inline-block!important}
html[data-fairy-mode="0"] [data-chat-running] [class*="runningContent"] > [class*="runningText"]{display:inline-block!important;color:inherit!important;background:transparent!important;border:0!important;box-shadow:none!important}
html[data-fairy-mode="0"] .hdd-ceye-quip{display:none!important}

[data-chat-flow-kind="assistant-step"]{
  background:transparent;color:#e2e8f2;border:0;
  border-radius:0;padding:0;line-height:1.7;
  box-shadow:none;
}
[data-chat-flow-kind="assistant-step"]::before{
  content:'Fairy III';
  display:inline-flex;align-items:center;
  height:20px;padding-left:24px;margin-bottom:5px;
  background:url('/dsh-fairy-hdd/assets/scene/fairy-avatar.webp') left center / 18px 18px no-repeat;
  font:800 11.5px/20px system-ui,-apple-system,"PingFang SC",sans-serif;letter-spacing:.05em;
  color:#abc1ed;
}
/* 宿主在「运行中」状态行上方画的一条 0.5px 分隔线；改成 H.D.D. 的虚线缝线 */
[class*="_runningDivider"]{
  height:1px!important;
  background:repeating-linear-gradient(90deg,#d7ee5755 0 4px,transparent 4px 9px)!important;
  opacity:.55!important;
}
[class*="_runningText"]{color:#aab2bd;font-style:italic}
[class*="_toBottom"]{background:#111418;border:2px solid #3b4048;color:#e9ecf1;border-radius:999px}

/* ── 发音台：黑色胶囊机壳 + 绝区零小纸飞机发送键（仅限普通输入框，严格隔离 QuestionComposer 与 ApprovalCard） ── */
[class*="_composerSeat"] [class*="_card"]:not([data-question-key] [class*="_card"]):not([data-approval-key] [class*="_card"]){
  background:linear-gradient(180deg,#0b0d11,#08090c);
  border:3px solid #3a3e46;border-radius:20px;
  box-shadow:inset 0 0 0 2px #101318, 0 3px 0 #000c;
}
[class*="_composerSeat"] [class*="_input"]:not([data-question-key] [class*="_input"]):not([data-approval-key] [class*="_input"]){color:#e9ecf1}
[class*="_composerSeat"] [class*="_placeholder"]:not([data-question-key] [class*="_placeholder"]):not([data-approval-key] [class*="_placeholder"]){color:#78808c}
[class*="_composerSeat"] [class*="_row"]:not([data-question-key] [class*="_row"]):not([data-approval-key] [class*="_row"]){border-top:1px solid #1d2026;padding-top:6px}
/* 会话区底部偶发的 1px 分隔线：不是我们的元素，先把这几层的边框/阴影/伪元素都清掉 */
[class*="_composerSeat"],[class*="_composerStack"],[class*="_toBottomSlot"]{border:0!important;box-shadow:none!important}
[class*="_composerSeat"]::before,[class*="_composerSeat"]::after,
[class*="_composerStack"]::before,[class*="_composerStack"]::after,
[class*="_toBottomSlot"]::before,[class*="_toBottomSlot"]::after{display:none!important;content:none!important}
[class*="_toBottomSlot"]{background:transparent!important}
[class*="_composerSeat"] [class*="_tools"],
[class*="_composerSeat"] [class*="_standardControls"]{color:#9aa2ad}
/* 1:1 复刻绝区零发送按钮：白名单精确锁死在普通输入框工具行 _row 内的 _primary，绝不误伤任何审批卡/选择卡「允许」「确定」等文字按钮 */
[class*="_composerSeat"] [class*="_row"] [class*="_primary"]:not([data-question-key] [class*="_primary"]):not([data-approval-key] [class*="_primary"]):not([class*="_actionRow"] [class*="_primary"]){
  position:relative!important;
  width:38px;height:38px;border-radius:50%;corner-shape:round;
  background:#c8eb00;
  border:3px solid #3c4048;color:#0e1108;
  box-shadow:inset 0 0 0 3px #090b0d, 0 2px 6px #000a;
  display:grid;place-items:center;
  transition:background .16s ease, transform .1s ease, box-shadow .16s ease, border-color .16s ease;
}
[class*="_composerSeat"] [class*="_row"] [class*="_primary"]:not([data-question-key] [class*="_primary"]):not([data-approval-key] [class*="_primary"]):not([class*="_actionRow"] [class*="_primary"]):hover{
  background:#daf524;border-color:#525864;
  box-shadow:inset 0 0 0 3px #090b0d, 0 2px 8px #000a, 0 0 12px #c8eb0044;
}
[class*="_composerSeat"] [class*="_row"] [class*="_primary"]:not([data-question-key] [class*="_primary"]):not([data-approval-key] [class*="_primary"]):not([class*="_actionRow"] [class*="_primary"]):active{transform:translateY(1.5px) scale(.96)}
[class*="_composerSeat"] [class*="_row"] [class*="_primary"]:not([data-question-key] [class*="_primary"]):not([data-approval-key] [class*="_primary"]):not([class*="_actionRow"] [class*="_primary"]):disabled{opacity:.48}
/* 仅在普通发送态（非停止方块 rect、非发送中转圈 data-sending、非继续/重试三角 _continueIcon）替换原生箭头为矢量纸飞机 */
[class*="_composerSeat"] [class*="_row"] [class*="_primary"]:not([data-question-key] [class*="_primary"]):not([data-approval-key] [class*="_primary"]):not([class*="_actionRow"] [class*="_primary"]):not([data-sending]):not(:has(rect)):not(:has([class*="_continueIcon"])) > svg{
  opacity:0!important;width:0!important;height:0!important;
}
[class*="_composerSeat"] [class*="_row"] [class*="_primary"]:not([data-question-key] [class*="_primary"]):not([data-approval-key] [class*="_primary"]):not([class*="_actionRow"] [class*="_primary"]):not([data-sending]):not(:has(rect)):not(:has([class*="_continueIcon"]))::after{
  content:'';position:absolute;inset:0;margin:auto;width:19px;height:19px;pointer-events:none;
  background:center / 100% 100% no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M19.8 4.6L2.8 11.0L8.5 13.7Z' fill='%230d1007' stroke='%230d1007' stroke-width='1.25' stroke-linejoin='round' stroke-linecap='round'/%3E%3Cpath d='M20.8 5.6L10.7 14.8L10.1 19.7L12.9 16.9L17.0 20.1Z' fill='%230d1007' stroke='%230d1007' stroke-width='1.25' stroke-linejoin='round' stroke-linecap='round'/%3E%3C/svg%3E");
  transform:translate(-0.5px, 0.5px);
}
[class*="_composerSeat"] [class*="_trailingActive"]{color:var(--hdd-orange)}

/* ── 浮层（皮肤自己的部件） ── */
.hdd-layer{position:fixed;inset:0;pointer-events:none;z-index:40}
.hdd-layer > *{pointer-events:auto}
html:has([data-rightbar-fullscreen]) .hdd-printerwrap,
html:has([data-rightbar-fullscreen]) .hdd-eyeanchor,
html:has([data-rightbar-fullscreen]) .hdd-ferry,
html:has([data-global-panel]) .hdd-printerwrap{display:none!important}

.hdd-plaque{width:100%;max-width:150px}
.hdd-crt::after{
  content:'';position:absolute;inset:0;pointer-events:none;
  background:repeating-linear-gradient(0deg,#00000000 0 2px,#00000038 2px 3px);
  mix-blend-mode:multiply;opacity:.55;
}
.hdd-crt::before{
  content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;
  background:radial-gradient(ellipse at 30% 8%,#ffffff26,transparent 42%),
              radial-gradient(ellipse at 50% 120%,#00000055,transparent 60%);
}
.hdd-flicker{animation:hdd-flicker 6.5s steps(1,end) infinite}
@keyframes hdd-flicker{0%,96%,100%{opacity:1}97%{opacity:.86}98%{opacity:1}99%{opacity:.92}}
.hdd-roll{animation:hdd-roll 7s linear infinite}
@keyframes hdd-roll{from{transform:translateY(-120%)}to{transform:translateY(320%)}}
@media (prefers-reduced-motion: reduce){.hdd-flicker,.hdd-roll{animation:none!important}}

.hdd-boot{position:fixed;inset:0;z-index:80;background:#000;display:grid;place-items:center;pointer-events:auto}
.hdd-boot video{width:100%;height:100%;object-fit:contain;background:#000}
.hdd-boot-skip{
  position:absolute;right:22px;bottom:22px;padding:6px 14px;border-radius:999px;
  background:#0b0c0f;color:#d7dbe2;border:2px solid #4a4f59;font-weight:800;font-size:12px;
}
.hdd-boot-skip:hover{border-color:var(--hdd-lime);color:var(--hdd-lime)}

/* 通讯眼与眼后播报横条（原型点阵质感 + 从眼后滑出/收回） */
.hdd-eyeanchor{display:flex;align-items:center;pointer-events:none}
.hdd-comEye{
  width:36px;height:36px;border-radius:50%;border:3px solid #2c3037;flex:none;
  background:
    radial-gradient(circle at 58% 62%,#fff 0 7%,transparent 9%),
    radial-gradient(circle,#0a1c50 0 20%,#fff 22% 34%,#153987 36% 57%,#ebf3ff 59% 67%,#172f6b 69%);
  box-shadow:0 1px 3px #000a, 0 0 0 1px #00000080;
  cursor:pointer;transition:transform .12s ease;
}
.hdd-comEye:hover{transform:scale(1.06)}
.hdd-comEye:focus-visible{outline:3px solid var(--hdd-lime);outline-offset:2px}
.hdd-quip{
  width:max-content;max-width:min(700px,calc(100vw - 120px));min-height:36px;height:auto;box-sizing:border-box;
  display:inline-flex;align-items:center;flex-wrap:wrap;gap:2px;
  white-space:normal;word-break:break-word;
  background:radial-gradient(#ffffff0d .75px,transparent 1px) 0 0/4px 4px,linear-gradient(180deg,#1d1f24,#121418);
  border:2.5px solid #4c5059;border-radius:999px;corner-shape:round;padding:7px 38px 7px 18px;
  color:#f5f7fb;font:italic 800 12.5px/1.45 system-ui,-apple-system,"PingFang SC",sans-serif;letter-spacing:.02em;
  box-shadow:inset 0 0 0 2px #090a0e,0 6px 18px #000b;
  animation:hdd-quip-in .28s cubic-bezier(.22,1,.36,1);
  pointer-events:auto;-webkit-app-region:no-drag;app-region:no-drag;
}
.hdd-quip em{font-style:italic;color:#ffad2e;font-weight:900;margin:0 1px}
.hdd-quip[data-tone="done"]{border-color:#58606d;color:#f5f7fb;box-shadow:inset 0 0 0 2px #090a0e,0 6px 18px #000b,0 0 14px #ffad2e24}
.hdd-quip[data-tone="error"]{border-color:var(--hdd-red);color:#ffd9cf}
@keyframes hdd-quip-in{from{clip-path:inset(0 0 0 100% round 999px)}to{clip-path:inset(0 0 0 0 round 999px)}}
.hdd-quip[data-leaving="1"]{animation:hdd-quip-out .22s ease-in forwards}
@keyframes hdd-quip-out{to{clip-path:inset(0 0 0 100% round 999px)}}
@media (prefers-reduced-motion: reduce){.hdd-quip{animation:none!important}}

/* 潜望大眼：复刻版问候场景——毛玻璃底 + 居中眼徽 + 三行怪话；输入后滑回右上通讯眼 */
.hdd-dive-stage{position:fixed;inset:0;pointer-events:none;z-index:41;color:#eef8ff;-webkit-font-smoothing:antialiased}
.hdd-dive-screen{position:absolute;inset:0;overflow:hidden;background:#02040c;opacity:0;filter:blur(0);transition:opacity 1.25s ease,filter 1.25s ease}
.hdd-dive-stage.is-greet .hdd-dive-screen{opacity:1;pointer-events:auto;cursor:pointer}
.hdd-dive-stage:not(.is-greet) .hdd-dive-screen{filter:blur(7px)}
.hdd-dive-hero{position:absolute;inset:0;background:url('/dsh-fairy-hdd/assets/scene/greet-bg.webp') center/cover no-repeat;opacity:0;transform:scale(1.04);filter:brightness(1.9) contrast(1.05) saturate(1.02) blur(14px);transition:opacity 1.9s ease,transform 14s ease-out}
.hdd-dive-stage.is-greet .hdd-dive-hero{opacity:.96;transform:scale(1.01)}
.hdd-dive-hero::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(122% 106% at 50% 46%,rgba(0,0,0,.26) 0%,rgba(0,0,0,.55) 58%,rgba(0,0,0,.87) 86%,#000 100%)}
.hdd-dive-veil{position:absolute;inset:0;pointer-events:none;background:radial-gradient(58% 52% at 50% 42%,transparent 12%,rgba(2,5,13,.45) 72%,rgba(2,5,13,.92) 100%),linear-gradient(180deg,rgba(2,5,13,.62),transparent 32%,rgba(2,5,13,.78))}
.hdd-dive-core{position:absolute;left:0;top:0;width:42px;height:42px;transform-origin:0 0;opacity:0;will-change:transform;transition:transform 1.35s cubic-bezier(.62,0,.22,1),opacity .55s ease}
.hdd-dive-stage.is-live .hdd-dive-core{opacity:1}
.hdd-dive-float{width:100%;height:100%}
.hdd-dive-stage.is-greet .hdd-dive-float{animation:hdd-dive-float 5.2s ease-in-out infinite}
.hdd-dive-eyeball,.hdd-dive-eyeball svg{display:block;width:100%;height:100%}
.hdd-dive-eyeball svg .fhd-lid-shape{transform:translateY(-96px);transition:transform .5s cubic-bezier(.32,.72,.24,1)}
.hdd-dive-eyeball.is-running svg .fhd-lid-shape{transform:translateY(-10px)}
@keyframes hdd-dive-float{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-7px) scale(1.02)}}
.hdd-dive-copy{position:absolute;left:50%;top:calc(42vh + clamp(132px,min(32vmin,34vh),330px) / 2 + clamp(14px,3.4vh,54px));transform:translateX(-50%);width:min(820px,90vw);text-align:center;opacity:0;transition:opacity .6s ease}
.hdd-dive-stage.is-greet .hdd-dive-copy{opacity:1}
.hdd-dive-kicker{font-size:clamp(8px,.78vw,9.5px);letter-spacing:.44em;text-indent:.44em;color:rgba(150,172,255,.82);margin-bottom:clamp(6px,1.4vh,14px)}
.hdd-dive-titlewrap{text-align:center;margin-bottom:clamp(24px,4.4vh,56px)}
.hdd-dive-title{font-size:clamp(18px,min(3.1vw,4.6vh),38px);font-weight:700;letter-spacing:.045em;line-height:1.06;color:#fff}
.hdd-dive-titlezh{margin-top:6px;font-size:clamp(10px,min(1.15vw,1.7vh),15px);letter-spacing:.34em;text-indent:.34em;color:rgba(168,224,255,.92)}
.hdd-dive-lines{display:flex;flex-direction:column;gap:clamp(4px,.9vh,8px);padding:0 clamp(14px,3vw,28px);text-wrap:balance;font-size:clamp(13px,min(1.7vw,2.6vh),22px);line-height:1.52;color:#eef8ff}
.hdd-dive-lines span{opacity:0;transform:translateY(10px);animation:hdd-dive-line .75s cubic-bezier(.2,.7,.2,1) forwards;white-space:pre-wrap}
.hdd-dive-lines span:nth-child(1){animation-delay:.55s}
.hdd-dive-lines span:nth-child(2){animation-delay:1.15s}
.hdd-dive-lines span:nth-child(3){animation-delay:1.75s}
@keyframes hdd-dive-line{to{opacity:1;transform:none}}
.hdd-dive-sub{margin-top:clamp(6px,1.4vh,16px);font-size:clamp(7px,.66vw,8.5px);letter-spacing:.32em;text-indent:.32em;color:rgba(122,178,230,.6)}
.hdd-dive-tap{margin-top:14px;font-size:10px;letter-spacing:.2em;color:rgba(255,201,60,.85);animation:hdd-dive-blink 1.6s ease-in-out infinite}
@keyframes hdd-dive-blink{50%{opacity:.35}}
.hdd-dive-skip{position:absolute;right:clamp(12px,2.4vw,30px);bottom:clamp(10px,2.6vh,26px);pointer-events:auto;background:none;border:0;font:inherit;font-size:9.5px;letter-spacing:.26em;color:rgba(150,200,235,.55);cursor:pointer;padding:8px;opacity:0;transition:opacity .4s ease}
.hdd-dive-stage.is-greet .hdd-dive-skip{opacity:1}
.hdd-dive-skip:hover{color:#9fefff}
@media (max-width:820px){.hdd-dive-copy{width:92vw}.hdd-dive-lines{font-size:clamp(11px,2.55vw,15px);padding:0 18px;line-break:strict}}
@media (max-height:620px){.hdd-dive-kicker{display:none}.hdd-dive-lines{font-size:clamp(12px,min(1.7vw,2.9vh),18px)}.hdd-dive-sub{display:none}}
@media (prefers-reduced-motion:reduce){
  .hdd-dive-core,.hdd-dive-screen,.hdd-dive-hero,.hdd-dive-copy,.hdd-dive-skip{transition:none!important}
  .hdd-dive-float,.hdd-dive-tap,.hdd-dive-lines span{animation:none!important;opacity:1!important;transform:none!important}
}
/* 新会话 hero 区（Lord 原样）：鱼标隐藏、标题辉光、网格辉光底；眼徽本体由电费单滑到标题上方 */
[class*="_headline"] [class*="_fishHitbox"]{display:none!important}
[class*="_headline"] [class*="_titleGroup"]>span:first-child{letter-spacing:.06em;text-shadow:0 0 20px rgba(87,232,255,.42)}
.hdd-hero{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.hdd-hero-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(74,108,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(74,108,255,.05) 1px,transparent 1px);background-size:48px 48px;-webkit-mask-image:radial-gradient(80% 70% at 50% 40%,#000 30%,transparent 100%);mask-image:radial-gradient(80% 70% at 50% 40%,#000 30%,transparent 100%)}
.hdd-hero-glow{position:absolute;inset:0;background:radial-gradient(46% 34% at 50% 34%,rgba(23,53,122,.3),transparent 72%),radial-gradient(30% 22% at 80% 10%,rgba(215,238,87,.05),transparent 72%)}
@media (prefers-reduced-motion:reduce){.hdd-ferry{transition:box-shadow .22s ease,transform .14s ease}}

/* 小票机（三档自适应：宽屏 288px 完整机身 / 中屏精简机身 / 窄列单颗迷你票机按钮，不压挡顶部可操作控件，仅实体部件扣 no-drag） */
.hdd-printerwrap{pointer-events:none}
.hdd-printer,.hdd-printer *,.hdd-printer-mini,.hdd-printer-mini *,.hdd-paperout,.hdd-paperout *,.hdd-mini-bill,.hdd-mini-bill *{pointer-events:auto;-webkit-app-region:no-drag!important;app-region:no-drag!important}
.hdd-printer{position:relative;z-index:2;box-sizing:border-box;display:flex;align-items:center;gap:8px;min-width:288px;height:48px;padding:5px 12px 15px;border-radius:10px;
  background:#0c0d0f;color:#eeeadd;border:2px solid #3a3b3f;
  box-shadow:inset 0 4px #f2d33b,inset 0 5px #8a7418,0 2px 0 #090b0e,0 8px 20px #0008;
  transition:min-width .18s ease,padding .18s ease,height .18s ease}
.hdd-printer[data-density="compact"]{min-width:162px;height:44px;padding:4px 10px 13px;gap:6px}
.hdd-printer[data-density="compact"] .hdd-printer-logo{height:19px}
.hdd-printer[data-density="compact"] .hdd-printer-mouth{left:12px;right:12px;bottom:3px;height:7px}
.hdd-printer-mini{
  position:relative;z-index:2;box-sizing:border-box;display:inline-flex;align-items:center;gap:5px;
  height:32px;padding:3px 9px 7px;border-radius:9px;cursor:pointer;
  background:#0c0d0f;color:#f2eee0;border:2px solid #3f424a;
  box-shadow:inset 0 3px #f2d33b,0 2px 0 #090b0e,0 6px 16px #0009;
  font:800 11px/1 system-ui,sans-serif;transition:border-color .14s ease,transform .12s ease;
}
.hdd-printer-mini::after{
  content:'';position:absolute;left:8px;right:8px;bottom:2px;height:3px;border-radius:2px;
  background:#040708;border-top:1.5px solid #f2d33b;
}
.hdd-printer-mini:hover{border-color:#d8ef3b;color:#d8ef3b}
.hdd-printer-mini:active{transform:translateY(1px)}
.hdd-printer-mini i{font-style:normal;font-size:12px;line-height:1}
.hdd-printer-mini b{font-variant-numeric:tabular-nums;font-size:11px;color:#d8ef3b}
.hdd-printerwrap[data-density="mini"] .hdd-paperout{left:auto;right:0;width:min(220px,calc(100vw - 24px))}
/* 窄列紧凑总账单浮卡：三栏分屏下点击迷你票机弹出，干净利落不遮挡对话 */
.hdd-mini-bill{
  position:absolute;right:0;top:38px;z-index:12;
  width:min(220px,calc(100vw - 24px));box-sizing:border-box;
  padding:10px 12px;border-radius:12px;
  background:#0d1018;color:#eef3fc;
  border:2px solid #3c424d;border-top:3.5px solid #f2d33b;
  box-shadow:0 14px 32px #000c;
  font:600 11.5px/1.45 system-ui,-apple-system,"PingFang SC",sans-serif;
}
.hdd-mini-bill-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:6px;margin-bottom:6px;border-bottom:1px dashed #2a3140}
.hdd-mini-bill-head b{font:900 11px/1 system-ui;letter-spacing:.08em;color:#f2d33b}
.hdd-mini-bill-head button{width:20px;height:20px;padding:0;border:0;border-radius:6px;background:transparent;color:#93a0b5;font:800 13px/1 system-ui;cursor:pointer}
.hdd-mini-bill-head button:hover{color:#fff;background:#1a2030}
.hdd-mini-bill-total{font:400 16px/1.2 var(--hdd-ticket-font);color:#d8ef3b;margin-bottom:6px;font-variant-numeric:tabular-nums}
.hdd-mini-bill-row{display:flex;justify-content:space-between;gap:8px;color:#b8c3d6;font-size:11px;padding:2px 0;font-variant-numeric:tabular-nums}
.hdd-mini-bill-row b{color:#f3f7ff;font-weight:700}
.hdd-printer-mouth{position:absolute;left:16px;right:16px;bottom:4px;height:8px;border:1px solid #363d40;border-top:2px solid #f2d33b;border-radius:5px;background:#040708;z-index:3;pointer-events:none;box-shadow:inset 0 2px 3px #000}
.hdd-gauge{display:inline-flex;align-items:center;gap:4px;color:#c6e577;font:800 11px/1 system-ui;white-space:nowrap}
.hdd-gauge svg{width:24px;height:14px;overflow:visible}
.hdd-gauge svg path{fill:none;stroke-width:4.5;stroke-dasharray:4.6 2.2}
.hdd-gauge .track{stroke:#495151}
.hdd-gauge .lit{stroke:currentColor;display:none}
.hdd-gauge[data-period="valley"] .valley,.hdd-gauge[data-period="peak"] .peak{display:inline}
.hdd-gauge .needle{fill:#e7e8d8;stroke:none;transform-origin:26px 26px;rotate:-58deg;transition:rotate .5s cubic-bezier(.3,1.6,.5,1)}
.hdd-gauge[data-period="peak"]{color:#ffad5c}
.hdd-gauge[data-period="peak"] .needle{rotate:58deg}
.hdd-gauge[data-period="unknown"]{color:#b6bcc6}
.hdd-gauge[data-period="unknown"] .needle{display:none}
.hdd-gauge circle{fill:#ecede4}
.hdd-printer-name{display:flex;align-items:center;gap:6px;line-height:1}
.hdd-printer-name b{font-family:'HDD Brand','Arial Black',sans-serif;font-size:14px;letter-spacing:-.02em;color:#faf9f4;text-shadow:0 2px 0 #000}
.hdd-printer-name i{font-style:normal;font-size:8px;letter-spacing:.24em;color:#9aa1ab}
.hdd-printer-logo{height:23px;width:auto;display:block;margin:-3px -1px -3px -2px}

/* 后台委托：活动行尾一颗「Fairy 代行」小眼徽（纯装饰，状态文字仍由宿主给） */
[class*="_rowLineLive"]:not([class*="_rowSettled"])::after{
  content:'';flex:none;width:11px;height:11px;margin-left:6px;border-radius:50%;
  background:
    radial-gradient(circle at 58% 60%,#fff 0 10%,transparent 12%),
    radial-gradient(circle,#0a1c50 0 22%,#f4f8ff 24% 38%,#17357a 40% 62%,#e8f1ff 64% 72%,#142a63 74%);
  box-shadow:0 0 0 1px #00000090,0 0 7px #9bff5a88;
  animation:hdd-eye-pulse 2.4s ease-in-out infinite;
}
@keyframes hdd-eye-pulse{0%,100%{opacity:.65;transform:scale(.92)}50%{opacity:1;transform:scale(1.06)}}
@media (prefers-reduced-motion: reduce){[class*="_rowLineLive"]::after{animation:none!important;opacity:.9}}
.hdd-printer-slot{width:20px;height:10px;border-radius:3px;background:#050607;box-shadow:inset 0 2px 3px #000;border-top:2px solid #605a3c}
.hdd-printer-slot::after{content:'';display:block;height:2px;margin-top:2px;background:var(--hdd-amber);opacity:.8}
.hdd-printer-btn{width:22px;height:20px;border-radius:6px;border:1px solid #4d535e;background:#0b0c0f;color:#e9e4cf;display:grid;place-items:center;font-size:10px;cursor:pointer;margin-left:auto}
.hdd-printer-btn:hover{border-color:var(--hdd-lime);color:var(--hdd-lime)}
.hdd-printer-count{display:flex;align-items:baseline;gap:2px;font-variant-numeric:tabular-nums;color:#cfd4dc;margin-left:2px}
.hdd-printer-count b{font-size:12px;font-weight:900}
.hdd-printer-count small{font-size:9px;color:#9aa1ab}
.hdd-printer-dots{display:flex;gap:3px;align-items:center;flex:none}
.hdd-printer-dots i{
  position:relative;width:14px;height:14px;border-radius:50%;background:#f4f4f2;
  box-shadow:0 0 0 1.5px #111;display:block;
}
.hdd-printer-dots i.play::after{
  content:'';position:absolute;left:5px;top:3.5px;border-left:5px solid #111;border-block:3.5px solid transparent;
}
.hdd-printer-dots i.pause::after{
  content:'';position:absolute;left:4.5px;top:4px;width:1.6px;height:6px;background:#111;box-shadow:3px 0 #111;
}

/* 出纸口裁切窗口：精准对齐黑色出票口槽内沿（z-index:4 从黑槽中吐出） + 物理吐纸/自动收回动画 */
.hdd-paperout{position:absolute;left:20px;right:20px;top:39px;overflow:hidden;padding:0 8px 18px;margin:0 -8px;pointer-events:none;z-index:4}
.hdd-receipt{position:relative;pointer-events:auto;filter:drop-shadow(0 7px 11px #000b);animation:hdd-ticket-feed .88s linear;will-change:transform}
.hdd-receipt.is-settled{animation:none;transform:none;will-change:auto}
.hdd-receipt.is-retracting{animation:hdd-ticket-retract .36s cubic-bezier(.4,0,1,1) forwards;will-change:transform}
@keyframes hdd-ticket-feed{
  0%{transform:translateY(-100%)}
  35%{transform:translateY(-62%)}
  45%{transform:translateY(-58%)}
  100%{transform:translateY(0)}
}
@keyframes hdd-ticket-retract{
  from{transform:translateY(0)}
  to{transform:translateY(-104%)}
}
@media (prefers-reduced-motion: reduce){.hdd-receipt,.hdd-receipt.is-retracting{animation:none!important}}
/* 双层 mask：上半实心纸面 + 底部 6px 透空锯齿带，彻底消除底部灰影穿帮 */
.hdd-ticket{
  position:relative;box-sizing:border-box;width:100%;margin:0;top:0;left:auto;
  padding:15px 14px 20px;color:#2e312c;
  background:linear-gradient(#c6c1ae,#f3eedd 12px,#e9e2ce);
  -webkit-mask:
    linear-gradient(#000 0 0) top / 100% calc(100% - 6px) no-repeat,
    conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg) bottom / 12px 6px repeat-x;
  mask:
    linear-gradient(#000 0 0) top / 100% calc(100% - 6px) no-repeat,
    conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg) bottom / 12px 6px repeat-x;
  font:400 14px/1.5 var(--hdd-ticket-font);font-variant-numeric:tabular-nums;
  pointer-events:auto;
}
.hdd-ticket:before{
  content:'';position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(#1f1c1444,transparent 7px),repeating-linear-gradient(0deg,#736c5610 0 1px,transparent 1px 4px);
}
.hdd-ticket-title{margin:0;text-align:center;font:400 16px/1.3 var(--hdd-ticket-font);letter-spacing:.16em;color:#2b2e29}
.hdd-ticket-mono{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;font:400 9.5px/1.6 var(--hdd-ticket-font);letter-spacing:.06em;color:#4b4e45}
.hdd-ticket hr{border:0;border-top:1px dashed #797a6e;margin:8px 0}
.hdd-ticket-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12.5px;line-height:1.8;color:#2e312c}
.hdd-ticket-row.head{font-size:11px;color:#55584e}
.hdd-ticket-row span{white-space:nowrap}
.hdd-ticket-row b{font:400 12.5px/1.8 var(--hdd-ticket-font);font-variant-numeric:tabular-nums;text-align:right;color:#1d2024;white-space:nowrap}
.hdd-ticket-row.head b{font:inherit;font-size:11px;color:#55584e}
.hdd-ticket-total{display:flex;justify-content:space-between;align-items:baseline;gap:6px;color:#2e312c;min-width:0}
.hdd-ticket-total span{font-weight:800;font-size:13px;white-space:nowrap;flex:none}
.hdd-ticket-total strong{font:400 17px/1.2 var(--hdd-ticket-font);font-variant-numeric:tabular-nums;white-space:nowrap;letter-spacing:-.02em;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:right}
.hdd-ticket-sum{display:block;text-align:right;font:400 11px/1.6 var(--hdd-ticket-font);font-variant-numeric:tabular-nums;color:#56594e}
.hdd-ticket-row.balance b{font-weight:400;font-size:14px}
.hdd-ticket-endrule{border-top:1px solid #969586;margin:9px 0 0}
.hdd-ticket-stamp{
  position:absolute;right:12px;top:48px;transform:rotate(-8deg);
  border:2px solid #b23a22;color:#b23a22;border-radius:4px;padding:1px 6px;font-weight:900;font-size:10px;
}
.hdd-ticket-close{position:absolute;right:8px;top:8px;width:20px;height:20px;border-radius:50%;border:0;background:transparent;color:#43463d;font-size:15px;line-height:1;cursor:pointer;z-index:2}
.hdd-ticket-close:hover{background:#00000012;color:#1d2024}

/* 电费单 / 伊埃斯小卡 */
.hdd-bill{
  width:308px;background:
    repeating-linear-gradient(135deg,#191b20 0 3px,#1c1e24 3px 6px);
  border:3px solid #4a4e57;border-radius:14px;box-shadow:0 14px 40px #000c,inset 0 1px 0 #ffffff10;
  color:#e9ecf1;padding:10px 12px 12px;font-size:12px;
}
.hdd-bill-head{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #34373f;padding-bottom:6px;margin-bottom:8px}
.hdd-bill-head b{font-family:'HDD Brand','Arial Black',sans-serif;font-size:15px;letter-spacing:-.02em}
.hdd-bill-head i{font-style:normal;font-size:9px;letter-spacing:.2em;color:#9aa1ab}
.hdd-bill-screen{background:#070a0d;border:2px solid #2c3038;border-radius:9px;padding:8px 10px;box-shadow:inset 0 2px 6px #000}
.hdd-bill-screen small{display:block;color:#98a0ae;font-size:9px;letter-spacing:.14em}
.hdd-bill-balance{font-family:'HDD Brand','Arial Black',sans-serif;font-size:24px;line-height:1.2;color:#f2f4f8}
.hdd-bill-balance[data-unknown="1"]{font-family:inherit;font-size:15px;font-weight:800;color:#9aa1ab}
.hdd-bill-rows{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
.hdd-bill-cell{background:#101216;border:1px solid #2c3038;border-radius:7px;padding:5px 8px}
.hdd-bill-cell span{display:block;color:#8d95a1;font-size:9px;letter-spacing:.06em}
.hdd-bill-cell strong{font-variant-numeric:tabular-nums;font-size:15px}
.hdd-bill-detail{margin-top:8px;border-top:1px dashed #363a43;padding-top:6px}
.hdd-bill-detail .hdd-ticket-row{color:#cfd5df;padding:4px 6px;border-radius:6px}
.hdd-bill-detail .hdd-ticket-row:hover{background:#232832;color:#f3f6fa}
.hdd-bill-detail .hdd-ticket-row b{color:#eef2f7}
.hdd-bill-detail summary{cursor:pointer;color:#aab2be;font-size:11px;font-weight:800}
.hdd-bill-detail div{display:flex;justify-content:space-between;gap:8px;color:#cfd5df;font-variant-numeric:tabular-nums;margin-top:3px}
.hdd-bill-foot{display:flex;align-items:center;gap:6px;margin-top:9px;padding-top:7px;border-top:1px solid #34373f}
.hdd-bill-foot label{display:flex;align-items:center;gap:5px;color:#aab2be;font-size:11px}
.hdd-bill-foot button{
  margin-left:auto;background:#0b0c0f;border:2px solid #464b55;border-radius:999px;color:#e7eaef;
  padding:3px 10px;font-size:11px;font-weight:800
}
.hdd-bill-foot button:hover{border-color:var(--hdd-lime);color:var(--hdd-lime)}
.hdd-bill-state{color:#aab2be;font-size:11px;font-style:italic;margin-top:7px}

[data-hdd-flash]{
  outline:2px solid var(--hdd-lime)!important;outline-offset:4px;border-radius:10px;
  background-color:#d7ee5710;
}

/* 窄窗口：先收小票机的装饰，再让出顶栏空间 */
@media (max-width: 960px){
  .hdd-printer-dots{display:none}
  [class*="_headerActions"]{padding-right:128px}
}
@media (max-width: 720px){
  .hdd-printer-slot,.hdd-printer-count{display:none}
  [class*="_headerActions"]{padding-right:96px}
}
@media (max-width: 600px){
  .hdd-printer{display:none}
  [class*="_headerActions"]{padding-right:8px}
}

/* 会走动的大眼徽（带播报脉冲与 no-drag） */
.hdd-ferry{
  width:42px;height:42px;border-radius:50%;corner-shape:round;cursor:pointer;touch-action:none;
  border:3px solid #2f333a;
  background:
    radial-gradient(circle at 60% 64%,#fff 0 6%,transparent 8%),
    radial-gradient(circle,#0a1a4a 0 18%,#f4f8ff 21% 33%,#17357a 35% 56%,#e8f1ff 58% 66%,#142a63 68%);
  box-shadow:0 0 0 3px #000000b0,0 6px 20px #000a,0 0 22px #4a6cff44;
  transition:left 1.35s cubic-bezier(.62,0,.22,1),top 1.35s cubic-bezier(.62,0,.22,1),transform .14s ease,box-shadow .22s ease;
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
}
.hdd-ferry:hover{transform:scale(1.06)}
.hdd-ferry:active{transform:scale(.96)}
.hdd-ferry[data-pulse="done"]{animation:hdd-ferry-pulse-done .7s cubic-bezier(.22,1,.36,1)}
.hdd-ferry[data-pulse="chat"]{animation:hdd-ferry-pulse-chat .55s cubic-bezier(.22,1,.36,1)}
@keyframes hdd-ferry-pulse-done{
  0%{transform:scale(1);box-shadow:0 0 0 3px #000000b0,0 0 0 0 #d7ee57cc,0 0 22px #4a6cff44}
  38%{transform:scale(1.12,0.88);box-shadow:0 0 0 3px #000000b0,0 0 0 11px #d7ee5722,0 0 28px #d7ee57aa}
  100%{transform:scale(1);box-shadow:0 0 0 3px #000000b0,0 0 0 18px #d7ee5700,0 0 22px #4a6cff44}
}
@keyframes hdd-ferry-pulse-chat{
  0%{transform:scale(1);box-shadow:0 0 0 3px #000000b0,0 0 0 0 #7698d8cc}
  45%{transform:scale(1.08,0.92);box-shadow:0 0 0 3px #000000b0,0 0 0 9px #7698d822}
  100%{transform:scale(1);box-shadow:0 0 0 3px #000000b0,0 0 0 14px #7698d800}
}
.hdd-bill,.hdd-bill *{-webkit-app-region:no-drag!important;app-region:no-drag!important}
.hdd-seg{display:inline-flex;gap:4px;flex:none}
.hdd-seg button{height:26px;padding:0 9px;border-radius:7px;border:1px solid #3a404a;background:#101318;color:#aab3c0;font:700 11px/1 system-ui;cursor:pointer}
.hdd-seg button:hover{border-color:#687283;color:#eef2f7}
.hdd-seg button.is-on{background:var(--hdd-lime);border-color:var(--hdd-lime);color:#12140a}

/* 伊埃斯 */
.hdd-pet{position:fixed;width:104px;height:auto;z-index:30;cursor:grab;touch-action:none;filter:drop-shadow(0 6px 8px #0007)}
.hdd-pet:active{cursor:grabbing}
.hdd-pet-host{width:100%;height:100%;display:grid;place-items:end center}
.hdd-pet-off{width:26px;height:26px;border-radius:50%;border:2px solid #454a53;background:#0b0c0f;color:#8f97a2;font-size:12px;line-height:1;display:grid;place-items:center}
.hdd-pet-error{position:fixed;right:14px;bottom:48px;z-index:55;box-sizing:border-box;max-width:min(360px,calc(100vw - 28px));padding:9px 12px;border:1px solid #9b673d;background:#17130fee;color:#ffd49a;font:12px/1.45 ui-monospace,Menlo,monospace;box-shadow:0 8px 24px #0008}
.hdd-pet-error-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px}
.hdd-pet-error-actions button{padding:4px 9px;border:1px solid #9b673d;border-radius:4px;background:#2a2018;color:inherit;font:inherit;cursor:pointer}


/* 后台委托入口不再单独打样式：宿主 trigger 的 :has(_count) 选择器会误伤
   子智能体 / 后台任务两个 chip，之前把它们染成荧光绿胶囊。 */
[class*="_panel"]:has([class*="_rowLine"]) {
  background:#07080a;border:3px solid #3a3e46;border-radius:14px;
  box-shadow:0 12px 30px #000b,inset 0 1px 0 #ffffff0e;
}
[class*="_panel"]:has([class*="_rowLine"]) [class*="_sectionHeader"]{
  color:#8f97a2;letter-spacing:.12em;font-size:10px;font-weight:800
}
[class*="_rowLine"] {
  background:#101216;border:1px solid #2c3038;border-radius:999px;padding:3px 9px;margin:3px 0;
}
[class*="_rowLineLive"] { border-color:#4a5326 }
[class*="_rowDot"] { color:var(--hdd-cyan) }
[class*="_rowLineLive"] [class*="_rowDot"] { color:var(--hdd-lime) }
[class*="_rowLine"] [class*="_kind"] { color:#8f97a2;font-weight:800 }
[class*="_rowLine"] [class*="_status"] { font-weight:800;color:#aab2be }
[class*="_rowSettled"] [class*="_status"] { color:#9be08a }


/* ── 宿主提问选项卡（仅在 Console 未接管时兜底；Console 开启时由 dsh-hdd-console 统一渲染敲敲 REPLY） ── */
html:not([data-hdd-console]) [data-question-key]{
  background:transparent;border:0;box-shadow:none;
}
html:not([data-hdd-console]) [data-question-key] > [class*="_card"]{
  background:#0b0e14;
  border:2.5px solid #3d5bf0;
  border-radius:16px;
  box-shadow:0 0 0 1px #000,0 0 26px #3d5bf044,0 16px 40px #000d;
  color:#eef2f7;
}
html:not([data-hdd-console]) [data-question-key] [class*="_header"]{
  background:linear-gradient(180deg,#05070c,#090c12);
  border-bottom:1px solid #3d5bf0;
}
html:not([data-hdd-console]) [data-question-key] [class*="_eyebrow"]{color:#8fb0ff}
html:not([data-hdd-console]) [data-question-key] [class*="_title"],
html:not([data-hdd-console]) [data-question-key] [class*="_questionTitle"]{color:#f2f6ff}
html:not([data-hdd-console]) [data-question-key] [class*="_options"]{gap:6px}
html:not([data-hdd-console]) [data-question-key] [class*="_optionRow"]{
  background:#f4f7ff;border:1px solid #ccd6ea;border-radius:16px;color:#141a2e;
  transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease;
}
html:not([data-hdd-console]) [data-question-key] [class*="_optionRowInteractive"]:hover,
html:not([data-hdd-console]) [data-question-key] [class*="_optionRowInteractive"]:focus-within{
  transform:translateX(-5px);border-color:#f2d33b;box-shadow:0 0 0 2px #f2d33b66;
}
html:not([data-hdd-console]) [data-question-key] [class*="_optionSelected"]{
  background:#d7ee57;border-color:#c9e04a;color:#12140a;
}
html:not([data-hdd-console]) [data-question-key] [class*="_optionLabel"]{color:inherit;font-weight:600}
html:not([data-hdd-console]) [data-question-key] [class*="_description"]{color:#5a6478}
html:not([data-hdd-console]) [data-question-key] [class*="_optionSelected"] [class*="_description"]{color:#3f4a17}
html:not([data-hdd-console]) [data-question-key] [class*="_number"]{
  background:#e8eeff;color:#3d5bf0;border:1px solid #b9c8ec;
}
html:not([data-hdd-console]) [data-question-key] [class*="_optionSelected"] [class*="_number"]{
  background:#12140a;color:#d7ee57;border-color:#12140a;font-weight:800;
}
html:not([data-hdd-console]) [data-question-key] [class*="_checkbox"]::before{border-color:#536073}
html:not([data-hdd-console]) [data-question-key] [class*="_checkboxChecked"]{color:#111408}
html:not([data-hdd-console]) [data-question-key] [class*="_checkboxChecked"]::before{
  background:var(--hdd-lime);border-color:var(--hdd-lime);
}
html:not([data-hdd-console]) [data-question-key] [class*="_badge"]{
  background:#202b18;color:var(--hdd-lime);border:1px solid #485b25;
}
html:not([data-hdd-console]) [data-question-key] [class*="_customRow"]{
  background:#121720;border:1px solid #28313e;border-radius:10px;color:#e7edf5;
}
html:not([data-hdd-console]) [data-question-key] [class*="_customRow"]:hover,
html:not([data-hdd-console]) [data-question-key] [class*="_customRow"]:focus-within,
html:not([data-hdd-console]) [data-question-key] [class*="_customRowActive"]{
  background:#18202c;border-color:#5f84b4;
}
html:not([data-hdd-console]) [data-question-key] [class*="_fieldInput"]{color:#eef2f7;caret-color:var(--hdd-lime)}
html:not([data-hdd-console]) [data-question-key] [class*="_fieldInput"]::placeholder{color:#7c8694}
html:not([data-hdd-console]) [data-question-key] [class*="_iconButton"]{color:#9aa4b2}
html:not([data-hdd-console]) [data-question-key] [class*="_iconButton"]:hover:not(:disabled){
  background:#1d2532;color:#eef2f7;
}
html:not([data-hdd-console]) [data-question-key] [class*="_footerActions"]{gap:8px}
html:not([data-hdd-console]) [data-question-key] [class*="_waitButton"]{
  background:#121720;border:1px solid #3a4658;border-radius:8px;color:#dbe6f5;font-weight:600;
}
html:not([data-hdd-console]) [data-question-key] [class*="_waitButton"]:hover{border-color:var(--hdd-lime);color:var(--hdd-lime)}

/* 设置页 */
.hdd-set{padding:6px 2px 12px;max-width:640px}
.hdd-set-head{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.hdd-set-head svg,.hdd-set-head .hdd-plaque-img{width:120px;height:auto;flex:none}
.hdd-set-head b{font-family:'HDD Brand','Arial Black',sans-serif;font-size:18px;letter-spacing:-.01em}
.hdd-set-head i{font-style:normal;font-size:10px;letter-spacing:.22em;color:var(--hdd-dim)}
.hdd-set-row{
  display:flex;align-items:center;gap:12px;padding:10px 12px;margin-bottom:8px;
  background:#0c0d10;border:2px solid #2e323a;border-radius:12px;
}
.hdd-set-row .hdd-set-label{flex:1;min-width:0}
.hdd-set-row .hdd-set-label b{display:block;color:#e9ecf1;font-size:13px}
.hdd-set-row .hdd-set-label span{display:block;color:#8e96a2;font-size:11px;margin-top:2px}
.hdd-switch{
  width:44px;height:24px;border-radius:999px;border:2px solid #3f444d;background:#14171c;
  position:relative;flex:none;transition:background .15s ease,border-color .15s ease;
}
.hdd-switch::after{
  content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;
  background:#8b939f;transition:transform .15s ease,background .15s ease;
}
.hdd-switch[aria-checked="true"]{background:var(--hdd-lime);border-color:#0a0b0d}
.hdd-switch[aria-checked="true"]::after{transform:translateX(18px);background:#101208}
.hdd-set-btn{
  background:#0b0c0f;border:2px solid #464b55;border-radius:999px;color:#e7eaef;
  padding:4px 12px;font-size:12px;font-weight:800;flex:none
}
.hdd-set-btn:hover{border-color:var(--hdd-lime);color:var(--hdd-lime)}
.hdd-set-note{color:#8e96a2;font-size:11px;line-height:1.6;margin-top:10px}
.hdd-set-block{
  background:#0c0d10;border:2px solid #2e323a;border-radius:12px;padding:10px 12px;margin:10px 0;
}
.hdd-set-block b{display:block;color:#e9ecf1;font-size:13px;margin-bottom:2px}
.hdd-set-block > span{display:block;color:#8e96a2;font-size:11px;line-height:1.55}
.hdd-price-row{display:grid;grid-template-columns:1.5fr .8fr .8fr .8fr 24px;gap:6px;margin-top:7px;align-items:center}
.hdd-price-input{
  background:#07080a;border:1px solid #3a3e46;border-radius:8px;color:#e9ecf1;
  padding:4px 7px;font-size:11px;min-width:0;width:100%;
}
.hdd-price-input:focus{outline:2px solid var(--hdd-lime);outline-offset:1px}
.hdd-price-remove{
  width:24px;height:24px;border-radius:50%;border:1px solid #454a53;background:#0b0c0f;color:#9aa1ab;
  font-size:12px;line-height:1;
}
.hdd-price-remove:hover{border-color:var(--hdd-red);color:var(--hdd-red)}
.hdd-price-foot{display:flex;align-items:center;gap:8px;margin-top:9px}
.hdd-price-currency{width:96px;flex:none}
`
    }

    /* ───────────── 主题值（固定暗色） ───────────── */
    const TOKENS = {
      '--dsw-alias-bg-base': { dark: '#0b0c0f', light: '#0b0c0f' },
      '--dsw-alias-bg-layer-1': { dark: '#121417', light: '#121417' },
      '--dsw-alias-bg-layer-2': { dark: '#181b20', light: '#181b20' },
      '--dsw-alias-bg-overlay': { dark: '#0c0e11', light: '#0c0e11' },
      '--dsw-alias-border-l1': { dark: '#2e323a', light: '#2e323a' },
      '--dsw-alias-border-l2': { dark: '#464b55', light: '#464b55' },
      '--dsw-alias-brand-primary': { dark: '#d7ee57', light: '#d7ee57' },
      '--dsw-alias-label-primary': { dark: '#e9ecf1', light: '#e9ecf1' },
      '--dsw-alias-label-secondary': { dark: '#98a0ae', light: '#98a0ae' },
      '--dsw-alias-state-error-primary': { dark: '#ff6a4d', light: '#ff6a4d' },
      '--dsw-alias-state-idle-primary': { dark: '#7d8592', light: '#7d8592' },
      '--dsw-alias-state-success-primary': { dark: '#8ccf5e', light: '#8ccf5e' },
      '--dsw-alias-state-warn-primary': { dark: '#ffbe29', light: '#ffbe29' },
      '--dsw-specific-sidebar-fill': { dark: '#070809', light: '#070809' },
      '--dsw-specific-bubble': { dark: '#1a212b', light: '#1a212b' },
      '--dsw-alias-markdown-code-block': { dark: '#090b0e', light: '#090b0e' },
    }

    /* 品牌字体就位后再画字标，字体没到也能看 */
    let brandReady = false
    function ensureBrandFont() {
      if (brandReady) return
      brandReady = true
      try {
        if (document.fonts && document.fonts.load) {
          document.fonts.load('900 20px "HDD Brand"').catch(() => {})
        }
      } catch {
        /* 旧浏览器忽略 */
      }
    }

    /* ───────────── 1. 侧栏牌匾 ───────────── */
    const PlaqueSvg = React.memo(function PlaqueSvg(props) {
      const size = (props && props.height) || 0
      return h('span', {
        className: 'hdd-plaqueboard',
        style: size ? { '--hdd-brand-h': size + 'px' } : undefined,
        'aria-hidden': 'true',
        dangerouslySetInnerHTML: { __html: PLAQUE_SVG },
      })
    })

    /** 侧栏品牌位只有 24px，牌匾缩到那里会糊；这里给一枚同源的方寸徽章。 */
    const HddEyeGlyph = React.memo(function HddEyeGlyph() {
      return h(
        'svg',
        { viewBox: '0 0 36 36', width: 28, height: 28, 'aria-hidden': 'true', style: { display: 'block' } },
        h('circle', { cx: 18, cy: 18, r: 15, fill: 'none', stroke: '#9aa1ab', 'stroke-width': 2 }),
        h('ellipse', { cx: 18, cy: 18, rx: 9.4, ry: 6.2, fill: '#0d0f13' }),
        h('ellipse', { cx: 18, cy: 18, rx: 8.8, ry: 5.6, fill: '#eef1f4' }),
        h('circle', { cx: 18, cy: 18, r: 4.2, fill: '#2f63d8' }),
        h('circle', { cx: 18, cy: 18, r: 1.9, fill: '#0b1226' }),
        h('circle', { cx: 16.6, cy: 16.4, r: 1, fill: '#ffffff' }),
      )
    })

    const HddBadgeMark = React.memo(function HddBadgeMark() {
      return h(
        'svg',
        { className: 'hdd-badge', viewBox: '0 0 36 36', width: 24, height: 24, role: 'img', 'aria-label': 'H.D.D. System' },
        h('circle', { cx: 18, cy: 17.4, r: 13.6, fill: '#11151b', stroke: '#ebeae2', 'stroke-width': 2.6 }),
        h('path', { d: 'M2.6 16.6h30.8l-1.1 8.2H3.7z', fill: '#ebeae2' }),
        h(
          'g',
          { fill: '#11151b', transform: 'translate(7.6 18.3) skewX(-10)' },
          h('path', { d: 'M0 0h2.2v1.9h3.5V0h2.2v5.6h-2.2v-1.8H2.2v1.8H0z' }),
          h('path', { d: 'M9.4 0h4.6v5.6H9.4zm2.2 1.8v2h2.2V1.8z' }),
          h('path', { d: 'M16.6 0h4.6v5.6h-4.6zm2.2 1.8v2h2.2V1.8z' }),
        ),
        h('text', { x: 18, y: 30.6, 'text-anchor': 'middle', fill: '#dfe3e8', 'font-family': 'ui-monospace,Menlo,monospace', 'font-size': 4.6, 'font-weight': 800, 'letter-spacing': 1.1 }, 'SYSTEM'),
      )
    })

    function HddBrandMark(props) {
      ensureBrandFont()
      const replay = () => {
        try {
          window.dispatchEvent(new CustomEvent('hdd:replay-boot'))
        } catch {
          /* 忽略 */
        }
      }
      const label = activeLocale() === 'zh' ? '重播 H.D.D. 开机片' : 'Replay the H.D.D. boot film'
      // 宿主的品牌位本身是「新建会话」按钮：这里用 span 当按钮并掐掉冒泡，
      // 免得点牌匾时顺手开一个新会话。
      const hit = (event) => {
        event.preventDefault()
        event.stopPropagation()
        replay()
      }
      return h(
        'span',
        {
          className: 'hdd-brandhit',
          role: 'button',
          tabIndex: 0,
          onClick: hit,
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') hit(event)
          },
          title: label,
          'aria-label': label,
        },
        h('img', {
          className: 'hdd-plaqueboard-img',
          src: ASSET + '/brand/hdd-plaque.svg',
          alt: 'H.D.D. System',
          draggable: false,
        }),
      )
    }

    function HddBrandName() {
      ensureBrandFont()
      // 设计稿的牌匾自带 H.D.D. / SYSTEM 字标，名称位留空
      return null
    }

    /* ───────────── 2. 开机片 ───────────────────── */
    function BootFilm() {
      const [open, setOpen] = useState(false)
      const [muted, setMuted] = useState(true)
      // 与潜望大眼共享开机片状态：片尾之前大眼不抢屏
      useEffect(() => { BOOT.set(open) }, [open])
      const video = useRef()
      const timer = useRef()

      const close = useCallback(() => {
        setOpen(false)
        ls.set(LS.boot, '1')
        try {
          if (video.current) {
            video.current.pause()
            video.current.removeAttribute('src')
            video.current.load()
          }
        } catch {
          /* 忽略 */
        }
        try {
          if (timer.current) window.clearTimeout(timer.current)
        } catch {
          /* 忽略 */
        }
      }, [])

      const play = useCallback(() => {
        setOpen(true)
        ss.set(LS.boot, '0')
        try {
          if (timer.current) window.clearTimeout(timer.current)
        } catch {
          /* 忽略 */
        }
        timer.current = window.setTimeout(close, 16000)
      }, [close])

      useEffect(() => {
        const seen = ls.get(LS.boot, '0') === '1'
        const auto = ls.get(LS.bootAuto, '0') === '1'
        if (auto && !seen && !reduced()) play()
        const onReplay = () => play()
        window.addEventListener('hdd:replay-boot', onReplay)
        return () => {
          window.removeEventListener('hdd:replay-boot', onReplay)
          try {
            if (timer.current) window.clearTimeout(timer.current)
          } catch {
            /* 忽略 */
          }
        }
      }, [play])

      useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') close()
        }
        window.addEventListener('keydown', onKey)
        return () => { window.removeEventListener('keydown', onKey) }
      }, [open, close])

      useEffect(() => {
        if (!open) return undefined
        const node = video.current
        if (!node) return undefined
        try {
          node.muted = muted
          node.currentTime = 0
          const started = node.play()
          if (started && started.catch) {
            started.catch(() => {
              /* 浏览器拦自动播放：保持静音，等用户点按 */
              try {
                node.muted = true
                node.play().catch(() => {})
              } catch {
                /* 忽略 */
              }
            })
          }
        } catch {
          /* 忽略 */
        }
        return undefined
      }, [open])

      useEffect(() => {
        if (!open) return undefined
        const unmute = () => setMuted(false)
        window.addEventListener('pointerdown', unmute, { once: true })
        window.addEventListener('keydown', unmute, { once: true })
        return () => {
          window.removeEventListener('pointerdown', unmute)
          window.removeEventListener('keydown', unmute)
        }
      }, [open])

      if (!open) return null
      return h(
        'div',
        { className: 'hdd-boot', role: 'dialog', 'aria-label': activeLocale() === 'zh' ? 'H.D.D. 开机片' : 'H.D.D. boot film' },
        h('video', {
          ref: video,
          src: ASSET + '/boot/hdd-boot.mp4',
          muted,
          playsInline: true,
          preload: 'auto',
          onEnded: close,
          onError: close,
        }),
        h('button', { type: 'button', className: 'hdd-boot-skip', onClick: close }, activeLocale() === 'zh' ? '跳过开机' : 'Skip'),
      )
    }

    /* ───────────── 2.5 公共状态与 hero 行为 ─────────────
       HERO：hero.frame 层报上来的「当前是空白首页」，电费单眼徽听它决定停角落还是滑到标题上方；
       DIVE：开机问候场景播映期间电费单眼徽让位；
       BOOT：开机片是否正在播（片尾之前问候不抢屏）。 */
    const HERO = {
      value: false,
      listeners: new Set(),
      set(next) {
        const v = Boolean(next)
        if (v === this.value) return
        this.value = v
        for (const fn of this.listeners) { try { fn(v) } catch { /* 忽略 */ } }
      },
      sub(fn) { this.listeners.add(fn); return () => { this.listeners.delete(fn) } },
    }
    function useHero() {
      const [value, setValue] = useState(HERO.value)
      useEffect(() => HERO.sub(setValue), [])
      return value
    }
    function useConsoleOwnsEye() {
      const read = () => {
        try {
          if (window.__HDD_CONSOLE_OWNS_EYE__) return true
          if (window.__hddConsole && ls.get('hdd.console.shell', '1') !== '0' && ls.get('hdd.console.eye', '1') !== '0') return true
          // 启动瞬间若 Console 尚未挂载完，按本机偏好同步让位，杜绝抢先双播开机问候语音
          if (ls.get('hdd.console.sidebar', '0') === '1' && ls.get('hdd.console.shell', '1') !== '0' && ls.get('hdd.console.eye', '1') !== '0') return true
          return false
        } catch { return false }
      }
      const [owned, setOwned] = useState(read)
      useEffect(() => {
        const onOwner = (event) => setOwned(Boolean(event && event.detail !== undefined ? event.detail : read()))
        window.addEventListener('hdd-console:eye-owner', onOwner)
        setOwned(read())
        return () => window.removeEventListener('hdd-console:eye-owner', onOwner)
      }, [])
      return owned
    }
    function renderQuipParts(text) {
      const source = String(text || '')
      const re = /(第\s*\d+\s*轮|\d+(?:\.\d+)?[kKmM]?\s*token|¥[\d.,]+|\[[^\]]+\]|「[^」]+」)/g
      const parts = []
      let last = 0
      let match
      let idx = 0
      while ((match = re.exec(source))) {
        if (match.index > last) parts.push(source.slice(last, match.index))
        parts.push(h('em', { key: 'hl-' + idx++ }, match[0]))
        last = match.index + match[0].length
      }
      if (last < source.length) parts.push(source.slice(last))
      return parts.length ? parts : source
    }
    const DIVE = {
      out: false,
      listeners: new Set(),
      set(next) {
        const v = Boolean(next)
        if (v === this.out) return
        this.out = v
        for (const fn of this.listeners) { try { fn(v) } catch { /* 忽略 */ } }
      },
      sub(fn) { this.listeners.add(fn); return () => { this.listeners.delete(fn) } },
    }
    const BOOT = {
      open: false,
      listeners: new Set(),
      set(next) {
        const v = Boolean(next)
        if (v === this.open) return
        this.open = v
        for (const fn of this.listeners) { try { fn(v) } catch { /* 忽略 */ } }
      },
      sub(fn) { this.listeners.add(fn); return () => { this.listeners.delete(fn) } },
    }
    let DIVE_GREETED_AT = 0

    /* hero 的标题与「预览版」徽章没有插槽：按界面语言改写成 H.D.D 版本（Lord 同款，低频兜底）。 */
    const HERO_COPY = {
      zh: { headline: '空洞深潜系统', badge: 'H.D.D Ⅲ' },
      en: { headline: 'HOLLOW DEEP DIVE SYSTEM', badge: 'H.D.D III' },
    }
    const CJK_RE = /[\u3400-\u9fff]/

    /* hero.frame 层：shadow 掉宿主像素鲸鱼（priority -1，lowest renders）。
       只保留网格与辉光底；标题上方的眼徽由电费单眼徽本体滑过去（Lord placeHero 原样）。 */
    function HeroArt({ hero, children }) {
      const consoleOwnsEye = useConsoleOwnsEye()
      useEffect(() => { HERO.set(consoleOwnsEye ? false : hero) }, [hero, consoleOwnsEye])
      useEffect(() => () => { HERO.set(false) }, [])
      useEffect(() => {
        if (consoleOwnsEye) return undefined
        const apply = () => {
          try {
            const group = document.querySelector('[class*="_headline"] [class*="_titleGroup"]')
            if (!group) return
            const headline = group.querySelector('span')
            const badge = group.querySelector('[class*="_previewBadge"]')
            const zh = CJK_RE.test((headline && headline.textContent) || '')
              || CJK_RE.test((badge && badge.textContent) || '')
            const copy = zh ? HERO_COPY.zh : HERO_COPY.en
            if (headline && headline.textContent !== copy.headline) headline.textContent = copy.headline
            if (badge && badge.textContent !== copy.badge) badge.textContent = copy.badge
          } catch { /* 忽略 */ }
        }
        apply()
        const timer = window.setInterval(apply, 600)
        return () => window.clearInterval(timer)
      }, [consoleOwnsEye])
      if (consoleOwnsEye) return h('div', { style: { display: 'contents' } }, children)
      return h(
        'div',
        { style: { display: 'contents' } },
        children,
        hero
          ? h('div', { className: 'hdd-hero', 'aria-hidden': 'true' },
              h('div', { className: 'hdd-hero-grid' }),
              h('div', { className: 'hdd-hero-glow' }))
          : null,
      )
    }
    /* ───────────── 3. 通讯眼 + 怪话 ───────────── */
    function CommEye() {
      const lang = activeLocale()
      const sessionId = useActiveSession()
      const running = useRunning(sessionId)
      const center = useHostRect('[class*="_centerCol"]', { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
      const tabs = useHostRect('[class*="_viewTabs"]', { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
      const [quip, setQuip] = useState(null)
      const [leaving, setLeaving] = useState(false)
      const [hover, setHover] = useState(false)
      const hideTimer = useRef()
      const idleAt = useRef(Date.now())
      const lastMoveAt = useRef(0)
      const queue = useRef([])
      const quipRef = useRef(null)
      const runningRef = useRef(false)
      runningRef.current = running
      const sessionRef = useRef(sessionId)
      sessionRef.current = sessionId

      const drain = useCallback(() => {
        let next = queue.current.shift()
        while (next && next.sessionId && next.sessionId !== sessionRef.current) next = queue.current.shift()
        if (next) {
          window.setTimeout(() => {
            if (!next.sessionId || next.sessionId === sessionRef.current) showRef.current(next.text, next.tone)
          }, 120)
          return true
        }
        return false
      }, [])
      const showRef = useRef(() => {})

      const show = useCallback((text, tone) => {
        const kind = tone || 'chat'
        const entry = { text, tone: kind, key: Date.now() + '-' + Math.random().toString(36).slice(2, 6) }
        quipRef.current = entry
        setLeaving(false)
        setQuip(entry)
        idleAt.current = Date.now()
        try { window.dispatchEvent(new CustomEvent('hdd:eye-pulse', { detail: { tone: kind } })) } catch { /* 忽略 */ }
        try {
          if (hideTimer.current) window.clearTimeout(hideTimer.current)
        } catch {
          /* 忽略 */
        }
        hideTimer.current = window.setTimeout(() => {
          setLeaving(true)
          hideTimer.current = window.setTimeout(() => {
            quipRef.current = null
            setQuip(null)
            if (!drain()) idleAt.current = Date.now()
          }, 240)
        }, kind === 'done' ? 4000 : 5500)
      }, [drain])
      showRef.current = show

      const consoleOwnsEye = useConsoleOwnsEye()
      const pendingReport = useRef(null)
      const pendingFallback = useRef(0)

      // 一轮结束后先等小票吐纸并自动收起，收到 hdd:receipt-closed 后 Fairy 再弹出播报（带兜底计时防漏播）
      useEffect(() => {
        const flushReport = (item) => {
          if (!item || item.sessionId !== sessionRef.current) return
          const current = quipRef.current
          if (!current || current.tone !== 'done') show(item.text, 'done')
          else queue.current.push({ text: item.text, tone: 'done', sessionId: item.sessionId })
        }
        const listener = (entry) => {
          if (entry.kind !== 'turn' || entry.sessionId !== sessionId) return
          const turn = entry.turn
          const u = turn.usage || {}
          const line = turn.interrupted
            ? (lang === 'zh' ? `第 ${turn.turn} 轮已中断` : `Turn ${turn.turn} interrupted`)
            : (lang === 'zh'
              ? `第 ${turn.turn} 轮完成 · ${cn(u.totalTokens)} token`
              : `Turn ${turn.turn} done · ${cn(u.totalTokens)} tokens`)
          const item = { seq: turn.seq, text: line, sessionId }
          pendingReport.current = item
          try { if (pendingFallback.current) window.clearTimeout(pendingFallback.current) } catch { /* 忽略 */ }
          pendingFallback.current = window.setTimeout(() => {
            if (pendingReport.current && pendingReport.current.seq === item.seq) {
              const ready = pendingReport.current
              pendingReport.current = null
              flushReport(ready)
            }
          }, 7200)
        }
        const onReceiptClosed = (event) => {
          const seq = event && event.detail && event.detail.seq
          const item = pendingReport.current
          if (!item) return
          if (seq !== undefined && seq !== null && item.seq !== seq) return
          pendingReport.current = null
          try { if (pendingFallback.current) window.clearTimeout(pendingFallback.current) } catch { /* 忽略 */ }
          flushReport(item)
        }
        STORE.listeners.add(listener)
        window.addEventListener('hdd:receipt-closed', onReceiptClosed)
        return () => {
          STORE.listeners.delete(listener)
          window.removeEventListener('hdd:receipt-closed', onReceiptClosed)
          try { if (pendingFallback.current) window.clearTimeout(pendingFallback.current) } catch { /* 忽略 */ }
        }
      }, [lang, show, sessionId])

      useEffect(() => {
        queue.current = []
        pendingReport.current = null
        quipRef.current = null
        setLeaving(false)
        setQuip(null)
        idleAt.current = Date.now()
        try { if (hideTimer.current) window.clearTimeout(hideTimer.current) } catch { /* 忽略 */ }
        try { if (pendingFallback.current) window.clearTimeout(pendingFallback.current) } catch { /* 忽略 */ }
      }, [sessionId])

      // 双轨独立冒泡：
      // ① 日常随机怪话（工作伴随）：按挡位随机区间自然插嘴，不被挪动鼠标清零
      // ② 待机催促怪话（挂机专属）：真正键鼠静止 ≥ 4 分钟后触发专属催促词库，之后每 5~7 分钟再催一句，一旦操作立即清零
      const nextQuipAt = useRef(0)
      const nextIdleAt = useRef(0)
      const lastKeyAt = useRef(0)
      const lastFreqRef = useRef(readQuipFreq())
      useEffect(() => {
        const scheduleAmbient = (freq, initial) => {
          const d = nextQuipDelay(freq)
          if (!d) { nextQuipAt.current = 0; return }
          const factor = initial ? (0.55 + Math.random() * 0.4) : 1
          nextQuipAt.current = Date.now() + Math.round(d * factor)
        }
        lastFreqRef.current = readQuipFreq()
        scheduleAmbient(lastFreqRef.current, true)
        nextIdleAt.current = Date.now() + 240000 // 首次静止满 4 分钟触发待机催促
        const timer = window.setInterval(() => {
          const now = Date.now()
          const freq = readQuipFreq()
          if (freq !== lastFreqRef.current) {
            lastFreqRef.current = freq
            scheduleAmbient(freq, false)
          }
          if (document.visibilityState !== 'visible') return
          if (hover || quipRef.current || runningRef.current) return
          if (document.querySelector('.hdd-ticket, .hdd-bill')) return
          // 优先检查②待机催促（真正键鼠完全静止 ≥ 4 分钟）
          const idleOn = ls.get(LS.idleQuipOff, '0') !== '1'
          if (idleOn && nextIdleAt.current && now >= nextIdleAt.current && now - idleAt.current >= 235000) {
            show(pickIdleQuip(lang), 'chat')
            // 下一次待机催促随机间隔 5~7 分钟；同时把日常随机往后顺延避免连发
            nextIdleAt.current = now + 300000 + Math.floor(Math.random() * 120000)
            if (freq !== 'off') scheduleAmbient(freq, false)
            return
          }
          // 再检查①日常随机怪话（不要求待机，只避开正在连打字的 2.5 秒）
          if (freq === 'off' || !nextQuipAt.current) return
          if (now - lastKeyAt.current < 2500) return
          if (now < nextQuipAt.current) return
          show(pickQuip(lang), 'chat')
          scheduleAmbient(freq, false)
        }, 4000)
        return () => window.clearInterval(timer)
      }, [hover, lang, show])

      useEffect(() => {
        const resetIdle = () => {
          const now = Date.now()
          idleAt.current = now
          nextIdleAt.current = now + 240000
        }
        const resetIdleMove = () => {
          const now = Date.now()
          if (now - lastMoveAt.current < 1500) return
          lastMoveAt.current = now
          idleAt.current = now
          nextIdleAt.current = now + 240000
        }
        const onKey = () => {
          lastKeyAt.current = Date.now()
          resetIdle()
        }
        const onManual = () => {
          const d = nextQuipDelay(readQuipFreq())
          if (d) nextQuipAt.current = Date.now() + d
        }
        window.addEventListener('pointerdown', resetIdle, { passive: true })
        window.addEventListener('pointermove', resetIdleMove, { passive: true })
        window.addEventListener('wheel', resetIdleMove, { passive: true })
        window.addEventListener('keydown', onKey, { passive: true })
        document.addEventListener('visibilitychange', resetIdle)
        window.addEventListener('hdd:quip-request', onManual)
        return () => {
          window.removeEventListener('pointerdown', resetIdle)
          window.removeEventListener('pointermove', resetIdleMove)
          window.removeEventListener('wheel', resetIdleMove)
          window.removeEventListener('keydown', onKey)
          document.removeEventListener('visibilitychange', resetIdle)
          window.removeEventListener('hdd:quip-request', onManual)
          try {
            if (hideTimer.current) window.clearTimeout(hideTimer.current)
          } catch {
            /* 忽略 */
          }
        }
      }, [])

      // 手动怪话请求（面板「听一句」或右键大眼徽）
      useEffect(() => {
        const onRequest = (event) => {
          try { if (event && typeof event.preventDefault === 'function') event.preventDefault() } catch { /* 忽略 */ }
          const detail = event && event.detail
          const text = detail && detail.text ? detail.text : pickQuip(lang)
          show(text, (detail && detail.tone) || 'chat')
        }
        window.addEventListener('hdd:quip-request', onRequest)
        return () => window.removeEventListener('hdd:quip-request', onRequest)
      }, [lang, show])

      // 启动问候：Console 接管大眼与开机问候时不重复打招呼或播语音
      useEffect(() => {
        if (consoleOwnsEye) return undefined
        if (readQuipFreq() === 'off') return undefined
        if (ss.get('hdd.skin.greeted', '0') === '1') return undefined
        // 潜望大眼刚在屏幕中央说过按时段怪话，就不在角落重复一遍
        if (DIVE_GREETED_AT && Date.now() - DIVE_GREETED_AT < 45000) {
          try { ss.set('hdd.skin.greeted', '1') } catch { /* 忽略 */ }
          return undefined
        }
        let timer = 0
        try {
          timer = window.setTimeout(() => {
            if (ss.get('hdd.skin.greeted', '0') === '1') return
            ss.set('hdd.skin.greeted', '1')
            const line = pickGreeting(lang)
            show(line, 'chat')
          }, 1800)
        } catch {
          /* 忽略 */
        }
        return () => {
          try { if (timer) window.clearTimeout(timer) } catch { /* 忽略 */ }
        }
      }, [lang, show])

      const edge = center.right > 0 ? Math.max(8, Math.round(window.innerWidth - center.right)) : 16
      const eyeSize = consoleOwnsEye ? 34 : 42
      const eyeTop = tabs && tabs.height > 0 ? Math.round(tabs.top + (tabs.height - eyeSize) / 2) : 52

      return quip
        ? h(
          'div',
          {
            className: 'hdd-eyeanchor',
            style: { position: 'fixed', right: (edge + (consoleOwnsEye ? 30 : 38)) + 'px', top: (eyeTop + 1) + 'px', zIndex: 47 },
            onMouseEnter: () => setHover(true),
            onMouseLeave: () => setHover(false),
          },
          h('div', { className: 'hdd-quip', 'data-tone': quip.tone, 'data-leaving': leaving ? '1' : '0', key: quip.key }, renderQuipParts(quip.text)),
        )
        : null
    }

    /* ───────────── 3.5 开机问候场景：每次 DSH 启动播一次（复刻 Lord 版，含语音）───────────── */
    /* 居中眼徽矢量：改编自 Fairy-DSH（Apache-2.0），与 assets/scene/eye.svg 同源。 */
    const EYE_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"-1 -1 162 162\"> <defs> <linearGradient id=\"fhd-outer-gradient\" x1=\".2\" y1=\"0\" x2=\".8\" y2=\"1\"> <stop stop-color=\"#3145d6\"/> <stop offset=\".54\" stop-color=\"#2233b2\"/> <stop offset=\"1\" stop-color=\"#2b3cbc\"/> </linearGradient> <!-- One static radial field replaces separate halo strokes, avoiding alpha seams. --> <radialGradient id=\"fhd-sclera-halo-gradient\" gradientUnits=\"userSpaceOnUse\" cx=\"80\" cy=\"80\" r=\"56\" color-interpolation=\"linearRGB\"> <stop offset=\".82\" stop-color=\"#ffffff\" stop-opacity=\"0\"/> <stop offset=\".864\" stop-color=\"#ffffff\" stop-opacity=\".22\"/> <stop offset=\".875\" stop-color=\"#ffffff\" stop-opacity=\".28\"/> <stop offset=\".89\" stop-color=\"#ffffff\" stop-opacity=\".19\"/> <stop offset=\".91\" stop-color=\"#ffffff\" stop-opacity=\".11\"/> <stop offset=\".94\" stop-color=\"#ffffff\" stop-opacity=\".07\"/> <stop offset=\".96\" stop-color=\"#ffffff\" stop-opacity=\".035\"/> <stop offset=\"1\" stop-color=\"#ffffff\" stop-opacity=\"0\"/> </radialGradient> <radialGradient id=\"fhd-outer-halo-gradient\" gradientUnits=\"userSpaceOnUse\" cx=\"80\" cy=\"80\" r=\"79\" color-interpolation=\"linearRGB\"> <stop offset=\".80\" stop-color=\"#ffffff\" stop-opacity=\"0\"/> <stop offset=\".84\" stop-color=\"#ffffff\" stop-opacity=\".10\"/> <stop offset=\".868\" stop-color=\"#ffffff\" stop-opacity=\".28\"/> <stop offset=\".90\" stop-color=\"#ffffff\" stop-opacity=\".18\"/> <stop offset=\".95\" stop-color=\"#ffffff\" stop-opacity=\".06\"/> <stop offset=\".99\" stop-color=\"#ffffff\" stop-opacity=\".02\"/> <stop offset=\"1\" stop-color=\"#ffffff\" stop-opacity=\"0\"/> </radialGradient> <radialGradient id=\"fhd-highlight-halo-gradient\" gradientUnits=\"userSpaceOnUse\" cx=\"98\" cy=\"100.5\" r=\"18\" color-interpolation=\"linearRGB\"> <stop offset=\".53\" stop-color=\"#f5f8fd\" stop-opacity=\"0\"/> <stop offset=\".56\" stop-color=\"#f5f8fd\" stop-opacity=\".16\"/> <stop offset=\".611\" stop-color=\"#f5f8fd\" stop-opacity=\".43\"/> <stop offset=\".72\" stop-color=\"#f5f8fd\" stop-opacity=\".19\"/> <stop offset=\".77\" stop-color=\"#f5f8fd\" stop-opacity=\".12\"/> <stop offset=\".83\" stop-color=\"#f5f8fd\" stop-opacity=\".055\"/> <stop offset=\".89\" stop-color=\"#f5f8fd\" stop-opacity=\".02\"/> <stop offset=\".96\" stop-color=\"#f5f8fd\" stop-opacity=\".004\"/> <stop offset=\"1\" stop-color=\"#f5f8fd\" stop-opacity=\"0\"/> </radialGradient> <clipPath id=\"fhd-lid-cover-clip\"><circle cx=\"80\" cy=\"80\" r=\"56\"/></clipPath> </defs> <!-- 79-unit halo within an 81-unit half-canvas: padding with near-original apparent disc size. --> <g id=\"fhd-fairy\"> <circle id=\"fhd-outer-halo\" cx=\"80\" cy=\"80\" r=\"79\" fill=\"url(#fhd-outer-halo-gradient)\"/> <!-- Only this supporting edge changes with theme; white rim and halo stay white. --> <circle id=\"fhd-contrast-edge\" cx=\"80\" cy=\"80\" r=\"68\" fill=\"none\" stroke=\"#dceaff\" stroke-width=\"1.8\"/> <circle id=\"fhd-outer-disc\" cx=\"80\" cy=\"80\" r=\"68\" fill=\"url(#fhd-outer-gradient)\" stroke=\"#f2fbff\" stroke-width=\"1.2\"/> <g id=\"fhd-corners\" transform=\"rotate(0 80 80)\" fill=\"#1f2573\"> <circle cx=\"80\" cy=\"80\" r=\"51.75\"/> <rect x=\"37\" y=\"37\" width=\"86\" height=\"86\" rx=\"2\" transform=\"rotate(3 80 80)\"/> </g> <g id=\"fhd-eye-anatomy\"><g id=\"fhd-sclera\" transform=\"translate(80 80) scale(1) translate(-80 -80)\"> <circle cx=\"80\" cy=\"80\" r=\"48\" fill=\"#eef0f5\"/> <circle id=\"fhd-sclera-halo\" cx=\"80\" cy=\"80\" r=\"56\" fill=\"url(#fhd-sclera-halo-gradient)\"/> <circle cx=\"80\" cy=\"80\" r=\"48\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\".8\" stroke-opacity=\".16\"/> </g> <g id=\"fhd-iris-outer\" transform=\"translate(80 80) scale(1) translate(-80 -80)\"> <circle cx=\"80\" cy=\"80\" r=\"33\" fill=\"#9daee0\"/> </g> <g id=\"fhd-iris-blue\" transform=\"translate(80 80) scale(1) translate(-80 -80)\"> <circle cx=\"80\" cy=\"80\" r=\"24.15\" fill=\"#eef0f5\"/> <circle cx=\"80\" cy=\"80\" r=\"23.5\" fill=\"#2f74c9\"/> </g> <g id=\"fhd-pupil\" transform=\"translate(80 80) scale(1) translate(-80 -80)\"> <circle cx=\"80\" cy=\"80\" r=\"16.6\" fill=\"none\" stroke=\"#f5f8fd\" stroke-width=\".1\"/> <circle cx=\"80\" cy=\"80\" r=\"16\" fill=\"#2e2f78\"/> </g> <!-- Same phase as blue iris, but painted last (above pupil), as in upstream. --> <g id=\"fhd-highlight\" transform=\"translate(80 80) scale(1) translate(-80 -80)\"> <circle id=\"fhd-highlight-halo\" cx=\"98\" cy=\"100.5\" r=\"18\" fill=\"url(#fhd-highlight-halo-gradient)\"/> <circle id=\"fhd-catchlight-lower-right\" cx=\"98\" cy=\"100.5\" r=\"11\" fill=\"#f5f8fd\"/> </g> </g> <g id=\"fhd-lid-cover\" clip-path=\"url(#fhd-lid-cover-clip)\"><path class=\"fhd-lid-shape\" d=\"M20 60 Q80 90 140 60 V-40 H20 Z\" fill=\"#1f2573\"/></g> </g> </svg>"

    /* 问候语音文件：按时段取 wav；Lord 没有 late 段，落到通用 greet.wav。 */
    const VOICE_FILE = () => {
      const slot = greetSlot()
      return slot === 'late' ? 'greet.wav' : 'greet-' + slot + '.wav'
    }

    /* 场景文案：抬头/标题/首尾行复刻参考版，中间一行换成按时段怪话。 */
    const DIVE_COPY = {
      zh: {
        kicker: 'H.D.D CORE // FAIRY ONLINE',
        title: 'HOLLOW DEEP DIVE SYSTEM',
        titlezh: '空洞深潜系统',
        line1: '检测到主人。Fairy 已就位，置信度 100%。',
        line3: '今天的烂摊子，请交给本系统——这是最优解。',
        sub: 'Ⅲ型总序式集成泛用人工智能 · VOICE LINK ACTIVE',
        tap: '点一下（或按任意键），听 Fairy 打招呼',
        skip: 'SKIP ▸',
      },
      en: {
        kicker: 'H.D.D CORE // FAIRY ONLINE',
        title: 'HOLLOW DEEP DIVE SYSTEM',
        titlezh: 'SYSTEM ONLINE',
        line1: 'Master detected. Fairy is online. Confidence: 100%.',
        line3: 'Today\u2019s mess goes to this system. It is the optimal solution.',
        sub: 'III-Type Omnibus Integrated AI · VOICE LINK ACTIVE',
        tap: 'Tap or press any key to hear Fairy',
        skip: 'SKIP ▸',
      },
    }

    function DiveEye() {
      const consoleOwnsEye = useConsoleOwnsEye()
      const lang = activeLocale()
      const sessionId = useActiveSession()
      const running = useRunning(sessionId)
      const [bootOpen, setBootOpen] = useState(BOOT.open)
      const center = useHostRect('[class*="_centerCol"]', { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 })
      const tabs = useHostRect('[class*="_viewTabs"]', { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 })
      const [phase, setPhase] = useState('hidden') // hidden | greet | return
      const [armed, setArmed] = useState(false)
      const [removed, setRemoved] = useState(true)
      const [enabled, setEnabled] = useState(() => ls.get(LS.diveOff, '0') !== '1')
      const [startupGreet, setStartupGreet] = useState(false)
      const [needTap, setNeedTap] = useState(false)
      const greetRef = useRef('')
      const audioRef = useRef(null)
      const hostVoiceRef = useRef(false)

      const back = useCallback(() => { setPhase((cur) => (cur === 'greet' ? 'return' : cur)) }, [])

      useEffect(() => BOOT.sub(setBootOpen), [])

      useEffect(() => {
        const onToggle = () => setEnabled(ls.get(LS.diveOff, '0') !== '1')
        window.addEventListener('hdd:dive-toggle', onToggle)
        return () => window.removeEventListener('hdd:dive-toggle', onToggle)
      }, [])

      // 启动问候：Console 接管大眼时由 Console 负责播映，避免双播开机问候与双语音。
      useEffect(() => {
        if (consoleOwnsEye) return undefined
        let alive = true
        fetch('/dsh-fairy-hdd/health', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!alive || !data || window.__HDD_CONSOLE_OWNS_EYE__) return
            const runId = String(data.runId || '')
            let last = ''
            try { last = window.localStorage.getItem('hdd.skin.greet-run') || '' } catch { last = '' }
            if (runId && runId !== last) {
              try { window.localStorage.setItem('hdd.skin.greet-run', runId) } catch { /* 忽略 */ }
              setStartupGreet(true)
            }
          })
          .catch(() => { /* 拿不到就不播 */ })
        const onReplay = () => { if (!window.__HDD_CONSOLE_OWNS_EYE__) setStartupGreet(true) }
        window.addEventListener('hdd:dive-replay', onReplay)
        return () => {
          alive = false
          window.removeEventListener('hdd:dive-replay', onReplay)
        }
      }, [consoleOwnsEye])

      const visible = !consoleOwnsEye && enabled && !bootOpen && startupGreet

      useEffect(() => {
        if (visible) {
          greetRef.current = pickGreeting(lang)
          DIVE_GREETED_AT = Date.now()
          DIVE.set(true)
          setNeedTap(false)
          setRemoved(false)
          setArmed(false)
          setPhase('greet')
          requestAnimationFrame(() => { requestAnimationFrame(() => setArmed(true)) })
        } else {
          setPhase((cur) => (cur === 'hidden' ? cur : 'return'))
        }
        return undefined
      }, [visible, lang])

      // 语音与收场节拍（Lord 原版）：13s 锁；播完 +1.9s；被拦→宿主 afplay；再不行点一下出声 30s。
      useEffect(() => {
        if (phase !== 'greet') return undefined
        let alive = true
        hostVoiceRef.current = false
        let lock = window.setTimeout(() => { if (alive) back() }, 13000)
        const audio = new Audio(ASSET + '/scene/voice/' + VOICE_FILE())
        audioRef.current = audio
        audio.volume = 0.95
        audio.onended = () => {
          if (!alive) return
          window.clearTimeout(lock)
          lock = window.setTimeout(() => { if (alive) back() }, 1900)
        }
        audio.play().then(
          () => { if (alive) setNeedTap(false) },
          () => {
            if (!alive) return
            fetch('/dsh-fairy-hdd/greet', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ file: VOICE_FILE() }),
            })
              .then((res) => (res.ok ? res.json() : null))
              .then((data) => {
                if (!alive) return
                if (data && data.ok) {
                  hostVoiceRef.current = true
                  setNeedTap(false)
                  return
                }
                throw new Error('host voice unavailable')
              })
              .catch(() => {
                if (!alive) return
                setNeedTap(true)
                window.clearTimeout(lock)
                lock = window.setTimeout(() => { if (alive) back() }, 30000)
              })
          },
        )
        return () => {
          alive = false
          window.clearTimeout(lock)
          if (hostVoiceRef.current) {
            try {
              fetch('/dsh-fairy-hdd/greet', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ stop: true }),
                keepalive: true,
              }).catch(() => {})
            } catch { /* 忽略 */ }
          }
          try { audio.onended = null; audio.pause() } catch { /* 忽略 */ }
          audioRef.current = null
        }
      }, [phase, back])

      const retryVoice = useCallback(() => {
        const audio = audioRef.current
        if (!audio) return
        audio.play().then(() => setNeedTap(false), () => {})
      }, [])

      // 键盘：被拦时先出声；Esc 收场；语音正常时可打印键直接收场
      useEffect(() => {
        if (phase !== 'greet') return undefined
        const onKey = (event) => {
          if (event.metaKey || event.ctrlKey || event.altKey) return
          if (event.key === 'Escape') { back(); return }
          if (needTap) { retryVoice(); return }
          if (typeof event.key === 'string' && event.key.length === 1) back()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [phase, needTap, retryVoice, back])

      // 归位动画走完：请电费单眼徽回来、轻拍一下；本次启动不再重播
      useEffect(() => {
        if (phase !== 'return') return undefined
        const timer = window.setTimeout(() => {
          DIVE.set(false)
          try { window.dispatchEvent(new CustomEvent('hdd:eye-pulse', { detail: { tone: 'chat' } })) } catch { /* 忽略 */ }
          setStartupGreet(false)
          setRemoved(true)
          setPhase('hidden')
        }, reduced() ? 80 : 1500)
        return () => window.clearTimeout(timer)
      }, [phase])

      if (removed) return null

      const copy = DIVE_COPY[lang === 'en' ? 'en' : 'zh']
      const edge = center.right > 0 ? Math.max(8, Math.round(window.innerWidth - center.right)) : 17
      const eyeTop = tabs && tabs.height > 0 ? Math.round(tabs.top + (tabs.height - 42) / 2) - 8 : 48
      const base = 42
      const vw = window.innerWidth
      const vh = window.innerHeight
      const big = Math.max(132, Math.min(330, Math.round(Math.min(vw * 0.32, vh * 0.34))))
      const greet = armed && phase === 'greet'
      const s = greet ? big / base : 1
      const gx = greet ? vw / 2 - big / 2 : vw - edge - 16 - base
      const gy = greet ? vh * 0.42 - big / 2 : eyeTop

      return h(
        'div',
        {
          className: 'hdd-dive-stage'
            + (greet ? ' is-greet' : '')
            + (armed || phase === 'return' ? ' is-live' : ''),
        },
        h('div', {
          className: 'hdd-dive-screen',
          onClick: () => { if (needTap) retryVoice(); else back() },
        },
          h('div', { className: 'hdd-dive-hero' }),
          h('div', { className: 'hdd-dive-veil' }),
          h('div', { className: 'hdd-dive-copy' },
            h('div', { className: 'hdd-dive-kicker' }, copy.kicker),
            h('div', { className: 'hdd-dive-titlewrap' },
              h('div', { className: 'hdd-dive-title' }, copy.title),
              h('div', { className: 'hdd-dive-titlezh' }, copy.titlezh)),
            h('div', { className: 'hdd-dive-lines' },
              h('span', null, greetRef.current || '')),
            h('div', { className: 'hdd-dive-sub' }, copy.sub),
            h('div', { className: 'hdd-dive-tap' }, copy.tap))),
        h('button', { type: 'button', className: 'hdd-dive-skip', tabIndex: greet ? 0 : -1, onClick: back }, copy.skip),
        h('div', {
          className: 'hdd-dive-core',
          style: { transform: 'translate(' + Math.round(gx) + 'px,' + Math.round(gy) + 'px) scale(' + (Math.round(s * 1000) / 1000) + ')' },
        }, h('div', { className: 'hdd-dive-float' },
          h('span', { className: 'hdd-dive-eyeball' + (running ? ' is-running' : ''), dangerouslySetInnerHTML: { __html: EYE_SVG } }))),
      )
    }

    /* ───────────── 4. 小票机 ───────────── */
    function Ticket(props) {
      const { ticket, dict } = props
      const isSummary = !!ticket.summary
      const u = ticket.usage || {}
      const input = Number(u.uncachedInputTokens !== undefined ? u.uncachedInputTokens : u.inputTokens) || 0
      const output = Number(u.outputTokens) || 0
      const total = ticket.pending ? null : (Number(u.totalTokens) || 0)
      const cache = Number(u.cacheReadTokens) || 0
      const reasoning = Number(u.reasoningTokens) || 0
      const interrupted = !isSummary && !!ticket.interrupted
      const cost = isSummary ? ticket.totalCost : estimateCost(ticket.model, u, readPrices())
      const zh = activeLocale() === 'zh'
      const balanceSnap = useBalance()
      const balance = balanceSnap.state

      const row = (name, value, cls) => h('div', { className: 'hdd-ticket-row' + (cls ? ' ' + cls : '') },
        h('span', null, name), h('b', null, value))
      const token = (n) => `${cn(n)} token`
      const totalText = ticket.pending ? (zh ? '待核算' : 'pending') : token(total)
      const hitRate = isSummary && typeof ticket.hitRate === 'number' ? `${ticket.hitRate}%` : null

      return h(
        'div',
        {
          className: 'hdd-ticket',
          role: 'dialog',
          'aria-label': isSummary ? (zh ? '当前总账单小票' : 'Session total bill receipt') : dict.receipt,
          onMouseEnter: props.onHover,
          onMouseLeave: props.onLeave,
        },
        h('button', {
          type: 'button',
          className: 'hdd-ticket-close',
          'aria-label': dict.close,
          onClick: props.onClose,
        }, '×'),
        interrupted ? h('span', { className: 'hdd-ticket-stamp' }, dict.interrupted) : null,
        h('h3', { className: 'hdd-ticket-title' }, isSummary ? (zh ? '当前总账单' : 'Session Total Bill') : dict.receipt),
        h('small', { className: 'hdd-ticket-mono' }, isSummary
          ? `${dict.receiptSub} ／ ${zh ? '累计 ' + (ticket.rounds || 0) + ' 轮' : (ticket.rounds || 0) + ' rounds'}${ticket.interruptedCount ? (zh ? ' · 中断 ' + ticket.interruptedCount : ' · ' + ticket.interruptedCount + ' intr') : ''}`
          : `${dict.receiptSub} ／ ${zh ? '第 ' + ticket.turn + ' 轮' : 'round ' + ticket.turn} · ${ticket.model || dict.unknownModel}`),
        h('hr'),
        row(zh ? '项目' : 'item', isSummary ? (zh ? '累计用量' : 'total usage') : (zh ? '本轮用量' : 'usage'), 'head'),
        row(dict.input, ticket.pending ? (zh ? '待核算' : 'pending') : token(input)),
        cache > 0 ? row(hitRate ? `${dict.cacheRead}（${hitRate}）` : dict.cacheRead, token(cache)) : null,
        row(reasoning > 0 ? `${dict.output}（${dict.reasoning} ${cn(reasoning)}）` : dict.output, ticket.pending ? (zh ? '待核算' : 'pending') : token(output)),
        h('hr'),
        h('div', { className: 'hdd-ticket-total' },
          h('span', null, isSummary ? (zh ? '累计合计' : 'Session total') : dict.turnTotal),
          h('strong', null, totalText)),
        ticket.pending
          ? h('small', { className: 'hdd-ticket-sum' }, zh ? '已中断 · 等待实际用量' : 'interrupted · waiting for usage')
          : null,
        cost ? row(zh ? '估算金额' : 'Estimated', money(cost.amount, cost.currency)) : null,
        h('hr'),
        h('div', { className: 'hdd-ticket-row balance' },
          h('span', null, dict.balance),
          h('b', null, balanceSnap.busy && !balance ? '…' : balance && balance.ok ? money(balance.amount, balance.currency) : (zh ? '余额未知' : 'unknown'))),
        balance && balance.ok && balance.bonus
          ? row(zh ? '赠送余额' : 'Bonus', money(balance.bonus.amount, balance.bonus.currency))
          : null,
        h('div', { className: 'hdd-ticket-endrule' }),
      )
    }

    function RandomPlayPrinter(props) {
      const lang = activeLocale()
      const dict = T[lang]
      const turns = useTurns(props.sessionId)
      const [ticket, setTicket] = useState(null)
      const [settledReceipt, setSettledReceipt] = useState('')
      const [retracting, setRetracting] = useState(false)
      const receiptKey = ticket ? `${ticket.summary ? 'summary' : ticket.seq}-${ticket.printedAt || 0}` : ''
      const printerRef = useRef(null)
      const [slotTop, setSlotTop] = useState(39)
      const [period, setPeriod] = useState(() => tariffPeriod())
      const [gauge, setGauge] = useState(() => ls.get(LS.gaugeOn, '0') === '1')
      const [hoverTicket, setHoverTicket] = useState(false)
      const retractTimer = useRef(0)
      const removeTimer = useRef(0)
      const ticketRef = useRef(null)
      ticketRef.current = ticket

      useEffect(() => {
        const timer = window.setInterval(() => setPeriod(tariffPeriod()), 60000)
        return () => window.clearInterval(timer)
      }, [])

      const prints = useRef(0)

      const closeTicket = useCallback((immediate) => {
        try { if (retractTimer.current) window.clearTimeout(retractTimer.current) } catch { /* 忽略 */ }
        try { if (removeTimer.current) window.clearTimeout(removeTimer.current) } catch { /* 忽略 */ }
        const current = ticketRef.current
        if (!current) return
        const finish = () => {
          setRetracting(false)
          setTicket(null)
          if (current.auto && !current.summary) {
            try { window.dispatchEvent(new CustomEvent('hdd:receipt-closed', { detail: { seq: current.seq } })) } catch { /* 忽略 */ }
          }
        }
        if (immediate || reduced()) {
          finish()
          return
        }
        setRetracting(true)
        removeTimer.current = window.setTimeout(finish, 370)
      }, [])

      // 切会话只清空展示；历史由 TurnProbe 重建，但不产生 turn 事件，因此不会补打历史票。
      useEffect(() => {
        prints.current = 0
        try { if (retractTimer.current) window.clearTimeout(retractTimer.current) } catch { /* 忽略 */ }
        try { if (removeTimer.current) window.clearTimeout(removeTimer.current) } catch { /* 忽略 */ }
        setRetracting(false)
        setTicket(null)
      }, [props.sessionId])

      useEffect(() => {
        if (!receiptKey) return undefined
        const timer = window.setTimeout(() => setSettledReceipt(receiptKey), reduced() ? 0 : 1200)
        return () => window.clearTimeout(timer)
      }, [receiptKey])

      // 一轮结束后吐出的自动小票：停留后自动缩回出票口，收起后再由 Fairy 播报（悬停时暂停收起）。
      useEffect(() => {
        if (!ticket || !ticket.auto || ticket.summary || retracting) return undefined
        if (hoverTicket) return undefined
        try { if (retractTimer.current) window.clearTimeout(retractTimer.current) } catch { /* 忽略 */ }
        retractTimer.current = window.setTimeout(() => closeTicket(false), 4200)
        return () => { try { if (retractTimer.current) window.clearTimeout(retractTimer.current) } catch { /* 忽略 */ } }
      }, [ticket, hoverTicket, retracting, closeTicket])

      // 真实完成事件才出票：含中断；迟到 usage 只更新现有票面，不重播动画。
      useEffect(() => {
        const listener = (entry) => {
          if (entry.sessionId !== props.sessionId) return
          if (entry.kind === 'turn-update') {
            setTicket((current) => current && !current.summary && current.seq === entry.turn.seq
              ? { ...current, ...entry.turn, printedAt: current.printedAt }
              : current)
            return
          }
          if (entry.kind !== 'turn') return
          prints.current += 1
          if (densityRef.current === 'mini') {
            BALANCE.refresh(true)
            try { window.dispatchEvent(new CustomEvent('hdd:receipt-closed', { detail: { turn: entry.turn } })) } catch { /* 忽略 */ }
            return
          }
          try { if (retractTimer.current) window.clearTimeout(retractTimer.current) } catch { /* 忽略 */ }
          try { if (removeTimer.current) window.clearTimeout(removeTimer.current) } catch { /* 忽略 */ }
          setRetracting(false)
          setTicket({ ...entry.turn, auto: true, printedAt: Date.now() })
          BALANCE.refresh(true)
        }
        STORE.listeners.add(listener)
        return () => { STORE.listeners.delete(listener) }
      }, [props.sessionId])

      // 峰谷只是可选装饰，不驱动任何计费逻辑。
      useEffect(() => {
        const onStorage = () => setGauge(ls.get(LS.gaugeOn, '0') === '1')
        window.addEventListener('hdd:gauge-change', onStorage)
        return () => window.removeEventListener('hdd:gauge-change', onStorage)
      }, [])

      useEffect(() => {
        if (!ticket) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') closeTicket(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [ticket, closeTicket])

      const center = useHostRect('[class*="_centerCol"]', { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
      const colW = center.width > 0 ? center.width : (typeof window !== 'undefined' ? window.innerWidth : 1280)
      // 按中间列实时宽度三档自适应：宽列完整机身 / 中列精简机身 / 三栏窄列压缩为迷你票机按钮，不压挡顶部标题与操作控件。
      const density = colW < 560 ? 'mini' : colW < 760 ? 'compact' : 'full'
      const densityRef = useRef(density)
      densityRef.current = density
      // 动态测量顶栏右上角所有原生按钮（大纲 ≡ / 更多 ... / 展开右栏等）的最左边界，永远保留 14px 呼吸间距不压挡
      const trailReserve = (() => {
        const fallback = density === 'mini' ? 56 : 132
        try {
          const header = document.querySelector('[class*="_centerCol"] [class*="_header"]')
          if (!header || !center.right) return fallback
          const nodes = header.querySelectorAll('[class*="_headerUtilities"] button, [class*="_headerCorner"] button, [class*="_headerUtilities"] [role="button"], [class*="_headerCorner"] [role="button"]')
          let minLeft = center.right
          for (const el of nodes) {
            const r = el.getBoundingClientRect()
            if (r.width > 2 && r.height > 2 && r.left < minLeft) minLeft = r.left
          }
          if (minLeft < center.right) return Math.max(fallback, Math.round(center.right - minLeft + 14))
        } catch { /* 忽略 */ }
        return fallback
      })()
      const rightGap = (center.right > 0 ? Math.max(8, Math.round(window.innerWidth - center.right)) : 0) + trailReserve
      const top = center.top > 0 ? Math.round(center.top + (density === 'mini' ? 8 : 3)) : 3
      const style = { right: rightGap + 'px', top: top + 'px' }

      useEffect(() => {
        try {
          const reserve = density === 'mini' ? '64px' : density === 'compact' ? '196px' : '310px'
          document.documentElement.style.setProperty('--hdd-printer-reserve', reserve)
        } catch { /* 忽略 */ }
        return () => {
          try { document.documentElement.style.removeProperty('--hdd-printer-reserve') } catch { /* 忽略 */ }
        }
      }, [density])

      useLayoutEffect(() => {
        let frame = 0
        const measure = () => {
          frame = 0
          const el = printerRef.current
          const wrap = el && el.parentElement
          if (!el || !wrap) return
          const r = el.getBoundingClientRect()
          const w = wrap.getBoundingClientRect()
          // 迷你按钮对齐到底部出纸缝（距底 4px），完整/精简机身对齐到黑槽内沿（距底 9px）
          const inset = density === 'mini' ? 4 : 9
          const next = Math.max(20, Math.round(r.bottom - w.top - inset))
          setSlotTop((prev) => (prev === next ? prev : next))
        }
        const schedule = () => {
          if (!frame) frame = requestAnimationFrame(measure)
        }
        schedule()
        let observer = null
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(schedule)
          if (printerRef.current) observer.observe(printerRef.current)
        }
        window.addEventListener('resize', schedule)
        return () => {
          if (frame) cancelAnimationFrame(frame)
          if (observer) observer.disconnect()
          window.removeEventListener('resize', schedule)
        }
      }, [density])

      const total = turns.reduce((acc, item) => acc + (Number(item.usage && item.usage.totalTokens) || 0), 0)
      const cache = turns.reduce((acc, item) => acc + (Number(item.usage && item.usage.cacheReadTokens) || 0), 0)
      const uncachedTotal = turns.reduce((acc, item) => {
        const usage = item.usage || {}
        return acc + (Number(usage.uncachedInputTokens !== undefined ? usage.uncachedInputTokens : usage.inputTokens) || 0)
      }, 0)
      const outputTotal = turns.reduce((acc, item) => acc + (Number(item.usage && item.usage.outputTokens) || 0), 0)
      const reasoningTotal = turns.reduce((acc, item) => acc + (Number(item.usage && item.usage.reasoningTokens) || 0), 0)
      const inputTotal = uncachedTotal + cache
      const interrupted = turns.filter((item) => item.interrupted).length
      const hit = pct(cache, inputTotal)

      const toggleSummaryBill = () => {
        if (ticket && ticket.summary && !retracting) {
          closeTicket(false)
          return
        }
        BALANCE.refresh(false)
        const table = readPrices()
        let costSum = 0
        let costCurrency = table.currency || 'CNY'
        let hasCost = false
        for (const item of turns) {
          const est = estimateCost(item.model, item.usage || {}, table)
          if (est) {
            costSum += est.amount
            costCurrency = est.currency
            hasCost = true
          }
        }
        try { if (retractTimer.current) window.clearTimeout(retractTimer.current) } catch { /* 忽略 */ }
        try { if (removeTimer.current) window.clearTimeout(removeTimer.current) } catch { /* 忽略 */ }
        setRetracting(false)
        setTicket({
          summary: true,
          auto: false,
          seq: 'summary',
          rounds: turns.length,
          interruptedCount: interrupted,
          hitRate: hit,
          totalCost: hasCost ? { amount: costSum, currency: costCurrency } : null,
          usage: {
            uncachedInputTokens: uncachedTotal,
            cacheReadTokens: cache,
            outputTokens: outputTotal,
            reasoningTokens: reasoningTotal,
            totalTokens: total,
          },
          printedAt: Date.now(),
        })
      }

      return h(
        'div',
        { className: 'hdd-printerwrap', 'data-density': density, style: { position: 'fixed', zIndex: 42, ...style } },
        ticket
          ? (density === 'mini'
            ? (() => {
              const u = ticket.usage || {}
              const inp = Number(u.uncachedInputTokens !== undefined ? u.uncachedInputTokens : u.inputTokens) || 0
              const out = Number(u.outputTokens) || 0
              const cache = Number(u.cacheReadTokens) || 0
              const tot = Number(u.totalTokens) || (inp + out + cache)
              return h('div', { className: 'hdd-mini-bill', role: 'dialog', 'aria-label': lang === 'zh' ? '当前总账单' : 'Session bill' },
                h('div', { className: 'hdd-mini-bill-head' },
                  h('b', null, `RANDOM PLAY · ${turns.length} 轮`),
                  h('button', { type: 'button', onClick: () => closeTicket(false), 'aria-label': '关闭' }, '×')),
                h('div', { className: 'hdd-mini-bill-total' }, `${cn(tot)} tok`),
                h('div', { className: 'hdd-mini-bill-row' }, h('span', null, '输入'), h('b', null, cn(inp))),
                h('div', { className: 'hdd-mini-bill-row' }, h('span', null, '输出'), h('b', null, cn(out))),
                cache > 0 ? h('div', { className: 'hdd-mini-bill-row' }, h('span', null, '缓存读取'), h('b', null, cn(cache))) : null)
            })()
            : h('div', { className: 'hdd-paperout', style: { top: slotTop + 'px' } },
              h('div', {
                className: 'hdd-receipt' + (settledReceipt === receiptKey ? ' is-settled' : '') + (retracting ? ' is-retracting' : ''),
                key: receiptKey,
                onAnimationEnd: () => { if (!retracting) setSettledReceipt(receiptKey) },
              },
                h(Ticket, {
                  ticket,
                  dict,
                  onHover: () => setHoverTicket(true),
                  onLeave: () => setHoverTicket(false),
                  onClose: () => closeTicket(false),
                }))))
          : null,
        density === 'mini'
          ? h(
            'button',
            {
              ref: printerRef,
              type: 'button',
              className: 'hdd-printer-mini',
              onClick: toggleSummaryBill,
              'aria-expanded': !!(ticket && ticket.summary),
              'aria-label': lang === 'zh' ? 'Random Play 总账单小票' : 'Random Play session bill receipt',
              title: lang === 'zh' ? `Random Play 小票机（已 ${turns.length} 轮，点击查看总账单）` : `Random Play receipt printer (${turns.length} turns)`,
            },
            h('i', { 'aria-hidden': 'true' }, '▤'),
            h('b', null, turns.length ? String(turns.length) : '—'),
          )
          : h(
            'div',
            { ref: printerRef, className: 'hdd-printer', 'data-density': density, role: 'group', 'aria-label': dict.bill },
            h('span', { className: 'hdd-printer-mouth', 'aria-hidden': 'true' }),
            h(
              'button',
              {
                type: 'button',
                className: 'hdd-printer-name',
                style: { background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' },
                onClick: toggleSummaryBill,
                'aria-expanded': !!(ticket && ticket.summary),
                'aria-label': lang === 'zh' ? '查看当前总账单小票' : 'Show session total bill receipt',
                title: lang === 'zh' ? '点击查看当前总账单小票' : 'Click to show session total bill receipt',
              },
              h('img', {
                className: 'hdd-printer-logo',
                src: ASSET + '/brand/random-play-flat.svg',
                alt: 'Random Play',
                draggable: false,
              }),
            ),
            density === 'full'
              ? h('span', { className: 'hdd-printer-dots', 'aria-hidden': 'true' },
                h('i', { className: 'play' }),
                h('i', { className: 'pause' }),
              )
              : null,
            density === 'full' && gauge
              ? h('span', {
                className: 'hdd-gauge',
                'data-period': period,
                title: activeLocale() === 'zh' ? '自定义装饰时段，不参与计费' : 'Decorative custom period; never used for billing',
              },
                h('svg', { viewBox: '0 0 52 30', 'aria-hidden': 'true' },
                  h('path', { className: 'track', d: 'M4 26A22 22 0 0 1 48 26' }),
                  h('path', { className: 'lit valley', d: 'M4 26A22 22 0 0 1 11.86 9.15' }),
                  h('path', { className: 'lit peak', d: 'M40.14 9.15A22 22 0 0 1 48 26' }),
                  h('path', { className: 'needle', d: 'M24.6 26.5 26 8.5l1.4 18z' }),
                  h('circle', { cx: 26, cy: 26, r: 2.8 }),
                ),
                h('b', null, period === 'peak' ? (activeLocale() === 'zh' ? '峰电' : 'peak') : period === 'valley' ? (activeLocale() === 'zh' ? '谷电' : 'valley') : (activeLocale() === 'zh' ? '未知' : 'n/a')),
              )
              : null,
            h('span', { className: 'hdd-printer-count', title: activeLocale() === 'zh' ? '本次会话已完成轮次' : 'turns in this session' },
              h('b', null, turns.length ? String(turns.length) : '—'),
              h('small', null, activeLocale() === 'zh' ? '轮' : 't'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'hdd-printer-btn',
                onClick: toggleSummaryBill,
                'aria-label': lang === 'zh' ? '查看当前总账单小票' : 'Show session total bill receipt',
                title: lang === 'zh' ? '查看当前总账单小票' : 'Show session total bill receipt',
              },
              '▤',
            ),
          ),
      )
    }

    /* ───────────── 5. Fairy 电费单 ───────────── */
    function FairyConsole(props) {
      const consoleOwnsEye = useConsoleOwnsEye()
      const lang = activeLocale()
      const dict = T[lang]
      const turns = useTurns(props.sessionId)
      const [open, setOpen] = useState(false)
      const balanceSnap = useBalance()
      const balance = balanceSnap.state
      const busy = balanceSnap.busy
      const [voice, setVoice] = useState(() => ls.get(LS.voice, '0') === '1')
      const [mood, setMood] = useState(dict.wait)
      const [pulse, setPulse] = useState({ tone: '', seq: 0 })
      const pulseTimer = useRef(0)
      const [diveOut, setDiveOut] = useState(DIVE.out)
      useEffect(() => DIVE.sub(setDiveOut), [])
      useEffect(() => {
        const onToggle = (event) => {
          try { if (event && typeof event.preventDefault === 'function') event.preventDefault() } catch { /* 忽略 */ }
          setOpen((v) => !v)
        }
        window.addEventListener('hdd:toggle-bill', onToggle)
        return () => window.removeEventListener('hdd:toggle-bill', onToggle)
      }, [])
      const heroPin = useHero()
      const title = useHostRect('[class*="_headline"] [class*="_titleGroup"] span', { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 })

      const center = useHostRect('[class*="_centerCol"]', { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
      const tabs = useHostRect('[class*="_viewTabs"]', { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
      const edge = center.right > 0 ? Math.max(8, Math.round(window.innerWidth - center.right)) : 17
      const eyeTop = tabs && tabs.height > 0 ? Math.round(tabs.top + (tabs.height - 42) / 2) - 8 : 48
      /* 新会话页：眼徽钉到标题文字正上方（Lord placeHero，2026-12-03 主人要求）*/
      const pinReady = heroPin && title.width > 0
      const pinX = Math.min(Math.max(Math.round(title.left + title.width / 2 - 21), 8), Math.max(50, window.innerWidth - 50))
      const pinY = Math.round(title.top - 14 - 21)
      const ferryLeft = pinReady ? pinX : window.innerWidth - edge - 16 - 42
      const ferryTop = pinReady ? pinY : eyeTop
      const recent = turns.length ? turns[turns.length - 1] : null
      const total = turns.reduce((acc, item) => acc + (Number(item.usage.totalTokens) || 0), 0)

      const speak = useCallback(() => {
        const line = pickQuip(lang)
        setMood(line)
        window.dispatchEvent(new CustomEvent('hdd:quip-request', { detail: { text: line, tone: 'chat' } }))
      }, [lang])

      useEffect(() => {
        if (open) BALANCE.refresh(false)
      }, [open])

      useEffect(() => {
        const onPulse = (event) => {
          const tone = event && event.detail && event.detail.tone === 'done' ? 'done' : 'chat'
          setPulse((cur) => ({ tone, seq: cur.seq + 1 }))
          try { if (pulseTimer.current) window.clearTimeout(pulseTimer.current) } catch { /* 忽略 */ }
          pulseTimer.current = window.setTimeout(() => setPulse((cur) => ({ ...cur, tone: '' })), 780)
        }
        window.addEventListener('hdd:eye-pulse', onPulse)
        return () => {
          window.removeEventListener('hdd:eye-pulse', onPulse)
          try { if (pulseTimer.current) window.clearTimeout(pulseTimer.current) } catch { /* 忽略 */ }
        }
      }, [])


      const running = useRunning(props.sessionId)
      const idle = running
        ? (lang === 'zh' ? '本轮处理中，票据稍后结算。' : 'This turn is running; the receipt comes after it settles.')
        : open
          ? (turns.length ? (lang === 'zh' ? '电费单已展开。' : 'Bill open.') : dict.wait)
          : mood

      return h(
        React.Fragment,
        null,
        consoleOwnsEye
          ? null
          : h('button', {
            key: 'ferry-' + pulse.seq,
            type: 'button',
            className: 'hdd-ferry',
            'data-pulse': pulse.tone || null,
            style: { position: 'fixed', left: ferryLeft + 'px', top: ferryTop + 'px', zIndex: 43, display: diveOut && !open ? 'none' : undefined },
            'aria-label': lang === 'zh' ? 'Fairy 电费单（右键听一句）' : 'Fairy bill (right-click for a quip)',
            title: lang === 'zh' ? '单击：电费单 · 右键：听一句' : 'Click: bill · Right-click: hear a quip',
            'aria-expanded': open,
            onClick: () => setOpen((v) => !v),
            onContextMenu: (event) => {
              event.preventDefault()
              try { window.dispatchEvent(new CustomEvent('hdd:quip-request', { detail: { tone: 'chat' } })) } catch { /* 忽略 */ }
            },
          }),
        open
          ? h(
            'div',
            {
              className: 'hdd-bill',
              style: pinReady
                ? { position: 'fixed', left: Math.round(pinX - 129) + 'px', top: (pinY + 54) + 'px', zIndex: 44 }
                : { position: 'fixed', right: (edge + 16) + 'px', top: (eyeTop + 48) + 'px', zIndex: 44 },
              role: 'dialog',
              'aria-label': dict.bill,
            },
            h(
              'div',
              { className: 'hdd-bill-head' },
              h('div', null, h('b', null, 'Random Play'), h('br'), h('i', null, 'H.D.D. SYSTEM ／ 电费单')),
              h('button', { type: 'button', className: 'hdd-printer-btn', onClick: () => setOpen(false), 'aria-label': dict.close }, '×'),
            ),
            h(
              'div',
              { className: 'hdd-bill-screen' },
              h('small', null, dict.balance + ' · 还剩'),
              balance && balance.ok
                ? h('div', { className: 'hdd-bill-balance' }, money(balance.amount, balance.currency))
                : h('div', { className: 'hdd-bill-balance', 'data-unknown': '1' }, busy ? '…' : (balance && balance.reason ? balance.reason : dict.unknown)),
            ),
            h(
              'div',
              { className: 'hdd-bill-rows' },
              h('div', { className: 'hdd-bill-cell' }, h('span', null, dict.turnTotal), h('strong', null, recent ? cn(recent.usage.totalTokens) : dict.pending)),
              h('div', { className: 'hdd-bill-cell' }, h('span', null, dict.sessionTotal), h('strong', null, turns.length ? cn(total) : '—')),
            ),
            h(
              'details',
              { className: 'hdd-bill-detail' },
              h('summary', null, `${dict.tokenDetail}${recent ? ' · 第 ' + recent.turn + ' 轮' : ''}`),
              h('div', null, h('span', null, dict.input), h('b', null, recent ? cn(recent.usage.uncachedInputTokens ?? recent.usage.inputTokens) : '—')),
              h('div', null, h('span', null, dict.cacheRead), h('b', null, recent && recent.usage.cacheReadTokens !== undefined ? cn(recent.usage.cacheReadTokens) : '—')),
              h('div', null, h('span', null, dict.output), h('b', null, recent ? cn(recent.usage.outputTokens) : '—')),
              balance && balance.ok && balance.bonus
                ? h('div', null, h('span', null, lang === 'zh' ? '赠送余额' : 'Bonus'), h('b', null, money(balance.bonus.amount, balance.bonus.currency)))
                : null,
              (() => {
                const cost = recent ? estimateCost(recent.model, recent.usage, readPrices()) : null
                return cost
                  ? h('div', null, h('span', null, lang === 'zh' ? '估算金额' : 'Estimated'), h('b', null, money(cost.amount, cost.currency)))
                  : null
              })(),
            ),
            h('p', { className: 'hdd-bill-state' }, idle),
            h(
              'div',
              { className: 'hdd-bill-foot' },
              h(
                'label',
                null,
                h('input', {
                  type: 'checkbox',
                  checked: readQuipFreq() !== 'off',
                  onChange: (event) => {
                    const on = event.target.checked
                    ls.set(LS.quipFreq, on ? 'normal' : 'off')
                    ls.set(LS.quipsOff, on ? '0' : '1')
                    setVoice(on)
                  },
                }),
                dict.fairyVoice,
              ),
              h('button', { type: 'button', onClick: speak }, dict.sayOne),
            ),
          )
          : null,
      )
    }

    /* ───────────── 6. 伊埃斯桌宠 ───────────── */
    function desktopPetEnabled() {
      return ls.get(LS.desktopPet, '1') !== '0'
    }

    let desktopPostChain = Promise.resolve()
    let desktopStatusGeneration = 0
    function postDesktopPet(enabled, state) {
      const run = async () => {
        try {
          const response = await fetch('/dsh-fairy-hdd/desktop-pet', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ enabled, state }),
            cache: 'no-store',
          })
          const status = await response.json().catch(() => null)
          const next = status || { ok: false, enabled, running: false, error: 'HTTP ' + response.status }
          if (!response.ok && !next.error) next.error = 'HTTP ' + response.status
          return next
        } catch (error) {
          return { ok: false, enabled, running: false, error: String(error && error.message ? error.message : error) }
        }
      }
      // 所有开关/状态 POST 串行到达 Host，用户最后的开关选择一定最后生效。
      const result = desktopPostChain.then(run, run)
      desktopPostChain = result.then(() => undefined, () => undefined)
      return result
    }

    /* 伴生桌宠桥：页面只同步开关与当前表情，Host 拥有原生进程。 */
    function DesktopPetBridge() {
      const sessionId = useActiveSession()
      const running = useRunning(sessionId)
      const runningRef = useRef(false)
      const timer = useRef(0)
      const diagTimers = useRef([])
      const [enabled, setEnabled] = useState(() => desktopPetEnabled())

      useEffect(() => {
        const onChange = () => setEnabled(desktopPetEnabled())
        window.addEventListener('hdd:desktop-pet-change', onChange)
        return () => window.removeEventListener('hdd:desktop-pet-change', onChange)
      }, [])

      useEffect(() => {
        runningRef.current = running
        postDesktopPet(enabled, { state: running ? 'thinking' : 'idle', running })
      }, [enabled, running])

      useEffect(() => {
        const listener = (entry) => {
          if (entry.kind !== 'turn' || entry.sessionId !== sessionId) return
          const state = entry.turn && entry.turn.interrupted ? 'interrupted' : 'done'
          postDesktopPet(desktopPetEnabled(), { state, running: false })
          try { diagTimers.current.forEach((id) => window.clearTimeout(id)) } catch { /* 忽略 */ }
          diagTimers.current = [300, 1600, 5000].map((delay) => window.setTimeout(sendDiag, delay))
          try { if (timer.current) window.clearTimeout(timer.current) } catch { /* 忽略 */ }
          timer.current = window.setTimeout(() => {
            const busy = runningRef.current
            postDesktopPet(desktopPetEnabled(), { state: busy ? 'thinking' : 'idle', running: busy })
          }, 2600)
        }
        STORE.listeners.add(listener)
        return () => {
          STORE.listeners.delete(listener)
          try { diagTimers.current.forEach((id) => window.clearTimeout(id)) } catch { /* 忽略 */ }
          try { if (timer.current) window.clearTimeout(timer.current) } catch { /* 忽略 */ }
        }
      }, [sessionId])

      return null
    }

    let eousLoad = null
    function ensureEous() {
      if (window.EOUS) return Promise.resolve(window.EOUS)
      if (eousLoad) return eousLoad
      eousLoad = new Promise((resolve) => {
        // 已经有人在页面上放好了脚本，直接用
        if (window.EOUS) { resolve(window.EOUS); return }
        try {
          const script = document.createElement('script')
          script.src = ASSET + '/eous.js'
          script.async = true
          script.dataset.hddEous = '1'
          script.onload = () => resolve(window.EOUS || null)
          script.onerror = () => {
            try { window.__hddErrors.push('eous script failed: ' + script.src) } catch { /* 忽略 */ }
            resolve(null)
          }
          document.head.appendChild(script)
        } catch {
          resolve(null)
        }
      })
      return eousLoad
    }

    function EousPet(props) {
      const sessionId = useActiveSession()
      const running = useRunning(sessionId)
      const hostRef = useRef(null)
      const instance = useRef(null)
      const [pos, setPos] = useState(() => json.read(LS.pet, null))
      const [pageEnabled, setPageEnabled] = useState(() => ls.get(LS.petOff, '0') !== '1')
      const [desktopMode, setDesktopMode] = useState(() => desktopPetEnabled())
      const [desktopStatus, setDesktopStatus] = useState({ running: false, ready: false, building: false, error: null })
      const desktopStatusRef = useRef(desktopStatus)
      const desktopFailures = useRef(0)
      const [copyNote, setCopyNote] = useState('')
      const receiveDesktopStatus = useCallback((status, transportFailed) => {
        // 单次请求失败不代表原生进程没了；连续 3 次才切回页面模式，避免两只伊埃斯来回闪。
        desktopFailures.current = transportFailed ? desktopFailures.current + 1 : 0
        if (transportFailed && desktopFailures.current < 3) return
        const next = status || { running: false, building: false, error: 'native status unavailable' }
        const previous = desktopStatusRef.current
        desktopStatusRef.current = next
        setDesktopStatus(next)
        if (previous.running !== next.running || previous.ready !== next.ready || previous.building !== next.building || previous.error !== next.error) {
          window.setTimeout(sendDiag, 120)
        }
      }, [])
      const nativeReady = desktopMode && !!desktopStatus.running && !!desktopStatus.ready && !desktopStatus.error
      const [mood, setMood] = useState('idle')
      const moodRef = useRef('idle')
      const posRef = useRef(pos)
      const drag = useRef(null)
      const moodTimer = useRef()

      // 活动范围：只允许在「当前落点左右 160px 的小车道」里溜达，
      // 不再拉到整条会话列，所以不管窗口多宽都不会横穿正文或跑出列外。
      const bounds = useCallback(() => {
        try {
          const el = document.querySelector('[class*="_centerCol"]')
          const box = el
            ? el.getBoundingClientRect()
            : { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight }
          const base = posRef.current || { x: box.right - 140, y: box.top + 120 }
          const lane = 160
          const left = Math.max(box.left + 4, Math.min(base.x - 28, box.right - lane - 4))
          return { left, top: box.top + 8, width: lane, height: Math.max(0, box.bottom - box.top - 16) }
        } catch {
          return { left: 0, top: 0, width: 180, height: window.innerHeight }
        }
      }, [])

      const setState = useCallback((next, detail) => {
        moodRef.current = next
        setMood(next)
        try {
          if (instance.current && typeof instance.current.setState === 'function') instance.current.setState(next, detail)
        } catch {
          /* 忽略 */
        }
      }, [])

      useEffect(() => {
        const onPet = () => setPageEnabled(ls.get(LS.petOff, '0') !== '1')
        const onDesktop = () => setDesktopMode(desktopPetEnabled())
        window.addEventListener('hdd:pet-change', onPet)
        window.addEventListener('hdd:desktop-pet-change', onDesktop)
        return () => {
          window.removeEventListener('hdd:pet-change', onPet)
          window.removeEventListener('hdd:desktop-pet-change', onDesktop)
        }
      }, [])

      useEffect(() => {
        if (!desktopMode) {
          receiveDesktopStatus({ running: false, ready: false, building: false, error: null })
          return undefined
        }
        let alive = true
        let busy = false
        const generation = ++desktopStatusGeneration
        const current = () => alive && generation === desktopStatusGeneration
        const readStatus = async () => {
          if (busy) return
          busy = true
          try {
            // 等前一代的开关 POST 到达 Host 后再读，杜绝旧 GET/POST 回包覆盖本次挂载。
            await desktopPostChain
            if (!current()) return
            const response = await fetch('/dsh-fairy-hdd/desktop-pet', { cache: 'no-store' })
            if (!response.ok) throw new Error('HTTP ' + response.status)
            const status = await response.json()
            if (current() && status && status.enabled === false && desktopPetEnabled()) {
              const next = await postDesktopPet(true, { state: running ? 'thinking' : 'idle', running })
              if (current() && desktopPetEnabled()) receiveDesktopStatus(next, next.ok === false)
            } else if (current()) {
              receiveDesktopStatus(status)
            }
          } catch (error) {
            if (current()) receiveDesktopStatus({ running: false, ready: false, error: String(error && error.message ? error.message : error) }, true)
          } finally {
            busy = false
          }
        }
        readStatus()
        const timer = window.setInterval(readStatus, 2000)
        return () => {
          alive = false
          if (desktopStatusGeneration === generation) desktopStatusGeneration += 1
          window.clearInterval(timer)
        }
      }, [desktopMode, running, receiveDesktopStatus])

      useEffect(() => {
        if (!pageEnabled || nativeReady) return undefined
        let alive = true
        ensureEous().then((EOUS) => {
          if (!alive || !EOUS || typeof EOUS.create !== 'function' || !hostRef.current) return
          try {
            const created = EOUS.create({ width: 104, bounds, state: mood })
            instance.current = created
            hostRef.current.replaceChildren(created.el)
            if (typeof created.setState === 'function') created.setState(mood)
          } catch (error) {
            console.warn('[fairy-hdd] eous failed', error)
            try { window.__hddErrors.push('eous create: ' + String(error && error.message ? error.message : error)) } catch { /* 忽略 */ }
          }
        })
        return () => {
          alive = false
          try { if (instance.current && instance.current.destroy) instance.current.destroy() } catch { /* 忽略 */ }
          instance.current = null
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [pageEnabled, nativeReady])

      useEffect(() => {
        posRef.current = pos
      }, [pos])

      // 任务进行中 → 思考脸；停下且还停在思考脸 → 回待机。
      // 完成/中断的爱心/难过由下面的事件单独管，不能被这里冲掉。
      useEffect(() => {
        if (running) {
          if (moodRef.current !== 'dragging') setState('thinking')
        } else if (moodRef.current === 'thinking') {
          setState('idle')
        }
      }, [running, setState])

      // 每轮完成 / 中断 → 伊埃斯的表情
      useEffect(() => {
        const listener = (entry) => {
          if (entry.kind !== 'turn' || entry.sessionId !== sessionId) return
          setState('done')
          try {
            if (moodTimer.current) window.clearTimeout(moodTimer.current)
          } catch {
            /* 忽略 */
          }
          moodTimer.current = window.setTimeout(() => setState('idle'), 2600)
        }
        STORE.listeners.add(listener)
        return () => {
          STORE.listeners.delete(listener)
          try {
            if (moodTimer.current) window.clearTimeout(moodTimer.current)
          } catch {
            /* 忽略 */
          }
        }
      }, [setState, sessionId])

      // 右侧栏开合会让会话列变窄：把桌宠夹回列内
      useEffect(() => {
        const reclamp = () => {
          try {
            const el = document.querySelector('[class*="_centerCol"]')
            if (!el) return
            const box = el.getBoundingClientRect()
            setPos((cur) => {
              if (!cur) return cur
              const x = clamp(cur.x, box.left + 4, Math.max(box.left + 4, box.right - 124))
              const y = clamp(cur.y, box.top + 8, Math.max(box.top + 8, box.bottom - 170))
              if (x === cur.x && y === cur.y) return cur
              return { x, y }
            })
          } catch {
            /* 忽略 */
          }
        }
        reclamp()
        const timer = window.setInterval(reclamp, 2000)
        window.addEventListener('resize', reclamp)
        return () => {
          window.removeEventListener('resize', reclamp)
          window.clearInterval(timer)
        }
      }, [])

      // 拖动桌宠：位置记在本机
      useEffect(() => {
        const onMove = (event) => {
          if (!drag.current) return
          const next = {
            x: clamp(event.clientX - drag.current.dx, 4, window.innerWidth - 120),
            y: clamp(event.clientY - drag.current.dy, 4, window.innerHeight - 150),
          }
          drag.current.moved = true
          setPos(next)
        }
        const onUp = () => {
          if (!drag.current) return
          const moved = drag.current.moved
          drag.current = null
          if (moved) {
            setPos((cur) => { if (cur) json.write(LS.pet, cur); return cur })
            setState(running ? 'thinking' : 'idle')
          }
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
        return () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
        }
      }, [setState, running])

      const copyDesktopError = async () => {
        const zh = activeLocale() === 'zh'
        const build = window.__hddConsole && window.__hddConsole.build
        try {
          await navigator.clipboard.writeText(`dsh-hdd-console BUILD ${build || '?'}\n${String(desktopStatus.error || '')}`)
          setCopyNote(zh ? '已复制' : 'Copied')
        } catch {
          setCopyNote(zh ? '复制失败' : 'Copy failed')
        }
        window.setTimeout(() => setCopyNote(''), 2000)
      }
      const errorNotice = desktopMode && desktopStatus.error
        ? h('div', { className: 'hdd-pet-error', role: 'status' },
          (activeLocale() === 'zh' ? '原生伊埃斯不可用，已使用页面模式：' : 'Native Eous is unavailable; using the page fallback: ')
            + String(desktopStatus.error).slice(0, 180),
          h('div', { className: 'hdd-pet-error-actions' },
            h('button', { type: 'button', onClick: copyDesktopError },
              copyNote || (activeLocale() === 'zh' ? '复制完整错误' : 'Copy full error')),
            h('span', null, activeLocale() === 'zh' ? '在设置里关闭再开启桌面伊埃斯可重试' : 'Turn desktop Eous off and on in settings to retry')))
        : null

      if (nativeReady) return null
      if (!pageEnabled) {
        return h(React.Fragment, null, errorNotice, h('button', {
          type: 'button',
          className: 'hdd-pet-off',
          style: { position: 'fixed', right: '14px', bottom: '14px', zIndex: 30 },
          title: activeLocale() === 'zh' ? '叫回伊埃斯' : 'Bring Eous back',
          onClick: () => {
            ls.set(LS.petOff, '0')
            window.dispatchEvent(new CustomEvent('hdd:pet-change'))
          },
        }, '◉'))
      }

      // 默认落在会话区右侧留白（消息列之外，设计稿的位置），不挡正文
      const gutter = (() => {
        try {
          const el = document.querySelector('[class*="_centerCol"]')
          if (el) {
            const box = el.getBoundingClientRect()
            return { right: box.right, width: box.width }
          }
        } catch { /* 忽略 */ }
        return { right: window.innerWidth, width: window.innerWidth }
      })()
      const fallback = {
        x: Math.max(8, Math.min(window.innerWidth - 120, Math.round(gutter.right - 136))),
        y: Math.max(12, Math.min(window.innerHeight - 210, Math.round(window.innerHeight * 0.56))),
      }
      const spot = (() => {
        if (!pos) return fallback
        // 旧坐标可能落在窗口外（换过显示器/窗口尺寸），先夹回可视区
        return {
          x: Math.max(8, Math.min(pos.x, window.innerWidth - 124)),
          y: Math.max(8, Math.min(pos.y, window.innerHeight - 170)),
        }
      })()
      return h(React.Fragment, null, errorNotice, h(
        'div',
        {
          className: 'hdd-pet',
          ref: hostRef,
          style: { left: spot.x + 'px', top: spot.y + 'px' },
          'aria-label': activeLocale() === 'zh' ? '伊埃斯' : 'Eous',
          role: 'img',
          onPointerDown: (event) => {
            drag.current = { dx: event.clientX - spot.x, dy: event.clientY - spot.y, moved: false }
          },
        },
      ))
    }

    /* ───────────── 7. 会话探针 ───────────────────── */
    function TurnProbe(props) {
      // 挂在会话头部：空会话也会执行；useChat 自己订阅快照，不依赖父级重渲染。
      const snapshot = typeof props.useChat === 'function' ? props.useChat((state) => state) : null
      const sessionId = props.sessionId
      const turns = useMemo(() => {
        try {
          if (!snapshot || !Array.isArray(snapshot.order) || !snapshot.nodes) return []
          const out = []
          for (const key of snapshot.order) {
            let node = null
            try { node = snapshot.nodes.get(key) } catch { node = null }
            if (!node || node.kind !== 'turn-tail' || !node.data) continue
            const usage = node.data.tokenUsage || null
            const closing = node.data.closing
            const interrupted = !!(closing && (closing.status === 'interrupted'
              || (closing.finalNode && closing.finalNode.status === 'interrupted')))
            // 已中断的轮可能缺 tokenUsage：照样出票，票面写「待核算」
            if (!usage && !interrupted) continue
            out.push({
              seq: node.data.seq ?? node.anchorSeq ?? key,
              turn: node.data.turn ?? 0,
              usage: usage || {},
              pending: !usage,
              model: usage && usage.routes && usage.routes.length
                ? usage.routes.map((r) => r.model).filter(Boolean).join(' / ')
                : '',
              interrupted,
            })
          }
          return out
        } catch {
          return []
        }
      }, [snapshot])

      const running = useMemo(() => {
        let live = false
        try {
          if (snapshot && Array.isArray(snapshot.order) && snapshot.nodes) {
            for (const key of snapshot.order) {
              const node = snapshot.nodes.get(key)
              if (node && node.kind === 'assistant-step' && node.data && node.data.status === 'running') {
                live = true
                break
              }
            }
            if (!live && snapshot.legacy && Array.isArray(snapshot.legacy.runningCalls)) live = snapshot.legacy.runningCalls.length > 0
          }
        } catch {
          live = false
        }
        return live
      }, [snapshot])

      useEffect(() => {
        if (sessionId) STORE.setActive(sessionId)
      }, [sessionId])

      useEffect(() => {
        if (sessionId) publishTurns(sessionId, turns, running)
      }, [sessionId, turns, running])

      return null
    }

    /* ───────────── 浮层 ───────────────────── */
    function useActiveSession() {
      const [sessionId, setSessionId] = useState(STORE.active)
      useEffect(() => {
        const listener = (entry) => {
          if (entry.kind === 'active') setSessionId(entry.sessionId)
        }
        STORE.listeners.add(listener)
        setSessionId(STORE.active)
        return () => { STORE.listeners.delete(listener) }
      }, [])
      return sessionId
    }

    /* ───────────── 8. 设置页 ───────────────────── */
    function HddSettings() {
      const lang = activeLocale()
      const [quipFreq, setQuipFreq] = useState(() => readQuipFreq())
      const [gauge, setGauge] = useState(() => ls.get(LS.gaugeOn, '0') === '1')
      const [pet, setPet] = useState(ls.get(LS.petOff, '0') !== '1')
      const [desktop, setDesktop] = useState(() => desktopPetEnabled())
      const [voice, setVoice] = useState(ls.get(LS.voice, '0') === '1')
      const [bootAuto, setBootAuto] = useState(ls.get(LS.bootAuto, '0') === '1')
      const [diveOn, setDiveOn] = useState(() => ls.get(LS.diveOff, '0') !== '1')
      const [prices, setPrices] = useState(() => readPrices())
      const zh = lang === 'zh'

      const savePrices = (next) => { setPrices(next); writePrices(next) }
      const updatePrice = (index, patch) => {
        const rows = prices.rows.map((row, i) => (i === index ? { ...row, ...patch } : row))
        savePrices({ ...prices, rows })
      }
      const addPrice = () => savePrices({ ...prices, rows: [...prices.rows, { model: '', input: '', cache: '', output: '' }] })
      const dropPrice = (index) => savePrices({ ...prices, rows: prices.rows.filter((_, i) => i !== index) })

      const row = (key, title, desc, control) => h(
        'div',
        { className: 'hdd-set-row', key },
        h('div', { className: 'hdd-set-label' }, h('b', null, title), h('span', null, desc)),
        control,
      )

      const toggle = (on, setOn, label) => h('button', {
        type: 'button',
        className: 'hdd-switch',
        role: 'switch',
        'aria-checked': on,
        'aria-label': label,
        onClick: () => setOn(!on),
      })

      return h(
        'div',
        { className: 'hdd-set' },
        h(
          'div',
          { className: 'hdd-set-head' },
          h('img', { className: 'hdd-plaque-img', src: ASSET + '/brand/hdd-plaque.svg', alt: 'H.D.D. System' }),
          h('div', null, h('b', null, 'Fairy Ⅲ · H.D.D.'), h('i', null, 'RANDOM PLAY / SKIN SETTINGS')),
        ),
        row('boot', zh ? '开机片' : 'Boot film', zh ? '点侧栏牌匾也能重播，Esc 可跳过。' : 'The sidebar plaque replays it too; Esc skips.',
          h('button', {
            type: 'button',
            className: 'hdd-set-btn',
            onClick: () => { try { window.dispatchEvent(new CustomEvent('hdd:replay-boot')) } catch { /* 忽略 */ } },
          }, zh ? '重播' : 'Replay')),
        row('bootAuto', zh ? '启动时播放开机片' : 'Play boot film on launch', zh ? '默认关闭；关着时点侧栏牌匾或「重播」仍可看。' : 'Off by default; the plaque or Replay still plays it.',
          toggle(bootAuto, (next) => { setBootAuto(next); ls.set(LS.bootAuto, next ? '1' : '0') }, zh ? '启动时播放开机片' : 'Boot film on launch')),
        row('dive', zh ? '开机问候场景' : 'Launch greet scene', zh ? 'DSH 每次启动整屏播一次：毛玻璃底 + 居中大眼 + 按时段怪话，敲任意键或 SKIP 后大眼滑回右上通讯眼。新开对话页改由 hero 区的 Fairy & H.D.D 美术常驻。' : 'Plays once per DSH launch: full-screen scene with the centered eye and time-of-day quips; the eye glides back to the comm-eye when you type or skip. The new-chat hero area carries the Fairy & H.D.D artwork instead.',
          h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
            h('button', {
              type: 'button', className: 'hdd-set-btn',
              onClick: () => { try { window.dispatchEvent(new CustomEvent('hdd:dive-replay')) } catch { /* 忽略 */ } },
            }, zh ? '重播' : 'Replay'),
            toggle(diveOn, (next) => {
              setDiveOn(next)
              ls.set(LS.diveOff, next ? '0' : '1')
              try { window.dispatchEvent(new CustomEvent('hdd:dive-toggle')) } catch { /* 忽略 */ }
            }, zh ? '开机问候场景' : 'Launch greet scene'))),
        row('quips', zh ? '通讯怪话频率' : 'Comm-eye quip frequency', zh ? '生成中、输入中、滚动阅读或开票时不自动说；右键大眼徽可随时手动听一句。' : 'No automatic quips while generating, typing, reading, or viewing receipts. Right-click the eye for a manual quip.',
          h('div', { className: 'hdd-seg', role: 'group', 'aria-label': zh ? '通讯怪话频率' : 'Comm-eye quip frequency' },
            [
              ['off', zh ? '仅手动' : 'Manual'],
              ['low', zh ? '低频 5m' : 'Low 5m'],
              ['normal', zh ? '适中 3m' : 'Normal 3m'],
              ['active', zh ? '活跃 1m' : 'Active 1m'],
            ].map(([key, label]) => h('button', {
              key,
              type: 'button',
              className: quipFreq === key ? 'is-on' : '',
              'aria-pressed': quipFreq === key,
              onClick: () => {
                setQuipFreq(key)
                ls.set(LS.quipFreq, key)
                ls.set(LS.quipsOff, key === 'off' ? '1' : '0')
              },
            }, label)))),
        row('gauge', zh ? '峰谷表装饰' : 'Tariff gauge decoration', zh ? '默认关闭。DSH 没有峰谷数据；打开后仅为自定义装饰，不参与金额计算。' : 'Off by default. DSH has no tariff schedule; when enabled this is decorative only.',
          toggle(gauge, (next) => {
            setGauge(next)
            ls.set(LS.gaugeOn, next ? '1' : '0')
            try { window.dispatchEvent(new CustomEvent('hdd:gauge-change')) } catch { /* 忽略 */ }
          }, zh ? '峰谷表装饰' : 'Tariff gauge decoration')),
        row('desktop', zh ? '桌面游走伊埃斯' : 'Desktop-roaming Eous', zh ? '由本插件 Host 拉起伴生透明窗：桌面游走、拖动、全局注视；右键角色暂停/恢复游走。开启时接管页内伊埃斯。' : 'A plugin-owned companion window with roaming, dragging and global gaze. Right-click to pause/resume roaming.',
          toggle(desktop, (next) => {
            setDesktop(next)
            ls.set(LS.desktopPet, next ? '1' : '0')
            window.dispatchEvent(new CustomEvent('hdd:desktop-pet-change'))
          }, zh ? '桌面游走伊埃斯' : 'Desktop-roaming Eous')),
        row('pet', zh ? '页内伊埃斯' : 'In-page Eous', zh ? '桌面游走开启时由伴生进程接管；关闭页内模式后，右下角小圆钮可叫回。' : 'Desktop mode takes over when enabled. When disabled here, a small button brings the in-page pet back.',
          toggle(pet, (next) => {
            setPet(next)
            ls.set(LS.petOff, next ? '0' : '1')
            window.dispatchEvent(new CustomEvent('hdd:pet-change'))
          }, zh ? '页内伊埃斯' : 'In-page Eous')),
        row('voice', zh ? 'Fairy 待机语音' : 'Fairy standby voice', zh ? '用系统语音朗读，不联网、不调模型。' : 'Uses system speech. No network, no model call.',
          toggle(voice, (next) => { setVoice(next); ls.set(LS.voice, next ? '1' : '0') }, zh ? '待机语音' : 'Standby voice')),
        h(
          'div',
          { className: 'hdd-set-block' },
          h('b', null, zh ? '单价表（可选）' : 'Price table (optional)'),
          h('span', null, zh
            ? '按模型填「每百万 token」的输入 / 缓存命中 / 输出单价。只有填了单价时，小票与电费单才显示带「估算」字样的金额；宿主本身不提供任何单价。'
            : 'Per model, enter the price per million tokens for input, cache hits and output. Amounts appear, marked estimated, only where a price is filled in; the host provides no pricing.'),
          prices.rows.length === 0
            ? h('div', { className: 'hdd-set-note' }, zh ? '还没有单价行。' : 'No price rows yet.')
            : prices.rows.map((row, index) => h(
              'div',
              { className: 'hdd-price-row', key: index },
              h('input', {
                className: 'hdd-price-input',
                placeholder: zh ? '模型名（如 deepseek-v4）' : 'model (e.g. deepseek-v4)',
                value: row.model || '',
                onChange: (event) => updatePrice(index, { model: event.target.value }),
              }),
              h('input', { className: 'hdd-price-input', placeholder: zh ? '输入' : 'in', inputMode: 'decimal', value: row.input || '', onChange: (event) => updatePrice(index, { input: event.target.value }) }),
              h('input', { className: 'hdd-price-input', placeholder: zh ? '缓存' : 'cache', inputMode: 'decimal', value: row.cache || '', onChange: (event) => updatePrice(index, { cache: event.target.value }) }),
              h('input', { className: 'hdd-price-input', placeholder: zh ? '输出' : 'out', inputMode: 'decimal', value: row.output || '', onChange: (event) => updatePrice(index, { output: event.target.value }) }),
              h('button', { type: 'button', className: 'hdd-price-remove', 'aria-label': zh ? '删除这一行' : 'Remove row', onClick: () => dropPrice(index) }, '×'),
            )),
          h(
            'div',
            { className: 'hdd-price-foot' },
            h('button', { type: 'button', className: 'hdd-set-btn', onClick: addPrice }, zh ? '添加一行' : 'Add row'),
            h('select', {
              className: 'hdd-price-input hdd-price-currency',
              value: prices.currency,
              onChange: (event) => savePrices({ ...prices, currency: event.target.value }),
              'aria-label': zh ? '币种' : 'Currency',
            }, h('option', { value: 'CNY' }, 'CNY ¥'), h('option', { value: 'USD' }, 'USD $')),
          ),
        ),
        h('p', { className: 'hdd-set-note' },
          zh
            ? '皮肤固定暗色：浅色外观也会按同一套暗色显示。每轮 token 取自本会话的统计记录；余额取不到时显示原因，不用余额差推算花费。'
            : 'The skin is dark-only. Per-turn tokens come from this session’s recorded usage; when balance is unavailable the reason is shown instead of a guessed number.'),
        h('p', { className: 'hdd-set-note' }, zh ? '偏好保存在本机浏览器，不写入会话。' : 'Preferences live in this browser only.'),
      )
    }

    function FloatLayer(props) {
      const sessionId = useActiveSession()
      useEffect(() => {
        try { window.__hddOverlay = true } catch { /* 忽略 */ }
      }, [])
      return h(
        'div',
        { className: 'hdd-layer' },
        h(BootFilm),
        h(CommEye),
        h(DiveEye),
        h(RandomPlayPrinter, { sessionId, ctx: props.ctx }),
        h(FairyConsole, { sessionId, ctx: props.ctx }),
        h(DesktopPetBridge),
        h(EousPet, { mood: 'idle' }),
      )
    }

    /* ───────────── 注册 ───────────── */
    return {
      // Client 插件的服务必须在这里声明，否则 ctx.slots / ctx.theme 直接取会抛
      // 「cannot get property ... without inject」——这正是之前插槽一个都没挂上的原因。
      inject: ['slots', 'theme', 'remote', 'remote.account'],
      apply(ctx) {
        const TRACE = { apply: true, mounts: [], registers: [], errors: [] }
        try { ACCOUNT_SVC = ctx.remote && ctx.remote.account ? ctx.remote.account : null } catch { ACCOUNT_SVC = null }
        try { window.__hddTrace = TRACE } catch { /* 忽略 */ }
        postMinimalDiag('apply')
        window.setTimeout(sendDiag, 100)
        const note = (text) => {
          try { TRACE.errors.push(String(text)) } catch { /* 忽略 */ }
        }
        const guard = (label, fn) => {
          try {
            fn()
          } catch (error) {
            TRACE.errors.push(label + ': ' + String(error && error.message ? error.message : error))
            console.warn('[fairy-hdd] ' + label, error)
          }
        }
        try {
          TRACE.slots = !!ctx.slots
          TRACE.inject = ctx.slots ? typeof ctx.slots.inject : 'no-slots'
          TRACE.register = ctx.slots ? typeof ctx.slots.register : 'no-slots'
        } catch (error) {
          note('probe ctx: ' + String(error))
        }

        // 字体与样式
        guard('font', () => ensureBrandFont())
        guard('theme', () => {
          if (!ctx.theme || typeof ctx.theme.overrideTokens !== 'function') return
          ctx.effect(() => ctx.theme.overrideTokens(PKG, TOKENS))
        })
        guard('style', () => {
          ctx.effect(() => {
            const node = document.createElement('style')
            node.dataset.pluginCss = PKG
            node.textContent = css()
            document.head.appendChild(node)
            return () => { node.remove() }
          })
        })

        // 宿主把「更多」渲染在面板列表外面；把它挪进 panelList，
        // 才能和功能键排成同一网格（React 重渲染会挪回去，所以持续纠正）。
        ctx.effect(() => {
          const relocate = () => {
            try {
              const nav = document.querySelector('nav[class*="_panelList"]') || document.querySelector('[class*="_panelList"]')
              const more = document.querySelector('[class*="_moreAnchor"]')
              if (nav && more && more.parentElement !== nav) nav.appendChild(more)
            } catch {
              /* 忽略 */
            }
          }
          relocate()
          const timer = window.setInterval(relocate, 1200)
          let observer = null
          try {
            if (typeof MutationObserver !== 'undefined') {
              observer = new MutationObserver(relocate)
              observer.observe(document.body, { childList: true, subtree: true })
            }
          } catch {
            /* 忽略 */
          }
          return () => {
            window.clearInterval(timer)
            if (observer) observer.disconnect()
          }
        })

        // 加载后自检两次：一次等界面坐稳，一次等伊埃斯脚本落位
        try {
          window.setTimeout(sendDiag, 1500)
          window.setTimeout(sendDiag, 5000)
        } catch {
          /* 忽略 */
        }

        const mount = (key, spec, component, extra) => {
          TRACE.mounts.push(key)
          guard('inject:' + key, () => {
            ctx.slots.inject(key, () => {
              TRACE.registers.push(key)
              guard('register:' + key, () => {
                const wrapped = (props) => {
                  // 渲染层兜底：某个部件算错也不该让整个插槽条目崩掉
                  try {
                    // memo/forwardRef 对象不能直接当函数调，统一走 createElement
                    return h(component, { ...props, ...(extra || {}) })
                  } catch (error) {
                    const text = 'render ' + key + ': ' + String(error && error.message ? error.message : error)
                    try { if (window.__hddTrace) window.__hddTrace.errors.push(text) } catch { /* 忽略 */ }
                    try { window.__hddErrors.push(text) } catch { /* 忽略 */ }
                    console.warn('[fairy-hdd] ' + text, error)
                    return null
                  }
                }
                // 注册必须带插槽名 name；id/order/label 是条目自己的标识
                ctx.slots.register({ name: key, ...spec }, wrapped)
                TRACE.registered = (TRACE.registered || 0) + 1
              })
              // 给注入回调一个显式 disposer，避免把 undefined 当非法清理函数
              return () => {}
            })
          })
        }

        // 统一设置入口：不再单独注册重复的 Fairy · H.D.D. 分区，只给唯一的 H.D.D. Console 设置区配 Fairy 眼睛图标
        mount('settings.section.icon', { id: 'hdd-console-settings' }, HddEyeGlyph)
        mount('shell.overlay', { id: 'hdd-overlay', order: 90 }, FloatLayer, { ctx })
        // Fairy 对话模式总开关关闭时不挂载 TurnProbe（无回合印章、无完成报词、无绝区零运行文案）
        if (document.documentElement.dataset.fairyMode !== '0') {
          mount('conversation.session.header.actions', { id: 'hdd-turn-probe', order: 100 }, TurnProbe)
        }
        // hoc 层不许同名顶替；用更低的 priority 把宿主像素鲸鱼层 shadow 掉（lowest renders）
        mount('conversation.hero.frame', { id: 'hdd-heroframe', priority: -1 }, HeroArt)

        try { TRACE.afterMounts = true } catch { /* 忽略 */ }
      },
    }
  }
})(typeof window !== 'undefined' ? window : globalThis)
