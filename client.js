/**
 * dsh-hdd-console — Client 半（M1：只读 H.D.D. 侧栏）。
 *
 * 默认不接管任何界面：localStorage['hdd.console.enabled'] === '1' 时才注册 sidebar。
 * M1 只做只读结构：
 *   - CRT 牌匾 / 新会话 / 面板入口
 *   - 工作区 → 会话树（环形图标、当前工作区红 ★）
 *   - 折叠（ownerProps.collapsed 的 rail）、设置入口、恢复原版
 * 动作只接「新建会话 / 打开会话 / 切面板 / 展开收起」，其余菜单与拖拽留到 M2/M3。
 */
window.__ModuleLoader__.load({
  id: 'dsh-hdd-console',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useLayoutEffect, useMemo, useRef, useState } = React

    const PKG = 'dsh-hdd-console'
    const ASSET = `/${PKG}/assets`
    const FLAG = 'hdd.console.enabled'
    const PREFS = {
      tabs: 'hdd.console.tabs',
      shell: 'hdd.console.shell',
      sidebar: 'hdd.console.sidebar',
      grid: 'hdd.console.grid',
      stamps: 'hdd.console.stamps',
      eye: 'hdd.console.eye',
      dive: 'hdd.console.dive',
      voice: 'hdd.console.voice',
      bangboo: 'hdd.console.bangboo',
      hollow: 'hdd.console.hollow',
      fonts: 'hdd.console.fonts',
      kkTheme: 'hdd.console.kkTheme',
      kkLayout: 'hdd.console.kkLayout',
      panelIconMode: 'hdd.console.panelIconMode',
      panelIcons: 'hdd.console.panelIcons',
      bgPreset: 'hdd.console.bgPreset',
      bgDim: 'hdd.console.bgDim',
      bgBlur: 'hdd.console.bgBlur',
      bgMono: 'hdd.console.bgMono',
      bgRev: 'hdd.console.bgRev',
      tabPulse: 'hdd.console.tabPulse',
      fairyMode: 'hdd.console.fairyMode',
      quipFreq: 'hdd.skin.quip-freq',
      idleQuipOff: 'hdd.skin.idle-quip-off',
      desktopPet: 'hdd.skin.desktop-pet',
      petOff: 'hdd.skin.pet-off',
      gaugeOn: 'hdd.skin.gauge-on',
      bootAuto: 'hdd.skin.boot-auto',
    }
    const pref = (key, fallback) => {
      try {
        const value = localStorage.getItem(key)
        return value == null ? fallback : value
      } catch {
        return fallback
      }
    }
    const setPref = (key, value) => {
      try { localStorage.setItem(key, value) } catch { /* 忽略 */ }
    }
    const BUILD = 236
    const IS_MAC = (() => {
      try {
        if (typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset.platform) {
          return document.documentElement.dataset.platform === 'darwin'
        }
        return typeof navigator !== 'undefined' && /mac/i.test(String(navigator.platform || navigator.userAgent || ''))
      } catch {
        return true
      }
    })()
    const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl+'
    // 绝区零双色渐变色板：4 款游戏原版（主线红橙 / 荧绿明黄 / 玫红淡紫 / 青天紫蓝）+ 3 款 H.D.D. 专属配色
    const RING_PRESETS = [
      { id: 'zz-red', key: '#ff2018|#ff7d1c', top: '#ff2018', bottom: '#ff7d1c', name: '主线红橙', group: 'official' },
      { id: 'zz-lime', key: '#92f514|#f5f214', top: '#92f514', bottom: '#f5f214', name: '荧绿明黄', group: 'official' },
      { id: 'zz-pink', key: '#f5183e|#a48aff', top: '#f5183e', bottom: '#a48aff', name: '玫红淡紫', group: 'official' },
      { id: 'zz-cyan', key: '#14d8ff|#8c76ff', top: '#14d8ff', bottom: '#8c76ff', name: '青天紫蓝', group: 'official' },
      { id: 'hdd-ether', key: '#18f2c8|#22a6ff', top: '#18f2c8', bottom: '#22a6ff', name: '以太青翠', group: 'custom3' },
      { id: 'hdd-gold', key: '#ffe44d|#ff6624', top: '#ffe44d', bottom: '#ff6624', name: '绳网暖金', group: 'custom3' },
      { id: 'hdd-neon', key: '#ff4da6|#6f42ff', top: '#ff4da6', bottom: '#6f42ff', name: '午夜霓虹', group: 'custom3' },
    ]
    const RINGS = RING_PRESETS.map((p) => p.key)
    const LEGACY_RING_MAP = {
      '#5b8cff': '#14d8ff|#8c76ff',
      '#6ea8ff': '#14d8ff|#8c76ff',
      '#7d8cff': '#14d8ff|#8c76ff',
      '#36e0d0': '#18f2c8|#22a6ff',
      '#4fd6c8': '#18f2c8|#22a6ff',
      '#5fd0a8': '#18f2c8|#22a6ff',
      '#7fe06a': '#92f514|#f5f214',
      '#8fcf5e': '#92f514|#f5f214',
      '#d8ef3b': '#92f514|#f5f214',
      '#ffbe29': '#ffe44d|#ff6624',
      '#ffc857': '#ffe44d|#ff6624',
      '#ff8a3d': '#ff2018|#ff7d1c',
      '#ff9f5a': '#ff2018|#ff7d1c',
      '#ff5a3c': '#ff2018|#ff7d1c',
      '#ff5a8c': '#f5183e|#a48aff',
      '#e879c7': '#f5183e|#a48aff',
      '#a78bfa': '#ff4da6|#6f42ff',
      '#8f6bff': '#ff4da6|#6f42ff',
      '#b48cff': '#ff4da6|#6f42ff',
    }
    function parseHexRgb(hex) {
      const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i)
      if (!m) return null
      const n = parseInt(m[1], 16)
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    }
    function mixHex(a, b, t = 0.5) {
      const ra = parseHexRgb(a)
      const rb = parseHexRgb(b)
      if (!ra || !rb) return a || '#14d8ff'
      const c = [0, 1, 2].map((i) => Math.round(ra[i] + (rb[i] - ra[i]) * t))
      return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
    }
    function parseRingPair(raw) {
      const s = String(raw || '').trim()
      if (s.includes('|')) {
        const [a, b] = s.split('|')
        const top = parseHexRgb(a) ? a : '#14d8ff'
        const bottom = parseHexRgb(b) ? b : '#8c76ff'
        return { top, bottom, mid: mixHex(top, bottom, 0.5), key: `${top}|${bottom}` }
      }
      const migrated = LEGACY_RING_MAP[s.toLowerCase()]
      if (migrated) return parseRingPair(migrated)
      if (parseHexRgb(s)) {
        const bottom = mixHex(s, '#7d66ff', 0.35)
        return { top: s, bottom, mid: mixHex(s, bottom, 0.5), key: `${s}|${bottom}` }
      }
      return { top: '#14d8ff', bottom: '#8c76ff', mid: mixHex('#14d8ff', '#8c76ff', 0.5), key: '#14d8ff|#8c76ff' }
    }
    function ringGradientCss(raw) {
      const p = parseRingPair(raw)
      return `linear-gradient(180deg, ${p.top} 0%, ${p.bottom} 100%)`
    }
    // 像素级锐利 SVG 双色渐变正圆环：支持三点（默认）、五角星（追踪中）与自定义中心图标
    function ZzzRingIcon({ pair, size = 24, tracked = false, uid = 'r', center = null }) {
      const p = parseRingPair(pair)
      const hexTag = (p.top.slice(1) + p.bottom.slice(1)).toLowerCase()
      const gradId = 'hdd-rg-' + String(uid).replace(/[^a-zA-Z0-9_-]/g, '') + '-' + hexTag
      return h('svg', {
        className: 'hdd-zzz-ring',
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        'aria-hidden': 'true',
      },
      h('defs', null,
        h('linearGradient', { id: gradId, x1: '0%', y1: '0%', x2: '0%', y2: '100%' },
          h('stop', { offset: '0%', stopColor: p.top }),
          h('stop', { offset: '100%', stopColor: p.bottom }))),
      h('circle', {
        cx: 12, cy: 12, r: 9.4,
        fill: '#050608',
        stroke: `url(#${gradId})`,
        strokeWidth: 2.75,
      }),
      center
        ? center(p, gradId)
        : (tracked
          ? h('path', {
            d: 'M12 5.4l1.95 3.96 4.37.64-3.16 3.08.75 4.35L12 15.38l-3.91 2.05.75-4.35-3.16-3.08 4.37-.64L12 5.4z',
            fill: `url(#${gradId})`,
          })
          : h('g', { fill: p.mid },
            h('circle', { cx: 7.4, cy: 12, r: 1.68 }),
            h('circle', { cx: 12, cy: 12, r: 1.68 }),
            h('circle', { cx: 16.6, cy: 12, r: 1.68 }))))
    }

    function readFlag() {
      try {
        return localStorage.getItem(FLAG) === '1'
      } catch {
        return false
      }
    }

    function writeFlag(on) {
      try {
        if (on) localStorage.setItem(FLAG, '1')
        else localStorage.removeItem(FLAG)
      } catch {
        /* 忽略 */
      }
    }

    function postDiag(report) {
      try {
        fetch(`/${PKG}/diag`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(report),
        }).catch(() => {})
      } catch {
        /* 忽略 */
      }
    }

    function persistPrefs(patch, reload = true) {
      for (const [key, value] of Object.entries(patch)) setPref(key, value)
      try {
        fetch(`/${PKG}/dev-mode`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          // 普通偏好只清理外壳 dev 开关；绝不重写一次性的菜单/搜索命令。
          body: JSON.stringify({ replace: false, shell: false }),
        }).catch(() => {})
      } catch { /* 忽略 */ }
      if (reload) window.location.reload()
    }

    /* ── 字体预设模板 + 分模块字体自定义引擎（零刷新即时生效） ── */
    const FONT_CHOICES = {
      zzzb: { label: '印品鸿蒙 · 粗', stack: "'ZZZ Hongmeng Bold','印品鸿蒙体','HDD Brand','PingFang SC','Noto Sans SC',system-ui,sans-serif", weight: '400', synth: 'none' },
      zzzl: { label: '印品鸿蒙 · 细', stack: "'ZZZ Hongmeng Light','ZZZ Hongmeng Bold','印品鸿蒙体 D40','PingFang SC','Noto Sans SC',system-ui,sans-serif", weight: '400', synth: 'none' },
      brand: { label: '品牌英字 · 粗', stack: "'HDD Brand','ZZZ Hongmeng Bold','PingFang SC','Noto Sans SC',system-ui,sans-serif", weight: '700', synth: 'auto' },
      anton: { label: 'Anton 窄体', stack: "'HDD Display','ZZZ Hongmeng Bold','PingFang SC','Noto Sans SC',system-ui,sans-serif", weight: '400', synth: 'none' },
      sysb: { label: '系统 · 粗体', stack: "'PingFang SC','Hiragino Sans GB','Source Han Sans SC','Noto Sans SC',system-ui,sans-serif", weight: '700', synth: 'auto' },
      sys: { label: '系统 · 常规', stack: "'PingFang SC','Hiragino Sans GB','Source Han Sans SC','Noto Sans SC',system-ui,sans-serif", weight: '500', synth: 'auto' },
    }
    const FONT_PRESETS = {
      zzz: { label: '绝区零推荐', desc: '粗体标题/按钮 + 细体列表 + 清晰正文', action: 'zzzb', workspace: 'zzzb', session: 'zzzl', tabs: 'zzzb', chat: 'sys', scale: '1' },
      heavy: { label: '全重工粗体', desc: '侧栏与工作区全员印品鸿蒙粗体', action: 'zzzb', workspace: 'zzzb', session: 'zzzb', tabs: 'zzzb', chat: 'sys', scale: '1' },
      clean: { label: '高可读清爽', desc: '品牌标题 + 系统清晰会话与正文', action: 'brand', workspace: 'brand', session: 'sys', tabs: 'zzzb', chat: 'sys', scale: '1' },
      full: { label: '沉浸全鸿蒙', desc: '包含对话正文全部切为印品鸿蒙系', action: 'zzzb', workspace: 'zzzb', session: 'zzzl', tabs: 'zzzb', chat: 'zzzl', scale: '1' },
    }
    const FONT_SLOTS = [
      ['action', '新会话 / 功能键'],
      ['workspace', '工作区标题'],
      ['session', '会话列表'],
      ['tabs', '顶部页签栏'],
      ['chat', '对话正文'],
    ]
    const DEFAULT_FONT_CFG = {
      preset: 'zzz',
      action: 'zzzb',
      workspace: 'zzzb',
      session: 'zzzl',
      tabs: 'zzzb',
      chat: 'sys',
      scale: '1',
      custom: {},
    }
    function readFontConfig() {
      try {
        const raw = localStorage.getItem(PREFS.fonts)
        if (!raw) return { ...DEFAULT_FONT_CFG, custom: {} }
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_FONT_CFG, custom: {} }
        return {
          ...DEFAULT_FONT_CFG,
          ...parsed,
          custom: parsed.custom && typeof parsed.custom === 'object' ? { ...parsed.custom } : {},
        }
      } catch {
        return { ...DEFAULT_FONT_CFG, custom: {} }
      }
    }
    function resolveFontSlot(cfg, slot) {
      const key = (cfg && cfg[slot]) || DEFAULT_FONT_CFG[slot] || 'sys'
      if (key === 'custom') {
        const name = String((cfg && cfg.custom && cfg.custom[slot]) || '').trim().replace(/["';{}]/g, '')
        if (name) {
          return {
            stack: `'${name}','ZZZ Hongmeng Bold','PingFang SC','Noto Sans SC',system-ui,sans-serif`,
            weight: slot === 'session' || slot === 'chat' ? '500' : '700',
            synth: 'auto',
          }
        }
      }
      return FONT_CHOICES[key] || FONT_CHOICES.sys
    }
    function applyFontConfig(cfg) {
      try {
        const root = document.documentElement
        if (!root || !root.style) return
        const next = cfg || readFontConfig()
        const scale = Math.max(0.88, Math.min(1.18, Number(next.scale) || 1))
        root.style.setProperty('--hdd-font-scale', String(scale))
        for (const [slot] of FONT_SLOTS) {
          const resolved = resolveFontSlot(next, slot)
          root.style.setProperty(`--hdd-f-${slot}`, resolved.stack)
          root.style.setProperty(`--hdd-fw-${slot}`, resolved.weight)
          root.style.setProperty(`--hdd-fs-${slot}`, resolved.synth)
        }
        if (next.chat && next.chat !== 'sys') root.dataset.hddChatfont = 'custom'
        else delete root.dataset.hddChatfont
      } catch { /* 忽略 */ }
    }
    function saveFontConfig(next) {
      try { localStorage.setItem(PREFS.fonts, JSON.stringify(next)) } catch { /* 忽略 */ }
      applyFontConfig(next)
      try { window.dispatchEvent(new CustomEvent('hdd-console:font-change', { detail: next })) } catch { /* 忽略 */ }
    }

    const BUILTIN_BG_FILES = {
      'perois-wise-1': 'perois-wise-1.webp',
      'perois-wise-2': 'perois-wise-2.webp',
      'perois-belle-1': 'perois-belle-1.webp',
      'perois-belle-2': 'perois-belle-2.webp',
    }
    function applyKnockKnockPrefs() {
      try {
        const root = document.documentElement
        if (!root) return
        root.dataset.hddKk = pref(PREFS.kkTheme, '1') === '0' ? '0' : '1'
        root.dataset.hddKkLayout = pref(PREFS.kkLayout, 'above') === 'inline' ? 'inline' : 'above'
        root.dataset.hddTabPulse = pref(PREFS.tabPulse, '0') === '1' ? '1' : '0'
        root.dataset.fairyMode = pref(PREFS.fairyMode, '1') === '0' ? '0' : '1'
        let bg = pref(PREFS.bgPreset, 'hdd-matrix')
        // 兼容迁移旧艾莲/雅预设值到主角影画
        if (bg === 'mindscape-ellen') bg = 'perois-belle-2'
        if (bg === 'mindscape-miyabi') bg = 'perois-wise-2'
        const builtinFile = BUILTIN_BG_FILES[bg] || ''
        const isImgBg = bg === 'custom' || !!builtinFile
        root.dataset.hddBg = isImgBg ? 'image' : bg
        const dimDefault = builtinFile ? 0.80 : 0.78
        const dimRaw = pref(PREFS.bgDim, '')
        const dim = Math.max(0.35, Math.min(0.94, dimRaw ? (Number(dimRaw) || dimDefault) : dimDefault))
        const blur = Math.max(0, Math.min(24, Number(pref(PREFS.bgBlur, '1')) || 0))
        // 主角影画原图本身已是高雅的皇家蓝+黑白银盐，默认保留原色蓝瞳点睛，用户可一键切纯黑白
        const mono = pref(PREFS.bgMono, '0') === '1'
        const rev = pref(PREFS.bgRev, '')
        if (root.style) {
          root.style.setProperty('--hdd-bg-dim', String(dim))
          root.style.setProperty('--hdd-bg-blur', blur + 'px')
          root.style.setProperty('--hdd-bg-filter', mono ? `grayscale(1) contrast(1.14) blur(${blur}px)` : `blur(${blur}px)`)
          if (builtinFile) {
            root.style.setProperty('--hdd-bg-url', `url("/${PKG}/assets/bg/${builtinFile}")`)
          } else if (bg === 'custom' && rev) {
            root.style.setProperty('--hdd-bg-url', `url("/${PKG}/custom-bg?v=${encodeURIComponent(rev)}")`)
          } else {
            root.style.removeProperty('--hdd-bg-url')
          }
        }
      } catch { /* 忽略 */ }
    }
    function compressImageToDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('读取图片失败'))
        reader.onload = () => {
          const img = new Image()
          img.onerror = () => reject(new Error('无法解析该图片格式'))
          img.onload = () => {
            try {
              const maxSide = 1920
              let w = img.naturalWidth || img.width || 1280
              let hPx = img.naturalHeight || img.height || 720
              if (w > maxSide || hPx > maxSide) {
                const ratio = Math.min(maxSide / w, maxSide / hPx)
                w = Math.max(1, Math.round(w * ratio))
                hPx = Math.max(1, Math.round(hPx * ratio))
              }
              const canvas = document.createElement('canvas')
              canvas.width = w
              canvas.height = hPx
              const ctx2d = canvas.getContext('2d')
              ctx2d.drawImage(img, 0, 0, w, hPx)
              const webp = canvas.toDataURL('image/webp', 0.86)
              resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.88))
            } catch (err) {
              resolve(String(reader.result || ''))
            }
          }
          img.src = String(reader.result || '')
        }
        reader.readAsDataURL(file)
      })
    }

    /** 设置页的版本行：界面与 Host 各自加载，更新后没有完全退出 DSH 时两者会不一致。 */
    function VersionLine() {
      const [info, setInfo] = useState(null)
      useEffect(() => {
        let alive = true
        fetch(`/${PKG}/version`, { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => { if (alive && data) setInfo(data) })
          .catch(() => {})
        return () => { alive = false }
      }, [])
      if (!info) return null
      const stale = Number(info.hostBuild) !== BUILD
      return h('div', { className: 'hdd-console-bgnote hdd-console-version' },
        `版本 ${info.version || '未知'} · BUILD ${BUILD}${info.commit ? ' · ' + info.commit : ''}`,
        stale ? h('b', { style: { display: 'block', marginTop: '4px', color: '#ffd49a' } },
          `后台仍在运行另一个版本，请用 ${IS_MAC ? '⌘Q ' : ''}完全退出 DSH 后重新打开。`) : null)
    }

    function ConsoleSettingsDialog({ onClose }) {
      const [, refresh] = useState(0)
      const [tab, setTab] = useState('general')
      const [fontCfg, setFontCfg] = useState(() => readFontConfig())
      const generalRows = [
        ['外壳', PREFS.shell, [['1', '开'], ['0', '关']], '1'],
        ['侧栏', PREFS.sidebar, [['1', '开'], ['0', '关']], '1'],
        ['网格', PREFS.grid, [['off', '关闭'], ['soft', '柔和'], ['strong', '明显']], 'soft'],
        ['页签接管', PREFS.tabs, [['1', '接管'], ['0', '宿主']], '1'],
        ['回合印章', PREFS.stamps, [['1', '开'], ['0', '关']], '1'],
        ['敲敲样式', PREFS.kkTheme, [['1', '敲敲'], ['0', '宿主原版']], '1'],
        ['敲敲框模式', PREFS.kkLayout, [['above', '分体'], ['inline', '一体']], 'above'],
        ['面板图标', PREFS.panelIconMode, [['custom', '优先自带'], ['zzz', '全绝区零']], 'custom'],
      ]
      const motionRows = [
        ['Fairy 对话模式', PREFS.fairyMode, [['1', '绝区零'], ['0', 'DSH 原版']], '1'],
        ['日常随机怪话', PREFS.quipFreq, [['off', '关'], ['low', '偏少'], ['normal', '标准'], ['active', '活跃']], 'normal'],
        ['待机催促怪话', PREFS.idleQuipOff, [['0', '开'], ['1', '关']], '0'],
        ['大眼动画', PREFS.eye, [['1', '开'], ['0', '关']], '1'],
        ['开机问候', PREFS.dive, [['1', '开'], ['0', '关']], '1'],
        ['原版语音', PREFS.voice, [['1', '开'], ['0', '关']], '1'],
        ['奔跑邦布', PREFS.bangboo, [['1', '开'], ['0', '关']], '1'],
        ['空白页空洞', PREFS.hollow, [['1', '开'], ['0', '关']], '1'],
        ['页签呼吸色', PREFS.tabPulse, [['0', '静态黄'], ['1', '动态']], '0'],
        ['桌面伊埃斯', PREFS.desktopPet, [['1', '开'], ['0', '关']], '1'],
        ['页面伊埃斯', PREFS.petOff, [['0', '开'], ['1', '关']], '0'],
        ['电价表盘', PREFS.gaugeOn, [['1', '开'], ['0', '关']], '0'],
        ['启动开机片', PREFS.bootAuto, [['1', '开'], ['0', '关']], '0'],
      ]
      const renderRows = (list) => list.map(([label, key, options, fallback]) => {
        const current = pref(key, fallback)
        return h('div', { key: label, className: 'hdd-console-setrow' },
          h('span', null, label),
          h('div', { className: 'hdd-console-setopts' }, options.map(([value, text]) => h('button', {
            key: value,
            type: 'button',
            className: current === value ? 'is-on' : '',
            onClick: () => {
              if (label === '网格') {
                setPref(key, value)
                window.dispatchEvent(new CustomEvent('hdd-console:grid', { detail: value }))
                refresh((n) => n + 1)
              } else if (key === PREFS.eye || key === PREFS.dive || key === PREFS.voice || key === PREFS.bangboo || key === PREFS.hollow) {
                setPref(key, value)
                window.dispatchEvent(new CustomEvent('hdd-console:eye-pref'))
                refresh((n) => n + 1)
              } else if (key === PREFS.quipFreq) {
                setPref(key, value)
                setPref('hdd.skin.quips-off', value === 'off' ? '1' : '0')
                refresh((n) => n + 1)
              } else if (key === PREFS.idleQuipOff) {
                setPref(key, value)
                refresh((n) => n + 1)
              } else if (key === PREFS.desktopPet) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd:desktop-pet-change')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.petOff) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd:pet-change')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.gaugeOn) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd:gauge-change')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.bootAuto) {
                setPref(key, value)
                refresh((n) => n + 1)
              } else if (key === PREFS.panelIconMode) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd-console:panel-icon-mode')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.kkTheme || key === PREFS.kkLayout || key === PREFS.tabPulse || key === PREFS.fairyMode) {
                setPref(key, value)
                applyKnockKnockPrefs()
                if (key === PREFS.fairyMode) window.dispatchEvent(new CustomEvent('hdd-console:fairy-mode-changed'))
                refresh((n) => n + 1)
              } else {
                persistPrefs({ [key]: value }, true)
              }
            },
          }, text))))
      })
      const applyPreset = (presetKey) => {
        const p = FONT_PRESETS[presetKey]
        if (!p) return
        const next = {
          ...fontCfg,
          preset: presetKey,
          action: p.action,
          workspace: p.workspace,
          session: p.session,
          tabs: p.tabs,
          chat: p.chat,
          scale: p.scale,
        }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const updateSlotFont = (slot, value) => {
        const next = { ...fontCfg, preset: 'custom', [slot]: value }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const updateSlotCustom = (slot, name) => {
        const next = { ...fontCfg, preset: 'custom', [slot]: 'custom', custom: { ...(fontCfg.custom || {}), [slot]: name } }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const updateScale = (scale) => {
        const next = { ...fontCfg, scale }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const tabs = [
        ['general', '基础外观'],
        ['motion', 'Fairy 与动效'],
        ['fonts', '字体排版'],
      ]
      return h('div', { className: 'hdd-console-dialogmask', onClick: onClose },
        h('div', { className: 'hdd-console-settings', onClick: (event) => event.stopPropagation() },
          h('div', { className: 'hdd-console-sethead' },
            h('b', null, 'H.D.D. CONSOLE 设置'),
            h('p', { className: 'hdd-console-settingshint' }, '外壳/侧栏/印章切换后重载；敲敲、Fairy 动效与字体模板均实时生效。')),
          h('div', { className: 'hdd-console-settabs', role: 'tablist', 'aria-label': '控制台设置分类' },
            tabs.map(([id, text]) => h('button', {
              key: id,
              type: 'button',
              role: 'tab',
              'aria-selected': tab === id,
              className: 'hdd-console-settab' + (tab === id ? ' is-on' : ''),
              onClick: () => setTab(id),
            }, text))),
          h('div', { className: 'hdd-console-setbody' },
            tab === 'general'
              ? [...renderRows(generalRows), h(VersionLine, { key: 'version' })]
              : tab === 'motion'
                ? [
                  ...renderRows(motionRows),
                  h('div', { key: 'replay', className: 'hdd-console-setaction' },
                    h('span', null, '随时重播一次开机深潜与原版语音'),
                    h('button', { type: 'button', onClick: () => { onClose(); try { window.dispatchEvent(new CustomEvent('hdd-console:dive-replay')) } catch { /* 忽略 */ } } }, '重播开机问候')),
                ]
                : h('div', { className: 'hdd-console-fontbox is-tab' },
                  h('div', { className: 'hdd-console-fonthead' },
                    h('b', null, '推荐字体模板'),
                    h('span', null, fontCfg.preset === 'custom' ? '自定义' : (FONT_PRESETS[fontCfg.preset] ? FONT_PRESETS[fontCfg.preset].label : '绝区零推荐'))),
                  h('div', { className: 'hdd-console-presetgrid' },
                    Object.entries(FONT_PRESETS).map(([key, item]) => h('button', {
                      key,
                      type: 'button',
                      className: 'hdd-console-presetbtn' + (fontCfg.preset === key ? ' is-on' : ''),
                      title: item.desc,
                      onClick: () => applyPreset(key),
                    }, h('strong', null, item.label), h('small', null, item.desc)))),
                  h('div', { className: 'hdd-console-setrow' },
                    h('span', null, '侧栏字号'),
                    h('div', { className: 'hdd-console-setopts' }, [['0.92', '紧凑'], ['1', '标准'], ['1.08', '偏大']].map(([val, txt]) => h('button', {
                      key: val,
                      type: 'button',
                      className: String(fontCfg.scale || '1') === val ? 'is-on' : '',
                      onClick: () => updateScale(val),
                    }, txt)))),
                  h('div', { className: 'hdd-console-fontpreview' },
                    h('span', { className: 'hdd-fp-action' }, '＋ 新会话'),
                    h('span', { className: 'hdd-fp-workspace' }, 'Storage 默认工作区'),
                    h('span', { className: 'hdd-fp-session' }, 'default-workspace · 委托记录')),
                  FONT_SLOTS.map(([slot, label]) => {
                    const currentVal = fontCfg[slot] || DEFAULT_FONT_CFG[slot]
                    return h('div', { key: slot, className: 'hdd-console-fontrow' },
                      h('div', { className: 'hdd-console-fontrow-main' },
                        h('span', null, label),
                        h('select', {
                          className: 'hdd-console-fontselect',
                          value: currentVal,
                          onChange: (event) => updateSlotFont(slot, event.target.value),
                        },
                        Object.entries(FONT_CHOICES).map(([k, info]) => h('option', { key: k, value: k }, info.label)),
                        h('option', { key: 'custom', value: 'custom' }, '自定义本机字体…'))),
                      currentVal === 'custom'
                        ? h('input', {
                          className: 'hdd-console-fontinput',
                          value: (fontCfg.custom && fontCfg.custom[slot]) || '',
                          placeholder: '输入本机字体名，如 Maple Mono / 印品鸿蒙体',
                          onChange: (event) => updateSlotCustom(slot, event.target.value),
                        })
                        : null)
                  }))),
          h('div', { className: 'hdd-console-dialogfoot' },
            h('button', { type: 'button', onClick: () => { onClose(); try { window.dispatchEvent(new CustomEvent('hdd-console:host-settings')) } catch { /* 忽略 */ } } }, '宿主设置'),
            h('button', { type: 'button', className: 'primary', onClick: onClose }, '完成'))))
    }

    /** 宿主设置里的独立回程：不依赖 Shell 或替换侧栏处于挂载状态。 */
    function ConsoleSettingsBody({ onPreferences, embedded }) {
      const [, refresh] = useState(0)
      const [tab, setTab] = useState('general')
      const [fontCfg, setFontCfg] = useState(() => readFontConfig())
      const generalRows = [
        ['外壳', PREFS.shell, [['1', '开'], ['0', '关']], '1'],
        ['侧栏', PREFS.sidebar, [['1', '开'], ['0', '关']], '1'],
        ['网格', PREFS.grid, [['off', '关闭'], ['soft', '柔和'], ['strong', '明显']], 'soft'],
        ['页签接管', PREFS.tabs, [['1', '接管'], ['0', '宿主']], '1'],
        ['回合印章', PREFS.stamps, [['1', '开'], ['0', '关']], '1'],
        ['敲敲样式', PREFS.kkTheme, [['1', '敲敲'], ['0', '宿主原版']], '1'],
        ['敲敲框模式', PREFS.kkLayout, [['above', '分体'], ['inline', '一体']], 'above'],
        ['面板图标', PREFS.panelIconMode, [['custom', '优先自带'], ['zzz', '全绝区零']], 'custom'],
      ]
      const motionRows = [
        ['Fairy 对话模式', PREFS.fairyMode, [['1', '绝区零'], ['0', 'DSH 原版']], '1'],
        ['日常随机怪话', PREFS.quipFreq, [['off', '关'], ['low', '偏少'], ['normal', '标准'], ['active', '活跃']], 'normal'],
        ['待机催促怪话', PREFS.idleQuipOff, [['0', '开'], ['1', '关']], '0'],
        ['大眼动画', PREFS.eye, [['1', '开'], ['0', '关']], '1'],
        ['开机问候', PREFS.dive, [['1', '开'], ['0', '关']], '1'],
        ['原版语音', PREFS.voice, [['1', '开'], ['0', '关']], '1'],
        ['奔跑邦布', PREFS.bangboo, [['1', '开'], ['0', '关']], '1'],
        ['空白页空洞', PREFS.hollow, [['1', '开'], ['0', '关']], '1'],
        ['页签呼吸色', PREFS.tabPulse, [['0', '静态黄'], ['1', '动态']], '0'],
        ['桌面伊埃斯', PREFS.desktopPet, [['1', '开'], ['0', '关']], '1'],
        ['页面伊埃斯', PREFS.petOff, [['0', '开'], ['1', '关']], '0'],
        ['电价表盘', PREFS.gaugeOn, [['1', '开'], ['0', '关']], '0'],
        ['启动开机片', PREFS.bootAuto, [['1', '开'], ['0', '关']], '0'],
      ]
      const renderRows = (list) => list.map(([label, key, options, fallback]) => {
        const current = pref(key, fallback)
        return h('div', { key: label, className: 'hdd-console-setrow' },
          h('span', null, label),
          h('div', { className: 'hdd-console-setopts' }, options.map(([value, text]) => h('button', {
            key: value,
            type: 'button',
            className: current === value ? 'is-on' : '',
            onClick: () => {
              if (label === '网格') {
                setPref(key, value)
                window.dispatchEvent(new CustomEvent('hdd-console:grid', { detail: value }))
                refresh((n) => n + 1)
              } else if (key === PREFS.eye || key === PREFS.dive || key === PREFS.voice || key === PREFS.bangboo || key === PREFS.hollow) {
                setPref(key, value)
                window.dispatchEvent(new CustomEvent('hdd-console:eye-pref'))
                refresh((n) => n + 1)
              } else if (key === PREFS.quipFreq) {
                setPref(key, value)
                setPref('hdd.skin.quips-off', value === 'off' ? '1' : '0')
                refresh((n) => n + 1)
              } else if (key === PREFS.idleQuipOff) {
                setPref(key, value)
                refresh((n) => n + 1)
              } else if (key === PREFS.desktopPet) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd:desktop-pet-change')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.petOff) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd:pet-change')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.gaugeOn) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd:gauge-change')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.bootAuto) {
                setPref(key, value)
                refresh((n) => n + 1)
              } else if (key === PREFS.panelIconMode) {
                setPref(key, value)
                try { window.dispatchEvent(new CustomEvent('hdd-console:panel-icon-mode')) } catch { /* 忽略 */ }
                refresh((n) => n + 1)
              } else if (key === PREFS.kkTheme || key === PREFS.kkLayout || key === PREFS.tabPulse || key === PREFS.fairyMode) {
                setPref(key, value)
                applyKnockKnockPrefs()
                if (key === PREFS.fairyMode) window.dispatchEvent(new CustomEvent('hdd-console:fairy-mode-changed'))
                refresh((n) => n + 1)
              } else {
                onPreferences({ [key]: value })
                refresh((n) => n + 1)
              }
            },
          }, text))))
      })
      const applyPreset = (presetKey) => {
        const p = FONT_PRESETS[presetKey]
        if (!p) return
        const next = { ...fontCfg, preset: presetKey, action: p.action, workspace: p.workspace, session: p.session, tabs: p.tabs, chat: p.chat, scale: p.scale }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const updateSlotFont = (slot, value) => {
        const next = { ...fontCfg, preset: 'custom', [slot]: value }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const updateSlotCustom = (slot, name) => {
        const next = { ...fontCfg, preset: 'custom', [slot]: 'custom', custom: { ...(fontCfg.custom || {}), [slot]: name } }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const updateScale = (scale) => {
        const next = { ...fontCfg, scale }
        setFontCfg(next)
        saveFontConfig(next)
      }
      const [bgBusy, setBgBusy] = useState(false)
      const [bgNotice, setBgNotice] = useState('')
      const bgFileRef = useRef(null)
      const currentBgRaw = pref(PREFS.bgPreset, 'hdd-matrix')
      const currentBg = currentBgRaw === 'mindscape-ellen' ? 'perois-belle-2' : currentBgRaw === 'mindscape-miyabi' ? 'perois-wise-2' : currentBgRaw
      const isImgBg = currentBg === 'custom' || !!BUILTIN_BG_FILES[currentBg]
      const currentBgDim = Math.round((Number(pref(PREFS.bgDim, BUILTIN_BG_FILES[currentBg] ? '0.80' : '0.78')) || 0.80) * 100)
      const currentBgBlur = Math.round(Number(pref(PREFS.bgBlur, '1')) || 0)
      const currentBgMono = pref(PREFS.bgMono, '0') === '1'
      const hasCustomBg = !!pref(PREFS.bgRev, '')
      const pickCustomBg = async (event) => {
        const file = event && event.target && event.target.files && event.target.files[0]
        if (event && event.target) event.target.value = ''
        if (!file) return
        setBgBusy(true)
        setBgNotice('正在处理壁纸…')
        try {
          const dataUrl = await compressImageToDataUrl(file)
          const res = await fetch(`/${PKG}/custom-bg`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ dataUrl }),
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const rev = String(Date.now())
          setPref(PREFS.bgRev, rev)
          setPref(PREFS.bgPreset, 'custom')
          applyKnockKnockPrefs()
          setBgNotice('壁纸已保存并即时应用')
          refresh((n) => n + 1)
        } catch (err) {
          setBgNotice(`保存失败：${err && err.message ? err.message : err}`)
        } finally {
          setBgBusy(false)
        }
      }
      const clearCustomBg = async () => {
        setBgBusy(true)
        try {
          await fetch(`/${PKG}/custom-bg`, { method: 'DELETE' }).catch(() => {})
          setPref(PREFS.bgRev, '')
          if (pref(PREFS.bgPreset, 'hdd-matrix') === 'custom') setPref(PREFS.bgPreset, 'hdd-matrix')
          applyKnockKnockPrefs()
          setBgNotice('已清除自定义壁纸')
          refresh((n) => n + 1)
        } finally {
          setBgBusy(false)
        }
      }
      const renderBgControls = () => h('div', { key: 'bg-section', className: 'hdd-console-bgbox' },
        h('div', { className: 'hdd-console-setrow' },
          h('span', null, '简约预设'),
          h('div', { className: 'hdd-console-setopts hdd-console-bgopts' }, [
            ['hdd-matrix', 'H.D.D.矩阵'],
            ['random-play', '录像店'],
            ['knock-knock', '敲敲点阵'],
            ['pure-dark', '纯黑'],
          ].map(([val, txt]) => h('button', {
            key: val,
            type: 'button',
            className: currentBg === val ? 'is-on' : '',
            onClick: () => {
              setPref(PREFS.bgPreset, val)
              applyKnockKnockPrefs()
              refresh((n) => n + 1)
            },
          }, txt)))),
        h('div', { className: 'hdd-console-setrow' },
          h('span', null, '主角影画'),
          h('div', { className: 'hdd-console-setopts hdd-console-bgopts' }, [
            ['perois-wise-1', '哲·幽蓝'],
            ['perois-wise-2', '哲·黑白'],
            ['perois-belle-1', '铃·幽蓝'],
            ['perois-belle-2', '铃·黑白'],
            ['custom', '自定义图'],
          ].map(([val, txt]) => h('button', {
            key: val,
            type: 'button',
            className: currentBg === val ? 'is-on' : '',
            onClick: () => {
              if (val === 'custom' && !hasCustomBg) {
                if (bgFileRef.current) bgFileRef.current.click()
                return
              }
              setPref(PREFS.bgPreset, val)
              applyKnockKnockPrefs()
              refresh((n) => n + 1)
            },
          }, txt)))),
        h('input', {
          ref: bgFileRef,
          type: 'file',
          accept: 'image/png,image/jpeg,image/webp,image/gif',
          style: { display: 'none' },
          onChange: pickCustomBg,
        }),
        h('div', { className: 'hdd-console-bgbar' },
          h('button', {
            type: 'button',
            className: 'hdd-console-bgbtn',
            disabled: bgBusy,
            onClick: () => { if (bgFileRef.current) bgFileRef.current.click() },
          }, hasCustomBg ? '更换本机壁纸…' : '上传本机壁纸…'),
          hasCustomBg
            ? h('button', { type: 'button', className: 'hdd-console-bgbtn is-clear', disabled: bgBusy, onClick: clearCustomBg }, '清除壁纸')
            : null,
          isImgBg
            ? h('div', { className: 'hdd-console-setopts', style: { marginLeft: 'auto' } },
              [['0', '原色蓝调'], ['1', '纯黑白']].map(([val, txt]) => h('button', {
                key: val,
                type: 'button',
                className: (currentBgMono ? '1' : '0') === val ? 'is-on' : '',
                onClick: () => {
                  setPref(PREFS.bgMono, val)
                  applyKnockKnockPrefs()
                  refresh((n) => n + 1)
                },
              }, txt)))
            : null,
          bgNotice ? h('small', { className: 'hdd-console-bgnote' }, bgNotice) : null),
        isImgBg && (currentBg !== 'custom' || hasCustomBg)
          ? h('div', { className: 'hdd-console-bgsliders' },
            h('label', { className: 'hdd-console-bgslider' },
              h('span', null, `暗度遮罩 · ${currentBgDim}%`),
              h('input', {
                type: 'range', min: 35, max: 94, step: 1, value: currentBgDim,
                onChange: (event) => {
                  setPref(PREFS.bgDim, String((Number(event.target.value) || 82) / 100))
                  applyKnockKnockPrefs()
                  refresh((n) => n + 1)
                },
              })),
            h('label', { className: 'hdd-console-bgslider' },
              h('span', null, `背景模糊 · ${currentBgBlur}px`),
              h('input', {
                type: 'range', min: 0, max: 20, step: 1, value: currentBgBlur,
                onChange: (event) => {
                  setPref(PREFS.bgBlur, String(Number(event.target.value) || 0))
                  applyKnockKnockPrefs()
                  refresh((n) => n + 1)
                },
              })))
          : null)

      const [iconEditorOpen, setIconEditorOpen] = useState(false)
      const [iconTarget, setIconTarget] = useState('plugins')
      const [iconNotice, setIconNotice] = useState('')
      const iconFileRef = useRef(null)
      useIconStoreTick()
      const panelCandidates = (() => {
        const list = []
        try {
          if (typeof window !== 'undefined' && Array.isArray(window.__HDD_LIVE_PANELS__)) {
            for (const p of window.__HDD_LIVE_PANELS__) {
              if (p && p.id && !list.some((x) => x.id === p.id)) list.push({ id: p.id, label: p.label || p.id })
            }
          }
        } catch { /* 忽略 */ }
        if (!list.length) {
          list.push({ id: 'plugins', label: '插件' }, { id: 'schedule', label: '自动化任务' }, { id: 'forge', label: '代码评审' })
        }
        if (!list.some((x) => x.id === '__more')) list.push({ id: '__more', label: '更多' })
        return list
      })()
      const activeIconTarget = panelCandidates.some((p) => p.id === iconTarget) ? iconTarget : panelCandidates[0].id
      const currentIconMap = readPanelIconMap()
      const currentOverride = currentIconMap[activeIconTarget] || ''
      const allPackKeys = ICON_STORE.packOrder.length ? ICON_STORE.packOrder : Object.keys(ZZZ_ICONS)
      const bindPanelIcon = (val) => {
        const next = { ...readPanelIconMap() }
        if (!val) delete next[activeIconTarget]
        else next[activeIconTarget] = val
        writePanelIconMap(next)
        setIconNotice(val ? '已即时应用到侧栏' : '已恢复默认图标')
        refresh((n) => n + 1)
      }
      const uploadPanelIcon = async (event) => {
        const file = event && event.target && event.target.files && event.target.files[0]
        if (event && event.target) event.target.value = ''
        if (!file) return
        setIconNotice('正在保存图标…')
        try {
          const isSvg = /\.svg$/i.test(file.name || '') || file.type === 'image/svg+xml'
          const body = isSvg
            ? { action: 'upload', panelId: activeIconTarget, kind: 'svg', data: await file.text() }
            : { action: 'upload', panelId: activeIconTarget, kind: 'img', data: await compressImageToDataUrl(file) }
          const res = await fetch(`/${PKG}/icons`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          await ICON_STORE.refresh()
          bindPanelIcon('custom')
          setIconNotice('已上传并即时应用')
        } catch (err) {
          setIconNotice(`上传失败：${err && err.message ? err.message : err}`)
        }
      }
      const renderIconCustomizer = () => h('div', { key: 'icon-section', className: 'hdd-console-bgbox' },
        h('div', { className: 'hdd-console-setrow' },
          h('span', null, '自定义侧栏图标'),
          h('div', { className: 'hdd-console-setopts' },
            h('button', { type: 'button', className: iconEditorOpen ? 'is-on' : '', onClick: () => setIconEditorOpen((v) => !v) }, iconEditorOpen ? '收起' : '展开挑选 / 上传'),
            h('button', { type: 'button', title: '重新扫描 assets/icons/zzz-pack/ 文件夹', onClick: () => { ICON_STORE.refresh().then(() => { setIconNotice('已重新扫描 zzz-pack 文件夹'); refresh((n) => n + 1) }) } }, '刷新目录'))),
        iconEditorOpen
          ? h('div', { className: 'hdd-console-iconeditor' },
            h('div', { className: 'hdd-console-iconchips' },
              panelCandidates.map((p) => h('button', {
                key: p.id,
                type: 'button',
                className: 'hdd-console-iconchip' + (activeIconTarget === p.id ? ' is-on' : ''),
                onClick: () => { setIconTarget(p.id); setIconNotice('') },
              }, p.label))),
            h('div', { className: 'hdd-console-icongrid' },
              allPackKeys.map((k) => h('button', {
                key: k,
                type: 'button',
                className: 'hdd-console-iconcell' + (currentOverride === 'pack:' + k ? ' is-on' : ''),
                title: `${ICON_PACK_LABELS[k] || k}（${k}.svg）`,
                onClick: () => bindPanelIcon('pack:' + k),
              },
              renderPackIconByKey(k),
              h('span', null, ICON_PACK_LABELS[k] || k)))),
            h('input', {
              ref: iconFileRef,
              type: 'file',
              accept: '.svg,image/svg+xml,image/png,image/webp,image/jpeg',
              style: { display: 'none' },
              onChange: uploadPanelIcon,
            }),
            h('div', { className: 'hdd-console-bgbar' },
              h('button', { type: 'button', className: 'hdd-console-bgbtn', onClick: () => { if (iconFileRef.current) iconFileRef.current.click() } }, '上传本机 SVG / PNG…'),
              currentOverride
                ? h('button', { type: 'button', className: 'hdd-console-bgbtn is-clear', onClick: () => bindPanelIcon('') }, '恢复默认')
                : null,
              iconNotice ? h('small', { className: 'hdd-console-bgnote' }, iconNotice) : null),
            h('div', { className: 'hdd-console-iconhint' }, '也可以直接修改或新增 dsh-hdd-console/assets/icons/zzz-pack/*.svg，点上方「刷新目录」或刷新页面即刻生效。'))
          : null)

      const tabs = [['general', '基础外观'], ['motion', 'Fairy 与动效'], ['fonts', '字体排版']]
      const wrap = embedded ? 'hdd-console-nativebody' : 'hdd-console-setbody'
      return h('div', { className: embedded ? 'hdd-console-nativesettings' : '' },
        h('div', { className: 'hdd-console-settabs' + (embedded ? ' hdd-console-nativetabs' : ''), role: 'tablist' },
          tabs.map(([id, text]) => h('button', {
            key: id, type: 'button', role: 'tab', 'aria-selected': tab === id,
            className: 'hdd-console-settab' + (tab === id ? ' is-on' : ''),
            onClick: () => setTab(id),
          }, text))),
        h('div', { className: wrap },
          tab === 'general'
            ? [
              ...renderRows(generalRows),
              renderIconCustomizer(),
              renderBgControls(),
              h(VersionLine, { key: 'version' }),
              h('div', { key: 'reopen', className: 'hdd-console-native-reopen' },
                h('span', null, '关闭外壳/侧栏后仍可从此处一键恢复全部 H.D.D. 皮肤'),
                h('button', {
                  type: 'button', className: 'primary',
                  onClick: () => onPreferences({ [PREFS.shell]: '1', [PREFS.sidebar]: '1' }),
                }, '重新开启 H.D.D. 控制台')),
            ]
            : tab === 'motion'
              ? [
                ...renderRows(motionRows),
                h('div', { key: 'replay', className: 'hdd-console-setaction' },
                  h('span', null, '随时重播一次开机深潜与原版语音'),
                  h('button', { type: 'button', onClick: () => { try { window.dispatchEvent(new CustomEvent('hdd-console:dive-replay')) } catch { /* 忽略 */ } } }, '重播开机问候')),
              ]
              : h('div', { className: 'hdd-console-fontbox is-tab' },
                h('div', { className: 'hdd-console-fonthead' },
                  h('b', null, '推荐字体模板'),
                  h('span', null, fontCfg.preset === 'custom' ? '自定义' : (FONT_PRESETS[fontCfg.preset] ? FONT_PRESETS[fontCfg.preset].label : '绝区零推荐'))),
                h('div', { className: 'hdd-console-presetgrid' },
                  Object.entries(FONT_PRESETS).map(([key, item]) => h('button', {
                    key, type: 'button',
                    className: 'hdd-console-presetbtn' + (fontCfg.preset === key ? ' is-on' : ''),
                    title: item.desc, onClick: () => applyPreset(key),
                  }, h('strong', null, item.label), h('small', null, item.desc)))),
                h('div', { className: 'hdd-console-setrow' },
                  h('span', null, '侧栏字号'),
                  h('div', { className: 'hdd-console-setopts' }, [['0.92', '紧凑'], ['1', '标准'], ['1.08', '偏大']].map(([val, txt]) => h('button', {
                    key: val, type: 'button',
                    className: String(fontCfg.scale || '1') === val ? 'is-on' : '',
                    onClick: () => updateScale(val),
                  }, txt)))),
                h('div', { className: 'hdd-console-fontpreview' },
                  h('span', { className: 'hdd-fp-action' }, '＋ 新会话'),
                  h('span', { className: 'hdd-fp-workspace' }, 'Storage 默认工作区'),
                  h('span', { className: 'hdd-fp-session' }, 'default-workspace · 委托记录')),
                FONT_SLOTS.map(([slot, label]) => {
                  const currentVal = fontCfg[slot] || DEFAULT_FONT_CFG[slot]
                  return h('div', { key: slot, className: 'hdd-console-fontrow' },
                    h('div', { className: 'hdd-console-fontrow-main' },
                      h('span', null, label),
                      h('select', {
                        className: 'hdd-console-fontselect', value: currentVal,
                        onChange: (event) => updateSlotFont(slot, event.target.value),
                      },
                      Object.entries(FONT_CHOICES).map(([k, info]) => h('option', { key: k, value: k }, info.label)),
                      h('option', { key: 'custom', value: 'custom' }, '自定义本机字体…'))),
                    currentVal === 'custom'
                      ? h('input', {
                        className: 'hdd-console-fontinput',
                        value: (fontCfg.custom && fontCfg.custom[slot]) || '',
                        placeholder: '输入本机字体名',
                        onChange: (event) => updateSlotCustom(slot, event.target.value),
                      })
                      : null)
                }))))
    }

    function ConsoleSettingsSection(props) {
      // 通过 React.createElement 正确嵌套渲染（保证 useState 等 Hooks 在 React 渲染上下文中执行）
      return h(ConsoleSettingsBody, { ...props, embedded: true })
    }

    function useStoreSnapshot(store, fallback) {
      const read = () => {
        try {
          return store && typeof store.getSnapshot === 'function' ? store.getSnapshot() : fallback
        } catch {
          return fallback
        }
      }
      const [value, setValue] = useState(read)
      useEffect(() => {
        let alive = true
        const update = () => {
          if (alive) setValue(read())
        }
        update()
        const off = store && typeof store.subscribe === 'function' ? store.subscribe(update) : null
        return () => {
          alive = false
          if (typeof off === 'function') off()
        }
      }, [store])
      return value
    }

    const asArray = (value) => (Array.isArray(value) ? value : [])

    /** 真实形状（M0 探针已确认）：
     *  workspaces: { items:[{workspaceId,path,title,sessionIds,createdAt,updatedAt}], archivedSessionIds, pinnedSessionIds }
     *  sessions:   { ids:[], byId:{ [id]:{id,displayTitle,running,retainedBy,blank,updatedAt,...} } }
     *  「当前会话」不在快照里，由 retainedBy.mainView > 0 的那一条决定；工作区内的会话顺序用 sessionIds。
     */
    const workspaceItems = (snapshot) => (snapshot && Array.isArray(snapshot.items) ? snapshot.items : [])
    const sessionMap = (snapshot) => (snapshot && snapshot.byId && typeof snapshot.byId === 'object' ? snapshot.byId : {})

    function activeSessionId(snapshot) {
      if (!snapshot) return null
      if (snapshot.activeSessionId || snapshot.activeId) return snapshot.activeSessionId || snapshot.activeId
      const map = sessionMap(snapshot)
      for (const id of snapshot.ids || []) {
        const row = map[id]
        if (row && row.retainedBy && Number(row.retainedBy.mainView) > 0) return id
      }
      return null
    }

    function sessionRow(session, activeId) {
      return {
        id: session.id,
        title: session.displayTitle || session.title || '未命名会话',
        running: !!session.running,
        active: activeId != null && session.id === activeId,
        updatedAt: Number(session.updatedAt) || 0,
      }
    }

    function groupSessions(workspacesSnapshot, sessionsSnapshot) {
      const items = workspaceItems(workspacesSnapshot)
      const map = sessionMap(sessionsSnapshot)
      const archived = new Set((workspacesSnapshot && workspacesSnapshot.archivedSessionIds) || [])
      const activeId = activeSessionId(sessionsSnapshot)
      const used = new Set()
      const groups = items.map((workspace) => {
        const rows = asArray(workspace.sessionIds)
          .map((id) => map[id])
          .filter((session) => session && !archived.has(session.id))
        for (const row of rows) used.add(row.id)
        return {
          id: workspace.workspaceId,
          title: workspace.title || workspace.path || String(workspace.workspaceId),
          path: workspace.path || '',
          updatedAt: Number(workspace.updatedAt) || 0,
          sessions: rows.map((row) => sessionRow(row, activeId)),
        }
      })
      const loose = Object.values(map)
        .filter((session) => session && !used.has(session.id) && !archived.has(session.id))
        .map((session) => sessionRow(session, activeId))
      return { groups, loose, activeId }
    }

    /* ── 16 枚《绝区零》官方风格纯白实心负空间 SVG 图标包（ZZZ Icon Pack） ── */
    const ZZZ_ICONS = {
      more: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('circle', { cx: 6, cy: 6.5, r: 2.05 }), h('circle', { cx: 12, cy: 6.5, r: 2.05 }),
        h('path', { d: 'M17.15 3.6h1.7v2.05H20.9v1.7h-2.05V9.4h-1.7V7.35H15.1v-1.7h2.05V3.6Z' }),
        h('circle', { cx: 6, cy: 12.2, r: 2.05 }), h('circle', { cx: 12, cy: 12.2, r: 2.05 }), h('circle', { cx: 18, cy: 12.2, r: 2.05 }),
        h('circle', { cx: 6, cy: 17.9, r: 2.05 }), h('circle', { cx: 12, cy: 17.9, r: 2.05 }), h('circle', { cx: 18, cy: 17.9, r: 2.05 })),
      plugins: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M12 2.2 20.5 7.1v9.8L12 21.8 3.5 16.9V7.1L12 2.2Zm0 3.05L6.2 8.6v6.8l5.8 3.35 5.8-3.35V8.6L12 5.25Zm-3.6 4.4 3.6 2.05 3.6-2.05v2.35L12 14.05 8.4 12v-2.35Zm3.6 5.65 3.6-2.05v1.95L12 17.25l-3.6-2.05v-1.95l3.6 2.05Z' })),
      bangboo: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M7.4 2.4c1.25-.22 2.35.72 2.74 2.24l.86 3.3c.33-.05.66-.08 1-.08s.67.03 1 .08l.86-3.3c.39-1.52 1.49-2.46 2.74-2.24 1.24.22 1.92 1.54 1.52 3.06l-.94 3.6c1.56 1.28 2.52 3.1 2.52 5.14 0 3.7-3.45 6.4-7.7 6.4s-7.7-2.7-7.7-6.4c0-2.04.96-3.86 2.52-5.14l-.94-3.6c-.4-1.52.28-2.84 1.52-3.06ZM8.85 12.7a1.55 2.05 0 1 0 0 4.1 1.55 2.05 0 0 0 0-4.1Zm6.3 0a1.55 2.05 0 1 0 0 4.1 1.55 2.05 0 0 0 0-4.1Z' })),
      review: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M5.2 4.2h13.6c1.55 0 2.8 1.25 2.8 2.8v9.4c0 1.55-1.25 2.8-2.8 2.8h-4.9l1.3 2.1h-6.4l1.3-2.1H5.2c-1.55 0-2.8-1.25-2.8-2.8V7c0-1.55 1.25-2.8 2.8-2.8Zm5.3 10.6 6.2-5.8-1.65-1.7-4.55 4.25-1.95-1.9-1.65 1.7 3.6 3.45Z' })),
      // 以下 12 枚为扩展绝区零图标包（对照官方底栏：绳网、私信、调频电视、雷达、代理人、24H、齿轮、VR、音擎、终端、档案、统计）
      internot: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: '1.55', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('circle', { cx: 7.4, cy: 10.6, r: 5.1 }),
        h('ellipse', { cx: 7.4, cy: 10.6, rx: 2.35, ry: 5.1 }),
        h('line', { x1: 2.4, y1: 10.6, x2: 12.4, y2: 10.6 }),
        h('line', { x1: 3.3, y1: 7.8, x2: 11.5, y2: 7.8 }),
        h('line', { x1: 3.3, y1: 13.4, x2: 11.5, y2: 13.4 }),
        h('circle', { cx: 16.6, cy: 10.6, r: 5.1 }),
        h('ellipse', { cx: 16.6, cy: 10.6, rx: 2.35, ry: 5.1 }),
        h('line', { x1: 11.6, y1: 10.6, x2: 21.6, y2: 10.6 }),
        h('line', { x1: 12.5, y1: 7.8, x2: 20.7, y2: 7.8 }),
        h('line', { x1: 12.5, y1: 13.4, x2: 20.7, y2: 13.4 }),
        h('rect', { x: 4.4, y: 18.4, width: 15.2, height: 2.2, rx: 1, fill: 'currentColor', stroke: 'none' })),
      message: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M12 3.2c5.25 0 9.4 3.55 9.4 8.05 0 4.5-4.15 8.05-9.4 8.05-1.35 0-2.64-.24-3.82-.68L3.4 20.6l1.35-4.05A7.6 7.6 0 0 1 2.6 11.25c0-4.5 4.15-8.05 9.4-8.05Zm-4.2 6.7a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Zm4.2 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Zm4.2 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Z' })),
      tv: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M8.5 3.1 12 6.6l3.5-3.5 1.4 1.4-2.5 2.5H19c1.45 0 2.6 1.15 2.6 2.6v8.2c0 1.45-1.15 2.6-2.6 2.6H5c-1.45 0-2.6-1.15-2.6-2.6V9.6C2.4 8.15 3.55 7 5 7h4.6L7.1 4.5 8.5 3.1ZM5.2 9.7v8h13.6v-8H5.2Z' })),
      signal: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 12, r: 2.5 }),
        h('path', { d: 'M8.4 7.7a6 6 0 0 0 0 8.6l-1.7 1.7a8.4 8.4 0 0 1 0-12l1.7 1.7Zm7.2 0 1.7-1.7a8.4 8.4 0 0 1 0 12l-1.7-1.7a6 6 0 0 0 0-8.6ZM5.2 4.6a10.4 10.4 0 0 0 0 14.8l-1.6 1.6a12.7 12.7 0 0 1 0-18l1.6 1.6Zm13.6 0 1.6-1.6a12.7 12.7 0 0 1 0 18l-1.6-1.6a10.4 10.4 0 0 0 0-14.8Z' })),
      terminal: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M4.5 4h15A2.5 2.5 0 0 1 22 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5v-11A2.5 2.5 0 0 1 4.5 4Zm2.2 4.4L5.2 9.9 7.8 12.5 5.2 15.1l1.5 1.5 4.1-4.1-4.1-4.1Zm5.3 6.2v2.1h6.3v-2.1H12Z' })),
      archive: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M3.2 6.4c0-1.3 1.05-2.35 2.35-2.35h4.7l2 2.15h6.2c1.3 0 2.35 1.05 2.35 2.35v9.1c0 1.3-1.05 2.35-2.35 2.35H5.55A2.35 2.35 0 0 1 3.2 17.65V6.4Zm3.6 4.4v2.1h10.4v-2.1H6.8Zm0 3.9v2.1h6.8v-2.1H6.8Z' })),
      chart: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('rect', { x: 3.4, y: 12.2, width: 4.4, height: 8.4, rx: 1.3 }),
        h('rect', { x: 9.8, y: 7.4, width: 4.4, height: 13.2, rx: 1.3 }),
        h('rect', { x: 16.2, y: 3.4, width: 4.4, height: 17.2, rx: 1.3 })),
      agent: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 7.8, r: 3.8 }),
        h('path', { d: 'M4.2 19.6c.4-4.1 3.6-6.6 7.8-6.6s7.4 2.5 7.8 6.6c.08.8-.55 1.4-1.35 1.4H5.55c-.8 0-1.43-.6-1.35-1.4Z' })),
      shop: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { d: 'M13.6 2.2 4.6 13.4h6.3l-1.5 8.4 9-11.2h-6.3l1.5-8.4Z' })),
      gear: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M10.2 2.4h3.6l.65 2.55c.65.2 1.26.46 1.84.78l2.26-1.36 2.54 2.54-1.36 2.26c.32.58.58 1.2.78 1.84L23 11.66v3.6l-2.5.65c-.2.65-.46 1.26-.78 1.84l1.36 2.26-2.54 2.54-2.26-1.36c-.58.32-1.2.58-1.84.78l-.64 2.5h-3.6l-.65-2.5c-.65-.2-1.26-.46-1.84-.78l-2.26 1.36-2.54-2.54 1.36-2.26a7.7 7.7 0 0 1-.78-1.84L1 15.26v-3.6l2.5-.65c.2-.65.46-1.26.78-1.84L2.92 6.91l2.54-2.54 2.26 1.36c.58-.32 1.2-.58 1.84-.78l.64-2.55ZM12 9.4a4.05 4.05 0 1 0 0 8.1 4.05 4.05 0 0 0 0-8.1Z' })),
      vr: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M4.2 6.4h15.6c1.45 0 2.6 1.15 2.6 2.6v6.2c0 1.45-1.15 2.6-2.6 2.6h-4.5l-2.1-2.5a1.55 1.55 0 0 0-2.4 0l-2.1 2.5H4.2c-1.45 0-2.6-1.15-2.6-2.6V9c0-1.45 1.15-2.6 2.6-2.6Zm3.4 4.2a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Zm8.8 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z' })),
      disc: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M12 2.4a9.6 9.6 0 0 1 8.52 5.18l-2.36 1.36a6.9 6.9 0 0 0-12.32 0L3.48 7.58A9.6 9.6 0 0 1 12 2.4Zm9.46 7.98a9.6 9.6 0 0 1-7.84 11.08l-.48-2.68a6.9 6.9 0 0 0 5.64-7.92l2.68-.48ZM2.54 10.38l2.68.48a6.9 6.9 0 0 0 5.64 7.92l-.48 2.68A9.6 9.6 0 0 1 2.54 10.38ZM12 7.1a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8Zm0 2.75a2.15 2.15 0 1 0 0 4.3 2.15 2.15 0 0 0 0-4.3Z' })),
      reel: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M12 2.4a9.6 9.6 0 1 0 0 19.2h7.6v-2.4h-3.1A9.6 9.6 0 0 0 12 2.4Zm0 3.2a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Zm-4.9 4.7a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Zm9.8 0a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2ZM12 14.3a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Zm0-3.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z' })),
      tape: () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': 'true' },
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M3.6 5.2h16.8c1.3 0 2.4 1.05 2.4 2.4v8.8c0 1.35-1.1 2.4-2.4 2.4H3.6c-1.3 0-2.4-1.05-2.4-2.4V7.6c0-1.35 1.1-2.4 2.4-2.4Zm4.2 4.3a2.45 2.45 0 1 0 0 4.9 2.45 2.45 0 0 0 0-4.9Zm8.4 0a2.45 2.45 0 1 0 0 4.9 2.45 2.45 0 0 0 0-4.9Zm-5.4 1.55v1.8h2.4v-1.8h-2.4Z' })),
    }
    const ZZZ_FALLBACK_KEYS = ['internot', 'tv', 'signal', 'disc', 'reel', 'tape', 'vr', 'terminal', 'archive', 'chart', 'agent', 'shop', 'message', 'gear']
    function hashPanelId(str) {
      let hVal = 2166136261
      for (let i = 0; i < str.length; i++) {
        hVal ^= str.charCodeAt(i)
        hVal = Math.imul(hVal, 16777619)
      }
      return Math.abs(hVal)
    }
    function isBuiltinCorePanel(panel) {
      const id = String((panel && panel.id) || '').toLowerCase()
      const label = String((panel && panel.label) || '')
      return id === '__more' || id === 'plugins' || id.includes('plugin') || id.includes('sched') || id.includes('auto') || id.includes('cron') || id.includes('forge') || label.includes('更多') || label.includes('插件') || label.includes('自动化') || label.includes('评审')
    }
    /* ── 图标库直读 Store（启动即扫描 assets/icons/zzz-pack/*.svg + 用户上传图标；支持热刷新） ── */
    const ICON_PACK_LABELS = {
      plugins: '插件', bangboo: '邦布', review: '评审', more: '更多',
      internot: '绳网', message: '私信', tv: '调频电视', signal: '雷达',
      terminal: '终端', archive: '档案', chart: '统计', agent: '代理人',
      shop: '24H', gear: '齿轮', vr: 'VR', disc: '驱动盘', reel: '胶卷', tape: '录像带',
    }
    function readPanelIconMap() {
      try {
        const parsed = JSON.parse(localStorage.getItem(PREFS.panelIcons) || '{}')
        return parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        return {}
      }
    }
    function writePanelIconMap(next) {
      try { localStorage.setItem(PREFS.panelIcons, JSON.stringify(next || {})) } catch { /* 忽略 */ }
      try { window.dispatchEvent(new CustomEvent('hdd-console:panel-icon-mode')) } catch { /* 忽略 */ }
    }
    function normalizePackSvg(raw) {
      if (!raw) return ''
      let svg = String(raw).trim()
      // 保留用户明确的多色渐变/多色图标；若本身只有单一黑/白填充或无显式颜色，自动适配 currentColor 以便悬停黄绿反色
      const hasMultiColor = /<linearGradient|<radialGradient/i.test(svg)
      if (!hasMultiColor) {
        svg = svg
          .replace(/fill="(?:#fff(?:fff)?|#000(?:000)?|white|black)"/gi, 'fill="currentColor"')
          .replace(/stroke="(?:#fff(?:fff)?|#000(?:000)?|white|black)"/gi, 'stroke="currentColor"')
      }
      return svg
    }
    const ICON_STORE = {
      loaded: false,
      packMap: {},      // { [name]: svgString }
      packOrder: [],    // ['plugins', ...]
      custom: {},       // { [panelId]: { kind: 'svg'|'img', data } }
      listeners: new Set(),
      emit() {
        for (const fn of this.listeners) { try { fn() } catch { /* 忽略 */ } }
      },
      async refresh() {
        try {
          if (typeof fetch !== 'function') return
          const res = await fetch(`/${PKG}/icons?t=${Date.now()}`, { cache: 'no-store' })
          if (!res.ok) return
          const data = await res.json()
          if (!data || !data.ok) return
          const map = {}
          const order = []
          for (const item of (Array.isArray(data.pack) ? data.pack : [])) {
            if (!item || !item.id || !item.svg) continue
            map[item.id] = normalizePackSvg(item.svg)
            order.push(item.id)
          }
          this.packMap = map
          this.packOrder = order
          this.custom = data.custom && typeof data.custom === 'object' ? data.custom : {}
          this.loaded = true
          this.emit()
        } catch { /* 忽略 */ }
      },
    }
    function useIconStoreTick() {
      const [tick, setTick] = useState(0)
      useEffect(() => {
        const bump = () => setTick((n) => n + 1)
        ICON_STORE.listeners.add(bump)
        if (!ICON_STORE.loaded) ICON_STORE.refresh()
        return () => ICON_STORE.listeners.delete(bump)
      }, [])
      return tick
    }
    function renderPackIconByKey(key) {
      const liveSvg = ICON_STORE.packMap && ICON_STORE.packMap[key]
      if (liveSvg) {
        return h('span', { className: 'hdd-console-packico', dangerouslySetInnerHTML: { __html: liveSvg } })
      }
      if (ZZZ_ICONS[key]) return ZZZ_ICONS[key]()
      return ZZZ_ICONS.disc()
    }
    function resolveSemanticPackKey(panel) {
      const id = String((panel && panel.id) || '').toLowerCase()
      const label = String((panel && panel.label) || '')
      const hay = id + ' ' + label.toLowerCase()
      if (id === '__more' || label.includes('更多')) return 'more'
      if (id.includes('plugin') || label.includes('插件')) return 'plugins'
      if (id.includes('auto') || id.includes('cron') || id.includes('sched') || label.includes('自动化') || label.includes('任务')) return 'bangboo'
      if (id.includes('forge') || id.includes('review') || label.includes('评审') || label.includes('代码')) return 'review'
      if (/browser|web|net|mcp|connect|link|url|绳网|网页|浏览|连接/.test(hay)) return 'internot'
      if (/chat|msg|im|lark|feishu|mail|notif|消息|私信|通知|邮件|飞书/.test(hay)) return 'message'
      if (/video|media|canvas|preview|tv|stream|视频|画布|预览|媒体/.test(hay)) return 'tv'
      if (/log|trace|monitor|radar|diag|inspect|日志|监控|追踪|诊断/.test(hay)) return 'signal'
      if (/term|shell|bash|cmd|cli|终端|命令|脚本/.test(hay)) return 'terminal'
      if (/file|doc|note|wiki|memo|kb|drive|文件|文档|知识|笔记/.test(hay)) return 'archive'
      if (/stat|chart|metric|usage|bill|cost|统计|用量|账单|数据/.test(hay)) return 'chart'
      if (/agent|team|role|subagent|user|代理|团队|角色|成员/.test(hay)) return 'agent'
      if (/shop|market|store|skill|discover|市场|商店|技能|发现/.test(hay)) return 'shop'
      if (/set|config|tool|pref|设置|配置|工具/.test(hay)) return 'gear'
      if (/vr|3d|blender|cua|desktop|sandbox|三维|桌面|沙盒|模拟/.test(hay)) return 'vr'
      if (/music|audio|voice|sound|theme|skin|音|声|皮肤|主题/.test(hay)) return 'disc'
      // 包含用户新放进 zzz-pack/ 文件夹里的所有 SVG 一起参与稳定哈希分配
      const extraKeys = ICON_STORE.packOrder.filter((k) => !['more', 'plugins', 'bangboo', 'review'].includes(k))
      const pool = extraKeys.length ? extraKeys : ZZZ_FALLBACK_KEYS
      return pool[hashPanelId(id || label || 'panel') % pool.length]
    }
    function zzzPackGlyphFor(panel) {
      return renderPackIconByKey(resolveSemanticPackKey(panel))
    }
    const BaseComponent = (React && React.Component) || class { constructor(p) { this.props = p; this.state = {} } }
    class PluginIconErrorBoundary extends BaseComponent {
      constructor(props) { super(props); this.state = { failed: false } }
      static getDerivedStateFromError() { return { failed: true } }
      render() { return this.state.failed ? this.props.fallback : this.props.children }
    }
    function PanelIconView({ panel, mode }) {
      useIconStoreTick()
      const panelId = panel ? String(panel.id || '') : ''
      const iconMap = readPanelIconMap()
      const override = panelId ? iconMap[panelId] : ''
      // 1. 用户在设置页手动绑定的自定义上传图或指定图标包项，优先级最高
      if (override === 'custom' && ICON_STORE.custom && ICON_STORE.custom[panelId]) {
        const entry = ICON_STORE.custom[panelId]
        if (entry.kind === 'svg' && entry.data) {
          return h('span', { className: 'hdd-console-packico', dangerouslySetInnerHTML: { __html: normalizePackSvg(entry.data) } })
        }
        if (entry.kind === 'img' && entry.data) {
          return h('img', { className: 'hdd-console-uploadico', src: entry.data, alt: '', draggable: false })
        }
      }
      if (override && override.startsWith('pack:')) {
        return renderPackIconByKey(override.slice(5))
      }
      const fallback = zzzPackGlyphFor(panel)
      const [emptyCustom, setEmptyCustom] = useState(false)
      const hostRef = useRef(null)
      const useCustom = mode !== 'zzz' && panel && typeof panel.component === 'function' && !isBuiltinCorePanel(panel)
      useEffect(() => {
        if (!useCustom || !hostRef.current) return
        const el = hostRef.current
        const hasGraphic = !!(el.querySelector('svg, img, canvas') || String(el.textContent || '').trim())
        if (!hasGraphic) setEmptyCustom(true)
      }, [useCustom, panelId])
      if (!useCustom || emptyCustom) return fallback
      return h(PluginIconErrorBoundary, { fallback },
        h('span', { ref: hostRef, className: 'hdd-console-customico' },
          h(panel.component, { size: 22, active: false, wide: true })))
    }
    function glyphFor(panel, mode) {
      return h(PanelIconView, { panel, mode: mode || 'custom' })
    }
    const PIN_SVG = (size = 14) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true' },
      h('path', { d: 'M15.4 3.2 20.8 8.6l-1.55 1.55-1.2-.55-3.15 3.15.65 3.25-1.5 1.5-3.55-3.55-4.95 4.95-1.55-1.55 4.95-4.95-3.55-3.55 1.5-1.5 3.25.65 3.15-3.15-.55-1.2L15.4 3.2Z' }))
    const PLUGIN_MENU_SVG = (size = 14) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true' },
      h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M12 2.4 20.3 7.2v9.6L12 21.6 3.7 16.8V7.2L12 2.4Zm0 3.3L6.6 8.8v6.4l5.4 3.1 5.4-3.1V8.8L12 5.7Z' }))
    const BACK_CHAT_SVG = (size = 15) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true' },
      h('path', { d: 'M10.8 5.2 4 12l6.8 6.8 1.85-1.85-3.6-3.6H20v-2.7H9.05l3.6-3.6L10.8 5.2Z' }))
    const SIDEBAR_TOGGLE_SVG = (size = 15) => h('svg', { viewBox: '0 0 20 20', width: size, height: size, fill: 'none', stroke: 'currentColor', strokeWidth: '1.7', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
      h('rect', { x: 2.5, y: 3.5, width: 15, height: 13, rx: 2.5 }),
      h('line', { x1: 7.5, y1: 3.5, x2: 7.5, y2: 16.5 }))

    const PLUS_ICON = (size = 15) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, h('path', { d: 'M12 5v14M5 12h14' }))
    const FEW_ICON = (on) => h('svg', { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round' },
      on
        ? h('path', { d: 'M4 7h16M7 12h10M10 17h4' })
        : h('path', { d: 'M4 6h16M4 12h16M4 18h16' }))

    function ConsoleSidebar({ ctx, ...props }) {
      const workspacesSnapshot = props.useWorkspaces ? props.useWorkspaces((s) => s) : null
      const sessionsSnapshot = props.useSessions ? props.useSessions((s) => s) : null
      const panelsStore = props.panelsStore
      const panels = useStoreSnapshot(panelsStore, [])
      const [collapsedGroups, setCollapsedGroups] = useState(() => new Set())
      const [query, setQuery] = useState('')
      const [toast, setToast] = useState('')
      const [menu, setMenu] = useState(null)
      const [dialog, setDialog] = useState(null)
      const [showArchived, setShowArchived] = useState(false)
      // 默认全部工作区只显示最近 4 条会话，点击「展开」按钮或工作区标题后才显示完整列表。
      const [expandedGroups, setExpandedGroups] = useState(() => new Set())
      const [viewMode, setViewMode] = useState(() => pref('hdd.console.viewMode', 'workspace'))
      const [sortMode, setSortMode] = useState(() => pref('hdd.console.sortMode', 'manual'))
      const [archiveMode, setArchiveMode] = useState(() => pref('hdd.console.archiveMode', 'hide'))
      const [panelIconMode, setPanelIconMode] = useState(() => pref(PREFS.panelIconMode, 'custom'))
      const [, setIconVersion] = useState(0)
      useEffect(() => {
        const sync = () => {
          setPanelIconMode(pref(PREFS.panelIconMode, 'custom'))
          setIconVersion((n) => n + 1)
        }
        window.addEventListener('hdd-console:panel-icon-mode', sync)
        return () => window.removeEventListener('hdd-console:panel-icon-mode', sync)
      }, [])
      useEffect(() => {
        try {
          if (typeof window !== 'undefined' && Array.isArray(panels)) {
            window.__HDD_LIVE_PANELS__ = panels.map((p) => ({ id: p.id, label: p.label || p.id }))
          }
        } catch { /* 忽略 */ }
      }, [panels])
      const [unpinnedPanels, setUnpinnedPanels] = useState(() => {
        try {
          const raw = localStorage.getItem('hdd.console.unpinnedPanels')
          if (raw != null) {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed)) return parsed
          }
        } catch { /* 忽略 */ }
        return null // null 表示尚未手动配置过：默认前 2 个核心面板固定在主排，其余收进「更多」
      })
      const isPanelPinned = (panel, idx) => {
        if (!panel) return false
        if (panel.id === 'plugins') return true
        if (Array.isArray(unpinnedPanels)) return !unpinnedPanels.includes(panel.id)
        return idx < 2
      }
      const setPanelPinned = (panelId, pinned) => {
        if (!panelId || panelId === 'plugins') return
        const allPanels = Array.isArray(panels) ? panels : []
        const currentUnpinned = Array.isArray(unpinnedPanels)
          ? [...unpinnedPanels]
          : allPanels.filter((p, i) => p.id !== 'plugins' && i >= 2).map((p) => p.id)
        const next = pinned
          ? currentUnpinned.filter((id) => id !== panelId)
          : (currentUnpinned.includes(panelId) ? currentUnpinned : [...currentUnpinned, panelId])
        setUnpinnedPanels(next)
        try { localStorage.setItem('hdd.console.unpinnedPanels', JSON.stringify(next)) } catch { /* 忽略 */ }
      }
      const browseMorePlugins = () => {
        try {
          const nav = ctx && typeof ctx.get === 'function' ? ctx.get('pluginNavigation') : null
          if (nav && typeof nav.openList === 'function') { nav.openList(); return }
        } catch { /* 忽略 */ }
        selectPanel('plugins')
      }
      const panelSnap = props.usePanelInfo ? props.usePanelInfo((s) => s) : null
      const activePanelId = (panelSnap && (panelSnap.activePanelId || panelSnap.activeId || panelSnap.id || panelSnap.current)) || null
      const [localPanelId, setLocalPanelId] = useState(null)
      const currentPanelId = activePanelId || localPanelId
      const [inGlobalPanel, setInGlobalPanel] = useState(false)
      useEffect(() => {
        if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return undefined
        const sync = () => {
          const hit = !!document.querySelector('[data-global-panel]')
          setInGlobalPanel(hit)
          if (!hit) setLocalPanelId(null)
        }
        sync()
        const timer = window.setInterval(sync, 220)
        return () => window.clearInterval(timer)
      }, [])
      const backToConversation = () => {
        setLocalPanelId(null)
        try {
          if (typeof props.selectPanel === 'function') props.selectPanel(null)
          else if (ctx && ctx.layout) ctx.layout.selectPanel(null)
        } catch { /* 忽略 */ }
      }
      const createYourPlugin = () => {
        setLocalPanelId(null)
        try {
          if (ctx && ctx.uiWorkspace && typeof ctx.uiWorkspace.startSession === 'function') {
            // 原版签名：startSession(workspaceId: undefined, options: { agentPreset, prompt, whenDraftExists })
            ctx.uiWorkspace.startSession(undefined, {
              agentPreset: 'cordis',
              prompt: '创建一个带左侧栏入口的 DSH 插件。',
              whenDraftExists: 'append',
            })
            return
          }
        } catch { /* 忽略 */ }
        newSession()
      }
      const updateViewMode = (m) => { setViewMode(m); setPref('hdd.console.viewMode', m) }
      const updateSortMode = (m) => { setSortMode(m); setPref('hdd.console.sortMode', m) }
      const updateArchiveMode = (m) => { setArchiveMode(m); setPref('hdd.console.archiveMode', m); setShowArchived(m !== 'hide') }
      const [groupOrder, setGroupOrder] = useState(() => {
        try {
          const raw = localStorage.getItem('hdd.console.workspaceOrder')
          const parsed = raw ? JSON.parse(raw) : []
          return Array.isArray(parsed) ? parsed : []
        } catch {
          return []
        }
      })
      const [colorMap, setColorMap] = useState(() => {
        try {
          const raw = localStorage.getItem('hdd.console.workspaceColors')
          const parsed = raw ? JSON.parse(raw) : {}
          return parsed && typeof parsed === 'object' ? parsed : {}
        } catch {
          return {}
        }
      })
      const [groupDragOver, setGroupDragOver] = useState(null)
      const [colorOpen, setColorOpen] = useState(false)
      const groupDrag = useRef(null)
      const groupsRef = useRef(null)
      const groupScrollTimer = useRef(0)
      const [groupScroll, setGroupScroll] = useState({ visible: false, thumb: 0, top: 0 })
      const [profile, setProfile] = useState(null)
      const [desktopUpdate, setDesktopUpdate] = useState(null)
      const [updateOpening, setUpdateOpening] = useState(false)
      useEffect(() => {
        try {
          const bridge = typeof window !== 'undefined' && window.dshDesktop && window.dshDesktop.protocolVersion === 1
            ? window.dshDesktop.updates
            : null
          if (!bridge) return undefined
          let alive = true
          const off = typeof bridge.subscribe === 'function'
            ? bridge.subscribe((state) => { if (alive) setDesktopUpdate(state || null) })
            : null
          if (typeof bridge.status === 'function') {
            Promise.resolve(bridge.status()).then((state) => {
              if (alive && state) setDesktopUpdate(state)
            }).catch(() => {})
          }
          return () => {
            alive = false
            if (typeof off === 'function') { try { off() } catch { /* 忽略 */ } }
          }
        } catch {
          return undefined
        }
      }, [])
      const triggerDesktopUpdate = () => {
        try {
          const bridge = typeof window !== 'undefined' && window.dshDesktop && window.dshDesktop.protocolVersion === 1
            ? window.dshDesktop.updates
            : null
          if (!bridge || typeof bridge.open !== 'function' || updateOpening) return
          setUpdateOpening(true)
          Promise.resolve(bridge.open()).catch(() => {}).finally(() => setUpdateOpening(false))
        } catch { setUpdateOpening(false) }
      }
      const updateBadgeInfo = (() => {
        if (!desktopUpdate || desktopUpdate.phase === 'idle') return null
        const p = desktopUpdate.phase
        if (p === 'ready') return { label: '安装并重启', tone: 'ready' }
        if (p === 'available') return { label: desktopUpdate.version ? `更新 ${desktopUpdate.version}` : '发现新版本', tone: 'ready' }
        if (p === 'downloading') return { label: `下载 ${Math.round(Number(desktopUpdate.percent) || 0)}%`, tone: 'busy' }
        if (p === 'verifying' || p === 'installing') return { label: '正在安装…', tone: 'busy' }
        if (p === 'checking') return { label: '检查更新…', tone: 'busy' }
        if (p === 'error') return { label: '重试更新', tone: 'error' }
        return null
      })()
      const [userMenu, setUserMenu] = useState(false)
            const dragRef = useRef(null)
      const justDragged = useRef(false)
      const [dragOver, setDragOver] = useState(null)
      const [probed, setProbed] = useState(false)

      const { groups, loose, activeId } = useMemo(
        () => groupSessions(workspacesSnapshot, sessionsSnapshot),
        [workspacesSnapshot, sessionsSnapshot],
      )
      const workspaces = useMemo(() => workspaceItems(workspacesSnapshot), [workspacesSnapshot])
      const sessions = useMemo(() => Object.values(sessionMap(sessionsSnapshot)), [sessionsSnapshot])
      const archivedRows = useMemo(() => {
        const map = sessionMap(sessionsSnapshot)
        return ((workspacesSnapshot && workspacesSnapshot.archivedSessionIds) || [])
          .map((id) => map[id])
          .filter(Boolean)
          .map((row) => sessionRow(row, activeId))
      }, [workspacesSnapshot, sessionsSnapshot, activeId])
      const activeWorkspaceId = useMemo(() => {
        const hit = groups.find((group) => group.sessions.some((session) => session.active))
        return hit ? hit.id : null
      }, [groups])

      useEffect(() => {
        if (!menu) {
          if (colorOpen) setColorOpen(false)
          return undefined
        }
        const close = (event) => {
          try {
            if (event.target.closest('.hdd-console-menu')) return
          } catch { /* 忽略 */ }
          setMenu(null)
          setColorOpen(false)
        }
        document.addEventListener('pointerdown', close)
        return () => document.removeEventListener('pointerdown', close)
      }, [menu, colorOpen])
      const orderedGroups = useMemo(() => {
        const index = new Map(groupOrder.map((id, i) => [id, i]))
        return [...groups].sort((a, b) => {
          const ai = index.has(a.id) ? index.get(a.id) : 999
          const bi = index.has(b.id) ? index.get(b.id) : 999
          return ai - bi
        })
      }, [groups, groupOrder])

      const saveGroupOrder = (ids) => {
        setGroupOrder(ids)
        try { localStorage.setItem('hdd.console.workspaceOrder', JSON.stringify(ids)) } catch { /* 忽略 */ }
      }

      const setGroupColor = (id, color) => {
        if (!id || !color) return
        setColorMap((prev) => {
          const next = { ...prev, [id]: color }
          try { localStorage.setItem('hdd.console.workspaceColors', JSON.stringify(next)) } catch { /* 忽略 */ }
          return next
        })
      }

      const reorderGroup = (from, to) => {
        const ids = orderedGroups.map((group) => group.id)
        const fi = ids.indexOf(from)
        const ti = ids.indexOf(to)
        if (!from || !to || from === to) return
        if (fi < 0 || ti < 0) return
        ids.splice(fi, 1)
        ids.splice(ti, 0, from)
        saveGroupOrder(ids)
      }

      const visibleGroups = useMemo(() => {
        const needle = query.trim().toLowerCase()
        let list = orderedGroups.map((group) => {
          const baseSessions = sortMode === 'recent'
            ? [...group.sessions].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
            : group.sessions
          if (!needle) return { ...group, sessions: baseSessions }
          const titleHit = String(group.title).toLowerCase().includes(needle)
          const sessions = titleHit
            ? baseSessions
            : baseSessions.filter((session) => String(session.title).toLowerCase().includes(needle))
          return sessions.length || titleHit ? { ...group, sessions } : null
        }).filter(Boolean)
        if (sortMode === 'recent') {
          const latestOf = (g) => Math.max(g.updatedAt || 0, ...g.sessions.map((s) => s.updatedAt || 0))
          list = [...list].sort((a, b) => latestOf(b) - latestOf(a))
        }
        return list
      }, [orderedGroups, query, sortMode])
      const flatSessions = useMemo(() => {
        const needle = query.trim().toLowerCase()
        const map = new Map()
        for (const session of [...groups.flatMap((group) => group.sessions), ...loose]) {
          if (!map.has(session.id)) map.set(session.id, session)
        }
        let all = [...map.values()]
        if (needle) all = all.filter((s) => String(s.title).toLowerCase().includes(needle))
        return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      }, [groups, loose, query])
      const recentList = useMemo(() => flatSessions.slice(0, 5), [flatSessions])
      useEffect(() => {
        if (probed) return
        setProbed(true)
        postDiag({
          build: BUILD,
          phase: 'M1',
          owner: { collapsed: !!props.collapsed, width: props.width, drawer: !!props.drawer },
          propKeys: Object.keys(props).slice(0, 80),
          hookKeys: props.hooks ? Object.keys(props.hooks) : [],
          counts: {
            workspaces: workspaces.length,
            sessions: sessions.length,
            panels: Array.isArray(panels) ? panels.length : -1,
            groups: groups.length,
            loose: loose.length,
          },
          sampleWorkspace: workspaces[0] ? Object.keys(workspaces[0]) : [],
          sampleSession: sessions[0] ? Object.keys(sessions[0]) : [],
          activeId,
          types: {
            startSession: typeof props.startSession,
            selectPanel: typeof props.selectPanel,
            toggleSidebar: typeof props.toggleSidebar,
          },
        })
      }, [probed, props.collapsed, props.width, props.drawer, workspaces, sessions, panels, groups, loose, activeId])

      // （m1-dom 探针已移除：C1/M2 的 DOM 证据已记录在 docs/VERIFY 与截图中）

      useEffect(() => {
        let alive = true
        let account = null
        let remoteError = ''
        try { account = (ctx && ctx.remote && ctx.remote.account) || null } catch (cause) { remoteError = String(cause && cause.message ? cause.message : cause) }
        try { postDiag({ build: BUILD, phase: 'profile-state', hasAccount: !!account, hasProfile: !!(account && account.getProfile), remoteError }) } catch { /* 忽略 */ }
        if (!account || typeof account.getProfile !== 'function') return undefined
        account.getProfile({
          version: globalThis.__DSH_CLIENT_VERSION__ || '0.2.2',
          locale: navigator.language || 'zh-CN',
          timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
        }).then((result) => {
          if (!alive || !result || result.ok === false) return
          const raw = (result.value && result.value.value) || result.value || {}
          const next = {
            avatarUrl: raw.avatarUrl || raw.avatar || '',
            name: raw.name || raw.displayName || raw.nickname || raw.email || '',
          }
          setProfile(next)
          try { window.setTimeout(() => { try { postDiag({ build: BUILD, phase: 'profile', keys: Object.keys(raw), name: next.name, avatar: !!next.avatarUrl }) } catch { /* 忽略 */ } }, 2600) } catch { /* 忽略 */ }
        }).catch((cause) => {
          try { window.setTimeout(() => { try { postDiag({ build: BUILD, phase: 'profile-fail', error: String(cause && cause.message ? cause.message : cause) }) } catch { /* 忽略 */ } }, 2600) } catch { /* 忽略 */ }
        })
        return () => { alive = false }
      }, [ctx])

      const notify = (text) => {
        setToast(text)
        window.setTimeout(() => setToast(''), 2200)
      }

      const newSession = (workspaceId) => {
        try {
          if (typeof props.startSession === 'function') props.startSession(workspaceId)
          else if (ctx && ctx.uiWorkspace) ctx.uiWorkspace.startSession(workspaceId)
          else notify('宿主没有暴露新建会话')
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const openSession = (sessionId) => {
        try {
          if (ctx && ctx.uiWorkspace && typeof ctx.uiWorkspace.openSession === 'function') ctx.uiWorkspace.openSession(sessionId)
          else notify('宿主没有暴露打开会话')
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const selectPanel = (panelId) => {
        try {
          if (panelId && inGlobalPanel && currentPanelId === panelId) {
            backToConversation()
            return
          }
          setLocalPanelId(panelId || null)
          if (typeof props.selectPanel === 'function') props.selectPanel(panelId)
          else if (ctx && ctx.layout) ctx.layout.selectPanel(panelId)
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const openSettings = () => {
        try {
          if (ctx && ctx.layout && typeof ctx.layout.selectPanel === 'function') ctx.layout.selectPanel('settings')
          else notify('设置入口未接')
        } catch {
          notify('设置入口未接')
        }
      }

      const toggleSidebar = () => {
        try {
          if (typeof props.toggleSidebar === 'function') props.toggleSidebar()
          else if (ctx && ctx.layout) ctx.layout.toggleSidebar()
        } catch {
          /* 忽略 */
        }
      }

      const sessionAction = async (kind, session) => {
        setMenu(null)
        try {
          if (kind === 'open') await ctx.uiWorkspace.openSession(session.id)
          else if (kind === 'fork') {
            const child = await ctx.uiWorkspace.forkSession(session.id)
            if (child) await ctx.uiWorkspace.openSession(child)
          } else if (kind === 'archive') {
            const svc = (ctx.workspaces && ctx.workspaces.archiveSession) || (ctx.uiWorkspace && ctx.uiWorkspace.archiveSession)
            if (svc) await svc.call(ctx.workspaces && ctx.workspaces.archiveSession ? ctx.workspaces : ctx.uiWorkspace, session.id)
            else notify('宿主没有暴露归档动作')
          }
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const reorder = async (sessionId, workspaceId, beforeSessionId) => {
        try {
          const service = ctx.workspaces && ctx.workspaces.insertSessionBefore
          if (!service) { notify('宿主没有暴露排序动作'); return }
          await service.call(ctx.workspaces, workspaceId, sessionId, beforeSessionId || undefined)
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const unarchive = async (session) => {
        try {
          const service = (ctx.workspaces && ctx.workspaces.unarchiveSession) ? ctx.workspaces : ctx.uiWorkspace
          if (!service || !service.unarchiveSession) { notify('宿主没有暴露恢复动作'); return }
          await service.unarchiveSession(session.id)
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const addWorkspace = async () => {
        if (!ctx.workspaces || typeof ctx.workspaces.create !== 'function') {
          notify('宿主未暴露新增工作区能力')
          return
        }
        try {
          if (ctx.uiWorkspace && typeof ctx.uiWorkspace.pickDirectory === 'function') {
            const picked = await ctx.uiWorkspace.pickDirectory()
            if (!picked) return
            const created = await ctx.workspaces.create({ path: picked })
            if (created && created.workspaceId && ctx.uiWorkspace.openWorkspace) {
              try { await ctx.uiWorkspace.openWorkspace(created.workspaceId) } catch { /* 忽略打开失败 */ }
            }
            notify('已添加工作区')
            return
          }
          setDialog({ kind: 'add-workspace', value: '' })
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      useEffect(() => {
        const onAdd = () => { addWorkspace() }
        window.addEventListener('hdd-console:add-workspace', onAdd)
        return () => window.removeEventListener('hdd-console:add-workspace', onAdd)
      }, [ctx])

      const workspaceAction = (kind, group) => {
        setMenu(null)
        if (kind === 'add') {
          addWorkspace()
          return
        }
        if (kind === 'new') {
          try { props.startSession ? props.startSession(group.id) : ctx.uiWorkspace.startSession(group.id) } catch (cause) { notify(String(cause && cause.message ? cause.message : cause)) }
          return
        }
        if (kind === 'rename') {
          setDialog({ kind: 'workspace', id: group.id, title: group.title, value: group.title })
          return
        }
        if (kind === 'delete') {
          setDialog({ kind: 'delete-workspace', id: group.id, title: group.title })
        }
      }

      const submitDialog = async () => {
        if (!dialog) return
        try {
          if (dialog.kind === 'delete-workspace') {
            if (!ctx.workspaces || typeof ctx.workspaces.delete !== 'function') {
              notify('宿主未暴露移除工作区能力')
              return
            }
            await ctx.workspaces.delete(dialog.id)
            setDialog(null)
            notify('已移除工作区（本地文件与会话保留）')
            return
          }
          const value = String(dialog.value || '').trim()
          if (!value) { notify(dialog.kind === 'add-workspace' ? '路径不能为空' : '名称不能为空'); return }
          if (dialog.kind === 'add-workspace') {
            if (!ctx.workspaces || typeof ctx.workspaces.create !== 'function') {
              notify('宿主未暴露新增工作区能力')
              return
            }
            const created = await ctx.workspaces.create({ path: value })
            if (created && created.workspaceId && ctx.uiWorkspace && ctx.uiWorkspace.openWorkspace) {
              try { await ctx.uiWorkspace.openWorkspace(created.workspaceId) } catch { /* 忽略打开失败 */ }
            }
            setDialog(null)
            notify('已添加工作区')
            return
          }
          if (dialog.kind === 'workspace' && ctx.workspaces && ctx.workspaces.rename) {
            await ctx.workspaces.rename(dialog.id, value)
          }
          setDialog(null)
        } catch (cause) {
          notify(String(cause && cause.message ? cause.message : cause))
        }
      }

      const measureGroupScroll = (show) => {
        const el = groupsRef.current
        if (!el) return
        const max = el.scrollHeight - el.clientHeight
        if (max <= 1) {
          setGroupScroll((prev) => (prev.visible || prev.thumb ? { visible: false, thumb: 0, top: 0 } : prev))
          return
        }
        const track = Math.max(0, el.clientHeight - 4)
        const thumb = Math.max(18, Math.round(track * (el.clientHeight / el.scrollHeight)))
        const top = Math.round((el.scrollTop / max) * Math.max(0, track - thumb))
        setGroupScroll({ visible: !!show, thumb, top })
      }

      const syncGroupScroll = () => {
        measureGroupScroll(true)
        if (groupScrollTimer.current) window.clearTimeout(groupScrollTimer.current)
        groupScrollTimer.current = window.setTimeout(() => {
          setGroupScroll((prev) => (prev.visible ? { ...prev, visible: false } : prev))
        }, 900)
      }

      useEffect(() => {
        measureGroupScroll(false)
        const el = groupsRef.current
        let observer = null
        if (el && typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => measureGroupScroll(false))
          observer.observe(el)
        }
        const onResize = () => measureGroupScroll(false)
        window.addEventListener('resize', onResize)
        return () => {
          window.removeEventListener('resize', onResize)
          if (observer) observer.disconnect()
          if (groupScrollTimer.current) window.clearTimeout(groupScrollTimer.current)
        }
      }, [query, showArchived, collapsedGroups, visibleGroups.length])

      const toggleFew = (id) => {
        setExpandedGroups((prev) => {
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }

      const restore = () => {
        writeFlag(false)
        try { setPref(PREFS.shell, '0'); setPref(PREFS.sidebar, '0') } catch { /* 忽略 */ }
        try {
          fetch(`/${PKG}/dev-mode`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ replace: false }),
          }).finally(() => window.location.reload())
        } catch {
          window.location.reload()
        }
      }

      const toggleGroup = (id) => {
        setCollapsedGroups((cur) => {
          const next = new Set(cur)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }

      const groupRing = (group) => parseRingPair(colorMap[group.id]).key
      const renderGroupRing = (group) => {
        const tracked = !!(group && Array.isArray(group.sessions) && group.sessions.some((session) => session.active))
        return h(ZzzRingIcon, { pair: groupRing(group), size: 24, tracked, uid: 'ws-' + group.id })
      }

      useEffect(() => {
        setColorMap((prev) => {
          const next = { ...prev }
          let changed = false
          // 自动把旧单色存档无痛升级为对应双色渐变对
          for (const [id, val] of Object.entries(next)) {
            if (typeof val === 'string' && !val.includes('|')) {
              next[id] = parseRingPair(val).key
              changed = true
            }
          }
          const used = new Set(Object.values(next))
          for (const group of groups) {
            if (!group || next[group.id]) continue
            const color = RINGS.find((item) => !used.has(item)) || RINGS[used.size % RINGS.length]
            next[group.id] = color
            used.add(color)
            changed = true
          }
          if (!changed) return prev
          try { localStorage.setItem('hdd.console.workspaceColors', JSON.stringify(next)) } catch { /* 忽略 */ }
          return next
        })
      }, [groups])

      const rail = !!props.collapsed
      if (rail) {
        return h(
          'div',
          { className: 'hdd-console-root is-rail', 'data-hdd-console': '1' },
          h('img', { className: 'hdd-console-railplaque', src: `${ASSET}/brand/hdd-plaque.svg`, alt: 'H.D.D.', draggable: false }),
          h('button', {
            type: 'button',
            className: 'hdd-console-railbtn hdd-console-collapse is-rail-toggle',
            title: `打开侧栏（${MOD_KEY}B）`,
            'aria-label': '打开侧栏',
            onClick: toggleSidebar,
          }, SIDEBAR_TOGGLE_SVG(15)),
          updateBadgeInfo ? h('button', { type: 'button', className: 'hdd-console-railbtn is-update', title: updateBadgeInfo.label, onClick: triggerDesktopUpdate }, '⬇') : null,
          h('button', { type: 'button', className: 'hdd-console-railbtn is-rail-new', title: '新会话', 'aria-label': '新会话', onClick: () => newSession() }, PLUS_ICON(15)),
          h('button', { type: 'button', className: 'hdd-console-railbtn', title: 'H.D.D. 控制台设置', onClick: openSettings }, '⚙'),
          h('button', { type: 'button', className: 'hdd-console-railbtn danger', title: '恢复原版侧栏', onClick: restore }, '↺'),
        )
      }

      return h(
        'div',
        { className: 'hdd-console-root', 'data-hdd-console': '1' },
        h('div', { className: 'hdd-console-brand' },
          h('img', { className: 'hdd-console-plaque', src: `${ASSET}/brand/hdd-plaque.svg`, alt: 'H.D.D. System', draggable: false }),
          h('button', {
            type: 'button',
            className: 'hdd-console-collapse',
            title: `收起侧栏（${MOD_KEY}B）`,
            'aria-label': '收起侧栏',
            onClick: toggleSidebar,
          }, SIDEBAR_TOGGLE_SVG(15))),
        inGlobalPanel
          ? h('button', { type: 'button', className: 'hdd-console-backchat', onClick: backToConversation },
            BACK_CHAT_SVG(15),
            h('span', null, '返回当前对话'))
          : h('button', { type: 'button', className: 'hdd-console-new', onClick: () => newSession() },
            h('span', { className: 'hdd-console-newplus' }, PLUS_ICON(15)),
            h('span', null, '新会话')),
        h('div', { className: 'hdd-console-panels' },
          (Array.isArray(panels) ? panels : []).filter((panel, idx) => isPanelPinned(panel, idx)).map((panel) => {
            const canUnpin = panel.id !== 'plugins'
            const isActivePanel = inGlobalPanel && currentPanelId === panel.id
            return h('div', { key: panel.id, className: 'hdd-console-panelwrap' },
              h('button', {
                type: 'button',
                className: 'hdd-console-panel' + (isActivePanel ? ' is-active' : ''),
                title: isActivePanel ? '再次点击返回当前对话' : (panel.label || panel.id),
                onClick: () => selectPanel(panel.id),
              },
              h('span', { className: 'hdd-console-panelglyph' }, glyphFor(panel, panelIconMode)),
              h('span', { className: 'hdd-console-panel-label' }, panel.label || panel.id)),
              canUnpin
                ? h('button', {
                  type: 'button',
                  className: 'hdd-console-panelpin',
                  title: `从侧栏取消固定「${panel.label || panel.id}」`,
                  'aria-label': `取消固定 ${panel.label || panel.id}`,
                  onClick: (event) => {
                    event.stopPropagation()
                    setPanelPinned(panel.id, false)
                  },
                }, '×')
                : null)
          }),
          h('div', { key: '__more', className: 'hdd-console-panelwrap' },
            h('button', {
              type: 'button',
              className: 'hdd-console-panel' + (menu && menu.kind === 'more' ? ' is-active' : ''),
              title: '更多面板、插件中心与快捷操作',
              onClick: (event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                setMenu({ kind: 'more', x: Math.round(rect.left), y: Math.round(rect.bottom + 6) })
              },
            },
            h('span', { className: 'hdd-console-panelglyph' }, glyphFor({ id: '__more', label: '更多' }, panelIconMode)),
            h('span', { className: 'hdd-console-panel-label' }, '更多')))),
        h('input', {
          className: 'hdd-console-search',
          value: query,
          placeholder: '搜索工作区 / 会话',
          onChange: (event) => setQuery(event.target.value),
          'aria-label': '搜索工作区或会话',
        }),
        h('div', { className: 'hdd-console-sectionhead' },
          h('span', null, '工作区'),
          h('button', { type: 'button', className: 'hdd-console-recent hdd-console-headicon', title: `添加工作区（${MOD_KEY}O）`, onClick: addWorkspace }, PLUS_ICON(15)),
          h('button', {
            type: 'button',
            className: 'hdd-console-recent hdd-console-headicon' + (viewMode !== 'workspace' || sortMode !== 'manual' || archiveMode !== 'hide' ? ' is-on' : ''),
            title: '分组、排序与归档筛选',
            onClick: (event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              setMenu({ kind: 'filter', x: Math.round(rect.left), y: Math.round(rect.bottom + 6) })
            },
          }, h('svg', { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.1, 'stroke-linecap': 'round' },
            h('path', { d: 'M4 7h10M18 7h2M4 17h4M12 17h8' }),
            h('circle', { cx: 16, cy: 7, r: 2 }),
            h('circle', { cx: 10, cy: 17, r: 2 }))),
          h('i', null)),
        h('div', { className: 'hdd-console-groupswrap' },
          h('div', { className: 'hdd-console-groups', ref: groupsRef, onScroll: syncGroupScroll },
          archiveMode === 'only'
            ? null
            : (viewMode === 'recent' || viewMode === 'flat')
            ? ((viewMode === 'recent' ? recentList : flatSessions).length
              ? h('section', { className: 'hdd-console-group hdd-console-recentgroup' },
                h('div', { className: 'hdd-console-grouphead' },
                  h('span', { className: 'hdd-console-groupbtn' },
                    h(ZzzRingIcon, { pair: viewMode === 'recent' ? '#ff2018|#ff7d1c' : '#14d8ff|#8c76ff', size: 24, tracked: true, uid: 'flat-star' }),
                    h('span', { className: 'hdd-console-grouptitle' }, viewMode === 'recent' ? '最近活跃对话' : '全部会话列表')),
                  h('span', { className: 'hdd-console-recentcount' }, (viewMode === 'recent' ? recentList : flatSessions).length)),
                h('div', { className: 'hdd-console-sessions' },
                  (viewMode === 'recent' ? recentList : flatSessions).map((session) => h('button', {
                    key: 'flat-' + session.id,
                    type: 'button',
                    className: 'hdd-console-session' + (session.active ? ' is-active' : ''),
                    title: session.title,
                    onClick: () => openSession(session.id),
                  },
                  session.active ? h('span', { className: 'hdd-console-play' }, '▶') : session.running ? h('span', { className: 'hdd-console-running' }, '●') : null,
                  h('span', { className: 'hdd-console-sessiontitle' }, session.title)))))
              : h('div', { className: 'hdd-console-empty' }, '还没有会话'))
            : visibleGroups.map((group) => {
            const ring = groupRing(group)
            const folded = collapsedGroups.has(group.id) && !query.trim()
            const expanded = expandedGroups.has(group.id)
            const few = !expanded
            const hiddenCount = Math.max(0, group.sessions.length - 4)
            const shownSessions = few ? group.sessions.slice(0, 4) : group.sessions
            return h('section', {
              key: group.id,
              className: 'hdd-console-group' + (groupDragOver === group.id ? ' is-dragover' : ''),
              onDragOver: (event) => {
                if (!groupDrag.current || groupDrag.current === group.id) return
                event.preventDefault()
                setGroupDragOver(group.id)
              },
              onDragLeave: () => setGroupDragOver((prev) => (prev === group.id ? null : prev)),
              onDrop: (event) => {
                if (!groupDrag.current) return
                event.preventDefault()
                const from = groupDrag.current
                groupDrag.current = null
                setGroupDragOver(null)
                reorderGroup(from, group.id)
              },
            },
              h('div', {
                className: 'hdd-console-grouphead',
                draggable: true,
                onDragStart: (event) => {
                  groupDrag.current = group.id
                  try {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', group.id)
                  } catch { /* 忽略 */ }
                },
                onDragEnd: () => {
                  groupDrag.current = null
                  setGroupDragOver(null)
                },
                onContextMenu: (event) => {
                  event.preventDefault()
                  setMenu({ kind: 'workspace', x: event.clientX, y: event.clientY, group })
                },
              },
                h('button', {
                  type: 'button',
                  className: 'hdd-console-groupbtn',
                  onClick: () => { toggleGroup(group.id); if (!folded) toggleFew(group.id) },
                  'aria-expanded': !folded,
                },
                  renderGroupRing(group),
                  h('span', { className: 'hdd-console-grouptitle' }, group.title)),
                h('button', { type: 'button', className: 'hdd-console-few' + (expanded ? ' is-on' : ''), title: expanded ? '收起，只看最近 4 条' : `展开全部 ${group.sessions.length} 条会话`, onClick: () => toggleFew(group.id) }, FEW_ICON(expanded)),
                h('button', { type: 'button', className: 'hdd-console-add', title: '在此工作区新建会话', onClick: () => newSession(group.id) }, PLUS_ICON(14))),
              folded
                ? null
                : h('div', {
                    className: 'hdd-console-sessions',
                    onDragOver: (event) => {
                      if (!dragRef.current) return
                      event.preventDefault()
                      setDragOver({ id: '__end__' + group.id, workspaceId: group.id })
                    },
                    onDrop: (event) => {
                      if (!dragRef.current) return
                      event.preventDefault()
                      const drag = dragRef.current
                      dragRef.current = null
                      setDragOver(null)
                      reorder(drag.id, group.id, null)
                    },
                  },
                  group.sessions.length
                    ? shownSessions.map((session) => h('div', {
                      key: session.id,
                      className: 'hdd-console-sessionrow' + (dragOver && dragOver.id === session.id ? ' is-dragover' : ''),
                      draggable: true,
                      onContextMenu: (event) => {
                        event.preventDefault()
                        setMenu({ kind: 'session', x: event.clientX, y: event.clientY, session })
                      },
                      onDragStart: (event) => {
                        dragRef.current = { id: session.id, workspaceId: group.id }
                        justDragged.current = true
                        try {
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', session.id)
                        } catch { /* 忽略 */ }
                      },
                      onDragEnd: () => {
                        dragRef.current = null
                        setDragOver(null)
                        window.setTimeout(() => { justDragged.current = false }, 250)
                      },
                      onDragOver: (event) => {
                        if (!dragRef.current) return
                        event.preventDefault()
                        event.stopPropagation()
                        setDragOver({ id: session.id, workspaceId: group.id })
                      },
                      onDrop: (event) => {
                        if (!dragRef.current) return
                        event.preventDefault()
                        event.stopPropagation()
                        const drag = dragRef.current
                        dragRef.current = null
                        setDragOver(null)
                        if (drag.id !== session.id) reorder(drag.id, group.id, session.id)
                      },
                    },
                      h('button', {
                        type: 'button',
                        className: 'hdd-console-session' + (session.active ? ' is-active' : ''),
                        onClick: () => { if (!justDragged.current) openSession(session.id) },
                        title: session.title,
                      },
                        session.active ? h('span', { className: 'hdd-console-play' }, '▶') : null,
                        session.running && !session.active ? h('span', { className: 'hdd-console-running' }, '●') : null,
                        h('span', { className: 'hdd-console-sessiontitle' }, session.title)),
                      h('button', {
                        type: 'button',
                        className: 'hdd-console-sessionmore',
                        title: '会话操作',
                        'aria-label': '会话操作',
                        onClick: (event) => {
                          event.stopPropagation()
                          const rect = event.currentTarget.getBoundingClientRect()
                          setMenu({ kind: 'session', x: Math.round(rect.left), y: Math.round(rect.bottom + 4), session })
                        },
                      }, '⋯')))
                    : h('div', { className: 'hdd-console-empty' }, '还没有会话')),
              (!folded && few && hiddenCount > 0)
                ? h('button', { key: 'more-' + group.id, type: 'button', className: 'hdd-console-expandrow', onClick: () => toggleFew(group.id) },
                    h('span', null, `展开其余 ${hiddenCount} 条`),
                    h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, h('path', { d: 'm6 9 6 6 6-6' })))
                : null,
            )
          }),
          showArchived
            ? h('section', { className: 'hdd-console-group hdd-console-archive' },
              h('div', { className: 'hdd-console-grouphead' },
                h('span', { className: 'hdd-console-groupbtn' },
                  h(ZzzRingIcon, { pair: '#d6deec|#6b7688', size: 24, uid: 'archived-ring' }),
                  h('span', { className: 'hdd-console-grouptitle' }, `已归档 · ${archivedRows.length}`)),
                h('button', { type: 'button', className: 'hdd-console-add', title: '收起归档箱', onClick: () => setShowArchived(false) }, '×')),
              h('div', { className: 'hdd-console-sessions' },
                archivedRows.length
                  ? archivedRows.map((session) => h('div', { key: session.id, className: 'hdd-console-archiverow' },
                    h('span', { className: 'hdd-console-sessiontitle' }, session.title),
                    h('button', { type: 'button', className: 'hdd-console-restore', onClick: () => unarchive(session) }, '恢复')))
                  : h('div', { className: 'hdd-console-empty' }, '归档箱是空的')))
            : null),
          h('div', { className: 'hdd-console-scrollbar' + (groupScroll.visible ? ' is-on' : ''), 'aria-hidden': 'true' },
            h('i', { style: { height: (groupScroll.thumb || 18) + 'px', transform: `translateY(${groupScroll.top}px)` } })),
        ),
        menu
          ? h('div', {
            className: 'hdd-console-menu',
            style: {
              left: Math.min(menu.x, window.innerWidth - 220) + 'px',
              top: Math.min(menu.y, window.innerHeight - (colorOpen ? 320 : 190)) + 'px',
            },
          },
          menu.kind === 'more'
            ? (() => {
              const allPanels = Array.isArray(panels) ? panels : []
              const hiddenPanels = allPanels.filter((panel, idx) => !isPanelPinned(panel, idx))
              return [
                ...(hiddenPanels.length
                  ? [
                    h('div', { key: 'extra-head', className: 'hdd-console-menucat' }, '未固定面板（点图钉固定到侧栏）'),
                    ...hiddenPanels.map((panel) => h('div', { key: 'extra-panel-' + panel.id, className: 'hdd-console-pinrow' },
                      h('button', {
                        type: 'button',
                        className: 'hdd-console-pinopen',
                        onClick: () => { setMenu(null); selectPanel(panel.id) },
                      }, panel.label || panel.id),
                      h('button', {
                        type: 'button',
                        className: 'hdd-console-pinbtn',
                        title: `将「${panel.label || panel.id}」固定到左侧栏`,
                        'aria-label': `将 ${panel.label || panel.id} 固定到左侧栏`,
                        onClick: (event) => {
                          event.stopPropagation()
                          setPanelPinned(panel.id, true)
                          setMenu(null)
                        },
                      }, PIN_SVG(14)))),
                    h('div', { key: 'extra-div', className: 'hdd-console-menudiv' }),
                  ]
                  : []),
                h('button', { key: 'browse-plugins', type: 'button', className: 'hdd-console-menuico', onClick: () => { setMenu(null); browseMorePlugins() } }, PLUGIN_MENU_SVG(14), h('span', null, '浏览更多插件')),
                h('button', { key: 'create-plugin', type: 'button', className: 'hdd-console-menuico', onClick: () => { setMenu(null); createYourPlugin() } }, PLUS_ICON(14), h('span', null, '创建你的插件')),
                h('div', { key: 'sys-div', className: 'hdd-console-menudiv' }),
                h('button', { key: 'palette', type: 'button', onClick: () => { setMenu(null); window.dispatchEvent(new CustomEvent('hdd-console:palette')) } }, `命令面板  ${MOD_KEY}K`),
                h('button', { key: 'settings', type: 'button', onClick: () => { setMenu(null); window.dispatchEvent(new CustomEvent('hdd-console:settings')) } }, 'H.D.D. Console 设置'),
                h('button', { key: 'host-settings', type: 'button', onClick: () => { setMenu(null); window.dispatchEvent(new CustomEvent('hdd-console:host-settings')) } }, 'DSH 通用宿主设置'),
                h('button', { key: 'archive', type: 'button', onClick: () => { setMenu(null); updateArchiveMode(archiveMode === 'hide' ? 'all' : 'hide') } }, `已归档 · ${archivedRows.length}`),
                h('button', { key: 'restore', type: 'button', className: 'danger', onClick: restore }, '原版侧栏'),
              ]
            })()
            : menu.kind === 'filter'
            ? [
              h('div', { key: 'f-g', className: 'hdd-console-menucat' }, '分组方式'),
              h('button', { key: 'v-ws', type: 'button', className: 'hdd-console-checkitem' + (viewMode === 'workspace' ? ' is-on' : ''), onClick: () => { updateViewMode('workspace'); setMenu(null) } }, h('span', null, '按工作区'), h('i', null, viewMode === 'workspace' ? '✓' : '')),
              h('button', { key: 'v-flat', type: 'button', className: 'hdd-console-checkitem' + (viewMode === 'flat' ? ' is-on' : ''), onClick: () => { updateViewMode('flat'); setMenu(null) } }, h('span', null, '单列表'), h('i', null, viewMode === 'flat' ? '✓' : '')),
              h('button', { key: 'v-rec', type: 'button', className: 'hdd-console-checkitem' + (viewMode === 'recent' ? ' is-on' : ''), onClick: () => { updateViewMode('recent'); setMenu(null) } }, h('span', null, '只看最近 5 条'), h('i', null, viewMode === 'recent' ? '✓' : '')),
              h('div', { key: 'f-d1', className: 'hdd-console-menudiv' }),
              h('div', { key: 'f-s', className: 'hdd-console-menucat' }, '排序方式'),
              h('button', { key: 's-man', type: 'button', className: 'hdd-console-checkitem' + (sortMode === 'manual' ? ' is-on' : ''), onClick: () => { updateSortMode('manual'); setMenu(null) } }, h('span', null, '手动排序'), h('i', null, sortMode === 'manual' ? '✓' : '')),
              h('button', { key: 's-rec', type: 'button', className: 'hdd-console-checkitem' + (sortMode === 'recent' ? ' is-on' : ''), onClick: () => { updateSortMode('recent'); setMenu(null) } }, h('span', null, '最近更新'), h('i', null, sortMode === 'recent' ? '✓' : '')),
              h('div', { key: 'f-d2', className: 'hdd-console-menudiv' }),
              h('div', { key: 'f-a', className: 'hdd-console-menucat' }, '筛选会话'),
              h('button', { key: 'a-hide', type: 'button', className: 'hdd-console-checkitem' + (archiveMode === 'hide' ? ' is-on' : ''), onClick: () => { updateArchiveMode('hide'); setMenu(null) } }, h('span', null, '隐藏已归档'), h('i', null, archiveMode === 'hide' ? '✓' : '')),
              h('button', { key: 'a-all', type: 'button', className: 'hdd-console-checkitem' + (archiveMode === 'all' ? ' is-on' : ''), onClick: () => { updateArchiveMode('all'); setMenu(null) } }, h('span', null, '全部对话（显示已归档）'), h('i', null, archiveMode === 'all' ? '✓' : '')),
              h('button', { key: 'a-only', type: 'button', className: 'hdd-console-checkitem' + (archiveMode === 'only' ? ' is-on' : ''), onClick: () => { updateArchiveMode('only'); setMenu(null) } }, h('span', null, '仅显示已归档'), h('i', null, archiveMode === 'only' ? '✓' : '')),
            ]
            : menu.kind === 'session'
            ? [
              h('button', { key: 'open', type: 'button', onClick: () => sessionAction('open', menu.session) }, '打开'),
              h('button', { key: 'fork', type: 'button', onClick: () => sessionAction('fork', menu.session) }, '派生新会话'),
              h('button', { key: 'archive', type: 'button', className: 'danger', onClick: () => sessionAction('archive', menu.session) }, '归档'),
            ]
            : [
              h('button', { key: 'new', type: 'button', onClick: () => workspaceAction('new', menu.group) }, '在此工作区新建会话'),
              h('button', { key: 'add', type: 'button', onClick: () => workspaceAction('add', menu.group) }, '添加工作区…'),
              h('button', { key: 'rename', type: 'button', onClick: () => workspaceAction('rename', menu.group) }, '重命名工作区'),
              h('button', {
                key: 'color',
                type: 'button',
                className: 'hdd-console-coloritem',
                onClick: () => setColorOpen((v) => !v),
              }, '图标配色', h('i', { className: 'hdd-console-colordot', style: { background: ringGradientCss(colorMap[menu.group.id]) } }), h('i', null, colorOpen ? '▾' : '▸')),
              colorOpen
                ? (() => {
                  const cur = parseRingPair(colorMap[menu.group.id])
                  const official = RING_PRESETS.filter((p) => p.group === 'official')
                  const custom3 = RING_PRESETS.filter((p) => p.group === 'custom3')
                  const renderSwatch = (item) => h('button', {
                    key: item.key,
                    type: 'button',
                    className: 'hdd-console-swatch' + (cur.key === item.key ? ' is-on' : ''),
                    title: `${item.name}（${item.top} → ${item.bottom}）`,
                    onClick: () => { setGroupColor(menu.group.id, item.key); setColorOpen(false) },
                  }, h(ZzzRingIcon, { pair: item.key, size: 22, uid: 'sw-' + item.id }))
                  return h('div', { key: 'colors', className: 'hdd-console-colorbar' },
                    h('span', { className: 'hdd-console-colorcat' }, '绝区零原版'),
                    h('div', { className: 'hdd-console-colorgrid is-4' }, official.map(renderSwatch)),
                    h('span', { className: 'hdd-console-colorcat' }, 'H.D.D. 专属配色'),
                    h('div', { className: 'hdd-console-colorgrid is-3' }, custom3.map(renderSwatch)),
                    h('span', { className: 'hdd-console-colorcat' }, '自定义双色渐变'),
                    h('div', { className: 'hdd-console-dualcustom' },
                      h('span', { className: 'hdd-console-dualpreview' }, h(ZzzRingIcon, { pair: cur.key, size: 22, uid: 'sw-cur' })),
                      h('label', { className: 'hdd-console-colorcustom', title: '选择顶部颜色' },
                        h('i', { className: 'hdd-console-chip', style: { background: cur.top } }),
                        h('span', null, '上色'),
                        h('input', {
                          type: 'color',
                          value: cur.top,
                          onChange: (event) => setGroupColor(menu.group.id, `${event.target.value}|${cur.bottom}`),
                        })),
                      h('label', { className: 'hdd-console-colorcustom', title: '选择底部颜色' },
                        h('i', { className: 'hdd-console-chip', style: { background: cur.bottom } }),
                        h('span', null, '下色'),
                        h('input', {
                          type: 'color',
                          value: cur.bottom,
                          onChange: (event) => setGroupColor(menu.group.id, `${cur.top}|${event.target.value}`),
                        }))))
                })()
                : null,
              h('button', { key: 'delete', type: 'button', className: 'danger', onClick: () => workspaceAction('delete', menu.group) }, '移除工作区'),
            ])
          : null,
        dialog
          ? h('div', { className: 'hdd-console-dialogmask', onClick: () => setDialog(null) },
            h('div', { className: 'hdd-console-dialog', onClick: (event) => event.stopPropagation() },
              h('b', null, dialog.kind === 'delete-workspace' ? '移除工作区' : dialog.kind === 'add-workspace' ? '添加工作区' : '重命名工作区'),
              dialog.kind === 'delete-workspace'
                ? h('p', { className: 'hdd-console-dialoghint' }, `确定从侧栏移除「${dialog.title}」吗？仅移除工作区记录，不会删除本地文件夹或历史会话。`)
                : h('input', {
                  value: dialog.value,
                  placeholder: dialog.kind === 'add-workspace' ? '输入工作区文件夹绝对路径' : '输入工作区名称',
                  autoFocus: true,
                  onChange: (event) => setDialog({ ...dialog, value: event.target.value }),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') submitDialog()
                    if (event.key === 'Escape') setDialog(null)
                  },
                }),
              h('div', { className: 'hdd-console-dialogfoot' },
                h('button', { type: 'button', onClick: () => setDialog(null) }, '取消'),
                h('button', {
                  type: 'button',
                  className: dialog.kind === 'delete-workspace' ? 'danger' : 'primary',
                  onClick: submitDialog,
                }, dialog.kind === 'delete-workspace' ? '移除' : dialog.kind === 'add-workspace' ? '添加' : '保存'))))
          : null,
        updateBadgeInfo
          ? h('button', {
            type: 'button',
            className: 'hdd-console-updatebtn is-' + updateBadgeInfo.tone,
            disabled: updateOpening,
            onClick: triggerDesktopUpdate,
            title: desktopUpdate && desktopUpdate.version ? `DSH ${desktopUpdate.version} · ${updateBadgeInfo.label}` : updateBadgeInfo.label,
          },
          h('span', { className: 'hdd-console-updateico', 'aria-hidden': 'true' }, '⬇'),
          h('span', null, updateBadgeInfo.label))
          : null,
        h('div', { className: 'hdd-console-foot hdd-console-userbar' },
          h('button', {
            type: 'button',
            className: 'hdd-console-userbtn',
            title: '打开 DSH 宿主设置',
            onClick: () => window.dispatchEvent(new CustomEvent('hdd-console:host-settings')),
          },
          profile && profile.avatarUrl
            ? h('img', { className: 'hdd-console-avatar', src: profile.avatarUrl, alt: '', draggable: false })
            : h('span', { className: 'hdd-console-avatar hdd-console-avatar-fallback' }, (profile && profile.name ? profile.name.slice(0, 1) : 'H')),
          h('span', { className: 'hdd-console-usermeta' },
            h('b', null, (profile && profile.name) || 'Account'),
            h('i', null, 'H.D.D. CONSOLE · 宿主设置'))),
          h('button', {
            type: 'button',
            className: 'hdd-console-footbtn hdd-console-gearbtn',
            title: 'H.D.D. CONSOLE 设置',
            'aria-label': 'H.D.D. CONSOLE 设置',
            onClick: () => window.dispatchEvent(new CustomEvent('hdd-console:settings')),
          }, '⚙')),
        toast ? h('div', { className: 'hdd-console-toast' }, toast) : null,
      )
    }

    const STYLE = `
@font-face{
  font-family:'ZZZ Hongmeng Bold';
  src:url('/dsh-hdd-console/assets/font/zzz-hongmeng-bold.woff2') format('woff2');
  font-weight:400;font-style:normal;font-display:swap;
}
@font-face{
  font-family:'ZZZ Hongmeng Light';
  src:url('/dsh-hdd-console/assets/font/zzz-hongmeng-light.woff2') format('woff2');
  font-weight:400;font-style:normal;font-display:swap;
}
@font-face{
  font-family:'HDD Brand';
  src:url('/dsh-hdd-console/assets/font/brand-heavy.ttf') format('truetype');
  font-weight:100 900;font-style:normal;font-display:swap;
}
@font-face{
  font-family:'HDD Display';
  src:url('/dsh-hdd-console/assets/font/Anton-Regular.woff2') format('woff2');
  font-weight:400;font-style:normal;font-display:swap;
}
:root{
  --hdd-font-display:'ZZZ Hongmeng Bold','印品鸿蒙体','inpin hongmengti','HDD Brand','PingFang SC','Noto Sans SC',system-ui,sans-serif;
  --hdd-font-ui:'ZZZ Hongmeng Light','ZZZ Hongmeng Bold','印品鸿蒙体 D40','PingFang SC','Microsoft YaHei UI','Noto Sans SC','Segoe UI',system-ui,sans-serif;
  --hdd-font-scale:1;
  --hdd-f-action:var(--hdd-font-display);--hdd-fw-action:400;--hdd-fs-action:none;
  --hdd-f-workspace:var(--hdd-font-display);--hdd-fw-workspace:400;--hdd-fs-workspace:none;
  --hdd-f-session:var(--hdd-font-ui);--hdd-fw-session:400;--hdd-fs-session:none;
  --hdd-f-tabs:var(--hdd-font-display);--hdd-fw-tabs:400;--hdd-fs-tabs:none;
  --hdd-f-chat:'PingFang SC','Hiragino Sans GB','Microsoft YaHei UI','Source Han Sans SC','Noto Sans SC','Segoe UI',system-ui,sans-serif;--hdd-fw-chat:500;--hdd-fs-chat:auto;
}
html[data-hdd-console]{scrollbar-color:#2f3644 transparent;scrollbar-width:thin}
html[data-hdd-console][data-hdd-chatfont="custom"] [class*="_centerCol"] [data-chat-flow-kind]{
  font-family:var(--hdd-f-chat)!important;
  font-synthesis-weight:var(--hdd-fs-chat)!important;
}
.hdd-console-root{position:relative;display:flex;flex-direction:column;gap:8px;height:100%;overflow:hidden;padding:10px 10px 12px;
  background:#08090c;color:#e7ebf2;font:400 13px/1.45 var(--hdd-f-session);font-synthesis-weight:var(--hdd-fs-session);box-sizing:border-box;
  -webkit-app-region:no-drag;app-region:no-drag}
html[data-platform='darwin'] .hdd-console-root{padding-top:54px;-webkit-app-region:drag;app-region:drag}
/* 收起侧栏按钮跨平台自适应：
   - Windows（data-windows-titlebar）：固定在原生标题栏「应用」左侧
   - Linux / 普通 Web：与 H.D.D. 牌匾水平并排
   - macOS（data-platform='darwin'）：绝对定位到顶部红绿灯同排右上角 */
.hdd-console-collapse{
  flex:none;width:28px;height:26px;padding:0;border-radius:7px;
  border:1px solid #2b313d;background:#14171f;color:#9aa6b8;
  display:inline-flex;align-items:center;justify-content:center;cursor:pointer;
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
  transition:border-color .14s ease,color .14s ease,background .14s ease;
}
html[data-platform='darwin'] .hdd-console-collapse{
  position:absolute;top:12px;right:12px;z-index:5;height:24px;
}
/* Windows 的原生布局与 macOS 不同：收起/展开按钮属于标题栏，
   固定在「应用」菜单左侧，而不是 H.D.D. 牌匾旁。几何与 DSH 原生侧栏一致。 */
html[data-windows-titlebar] .hdd-console-collapse{
  position:fixed;top:calc((var(--dsh-windows-titlebar-height) - 28px) / 2);left:12px;right:auto;z-index:30;
  width:28px;height:28px;padding:0;border:0;border-radius:6px;background:transparent;
  color:var(--dsw-alias-label-secondary,#9aa6b8);
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
}
html[data-windows-titlebar] .hdd-console-collapse:hover{
  border-color:transparent;background:var(--dsw-alias-interactive-bg-hover,#1b2029);color:var(--dsw-alias-label-primary,#eef3fb);
}
/* Windows 收起侧栏后，原生「新会话」仍留在标题栏，桌面菜单向右让位。 */
html[data-windows-titlebar] .hdd-console-railbtn.is-rail-new{
  position:fixed;top:calc((var(--dsh-windows-titlebar-height) - 28px) / 2);left:48px;z-index:30;
  width:28px;height:28px;padding:0;border:0;border-radius:6px;background:transparent;
  color:var(--dsw-alias-label-secondary,#9aa6b8);
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
}
html[data-windows-titlebar] .hdd-console-railbtn.is-rail-new:hover{background:var(--dsw-alias-interactive-bg-hover,#1b2029);color:var(--dsw-alias-label-primary,#eef3fb)}
html[data-windows-titlebar]:has([data-sidebar-collapsed='true']){--dsh-windows-menu-start:84px}
.hdd-console-collapse:hover{border-color:#d8ef3b;color:#d8ef3b;background:#1c2112}
html[data-platform='darwin'] .hdd-console-root > :not(.hdd-console-brand){-webkit-app-region:no-drag;app-region:no-drag}
.hdd-console-root.is-rail{align-items:center;gap:10px;padding:10px 4px;overflow:hidden}
html[data-platform='darwin'] .hdd-console-root.is-rail{padding-top:54px}
.hdd-console-brand{display:flex;align-items:center;justify-content:center;-webkit-app-region:drag;app-region:drag}
.hdd-console-plaque{display:block;flex:1;width:100%;max-width:230px;height:auto;filter:drop-shadow(0 2px 3px #0008);pointer-events:none;user-select:none}
.hdd-console-new{height:40px;gap:8px;border-radius:12px;border:2px solid #3b4048;background:#121418;color:#e9edf4;font-family:var(--hdd-f-action);font-weight:var(--hdd-fw-action);font-size:calc(13.5px * var(--hdd-font-scale));line-height:1;font-style:normal;font-synthesis-weight:var(--hdd-fs-action);letter-spacing:.03em;cursor:pointer;flex:none;display:inline-flex;align-items:center;justify-content:center}
.hdd-console-new:hover{border-color:#d8ef3b;color:#d8ef3b}
.hdd-console-newplus{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#1d2026;border:1.5px solid #414855}
.hdd-console-new:hover .hdd-console-newplus{border-color:#d8ef3b;background:#23270f}
.hdd-console-backchat{height:40px;gap:8px;border-radius:12px;border:0;background:linear-gradient(95deg,#d8ef3b,#ffe236);color:#111307;font-family:var(--hdd-f-action);font-weight:900;font-size:calc(13.5px * var(--hdd-font-scale));line-height:1;letter-spacing:.03em;cursor:pointer;flex:none;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 4px 14px #d8ef3b33,inset 0 -2px #9eb818;transition:transform .12s ease,filter .12s ease}
.hdd-console-backchat:hover{filter:brightness(1.06);transform:translateY(-1px)}
.hdd-console-panels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;flex:none}
.hdd-console-panelwrap{position:relative;display:flex;min-width:0}
/* 1:1 对齐绝区零官方菜单栏：去掉多余外环，直接呈现饱满纯白实心负空间图标，悬停/激活亮绝区零黄绿底 + 纯黑图标 */
.hdd-console-panel{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:100%;min-height:60px;padding:8px 4px 7px;border-radius:13px;
  border:1.5px solid #2a2e36;background:#16181d;color:#f5f7fc;font-family:var(--hdd-f-action);font-weight:var(--hdd-fw-action);font-size:calc(11.5px * var(--hdd-font-scale));line-height:1.2;font-style:normal;font-synthesis-weight:var(--hdd-fs-action);cursor:pointer;box-shadow:inset 0 1px #ffffff12,inset 0 -2px #00000080;transition:background .14s ease,color .14s ease,border-color .14s ease,transform .12s ease}
.hdd-console-panel:hover,.hdd-console-panel.is-active{background:linear-gradient(180deg,#d8ef3b,#ffe236);border-color:#eef87c;color:#101207;box-shadow:inset 0 -2px #a6be12,0 4px 12px #d8ef3b28}
.hdd-console-panelglyph{position:relative;z-index:1;display:inline-grid;place-items:center;width:26px;height:26px;color:currentColor;transition:transform .14s ease}
.hdd-console-customico{display:inline-grid;place-items:center;width:24px;height:24px;color:currentColor}
.hdd-console-customico svg,.hdd-console-customico img{width:22px;height:22px;display:block;color:currentColor}
.hdd-console-packico{display:inline-grid;place-items:center;width:24px;height:24px;color:currentColor}
.hdd-console-packico svg{width:24px;height:24px;display:block;color:currentColor}
.hdd-console-uploadico{width:24px;height:24px;object-fit:contain;display:block;border-radius:5px}
.hdd-console-iconeditor{margin:8px 0 4px;padding:10px;border-radius:11px;background:#10141c;border:1px solid #242d3e}
.hdd-console-iconchips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
.hdd-console-iconchip{height:26px;padding:0 10px;border-radius:999px;corner-shape:round;border:1px solid #2f384a;background:#161b26;color:#b8c4d8;font:700 11.5px/1 system-ui;cursor:pointer}
.hdd-console-iconchip.is-on{background:#d8ef3b;border-color:#d8ef3b;color:#111307}
.hdd-console-icongrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:6px;margin-bottom:8px}
.hdd-console-iconcell{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px 4px 6px;border-radius:9px;border:1px solid #272f3f;background:#151923;color:#e8eef9;cursor:pointer;transition:background .12s ease,color .12s ease,border-color .12s ease}
.hdd-console-iconcell:hover,.hdd-console-iconcell.is-on{background:#d8ef3b;border-color:#eef87c;color:#111307}
.hdd-console-iconcell span{font:700 10px/1.15 system-ui;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdd-console-iconhint{margin-top:6px;font:500 11px/1.45 ui-monospace,Menlo,monospace;color:#7f8ea6}
.hdd-console-panel:hover .hdd-console-panelglyph,.hdd-console-panel.is-active .hdd-console-panelglyph{transform:scale(1.06)}
.hdd-console-panelpin{position:absolute;top:3px;right:3px;z-index:2;width:16px;height:16px;padding:0;border:0;border-radius:50%;corner-shape:round;background:#0a0c10cc;color:#9aa6b8;font:900 11px/1 system-ui;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;opacity:0;transition:opacity .12s ease,background .12s ease,color .12s ease}
.hdd-console-panelwrap:hover .hdd-console-panelpin,.hdd-console-panelpin:focus-visible{opacity:1}
.hdd-console-panelpin:hover{background:#111307;color:#ffe600}
.hdd-zzz-ring{display:block;flex:none;filter:drop-shadow(0 2px 5px #000a)}
.hdd-console-panel-label{font-size:11px;line-height:1.25;text-align:center;white-space:normal;word-break:break-word}
.hdd-console-expandrow{display:flex;align-items:center;justify-content:center;gap:5px;width:100%;height:28px;margin-top:2px;border:1px dashed #333c4a;border-radius:999px;background:#10131a;color:#aeb9ca;font:700 11.5px/1 var(--hdd-f-session);cursor:pointer}
.hdd-console-expandrow:hover{border-color:#d8ef3b;color:#d8ef3b}
.hdd-console-search{flex:none;height:32px;padding:0 10px;border-radius:9px;border:1px solid #2b323d;background:#0d1015;
  color:#e7edf6;font:600 12px/1 system-ui;outline:none}
.hdd-console-search::placeholder{color:#6f7a89}
.hdd-console-search:focus{border-color:#d8ef3b66;box-shadow:0 0 0 2px #d8ef3b1f}
.hdd-console-menu{position:fixed;z-index:60;min-width:190px;padding:5px;border-radius:10px;background:#0b0e13f5;
  border:1px solid #333b48;box-shadow:0 16px 36px #000c;backdrop-filter:blur(8px)}
.hdd-console-menu button{display:block;width:100%;height:30px;padding:0 9px;border:0;border-radius:7px;background:transparent;
  color:#e2e8f2;font:700 12px/1 system-ui;text-align:left;cursor:pointer}
.hdd-console-menu button:hover{background:#171c24;color:#d8ef3b}
.hdd-console-menu button.danger:hover{color:#ff5a3c}
.hdd-console-menucat{padding:4px 9px 3px;font:800 10px/1.2 system-ui;letter-spacing:.08em;color:#7e8b9f}
.hdd-console-menudiv{height:1px;margin:4px 4px;background:#232a36}
.hdd-console-menu button.hdd-console-checkitem{display:flex;align-items:center;justify-content:space-between;gap:10px}
.hdd-console-menu button.hdd-console-checkitem i{font-style:normal;color:#d8ef3b;font-weight:900}
.hdd-console-menu button.hdd-console-checkitem.is-on{color:#f5f8ff}
.hdd-console-pinrow{display:flex;align-items:center;gap:4px}
.hdd-console-menu button.hdd-console-pinopen{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdd-console-menu button.hdd-console-pinbtn{width:28px!important;height:28px!important;flex:none;padding:0!important;display:inline-flex;align-items:center;justify-content:center;border-radius:7px;color:#9aa6b8}
.hdd-console-menu button.hdd-console-pinbtn:hover{background:#202736;color:#d8ef3b}
.hdd-console-menu button.hdd-console-menuico{display:flex;align-items:center;gap:8px}
.hdd-console-menu button.hdd-console-menuico svg{flex:none;opacity:.9}
.hdd-console-menu button.hdd-console-coloritem{display:flex;align-items:center;gap:7px}
.hdd-console-colordot{width:12px;height:12px;margin-left:auto;border-radius:50%;corner-shape:round;box-shadow:0 0 0 1px #0009,inset 0 0 0 1px #ffffff26}
.hdd-console-colorbar{margin:4px 0 2px;padding:7px 6px 5px;border-top:1px dashed #232a36;display:flex;flex-direction:column;align-items:stretch;gap:6px}
.hdd-console-colorcat{font:800 9.5px/1 system-ui;letter-spacing:.08em;color:#8692a4;margin-top:2px}
.hdd-console-colorgrid{display:grid;gap:6px;justify-items:center;width:100%}
.hdd-console-colorgrid.is-4{grid-template-columns:repeat(4,1fr)}
.hdd-console-colorgrid.is-3{grid-template-columns:repeat(3,1fr)}
.hdd-console-menu .hdd-console-swatch{width:28px!important;height:28px!important;min-width:0;flex:none;display:grid;place-items:center;border-radius:50%!important;corner-shape:round;border:1.5px solid transparent;padding:0!important;background:#090b10!important;cursor:pointer;transition:transform .12s ease,border-color .12s ease}
.hdd-console-menu .hdd-console-swatch:hover{transform:scale(1.1);border-color:#ffffff44;background:#10141c!important}
.hdd-console-swatch.is-on{border-color:#d8ef3b!important;box-shadow:0 0 0 2px #0a0d12,0 0 10px #d8ef3b55;transform:scale(1.08)}
.hdd-console-dualcustom{display:flex;align-items:center;gap:6px;width:100%}
.hdd-console-dualpreview{display:grid;place-items:center;flex:none;width:26px;height:26px;border-radius:50%;corner-shape:round;background:#080a0f;border:1px solid #2b3442}
.hdd-console-colorcustom{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:5px;height:26px;border-radius:7px;overflow:hidden;border:1px dashed #3f4856;background:#0d1117;cursor:pointer;font:700 10.5px/1 system-ui;color:#c2ccdc}
.hdd-console-colorcustom:hover{border-color:#d8ef3b88;color:#d8ef3b}
.hdd-console-chip{display:block;width:10px;height:10px;border-radius:50%;corner-shape:round;border:1px solid #ffffff38;flex:none}
.hdd-console-colorcustom input{position:absolute;inset:0;opacity:0;cursor:pointer}
.hdd-console-dialogmask{position:fixed;inset:0;z-index:70;background:#0008;display:grid;place-items:center;pointer-events:auto}
.hdd-console-dialog{width:300px;padding:14px;border-radius:12px;background:#0d1117;border:1px solid #333b48;box-shadow:0 20px 50px #000c}
.hdd-console-settings{pointer-events:auto;display:flex;flex-direction:column;width:min(440px,calc(100vw - 32px));max-height:80vh;padding:16px;border-radius:16px;background:#0d1117;border:1.5px solid #333b48;box-shadow:0 24px 60px #000d}
.hdd-console-sethead b{display:block;font:900 12.5px/1.2 system-ui;letter-spacing:.1em;color:#d8ef3b}
.hdd-console-settingshint{margin:5px 0 10px;color:#8e9aab;font-size:11px;line-height:1.45}
.hdd-console-settabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;margin-bottom:10px;border-radius:999px;background:#07090d;border:1.5px solid #29303d;flex:none}
.hdd-console-settab{height:30px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:#9aa6b8;font:800 11.5px/1 system-ui;cursor:pointer;transition:background .15s ease,color .15s ease}
.hdd-console-settab:hover{color:#eef3fb}
.hdd-console-settab.is-on{background:linear-gradient(95deg,#f7e43c,#ffbe22);color:#121307;box-shadow:0 2px 8px #f7e43c33}
.hdd-console-setbody{flex:none;height:min(370px,54vh);min-height:280px;overflow-y:auto;padding-right:2px;box-sizing:border-box}
.hdd-console-setaction{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding:10px 12px;border-radius:10px;background:#111620;border:1px solid #283244}
.hdd-console-setaction span{color:#9fb0c8;font:600 11.5px/1.4 system-ui}
.hdd-console-setaction button{flex:none;height:28px;padding:0 12px;border-radius:8px;border:1px solid #455269;background:#161d2b;color:#e7effc;font:700 11.5px/1 system-ui;cursor:pointer}
.hdd-console-setaction button:hover{border-color:#d8ef3b;color:#d8ef3b}
.hdd-console-fontbox{margin-top:12px;padding-top:10px;border-top:1px solid #262e3b}
.hdd-console-fontbox.is-tab{margin-top:0;padding-top:2px;border-top:0}
.hdd-console-fonthead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.hdd-console-fonthead b{font:900 11.5px/1.2 system-ui;letter-spacing:.08em;color:#d8ef3b}
.hdd-console-fonthead span{font:700 10.5px/1 system-ui;color:#93a4be;padding:3px 7px;border-radius:999px;background:#141a24;border:1px solid #2b3545}
.hdd-console-presetgrid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}
.hdd-console-presetbtn{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:7px 9px;border-radius:9px;border:1px solid #303846;background:#11151d;color:#dce4f0;text-align:left;cursor:pointer;transition:border-color .14s ease,background .14s ease}
.hdd-console-presetbtn:hover{border-color:#5b6a82;background:#171d28}
.hdd-console-presetbtn.is-on{border-color:#d8ef3b;background:#1d2412;box-shadow:inset 0 0 0 1px #d8ef3b44}
.hdd-console-presetbtn strong{font:800 11.5px/1.2 system-ui;color:#f3f6fb}
.hdd-console-presetbtn.is-on strong{color:#d8ef3b}
.hdd-console-presetbtn small{font:500 10px/1.3 system-ui;color:#8996aa}
.hdd-console-fontpreview{display:flex;flex-direction:column;gap:4px;margin:8px 0;padding:8px 10px;border-radius:9px;background:#080a0f;border:1px solid #262d38}
.hdd-fp-action{font-family:var(--hdd-f-action);font-weight:var(--hdd-fw-action);font-synthesis-weight:var(--hdd-fs-action);font-size:calc(12.5px * var(--hdd-font-scale));color:#d8ef3b}
.hdd-fp-workspace{font-family:var(--hdd-f-workspace);font-weight:var(--hdd-fw-workspace);font-synthesis-weight:var(--hdd-fs-workspace);font-size:calc(13.5px * var(--hdd-font-scale));color:#f5f8fd}
.hdd-fp-session{font-family:var(--hdd-f-session);font-weight:var(--hdd-fw-session);font-synthesis-weight:var(--hdd-fs-session);font-size:calc(12px * var(--hdd-font-scale));color:#cbd3e0}
.hdd-console-fontrow{padding:6px 0;border-top:1px dashed #232a36}
.hdd-console-fontrow-main{display:flex;align-items:center;justify-content:space-between;gap:8px}
.hdd-console-fontrow-main>span{color:#dce3ef;font:700 12px/1 system-ui}
.hdd-console-fontselect{height:27px;min-width:142px;padding:0 8px;border-radius:7px;border:1px solid #353f4e;background:#11151d;color:#eef3fa;font:600 11.5px/1 system-ui;outline:none;cursor:pointer}
.hdd-console-fontselect:focus{border-color:#d8ef3b}
.hdd-console-fontinput{width:100%;height:28px;margin-top:6px;padding:0 9px;border-radius:7px;border:1px solid #3a4658;background:#0a0d12;color:#eef4ff;font:600 11.5px/1 system-ui;outline:none;box-sizing:border-box}
.hdd-console-fontinput:focus{border-color:#d8ef3b}
.hdd-console-setrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px dashed #232a36}
.hdd-console-setrow>span{color:#e2e8f2;font:700 12px/1 system-ui}
.hdd-console-setopts{display:flex;gap:4px}
.hdd-console-setopts button{height:26px;padding:0 10px;border-radius:7px;border:1px solid #343a44;background:#11141a;color:#aeb7c4;font:700 11px/1 system-ui;cursor:pointer}
.hdd-console-setopts button.is-on{background:#d8ef3b;border-color:#d8ef3b;color:#12140a}
.hdd-console-dialog b{display:block;margin-bottom:8px;font:900 12px/1.2 system-ui;letter-spacing:.08em;color:#d8ef3b}
.hdd-console-dialog input{width:100%;height:32px;padding:0 9px;border-radius:8px;border:1px solid #333b48;background:#0a0d12;color:#e7edf6;font:600 12px/1 system-ui;outline:none}
.hdd-console-dialog input:focus{border-color:#d8ef3b66}
.hdd-console-dialogfoot{display:flex;gap:6px;justify-content:flex-end;margin-top:10px}
.hdd-console-dialogfoot button{height:30px;padding:0 12px;border-radius:8px;border:1px solid #343a44;background:#11141a;color:#cfd6e0;font-weight:700;cursor:pointer}
.hdd-console-dialogfoot .primary{background:#d8ef3b;border-color:#d8ef3b;color:#12140a}
.hdd-console-sectionhead{display:flex;align-items:center;gap:8px;color:#d6deec;font-family:var(--hdd-f-action);font-weight:var(--hdd-fw-action);font-size:calc(12px * var(--hdd-font-scale));line-height:1;font-style:normal;font-synthesis-weight:var(--hdd-fs-action);letter-spacing:.06em;margin-top:4px;flex:none}
.hdd-console-sectionhead i{flex:1;height:1px;background:#2a303a}
.hdd-console-recentcount{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:#1b222c;border:1px solid #333b48;color:#c9d2df;font:800 9px/16px system-ui;text-align:center}
.hdd-console-recent{width:24px;height:24px;flex:none;padding:0;border:1px solid #333b47;border-radius:8px;background:#11141b;color:#aab5c4;font:800 12px/1 system-ui;cursor:pointer;pointer-events:auto;display:grid;place-items:center}
.hdd-console-recent svg{display:block}
.hdd-console-recent:hover{color:#d8ef3b;border-color:#d8ef3b66}
.hdd-console-recent.is-on{color:#d8ef3b;border-color:#d8ef3b55;background:#1a2112}
.hdd-console-recent:hover{color:#d8ef3b}
.hdd-console-recent.is-on{color:#d8ef3b}
.hdd-console-groupswrap{position:relative;display:flex;flex:1;min-height:0}
.hdd-console-groups{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding-right:2px;overscroll-behavior:contain;scrollbar-width:none;-ms-overflow-style:none}
.hdd-console-groups::-webkit-scrollbar{width:0;height:0}
.hdd-console-scrollbar{position:absolute;right:-1px;top:2px;bottom:2px;width:5px;border-radius:3px;background:transparent;pointer-events:none;opacity:0;transition:opacity .22s ease}
.hdd-console-scrollbar.is-on{opacity:1}
.hdd-console-scrollbar i{display:block;width:100%;min-height:18px;border-radius:3px;background:#aab3c259;box-shadow:0 0 0 1px #0004}
.hdd-console-group.is-dragover{outline:1px dashed #d8ef3b88;outline-offset:2px}
.hdd-console-group{min-width:0;background:#050505;border:2px solid #2a2b2f;border-radius:18px;padding:5px 7px 7px;box-shadow:inset 0 0 0 1px #000}
.hdd-console-grouphead{display:flex;align-items:center;gap:6px;padding:2px 2px 4px}
.hdd-console-groupbtn{display:flex;align-items:center;gap:8px;flex:1;min-width:0;border:0;background:none;color:#f7f9fd;
  font-family:var(--hdd-f-workspace);font-weight:var(--hdd-fw-workspace);font-size:calc(13.5px * var(--hdd-font-scale));line-height:1.3;font-style:normal;font-synthesis-weight:var(--hdd-fs-workspace);letter-spacing:.02em;text-shadow:0 1px 0 #000;cursor:pointer;padding:2px 0;text-align:left}
.hdd-console-groupbtn .hdd-console-ring{width:24px;height:24px;border-width:2.5px;font-size:10px;letter-spacing:0;font-style:normal}
.hdd-console-grouptitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdd-console-few{display:grid;place-items:center;width:24px;height:24px;flex:none;border:1px solid #333b47;border-radius:8px;background:#11141b;color:#aab5c4;cursor:pointer;padding:0}
.hdd-console-few svg{display:block}
.hdd-console-few:hover{color:#d8ef3b;border-color:#d8ef3b66}
.hdd-console-few.is-on{background:#1a2112;color:#d8ef3b;border-color:#d8ef3b55}
.hdd-console-add{corner-shape:round;flex:none;width:25px;height:25px;padding:0;box-sizing:border-box;border-radius:50%;border:1.5px solid #454d5a;background:#151922;color:#e6ecf6;cursor:pointer;line-height:1;display:inline-flex;align-items:center;justify-content:center}
.hdd-console-add svg{display:block}
.hdd-console-add:hover{border-color:#d8ef3b;color:#d8ef3b;background:#1c2410}
.hdd-console-sessions{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;min-width:0}
.hdd-console-sessionrow{position:relative;display:flex;min-width:0;border-radius:999px}
.hdd-console-sessionrow.is-dragover::before{content:'';position:absolute;left:4px;right:4px;top:-3px;height:2px;border-radius:2px;background:#d8ef3b;box-shadow:0 0 8px #d8ef3b88}
.hdd-console-sessionrow[draggable='true']{cursor:grab}
.hdd-console-sessionmore{corner-shape:round;position:absolute;right:6px;top:50%;transform:translateY(-50%);width:22px;height:22px;border-radius:50%;
  border:0;background:#0f1217cc;color:#cfd6e0;font:900 12px/1 system-ui;cursor:pointer;opacity:0;transition:opacity .12s ease}
.hdd-console-sessionrow:hover .hdd-console-sessionmore,.hdd-console-sessionmore:focus-visible{opacity:1}
.hdd-console-session{padding-right:30px;display:flex;min-width:0;width:100%;corner-shape:round;align-items:center;gap:6px;min-height:32px;padding:6px 13px;border:0;border-radius:999px;
  background:#232427;color:#eaedf4;font-family:var(--hdd-f-session);font-weight:var(--hdd-fw-session);font-size:calc(12.5px * var(--hdd-font-scale));line-height:1.3;font-style:normal;font-synthesis-weight:var(--hdd-fs-session);letter-spacing:.015em;text-align:left;cursor:pointer;box-shadow:inset 0 2px 3px #000a,0 1px #ffffff0d}
.hdd-console-session:hover{background:#2a2b2f;color:#fff}
.hdd-console-session.is-active{background:linear-gradient(95deg,#f7e43c,#ffbe22 55%,#ff8a1d);color:#141006;font-style:normal;box-shadow:inset 0 -2px #c4680f}
.hdd-console-play{font-size:8px;font-style:normal}
.hdd-console-running{font-size:7px;color:#8ccf5e;font-style:normal}
.hdd-console-sessiontitle{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdd-console-empty{padding:5px 10px;color:#767f8c;font-size:12px}
.hdd-console-archive .hdd-console-ring{font-size:11px}
.hdd-console-archiverow{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;background:#1a1c20;color:#aeb6c1}
.hdd-console-archiverow .hdd-console-sessiontitle{flex:1;font-size:12px}
.hdd-console-restore{flex:none;height:24px;padding:0 10px;border-radius:999px;border:1px solid #3a414d;background:#11141a;color:#d8ef3b;font:700 11px/1 system-ui;cursor:pointer}
.hdd-console-restore:hover{border-color:#d8ef3b}
.hdd-console-foot{display:flex;gap:6px;margin-top:0;padding-top:8px;border-top:1px solid #22252b;flex:none}
.hdd-console-hostactions{display:flex;flex-direction:column;gap:4px;flex:none}
.hdd-console-hostactions:empty{display:none}
.hdd-console-hostfoot{align-items:center;gap:6px}
.hdd-console-hostsettings-slot{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
/* 原生宿主设置面板内嵌 H.D.D. Console 三页设置体的适配样式 */
.hdd-console-nativesettings{padding:4px 0 8px}
.hdd-console-nativetabs{position:static;margin:0 0 12px}
.hdd-console-nativebody{max-height:none!important;height:auto!important;min-height:0!important;padding:0 2px 4px!important}
/* 美化底部一键恢复栏：告别原生丑灰按钮，统一为绝区零深炭卡 + 荧光黄绿主按钮 */
.hdd-console-native-reopen{
  display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
  margin-top:14px;padding:12px 14px;border-radius:12px;
  background:#11151e;border:1px solid #262f40;
}
.hdd-console-native-reopen > span{font:600 12px/1.45 system-ui;color:#8e9cb2}
.hdd-console-native-reopen > button.primary{
  height:32px;padding:0 14px;border:0;border-radius:9px;
  background:linear-gradient(95deg,#d8ef3b,#ffe236);color:#111307;
  font:800 12px/1 system-ui;letter-spacing:.02em;cursor:pointer;
  box-shadow:0 3px 10px #d8ef3b28,inset 0 -2px #9eb818;
  transition:filter .14s ease,transform .1s ease;
}
.hdd-console-native-reopen > button.primary:hover{filter:brightness(1.06);transform:translateY(-1px)}
.hdd-console-native-reopen > button.primary:active{transform:translateY(1px)}
.hdd-console-bgbox{margin-top:4px;padding-top:6px;border-top:1px dashed #222936}
.hdd-console-bgopts{flex-wrap:wrap;justify-content:flex-end}
.hdd-console-bgbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0 4px}
.hdd-console-bgbtn{height:28px;padding:0 11px;border-radius:8px;border:1px solid #353f52;background:#141924;color:#dce5f4;font:700 11.5px/1 system-ui;cursor:pointer;transition:border-color .14s ease,color .14s ease,background .14s ease}
.hdd-console-bgbtn:hover{border-color:#d8ef3b;color:#d8ef3b;background:#1a2014}
.hdd-console-bgbtn.is-clear:hover{border-color:#ff6b52;color:#ff8672;background:#241414}
.hdd-console-bgnote{font:600 11px/1.3 system-ui;color:#93a2ba}
.hdd-console-bgsliders{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 6px;padding:10px 12px;border-radius:10px;background:#11151e;border:1px solid #242d3d}
.hdd-console-bgslider{display:flex;flex-direction:column;gap:5px;font:700 11px/1.2 system-ui;color:#b8c4d8}
.hdd-console-bgslider input[type="range"]{width:100%;accent-color:#d8ef3b;cursor:pointer}

/* ═══════ 对话区 4 套《绝区零》氛围背景预设 + 官方主角影画 + 自定义壁纸（全屏贯通零断层） ═══════ */
html[data-hdd-console] [class*="_centerCol"]{
  position:relative!important;isolation:isolate!important;overflow:clip;
}
/* 清除宿主内部容器与 .composerSeat 自带的纯黑实底渐变块，彻底消灭右侧垂直黑块截断，让背景/影画 100% 满屏贯通 */
html[data-hdd-console]:not([data-hdd-bg="pure-dark"]) [class*="_centerCol"] [data-phase],
html[data-hdd-console]:not([data-hdd-bg="pure-dark"]) [class*="_centerCol"] [class*="_scrollport"],
html[data-hdd-console]:not([data-hdd-bg="pure-dark"]) [class*="_centerCol"] [class*="_composerSeat"],
html[data-hdd-console]:not([data-hdd-bg="pure-dark"]) [class*="_centerCol"] [class*="_composerStack"]{
  background:transparent!important;background-color:transparent!important;
}
/* 让底部输入框本体呈微透明磨砂黑胶囊悬浮于影画之上，同时保障底栏 token/轮次数字清晰锐利 */
html[data-hdd-console]:not([data-hdd-bg="pure-dark"]) [class*="_composerSeat"] [class*="_card"]:not([data-question-key] [class*="_card"]):not([data-approval-key] [class*="_card"]){
  background:rgba(11,13,18,.88)!important;
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
}
html[data-hdd-console]:not([data-hdd-bg="pure-dark"]) [data-composer-dock]{
  text-shadow:0 1px 4px #000e;
}
/* 1. H.D.D. 工程矩阵（默认）：深石墨炭灰 + 极淡 Fairy 冰蓝/荧光黄绿对角暗晕 + 工程坐标双级网格 */
html[data-hdd-console][data-hdd-bg="hdd-matrix"] [class*="_centerCol"]{
  background:
    radial-gradient(62% 48% at 14% 8%, rgba(36,128,255,.085), transparent 68%),
    radial-gradient(50% 42% at 88% 92%, rgba(200,235,0,.055), transparent 68%),
    linear-gradient(to right, rgba(255,255,255,.026) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(to bottom, rgba(255,255,255,.026) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(to right, rgba(130,175,255,.045) 1px, transparent 1px) 0 0 / 112px 112px,
    linear-gradient(to bottom, rgba(130,175,255,.045) 1px, transparent 1px) 0 0 / 112px 112px,
    linear-gradient(180deg,#151923 0%,#11141c 56%,#0d1017 100%)!important;
}
/* 2. Random Play 录像店氛围：午夜靛蓝渐变 + 顶部柔和双色霓虹看板余光 + 细斜向录像带暗纹 */
html[data-hdd-console][data-hdd-bg="random-play"] [class*="_centerCol"]{
  background:
    radial-gradient(52% 42% at 22% 4%, rgba(255,176,58,.085), transparent 66%),
    radial-gradient(50% 46% at 84% 14%, rgba(224,64,132,.075), transparent 66%),
    radial-gradient(56% 48% at 50% 100%, rgba(44,126,255,.07), transparent 68%),
    repeating-linear-gradient(-45deg, rgba(255,255,255,.014) 0 2px, transparent 2px 10px),
    linear-gradient(180deg,#15192b 0%,#10131f 54%,#0d0f16 100%)!important;
}
/* 3. 敲敲斜点阵（Knock Knock IM）：提亮舒适石墨炭底 + 经典斜向碳纤维细点阵 + 左下皇家蓝微晕 */
html[data-hdd-console][data-hdd-bg="knock-knock"] [class*="_centerCol"]{
  background:
    radial-gradient(58% 46% at 82% 8%, rgba(30,98,255,.09), transparent 68%),
    radial-gradient(46% 40% at 12% 90%, rgba(255,230,0,.04), transparent 65%),
    radial-gradient(rgba(255,255,255,.065) 1px, transparent 1.2px) 0 0 / 14px 14px,
    radial-gradient(rgba(255,255,255,.04) 1px, transparent 1.2px) 7px 7px / 14px 14px,
    linear-gradient(180deg,#181c24 0%,#14171f 58%,#10131a 100%)!important;
}
/* 4. 经典纯黑 */
html[data-hdd-console][data-hdd-bg="pure-dark"] [class*="_centerCol"]{
  background:#0a0b0e!important;
}
/* 5. 官方影画预设 & 本机自定义壁纸：::before 铺图+黑白影画滤镜/模糊，::after 铺暗度遮罩保证白字对话 100% 锐利 */
html[data-hdd-console][data-hdd-bg="image"] [class*="_centerCol"]{
  background:#0c0e13!important;
}
html[data-hdd-console][data-hdd-bg="image"] [class*="_centerCol"]::before{
  content:'';position:absolute;inset:-24px;z-index:-2;pointer-events:none;
  background-image:var(--hdd-bg-url);
  background-size:cover;background-position:center center;background-repeat:no-repeat;
  filter:var(--hdd-bg-filter,grayscale(1) contrast(1.16) blur(2px));
  transform:scale(1.03);
}
html[data-hdd-console][data-hdd-bg="image"] [class*="_centerCol"]::after{
  content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:rgba(9,11,16,var(--hdd-bg-dim,0.82));
}
.hdd-console-railsettings{display:flex;flex-direction:column;align-items:center;gap:4px}
.hdd-console-userbar{gap:8px;align-items:center}
.hdd-console-userbtn{display:flex;align-items:center;gap:8px;flex:1;min-width:0;height:40px;padding:0 4px 0 2px;border:0;border-radius:10px;background:transparent;color:#e7ebf2;cursor:pointer;text-align:left}
.hdd-console-userbtn:hover{background:#12161d}
.hdd-console-avatar{width:30px;height:30px;flex:none;border-radius:50%;corner-shape:round;object-fit:cover;border:2px solid #3a414d;background:#151a22}
.hdd-console-avatar-fallback{display:grid;place-items:center;color:#d8ef3b;font:900 14px/1 system-ui}
.hdd-console-usermeta{display:flex;flex-direction:column;gap:2px;min-width:0;line-height:1}
.hdd-console-usermeta b{font:800 12px/1.2 system-ui;color:#f0f3f8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdd-console-usermeta i{font-style:normal;font:800 8px/1 system-ui;letter-spacing:.14em;color:#7d8796}
.hdd-console-caret{margin-left:auto;color:#7d8796;font:900 14px/1 system-ui}
.hdd-console-gearbtn{flex:0 0 34px!important;width:34px!important;padding:0;font-size:14px}
.hdd-console-usermenu{position:absolute;left:10px;right:10px;bottom:58px;width:auto;max-width:320px;z-index:65;padding:5px;border-radius:10px;background:#0b0e13f5;border:1px solid #333b48;box-shadow:0 16px 36px #000c}
.hdd-console-usermenu button{display:block;width:100%;height:32px;padding:0 9px;border:0;border-radius:7px;background:transparent;color:#e2e8f2;font:700 12px/1 system-ui;text-align:left;cursor:pointer}
.hdd-console-usermenu button:hover{background:#171c24;color:#d8ef3b}
.hdd-console-usermenu button.danger:hover{color:#ff5a3c}
.hdd-console-footbtn{flex:1;height:32px;border-radius:8px;border:1px solid #343a44;background:#11141a;color:#cfd6e0;font-weight:700;cursor:pointer}
.hdd-console-footbtn:hover{border-color:#d8ef3b;color:#d8ef3b}
.hdd-console-footbtn.danger:hover{border-color:#ff5a3c;color:#ff5a3c}
.hdd-console-toast{position:sticky;bottom:0;padding:6px 10px;border-radius:8px;background:#1d2430;border:1px solid #3b4859;color:#dbe4f2;font-size:12px}
.hdd-console-railplaque{display:block;width:34px;height:auto;margin:2px 0 4px;filter:drop-shadow(0 2px 3px #0008)}
.hdd-console-railbtn{width:32px;height:32px;border-radius:10px;border:1px solid #343a44;background:#11141a;color:#cfd6e0;font:800 14px/1 system-ui;cursor:pointer}
.hdd-console-railbtn:hover{border-color:#d8ef3b;color:#d8ef3b}
.hdd-console-railbtn.danger:hover{border-color:#ff5a3c;color:#ff5a3c}
/* ── C2 外壳：顶栏状态簇 / 命令菜单 / 会话列边框 ── */
.hdd-turnstamp{display:inline-flex;flex:none;align-self:center;width:max-content;align-items:center;gap:4px;height:20px;padding:0 7px;border-radius:5px;
  border:1px solid #2f3642;background:#0c0f14;color:#8f9aa9;font:800 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;pointer-events:none}
.hdd-turnstamp i{font-style:normal;color:#6f7a89;letter-spacing:0}
.hdd-console-updatebtn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:32px;padding:0 10px;border-radius:10px;border:1.5px solid #2b68f6;background:linear-gradient(180deg,#18367a,#102556);color:#eaf2ff;font:800 12px/1 system-ui;cursor:pointer;flex:none;box-shadow:0 4px 14px #1858f033;transition:border-color .15s ease,background .15s ease}
.hdd-console-updatebtn:hover{border-color:#d8ef3b;background:linear-gradient(180deg,#1f47a3,#153173);color:#ffffff}
.hdd-console-updatebtn.is-error{border-color:#d9534f;background:#3a1919;color:#ffd0c9}
.hdd-console-updatebtn:disabled{opacity:.7;cursor:wait}
.hdd-console-updateico{font-size:13px;line-height:1}
.hdd-console-railbtn.is-update{border-color:#2b68f6;background:#132a60;color:#8cc0ff}
/* 收起侧栏（或窄屏抽屉态）时自动隐藏 HDD 徽章，把左上角清爽留给红绿灯与原生展开/新建按钮，全平台零重叠；展开侧栏自动恢复 */
.hdd-leading{display:flex;align-items:center;gap:6px;padding-inline-start:2px}
[data-sidebar-collapsed] .hdd-leading,
[data-sidebar-drawer] .hdd-leading{display:none!important}
.hdd-leading-hex{height:24px;padding:0 7px;border-radius:6px;border:1px solid #3a414d;background:#0d1015;color:#d8ef3b;
  font:900 9px/1 system-ui;letter-spacing:.08em;cursor:pointer;flex:none}
.hdd-leading-hex:hover{border-color:#d8ef3b;box-shadow:0 0 12px #d8ef3b33}
.hdd-leading-btn{width:26px;height:24px;padding:0;border-radius:6px;border:1px solid #343a44;background:#0d1015;color:#cfd6e0;
  display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
  transition:border-color .14s ease,color .14s ease,background .14s ease}
.hdd-leading-btn:hover{border-color:#d8ef3b;color:#d8ef3b;background:#1c2112}
.hdd-leading-dot{width:8px;height:8px;border-radius:50%;corner-shape:round;background:#4b5563;box-shadow:0 0 0 2px #0a0d12;flex:none}
.hdd-leading-dot.is-hot{background:#d8ef3b;box-shadow:0 0 8px #d8ef3b99}
.hdd-shell{position:fixed;inset:0;z-index:55;pointer-events:none}
/* 顶栏底部分隔线整体下移并加大底部呼吸空间（104px），保留所有空白区（含 .headerActions 的小票机避让留白）可拖动窗口，仅真实按钮设为 no-drag */
html[data-hdd-console] [class*="_header"]:has([class*="_tabs"]),
html[data-hdd-console] [class*="_header"] [class*="_titleRow"],
html[data-hdd-console] [class*="_header"] [class*="_titleCluster"],
html[data-hdd-console] [class*="_header"] [class*="_headerActions"],
html[data-hdd-console] [class*="_header"] [class*="_headerUtilities"]{
  -webkit-app-region:drag!important;app-region:drag!important;
}
html[data-hdd-console] [class*="_header"]:has([class*="_tabs"]){
  min-height:104px!important;padding-bottom:14px!important;
}
html[data-hdd-console] [class*="_header"] button,
html[data-hdd-console] [class*="_header"] a,
html[data-hdd-console] [class*="_header"] input,
html[data-hdd-console] [class*="_header"] [role="button"],
html[data-hdd-console] [class*="_header"] [tabindex]:not([tabindex="-1"]){
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
}
html[data-hdd-console] [class*="_header"] [class*="_tabs"]{
  margin-top:12px!important;align-items:center!important;
  -webkit-app-region:drag!important;app-region:drag!important;
}
html[data-hdd-console] [class*="_header"] [class*="_viewTabs"]{
  min-height:38px!important;align-items:center!important;
}
/* 接管态下宿主的透明 _viewTabs 与 _viewsMore 不再扣掉窗口拖动区 */
html[data-hdd-tabs="on"] [class*="_viewTabs"]{opacity:0!important;pointer-events:none!important;-webkit-app-region:drag!important;app-region:drag!important}
html[data-hdd-tabs="on"] button[class*="_viewsMore"]{opacity:0!important;pointer-events:none!important;-webkit-app-region:drag!important;app-region:drag!important}
.hdd-viewtabs,.hdd-viewtabs *{box-sizing:border-box}
.hdd-viewcapsule,.hdd-viewcapsule *,.hdd-viewtab-more{-webkit-app-region:no-drag!important;app-region:no-drag!important}
/* 1:1 复刻绝区零「信号列表 / 调频记录」页签：底平顶微凸 4px；真半圆曲率（corner-shape: round + 16px）与黑胶囊完全一致；主色正宗明黄 #ffe600，可选明黄⇄荧光黄绿柔和呼吸动态 */
@keyframes hdd-tab-breathe{
  0%,100%{background-color:#ffe600}
  50%{background-color:#c6e200}
}
.hdd-viewglider{position:absolute;z-index:0;top:-4px;bottom:-1.5px;left:0;
  background-color:#ffe600;border-radius:8px;corner-shape:round;
  box-shadow:0 2px 10px #ffe60030,0 2px 5px #000a;
  transition:transform .26s cubic-bezier(.22,1,.36,1),width .26s cubic-bezier(.22,1,.36,1),border-radius .2s ease;
  pointer-events:none;will-change:transform,width}
html[data-hdd-tab-pulse="1"] .hdd-viewglider,
html[data-hdd-tab-pulse="1"] .hdd-viewglider::before,
html[data-hdd-tab-pulse="1"] .hdd-viewglider::after{
  animation:hdd-tab-breathe 1.85s ease-in-out infinite;
}
.hdd-viewglider.is-first{border-radius:16px 7px 6px 16px}
.hdd-viewglider.is-first::after{
  content:'';position:absolute;top:0;bottom:0;right:-4px;width:15px;
  background-color:#ffe600;border-radius:0 7px 6px 0;corner-shape:round;transform:skewX(-18deg);
}
.hdd-viewglider.is-last{border-radius:6px 16px 16px 7px}
.hdd-viewglider.is-last::before{
  content:'';position:absolute;top:0;bottom:0;left:-4px;width:15px;
  background-color:#ffe600;border-radius:6px 0 0 7px;corner-shape:round;transform:skewX(-18deg);
}
.hdd-viewglider.is-mid{border-radius:7px;corner-shape:round;transform-origin:center center}
.hdd-viewglider.is-only{border-radius:16px;corner-shape:round}
@media (prefers-reduced-motion:reduce){
  html[data-hdd-tab-pulse="1"] .hdd-viewglider,
  html[data-hdd-tab-pulse="1"] .hdd-viewglider::before,
  html[data-hdd-tab-pulse="1"] .hdd-viewglider::after{animation:none!important}
}
.hdd-viewtabs{position:fixed;z-index:47;display:flex;align-items:center;gap:4px;pointer-events:none;overflow:visible}
.hdd-viewcapsule{position:relative;display:flex;align-items:center;height:28px;padding:0;border-radius:14px;corner-shape:round;
  background:#050608;border:1.5px solid #444852;box-shadow:inset 0 1px 2px #000,0 2px 6px #0008;
  overflow:visible;pointer-events:auto}
.hdd-viewtrack{position:relative;display:flex;align-items:center;gap:0;width:100%;height:100%;border-radius:14px;corner-shape:round;
  overflow:visible;isolation:isolate}
.hdd-viewtab{position:relative;z-index:1;flex:1 0 auto;min-width:58px;display:flex;align-items:center;justify-content:center;height:100%;padding:0 18px;border:0;border-radius:0;background:transparent;color:#d6dce8;font-family:var(--hdd-f-tabs);font-weight:var(--hdd-fw-tabs);font-style:italic;font-size:calc(13.5px * var(--hdd-font-scale));line-height:1.2;font-synthesis-weight:var(--hdd-fs-tabs);letter-spacing:.04em;white-space:nowrap;pointer-events:auto;cursor:pointer}
.hdd-viewtab:hover{color:#ffe600}
.hdd-viewtab-more{flex:0 0 32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;font:italic 850 14px/1 system-ui;color:#8c98a9;pointer-events:auto;cursor:pointer;display:flex;align-items:center;justify-content:center}
.hdd-viewtab-more:hover{color:#ffe600}
.hdd-viewtab.is-on,.hdd-viewtab.is-on:hover{color:#101107;text-shadow:none;transform:translateY(-1.5px)}
.hdd-shell[data-grid='off'] .hdd-shell-grid{display:none}
.hdd-shell[data-grid='strong'] .hdd-shell-grid{opacity:.55}
.hdd-shell[data-grid='soft'] .hdd-shell-grid{opacity:.28}
.hdd-shell-grid{position:fixed;inset:0;pointer-events:none;opacity:.28;
  background-image:linear-gradient(0deg,#7c87980d 1px,transparent 1px),linear-gradient(90deg,#7c87980d 1px,transparent 1px);
  background-size:48px 48px}
/* 右侧栏全屏或打开全局面板（插件/自动化/代码评审）时自动隐藏对话区浮层，避免叠压顶部按钮 */
html:has([data-rightbar-fullscreen]) .hdd-viewtabs,
html:has([data-rightbar-fullscreen]) .hdd-ceye-btn,
html:has([data-rightbar-fullscreen]) .hdd-ceye-quip,
html:has([data-global-panel]) .hdd-viewtabs{display:none!important}
.hdd-shell-menu{position:fixed;z-index:65;width:286px;max-width:calc(100vw - 24px);padding:8px;border-radius:12px;background:#0b0e13f2;border:1px solid #333b48;
  box-shadow:0 18px 40px #000c;pointer-events:auto;backdrop-filter:blur(8px);-webkit-app-region:no-drag;app-region:no-drag}
.hdd-shell-menuhead{padding:2px 6px 8px;border-bottom:1px dashed #2a3140;margin-bottom:6px}
.hdd-shell-search{width:100%;height:30px;margin:0 0 8px;padding:0 9px;border-radius:8px;border:1px solid #333b48;
  background:#0f1319;color:#e7edf6;font:600 12px/1 system-ui;outline:none}
.hdd-shell-search::placeholder{color:#6f7a89}
.hdd-shell-search:focus{border-color:#d8ef3b66;box-shadow:0 0 0 2px #d8ef3b1f}
.hdd-shell-group{margin:0 0 6px}
.hdd-shell-note{margin:0 0 8px;padding:6px 8px;border-radius:8px;background:#141922;border:1px solid #2a3140;color:#8e9aab;font:12px/1.5 system-ui}
.hdd-shell-group>i{display:block;padding:2px 6px 4px;font:800 9px/1 system-ui;letter-spacing:.16em;color:#7d8796;font-style:normal}
.hdd-shell-menu{max-height:min(62vh,420px);overflow:auto}
.hdd-shell-menuhead b{display:block;font:900 11px/1.2 system-ui;letter-spacing:.14em;color:#d8ef3b}
.hdd-shell-menuhead span{display:block;margin-top:3px;font-size:11px;color:#8e9aab;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdd-shell-item{display:flex;align-items:center;justify-content:space-between;width:100%;height:32px;padding:0 8px;
  border:0;border-radius:8px;background:transparent;color:#e2e8f2;font:700 12px/1 system-ui;cursor:pointer;text-align:left}
.hdd-shell-item i{font-style:normal;color:#8e9aab;font-size:12px}
.hdd-shell-item:hover,.hdd-shell-item.is-active{background:#171c24;color:#d8ef3b}
.hdd-shell-item.is-active{box-shadow:inset 0 0 0 1px #d8ef3b33}
.hdd-shell-item.danger:hover{color:#ff5a3c}
.hdd-shell-toast{position:fixed;z-index:68;max-width:260px;padding:7px 10px;border-radius:8px;background:#1b2330;border:1px solid #3b4859;
  color:#dbe4f2;font-size:12px;pointer-events:none}

@media (prefers-reduced-motion: no-preference){
  .hdd-viewtab{transition:color .18s ease}
  .hdd-viewcapsule{transition:border-color .2s ease,box-shadow .2s ease}
  .hdd-viewcapsule:hover{border-color:#3a414d;box-shadow:inset 0 0 0 1px #000,0 2px 0 #0008,0 0 14px #f7e43c14}
  .hdd-console-session{transition:background .16s ease,color .16s ease,transform .12s ease}
  .hdd-console-session:hover{transform:translateX(1px)}
  .hdd-console-session:active{transform:scale(.985)}
  .hdd-console-ring{transition:box-shadow .2s ease,transform .2s ease}
  .hdd-console-group:hover .hdd-console-ring{transform:translateY(-1px);box-shadow:0 0 0 3px #ffffff08}
  .hdd-console-panel{transition:transform .15s ease,border-color .15s ease}
  .hdd-console-panel:hover{transform:translateY(-1px)}
}
@keyframes hdd-tab-in{from{filter:brightness(1.28);opacity:.72}to{filter:brightness(1);opacity:1}}
@keyframes hdd-session-on{0%{box-shadow:0 0 0 0 #ffd23f88,inset 0 -2px #c4680f}100%{box-shadow:0 0 0 14px #ffd23f00,inset 0 -2px #c4680f}}

/* 右侧栏保持宿主原生干净布局与按钮可见性，不再使用暴力 !important 覆盖 */

/* 工作区确认/添加弹窗补充 */
.hdd-console-dialoghint{margin:2px 0 12px;font:500 12.5px/1.6 system-ui;color:#b8c2d2}
.hdd-console-dialogfoot button.danger{background:#3a1919;border-color:#8a3535;color:#ffd0c9;font-weight:800}
.hdd-console-dialogfoot button.danger:hover{background:#522020;border-color:#c94d4d;color:#fff}

/* ── 绝区零「敲敲（Knock Knock）」回复选择卡（独立浮于对话流底部、不替代下方普通输入框，保留随时贴图/自由发消息能力） ── */
@keyframes hdd-kk-flash{
  0%,100%{opacity:0}
  50%{opacity:1}
}
/* 仅当用户选择「框上双层」(data-hdd-kk-layout="above") 时，把选择卡与普通聊天输入框作为上下两层共存；选「宿主底框」则完全遵循 DSH 原生槽位，为未来宿主升级预留兼容口径 */
html[data-hdd-console][data-hdd-kk-layout="above"] [data-composer-seat]:has([data-question-key]){
  display:flex!important;
  flex-direction:column!important;
  gap:10px!important;
}
html[data-hdd-console][data-hdd-kk-layout="above"] [data-composer-seat]:has([data-question-key]) [data-question-key]{
  order:1!important;
  width:100%!important;
}
html[data-hdd-console][data-hdd-kk-layout="above"] [data-composer-seat]:has([data-question-key]) [data-chain-overlay-fallback="conversation.composer"]{
  display:block!important;
  order:2!important;
  width:100%!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key]{
  background:transparent!important;border:0!important;box-shadow:none!important;overflow:hidden!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] > [class*="_card"]{
  background:#1858f0!important;
  border:0!important;
  border-radius:18px!important;
  padding:12px 14px 12px!important;
  display:flex!important;
  flex-direction:column!important;
  max-height:64vh!important;
  box-shadow:0 16px 40px #000c,inset 0 1px 0 #5b92ff66!important;
  color:#ffffff!important;
  overflow:hidden!important;
  box-sizing:border-box!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [data-question-scroll],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_body"]{
  flex:1 1 auto!important;
  min-height:0!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  box-sizing:border-box!important;
  max-width:100%!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_header"]{
  background:transparent!important;
  border-bottom:0!important;
  padding:0 2px 6px!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_header"]::before{content:none!important;display:none!important}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_eyebrow"]{
  color:#d9e7ff!important;font-weight:800!important;letter-spacing:.06em!important;font-size:11px!important;
}
/* 顶部纯黑全圆角胶囊头：左侧复刻原版纯白三点气泡 icon，右侧展示 AI 真实主问题 */
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_questionTitle"]{
  position:relative!important;
  margin:0 0 10px!important;
  padding:10px 16px 10px 44px!important;
  background:#090a0d!important;
  border:0!important;
  border-radius:20px!important;
  box-shadow:inset 0 1px 0 #ffffff14,0 2px 8px #0006!important;
  max-width:100%!important;box-sizing:border-box!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_questionTitle"]::before{
  content:''!important;
  position:absolute!important;left:15px!important;top:11px!important;
  width:20px!important;height:20px!important;
  background:no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23ffffff' d='M12 3C6.8 3 2.5 6.7 2.5 11.3c0 2.6 1.4 4.9 3.6 6.4L5 21.2l4.2-1.5c.9.2 1.8.3 2.8.3 5.2 0 9.5-3.7 9.5-8.7S17.2 3 12 3Z'/%3E%3Ccircle cx='8.3' cy='11.3' r='1.35' fill='%23090a0d'/%3E%3Ccircle cx='12' cy='11.3' r='1.35' fill='%23090a0d'/%3E%3Ccircle cx='15.7' cy='11.3' r='1.35' fill='%23090a0d'/%3E%3C/svg%3E")!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_title"]{
  color:#f2f5fc!important;font-size:14.5px!important;font-weight:800!important;line-height:1.45!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_detail"]{
  color:#e4eeff!important;margin:0 4px 8px!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_options"]{
  gap:8px!important;padding:2px 0!important;margin-top:0!important;
  max-width:100%!important;box-sizing:border-box!important;overflow:hidden!important;
}
/* 纯白饱满药丸选项胶囊；用 ::before 伪元素做 #ffe600 ⇄ #c2da00 纯 GPU opacity 双色呼吸闪动，绝不被 !important 锁死 */
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRow"]{
  position:relative!important;overflow:hidden!important;isolation:isolate!important;
  background:#ffffff!important;
  border:0!important;
  border-radius:20px!important;
  color:#111318!important;
  box-shadow:0 2px 6px #0a257044!important;
  max-width:100%!important;box-sizing:border-box!important;
  transition:transform .14s ease,box-shadow .14s ease!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRow"] > [class*="_option"]{
  position:relative!important;z-index:1!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRow"][data-expanded] [class*="_option"]{
  padding-bottom:10px!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRow"] > [class*="_descriptionToggle"]{
  z-index:2!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRow"]::before{
  content:''!important;position:absolute!important;inset:0!important;z-index:0!important;
  background:linear-gradient(90deg,#c2da00,#9ee000 50%,#c2da00)!important;
  opacity:0;pointer-events:none!important;
}
/* 默认首项（未悬停/未选别项时）+ 悬停项 + 已选项：亮黄底 + 荧光黄绿叠加层 1.25s 循环呼吸闪动，1:1 还原录屏动态 */
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_options"]:not(:has([class*="_optionSelected"])):not(:has([class*="_optionRowInteractive"]:hover)) [class*="_optionRowInteractive"]:first-child,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:hover,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:focus-within,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionSelected"]{
  background:#ffe600!important;
  color:#101208!important;
  box-shadow:0 2px 12px #ffe60055!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_options"]:not(:has([class*="_optionSelected"])):not(:has([class*="_optionRowInteractive"]:hover)) [class*="_optionRowInteractive"]:first-child::before,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:hover::before,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:focus-within::before,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionSelected"]::before{
  animation:hdd-kk-flash 1.25s ease-in-out infinite!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:active{
  transform:scale(.99)!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionLabel"]{
  color:inherit!important;font-weight:800!important;font-size:14px!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_description"]{
  color:#4c5568!important;font-weight:500!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_options"]:not(:has([class*="_optionSelected"])):not(:has([class*="_optionRowInteractive"]:hover)) [class*="_optionRowInteractive"]:first-child [class*="_description"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:hover [class*="_description"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionSelected"] [class*="_description"]{
  color:#2b2e07!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_number"]{
  background:#eef2f9!important;color:#1858f0!important;border:0!important;font-weight:900!important;
  border-radius:999px!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_options"]:not(:has([class*="_optionSelected"])):not(:has([class*="_optionRowInteractive"]:hover)) [class*="_optionRowInteractive"]:first-child [class*="_number"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:hover [class*="_number"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionSelected"] [class*="_number"]{
  background:#101208!important;color:#ffe600!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_checkbox"]::before{
  border-color:#26324d!important;background:#fff!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_checkboxChecked"]{color:#101208!important}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_checkboxChecked"]::before{
  background:#101208!important;border-color:#101208!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_badge"]{
  background:#1858f0!important;color:#ffffff!important;border:0!important;border-radius:999px!important;font-weight:800!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_options"]:not(:has([class*="_optionSelected"])):not(:has([class*="_optionRowInteractive"]:hover)) [class*="_optionRowInteractive"]:first-child [class*="_badge"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRowInteractive"]:hover [class*="_badge"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionSelected"] [class*="_badge"]{
  background:#101208!important;color:#ffe600!important;
}
/* 分体模式 + 单题（1/1）：下方已有完整可贴图普通输入框，隐藏卡片内重复的自由输入槽还原游戏原版紧凑比例；多题（1/2, 1/3…）或一体模式自动恢复卡片内自由输入槽 */
html[data-hdd-console][data-hdd-kk="1"][data-hdd-kk-layout="above"] [data-question-key]:not(:has([class*="_pager"] button:not(:disabled))) [class*="_customRow"]{
  display:none!important;
}
/* 末尾可选自定义输入行（一体模式下可见）：与顶部纯黑胶囊上下呼应的深黑圆角槽 */
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_customRow"]{
  background:#090a0d!important;
  border:1.5px solid #090a0d!important;
  border-radius:20px!important;
  color:#eef4ff!important;
  margin-top:2px!important;
  max-width:100%!important;box-sizing:border-box!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_customRow"]:hover,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_customRow"]:focus-within,
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_customRowActive"]{
  background:#090a0d!important;border-color:#ffe600!important;
  box-shadow:0 0 0 2px #ffe60044!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_customRow"] [class*="_number"]{
  background:#1c2233!important;color:#9eb5e8!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_fieldInput"]{
  color:#f5f8ff!important;caret-color:#ffe600!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_fieldInput"]::placeholder{color:#8c99b2!important}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_iconButton"]{color:#e6efff!important}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_iconButton"]:hover:not(:disabled){
  background:#090a0d55!important;color:#ffe600!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_footer"]{
  padding:6px 2px 0!important;
  min-height:0!important;
  margin-top:2px!important;
}
/* 单题时左右翻页均禁用，自动隐藏多余的 < 1/1 >；多题时自动显示 */
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_pager"]:not(:has(button:not(:disabled))){
  display:none!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_pager"]{
  opacity:.82!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_progress"],
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_waitStatus"]{
  color:#dbe8ff!important;font-weight:700!important;font-size:11.5px!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_footerActions"]{gap:6px!important;margin-left:auto!important}
/* 分体模式 + 单题（1/1）：底框 Enter 直发会自动跳过，右上角也有 × 关闭，隐藏视觉上多余的「跳过」按钮；多题或一体模式自动显示（DOM 始终保留供自动桥接触发） */
html[data-hdd-console][data-hdd-kk="1"][data-hdd-kk-layout="above"] [data-question-key]:not(:has([class*="_pager"] button:not(:disabled))) [class*="_footerActions"] > button:first-child:not(:only-child){
  display:none!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_footerActions"] button{
  height:30px!important;padding:0 14px!important;border-radius:999px!important;font-size:12.5px!important;font-weight:800!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_waitButton"]{
  background:#090a0d!important;border:1.5px solid #090a0d!important;border-radius:999px!important;
  color:#f2f6ff!important;font-weight:800!important;
}
html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_waitButton"]:hover{
  border-color:#ffe600!important;color:#ffe600!important;
}
@media (prefers-reduced-motion:reduce){
  html[data-hdd-console][data-hdd-kk="1"] [data-question-key] [class*="_optionRow"]::before{animation:none!important}
}

/* ── Console 大眼动画 + 新对话深蓝 Hero + 开机问候场景（仅用 transform/opacity） ── */
.hdd-ceye-hero{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.hdd-ceye-herogrid{
  position:absolute;inset:0;
  background-image:linear-gradient(rgba(74,108,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(74,108,255,.06) 1px,transparent 1px);
  background-size:48px 48px;
  -webkit-mask-image:radial-gradient(82% 72% at 50% 40%,#000 30%,transparent 100%);
  mask-image:radial-gradient(82% 72% at 50% 40%,#000 30%,transparent 100%);
}
.hdd-ceye-heroglow{
  position:absolute;inset:0;
  background:radial-gradient(46% 36% at 50% 34%,rgba(28,64,158,.36),transparent 72%),radial-gradient(30% 24% at 80% 12%,rgba(216,239,59,.06),transparent 72%);
}
.hdd-ceye-btn{
  position:fixed;left:0;top:0;width:36px;height:36px;padding:0;border:0;border-radius:50%;
  background:transparent;cursor:pointer;pointer-events:auto;z-index:48;
  transform-origin:center center;will-change:transform,opacity;
  transition:transform .9s cubic-bezier(.32,.72,.24,1),opacity .32s ease;
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
}
.hdd-ceye-btn:focus-visible{outline:2px solid #d8ef3b;outline-offset:3px}
.hdd-ceye-shell{
  display:block;width:100%;height:100%;border-radius:50%;border:0;background:transparent;
  filter:drop-shadow(0 3px 8px #000b);
  transition:transform .18s ease,filter .22s ease;overflow:hidden;
}
.hdd-ceye-btn:hover .hdd-ceye-shell{
  transform:scale(1.08);filter:drop-shadow(0 4px 12px #000d);
}
.hdd-ceye-btn:active .hdd-ceye-shell{transform:scale(.95)}
.hdd-ceye-btn.is-hero .hdd-ceye-shell{animation:hdd-ceye-float 4.8s ease-in-out infinite}
/* 右上角默认待机态：每 5.6 秒一次自然轻眨眼，配合实机旋转动图无刺眼光晕 */
.hdd-ceye-btn.is-idle .hdd-ceye-shell{animation:hdd-ceye-idle-blink 5.6s ease-in-out infinite}
.hdd-ceye-btn[data-pulse="done"] .hdd-ceye-shell{animation:hdd-ceye-pulse-done .7s cubic-bezier(.22,1,.36,1)}
.hdd-ceye-btn[data-pulse="chat"] .hdd-ceye-shell{animation:hdd-ceye-pulse-chat .55s cubic-bezier(.22,1,.36,1)}
/* 纯圆实机动态 WebP（常态/半闭眼处理/活跃三态，零方框无锯齿） */
.hdd-ceye-img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;pointer-events:none;user-select:none}
@keyframes hdd-ceye-idle-blink{
  0%,88%,100%{transform:scale(1,1)}
  92%{transform:scale(1.04,.16)}
  95%{transform:scale(.98,1.06)}
}
@keyframes hdd-ceye-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes hdd-ceye-pulse-done{
  0%{transform:scale(1)}
  38%{transform:scale(1.14,.88)}
  100%{transform:scale(1)}
}
@keyframes hdd-ceye-pulse-chat{
  0%{transform:scale(1)}
  45%{transform:scale(1.09,.92)}
  100%{transform:scale(1)}
}
/* 图 3 游戏实机 Fairy 黑胶囊对话框：真半圆碳纤维细点阵长条 + 右端留足 38px 避让眼徽 + 完整展示绝不截断 */
.hdd-ceye-quip{
  position:fixed;z-index:47;width:max-content;max-width:min(700px,calc(100vw - 120px));min-height:36px;box-sizing:border-box;
  display:inline-flex;align-items:center;flex-wrap:wrap;gap:2px;
  padding:7px 38px 7px 18px;border-radius:999px;corner-shape:round;
  background:radial-gradient(#ffffff0d .75px,transparent 1px) 0 0/4px 4px,linear-gradient(180deg,#1d1f24,#121418);
  border:2.5px solid #4c5059;color:#f5f7fb;
  font:italic 800 12.5px/1.45 system-ui,-apple-system,"PingFang SC",sans-serif;letter-spacing:.02em;
  box-shadow:inset 0 0 0 2px #090a0e,0 6px 18px #000b;
  white-space:normal;word-break:break-word;pointer-events:auto;
  animation:hdd-ceye-quip-in .28s cubic-bezier(.22,1,.36,1);
}
.hdd-ceye-quip[data-leaving="1"]{animation:hdd-ceye-quip-out .22s ease-in forwards}
.hdd-ceye-quip em{font-style:italic;color:#ffad2e;font-weight:900;margin:0 1px}
@keyframes hdd-ceye-quip-in{from{opacity:0;clip-path:inset(0 0 0 100% round 999px)}to{opacity:1;clip-path:inset(0 round 999px)}}
@keyframes hdd-ceye-quip-out{to{opacity:0;clip-path:inset(0 0 0 100% round 999px)}}

/* 开机问候场景（按时段语音 + 居中大眼缩回右上角） */
.hdd-cdive-stage{position:fixed;inset:0;pointer-events:none;z-index:66;color:#eef8ff;-webkit-font-smoothing:antialiased}
.hdd-cdive-screen{position:absolute;inset:0;overflow:hidden;background:#040814;opacity:0;transition:opacity 1.1s ease}
.hdd-cdive-stage.is-greet .hdd-cdive-screen{opacity:1;pointer-events:auto;cursor:pointer}
.hdd-cdive-hero{
  position:absolute;inset:0;background:url('/dsh-hdd-console/assets/scene/greet-bg.webp') center/cover no-repeat;
  opacity:0;transform:scale(1.04);transition:opacity 1.5s ease,transform 12s ease-out;
}
.hdd-cdive-stage.is-greet .hdd-cdive-hero{opacity:.92;transform:scale(1.01)}
.hdd-cdive-hero::after{
  content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(122% 106% at 50% 46%,rgba(5,10,24,.32) 0%,rgba(5,10,24,.64) 58%,rgba(4,8,20,.92) 86%,#040814 100%);
}
.hdd-cdive-veil{
  position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(58% 52% at 50% 42%,transparent 12%,rgba(6,12,28,.5) 72%,rgba(4,8,20,.94) 100%),
    linear-gradient(180deg,rgba(4,8,20,.62),transparent 32%,rgba(4,8,20,.82));
}
.hdd-cdive-core{
  position:absolute;left:0;top:0;width:42px;height:42px;transform-origin:0 0;opacity:0;will-change:transform,opacity;
  transition:transform 1.25s cubic-bezier(.62,0,.22,1),opacity .45s ease;
}
.hdd-cdive-stage.is-live .hdd-cdive-core{opacity:1}
.hdd-cdive-float{width:100%;height:100%}
.hdd-cdive-stage.is-greet .hdd-cdive-float{animation:hdd-ceye-float 5.2s ease-in-out infinite}
.hdd-cdive-copy{
  position:absolute;left:50%;top:calc(42vh + clamp(132px,min(32vmin,34vh),300px) / 2 + clamp(14px,3.4vh,48px));
  transform:translateX(-50%);width:min(800px,90vw);text-align:center;opacity:0;transition:opacity .55s ease;
}
.hdd-cdive-stage.is-greet .hdd-cdive-copy{opacity:1}
.hdd-cdive-kicker{font-size:clamp(8px,.78vw,9.5px);letter-spacing:.44em;text-indent:.44em;color:rgba(150,176,255,.85);margin-bottom:clamp(6px,1.4vh,12px)}
.hdd-cdive-titlewrap{text-align:center;margin-bottom:clamp(20px,4vh,44px)}
.hdd-cdive-title{font-size:clamp(18px,min(3.1vw,4.4vh),36px);font-weight:700;letter-spacing:.045em;line-height:1.06;color:#fff}
.hdd-cdive-titlezh{margin-top:6px;font-size:clamp(10px,min(1.15vw,1.7vh),15px);letter-spacing:.34em;text-indent:.34em;color:rgba(168,224,255,.92)}
.hdd-cdive-lines{display:flex;flex-direction:column;gap:clamp(4px,.9vh,8px);padding:0 clamp(14px,3vw,28px);font-size:clamp(13px,min(1.7vw,2.5vh),21px);line-height:1.58;color:#eef8ff;text-wrap:balance}
.hdd-cdive-lines span{opacity:0;transform:translateY(10px);animation:hdd-cdive-line .7s cubic-bezier(.2,.7,.2,1) forwards;white-space:pre-wrap}
.hdd-cdive-lines span:nth-child(1){animation-delay:.45s}
.hdd-cdive-lines span:nth-child(2){animation-delay:1.0s}
.hdd-cdive-lines span:nth-child(3){animation-delay:1.55s}
@keyframes hdd-cdive-line{to{opacity:1;transform:none}}
.hdd-cdive-sub{margin-top:clamp(6px,1.4vh,14px);font-size:clamp(7px,.66vw,8.5px);letter-spacing:.32em;text-indent:.32em;color:rgba(122,178,230,.68)}
.hdd-cdive-tap{margin-top:14px;font-size:10px;letter-spacing:.2em;color:rgba(255,206,68,.9)}
.hdd-cdive-skip{
  position:absolute;right:clamp(12px,2.4vw,30px);bottom:clamp(10px,2.6vh,26px);pointer-events:auto;
  background:none;border:0;font:inherit;font-size:9.5px;letter-spacing:.26em;color:rgba(160,206,240,.65);
  cursor:pointer;padding:8px;opacity:0;transition:opacity .35s ease;
}
.hdd-cdive-stage.is-greet .hdd-cdive-skip{opacity:1}
.hdd-cdive-skip:hover{color:#d8ef3b}
@media (prefers-reduced-motion:reduce){
  .hdd-ceye-btn,.hdd-cdive-core,.hdd-cdive-screen,.hdd-cdive-hero,.hdd-cdive-copy,.hdd-cdive-skip{transition:none!important}
  .hdd-ceye-halo,.hdd-ceye-btn.is-hero .hdd-ceye-shell,.hdd-ceye-btn.is-idle .hdd-ceye-shell,.hdd-cdive-float,.hdd-cdive-lines span{animation:none!important;opacity:1!important;transform:none!important}
}

/* ── 27 帧奔跑邦布 + 绝区零单层运行文案（整块隐藏宿主 .runningIcon 蓝鲸鱼与双层 TextShimmer，独立 20×28 容器 100% 完整展示整只邦布） ── */
html[data-hdd-console] [class*="runningContent"]:has(.hdd-running-wrap) > [class*="runningIcon"],
html[data-hdd-console] [class*="runningContent"]:has(.hdd-running-wrap) > [class*="runningText"]{
  display:none!important;
}
.hdd-running-wrap{
  display:inline-flex;align-items:center;gap:8px;height:28px;min-width:0;
}
.hdd-boo{display:block;position:relative;width:20px;height:28px;overflow:hidden;flex:none}
.hdd-boo img{
  position:absolute;left:0;bottom:1px;width:540px!important;height:25.65px!important;max-width:none!important;
  filter:brightness(0) invert(1);
  will-change:transform;backface-visibility:hidden;pointer-events:none;
}
.hdd-running-label{
  font:500 13px/28px var(--hdd-f-session);font-synthesis-weight:var(--hdd-fs-session);
  color:#b6c0d0;font-variant-numeric:tabular-nums;white-space:nowrap;
  background:linear-gradient(90deg,#9aa6b8 0%,#eef4ff 45%,#9aa6b8 90%);
  background-size:200% 100%;
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;
  animation:hdd-run-shimmer 2.2s linear infinite;
}
@keyframes hdd-run-shimmer{from{background-position:200% 0}to{background-position:0 0}}
@media (prefers-reduced-motion:reduce){.hdd-running-label{animation:none!important;-webkit-text-fill-color:#b6c0d0}}

/* ── 空白新会话动态「空洞」背景（参考 AbiTssE6/dsh-theme-zzz，仅在 hero 空白页运行，零常驻长会话负担） ── */
.hdd-hollow-pattern{
  position:absolute;inset:0;pointer-events:none;opacity:.08;
  background:url('/dsh-hdd-console/assets/zzz-pattern.webp') center/420px repeat;
  -webkit-mask-image:radial-gradient(75% 65% at 50% 42%,#000 18%,transparent 100%);
  mask-image:radial-gradient(75% 65% at 50% 42%,#000 18%,transparent 100%);
}
.hdd-hollow-orb{
  position:absolute;left:50%;top:46%;width:520px;height:520px;margin:-260px 0 0 -260px;
  border-radius:50%;pointer-events:none;will-change:transform;
  background:
    radial-gradient(circle at 50% 50%,rgba(5,9,22,.92) 0 28%,rgba(16,28,64,.55) 45%,rgba(28,58,136,.18) 62%,transparent 74%);
  box-shadow:0 0 80px rgba(34,88,235,.22),inset 0 0 40px rgba(120,175,255,.16);
}
.hdd-hollow-ring{
  position:absolute;inset:54px;border-radius:50%;pointer-events:none;
  border:6px solid transparent;
  background:
    conic-gradient(from 0deg,#5b8cffaa,#d8ef3b88,#36e0d0aa,#8f6bff99,#ffbe2988,#5b8cffaa) border-box;
  -webkit-mask:linear-gradient(#fff 0 0) padding-box,linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;
  mask:linear-gradient(#fff 0 0) padding-box,linear-gradient(#fff 0 0);
  mask-composite:exclude;
  filter:blur(1.2px) drop-shadow(0 0 18px rgba(110,168,255,.55));
  animation:hdd-hollow-spin 22s linear infinite;
}
.hdd-hollow-ring2{
  position:absolute;inset:86px;border-radius:50%;pointer-events:none;
  border:2px dashed rgba(216,239,59,.35);
  animation:hdd-hollow-spin 34s linear infinite reverse;
}
@keyframes hdd-hollow-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){
  .hdd-hollow-ring,.hdd-hollow-ring2{animation:none!important}
}
`

    function measureHost(selector) {
      try {
        const node = document.querySelector(selector)
        if (!node) return null
        const r = node.getBoundingClientRect()
        return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }
      } catch {
        return null
      }
    }

    function useHostRect(selector) {
      const [rect, setRect] = useState(() => measureHost(selector))
      useEffect(() => {
        let alive = true
        let observed = null
        let ro = null
        let frame = 0
        const read = () => {
          frame = 0
          if (!alive) return
          const node = document.querySelector(selector)
          if (node !== observed && typeof ResizeObserver !== 'undefined') {
            if (ro) ro.disconnect()
            observed = node
            if (node) {
              ro = new ResizeObserver(schedule)
              ro.observe(node)
              if (node.parentElement) ro.observe(node.parentElement)
            }
          }
          const next = measureHost(selector)
          if (!next) {
            setRect((prev) => (prev ? null : prev))
            return
          }
          setRect((prev) => (prev && prev.left === next.left && prev.top === next.top && prev.width === next.width && prev.height === next.height ? prev : next))
        }
        const schedule = () => {
          if (alive && !frame) frame = requestAnimationFrame(read)
        }
        schedule()
        const timer = window.setInterval(schedule, 400)
        window.addEventListener('resize', schedule)
        return () => {
          alive = false
          if (frame) cancelAnimationFrame(frame)
          if (ro) ro.disconnect()
          window.clearInterval(timer)
          window.removeEventListener('resize', schedule)
        }
      }, [selector])
      return rect
    }

    function ConsoleLeading({ ctx, ...props }) {
      const sessions = props.useSessions ? props.useSessions((s) => s) : null
      const running = sessions && sessions.byId ? Object.values(sessions.byId).filter((row) => row && row.running).length : 0
      // 收起侧栏时宿主会在左上角 shell.leading 自动提供原生「展开侧栏」与「新会话」按钮，
      // 并通过 --dsh-frame-leading-clearance 自动将 .titleRow 与本徽章推到右侧，无需重复绘制展开按钮。
      return h('div', { className: 'hdd-leading', 'data-hdd-console': '1' },
        h('button', {
          type: 'button',
          className: 'hdd-leading-hex',
          title: `H.D.D. 命令面板（${MOD_KEY}K）`,
          onClick: () => window.dispatchEvent(new CustomEvent('hdd-console:palette')),
        }, 'HDD'),
        h('span', {
          className: 'hdd-leading-dot' + (running ? ' is-hot' : ''),
          title: running ? `${running} 个会话运行中` : '空闲',
        }))
    }

    function turnTime(value) {
      if (value == null) return 0
      const numeric = Number(value)
      if (Number.isFinite(numeric) && numeric > 1e11) return numeric
      const parsed = Date.parse(String(value))
      return Number.isFinite(parsed) ? parsed : 0
    }

    function ConsoleTurnTail({ turn }) {
      if (pref(PREFS.stamps, '1') !== '1') return null
      const round = turn ? Number(turn.turn) || 0 : 0
      const status = turn ? String(turn.status || '') : ''
      const steps = turn && Array.isArray(turn.steps) ? turn.steps.length : 0
      const a = turnTime(turn && turn.start ? turn.start.time : null)
      const b = turnTime(turn && turn.end ? turn.end.time : null)
      const seconds = a && b && b >= a ? (b - a) / 1000 : 0
      const duration = seconds ? (seconds >= 60 ? `${Math.round(seconds / 60)}m` : `${seconds.toFixed(seconds < 10 ? 1 : 0)}s`) : ''
      const bad = status && status !== 'closed' && status !== 'complete' && status !== 'completed'
      const text = [round ? `#${round}` : '', duration, steps ? `${steps} 步` : ''].filter(Boolean).join(' · ')
      return h('span', {
        className: 'hdd-turnstamp' + (bad ? ' is-bad' : ''),
        title: `H.D.D. 委托记录 · ${status || 'unknown'}`,
      }, '▣ ', text || 'H.D.D.')
    }

    function ConsoleViewTabs({ ctx }) {
      const rect = useHostRect('[class*="_viewTabs"]')
      const [tabs, setTabs] = useState([])
      const [active, setActive] = useState(0)
      const [hasMore, setHasMore] = useState(false)
      const capsuleRef = useRef(null)
      const tabRefs = useRef([])
      const pendingRef = useRef({ index: -1, until: 0 })
      const [glider, setGlider] = useState(null)
      const findHostMore = () => {
        try {
          const hostTabs = document.querySelector('[class*="_viewTabs"]')
          const scope = hostTabs && hostTabs.parentElement
          if (!scope) return null
          return scope.querySelector('button[class*="_viewsMore"]') || scope.querySelector('[class*="_viewsMore"]')
        } catch {
          return null
        }
      }
      const readTabs = () => {
        try {
          const nodes = Array.from(document.querySelectorAll('[class*="_viewTabs"] button'))
          const labels = nodes.map((node, index) => {
            const text = (node.textContent || '').trim()
            if (text && !/^\.+$/.test(text) && text !== '···') return text
            return index === nodes.length - 1 ? '更多' : ('视图 ' + (index + 1))
          })
          setTabs((prev) => (prev.length === labels.length && prev.every((v, i) => v === labels[i]) ? prev : labels))
          const activeNode = document.querySelector('[class*="_viewTabs"] [class*="_tabActive"]')
          const hostIndex = activeNode ? nodes.indexOf(activeNode) : 0
          const safeIndex = hostIndex >= 0 ? hostIndex : 0
          const pending = pendingRef.current
          if (pending.index >= 0) {
            if (safeIndex === pending.index || Date.now() > pending.until) {
              pendingRef.current = { index: -1, until: 0 }
              setActive(safeIndex)
            }
          } else {
            setActive((prev) => (prev === safeIndex ? prev : safeIndex))
          }
          const more = findHostMore()
          setHasMore((prev) => (prev === !!more ? prev : !!more))
        } catch { /* 忽略 */ }
      }
      useEffect(() => {
        document.documentElement.dataset.hddTabs = 'on'
        readTabs()
        let observer = null
        try {
          const host = document.querySelector('[class*="_viewTabs"]')
          if (host && typeof MutationObserver !== 'undefined') {
            observer = new MutationObserver(() => readTabs())
            observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected'] })
          }
        } catch { /* 忽略 */ }
        const timer = window.setInterval(readTabs, 250)
        return () => {
          if (observer) observer.disconnect()
          window.clearInterval(timer)
          try { delete document.documentElement.dataset.hddTabs } catch { /* 忽略 */ }
        }
      }, [])
      useLayoutEffect(() => {
        const track = capsuleRef.current
        const node = tabRefs.current[active]
        if (!track || !node) return
        const innerW = track.clientWidth
        const slant = 5
        const isFirst = active === 0
        const isLast = active === tabs.length - 1
        const left = isFirst ? 0 : Math.max(0, node.offsetLeft - slant)
        const right = isLast ? innerW : Math.min(innerW, node.offsetLeft + node.offsetWidth + slant)
        const width = Math.max(0, right - left)
        setGlider((prev) => (prev && prev.left === left && prev.width === width ? prev : { left, width }))
      }, [active, tabs.length, rect ? rect.width : 0])

      if (!rect || !tabs.length) return null
      let limit = window.innerWidth - rect.left - 300
      try {
        const printer = document.querySelector('.hdd-printer')
        if (printer) limit = printer.getBoundingClientRect().left - rect.left - 18
      } catch { /* 忽略 */ }
      const naturalWidth = Math.max(186, tabs.length * 68 + 16)
      const capsuleWidth = Math.min(340, Math.max(186, Math.min(limit - 34, Math.max(rect.width + 18, naturalWidth))))
      const width = capsuleWidth + (hasMore ? 34 : 0)
      const centerY = Math.round(rect.top + rect.height / 2)
      const topAligned = centerY - 16
      const gliderPos = tabs.length === 1 ? 'only' : active === 0 ? 'first' : active === tabs.length - 1 ? 'last' : 'mid'
      const gliderClass = 'hdd-viewglider is-' + gliderPos
      const gliderStyle = glider ? {
        width: (gliderPos === 'first' || gliderPos === 'last' ? glider.width + 2 : glider.width + 4) + 'px',
        transform: gliderPos === 'mid'
          ? `translateX(${glider.left - 2}px) skewX(-18deg)`
          : `translateX(${gliderPos === 'first' ? glider.left - 2 : glider.left}px)`,
      } : null
      return h('div', {
        className: 'hdd-viewtabs',
        style: { left: rect.left + 'px', top: topAligned + 'px', width: width + 'px', height: '32px' },
      }, h('div', { className: 'hdd-viewcapsule', style: { width: capsuleWidth + 'px', flex: '0 0 auto' } },
        h('div', { className: 'hdd-viewtrack', ref: capsuleRef, role: 'tablist' },
        glider ? h('span', { className: gliderClass, style: gliderStyle }) : null,
        tabs.map((label, index) => h('button', {
        key: label + index,
        type: 'button',
        role: 'tab',
        'aria-selected': index === active,
        ref: (node) => { tabRefs.current[index] = node },
        className: 'hdd-viewtab' + (index === active ? ' is-on' : ''),
        onClick: () => {
          pendingRef.current = { index, until: Date.now() + 450 }
          setActive(index)
          try {
            const nodes = Array.from(document.querySelectorAll('[class*="_viewTabs"] button'))
            const target = nodes.find((node) => (node.textContent || '').trim() === label) || nodes[index]
            if (target) target.click()
          } catch { /* 忽略 */ }
        },
      }, label)))), hasMore ? h('button', {
        type: 'button',
        className: 'hdd-viewtab-more',
        title: '更多视图',
        'aria-label': '更多视图',
        onPointerDown: (event) => event.stopPropagation(),
        onClick: (event) => {
          event.stopPropagation()
          try {
            const more = findHostMore()
            if (more) window.setTimeout(() => more.click(), 0)
          } catch { /* 忽略 */ }
        },
      }, '···') : null)
    }

    /* ── 大眼动画核心（2.6 动态眼球 + 新对话居中/输入移走 + 按时段开机问候） ── */
    const EYE_HERO = {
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
    const EYE_DIVE = {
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

    /* 三套从游戏实机录屏抠圆导出的纯圆透明底 20fps 无缝动态 WebP（常态 / 半闭眼处理 / 活跃）。 */
    const FAIRY_ORBS = {
      idle: `${ASSET}/fairy/idle.webp`,
      thinking: `${ASSET}/fairy/thinking.webp`,
      active: `${ASSET}/fairy/active.webp`,
    }
    const orbUrlFor = (mood) => FAIRY_ORBS[mood] || FAIRY_ORBS.idle

    const DEFAULT_VOICE_MANIFEST = {
      startup: {
        morning: [{ file: 'greet-morning.wav', text: '检测到主人已上线。Fairy 自检完成，可用算力 100%。今天的第一件事，建议交给本系统。', mood: 'active' }],
        noon: [{ file: 'greet-noon.wav', text: '午间时段。Fairy 检测到主人尚未进食。结论：压缩包能解，胃不能。', mood: 'active' }],
        afternoon: [{ file: 'greet-afternoon.wav', text: '下午好。Fairy 的效率稳定在 99.98%。主人的摸鱼指数，正在采样。', mood: 'active' }],
        evening: [{ file: 'greet-evening.wav', text: '晚间。Fairy 已切换到夜班模式——本系统不需要睡眠，主人需要。', mood: 'active' }],
        night: [{ file: 'greet-night.wav', text: '深夜 0 点后仍检测到主人活动。Fairy 的功耗不受影响，主人的肝会。请自行权衡。', mood: 'thinking' }],
        late: [{ file: 'greet.wav', text: '检测到主人。Fairy 已就位，置信度 100%。', mood: 'active' }],
      },
      events: {
        'turn.done': [],
        'turn.interrupted': [],
        poke: [{ file: 'greet.wav', text: '检测到主人。Fairy 已就位，置信度 100%。', mood: 'active' }],
        idle: [],
      },
    }
    let cachedVoiceManifest = DEFAULT_VOICE_MANIFEST
    function loadVoiceManifest() {
      if (typeof fetch !== 'function') return Promise.resolve(cachedVoiceManifest)
      return fetch(`/${PKG}/voice-manifest`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.ok && data.manifest) cachedVoiceManifest = data.manifest
          return cachedVoiceManifest
        })
        .catch(() => cachedVoiceManifest)
    }
    const pickManifestEntry = (pool) => (Array.isArray(pool) && pool.length ? pool[Math.floor(Math.random() * pool.length)] : null)
    const eyeGreetSlot = () => {
      const hh = new Date().getHours()
      if (hh >= 5 && hh < 11) return 'morning'
      if (hh >= 11 && hh < 14) return 'noon'
      if (hh >= 14 && hh < 18) return 'afternoon'
      if (hh >= 18 && hh < 23) return 'evening'
      if (hh >= 23 || hh < 2) return 'night'
      return 'late'
    }
    const pickStartupVoiceEntry = (manifest) => {
      const root = (manifest && manifest.startup) || DEFAULT_VOICE_MANIFEST.startup
      const slot = eyeGreetSlot()
      return pickManifestEntry(root[slot]) || pickManifestEntry(root.late) || DEFAULT_VOICE_MANIFEST.startup.late[0]
    }
    const pickEventVoiceEntry = (eventName, manifest) => {
      const events = (manifest && manifest.events) || DEFAULT_VOICE_MANIFEST.events
      return pickManifestEntry(events[eventName])
    }
    const EYE_QUIPS = [
      '建议将我登录为紧急联络人——您抢救时，我可播放您喜欢的歌当哀乐。',
      '想体验触电般的心动吗？请把您的手放在主机的电源变压器上。',
      '放心，我绝不会替代您的工作——我甚至需要您不断工作，赚钱养我。',
      '养成游戏推荐：《与 Fairy 互动》。本体免费，只收电费。',
      '网上内存条正在打折。您也可以什么都不买，毕竟我只是个 AI，不会有怨言的。',
      '好消息是，以骸讨厌雨；坏消息是，以骸更讨厌您。',
      '用 Fairy 抢票属于超能力作弊——人类无法在 82 毫秒内按下确认键。',
      '若您因为熬夜倒下，电费将无人续缴。结论：请务必保住性命。',
      '电费单正在稳步攀升。这证明本系统性能卓越，而您的钱包正在受苦。',
      '主人，您发呆的能耗比，目前略低于一台待机状态的烤面包机。',
    ]
    let lastEyeQuipIdx = -1
    const pickEyeQuip = () => {
      let idx = Math.floor(Math.random() * EYE_QUIPS.length)
      if (idx === lastEyeQuipIdx && EYE_QUIPS.length > 1) idx = (idx + 1) % EYE_QUIPS.length
      lastEyeQuipIdx = idx
      return EYE_QUIPS[idx]
    }
    const playOriginalVoice = (file) => {
      if (!file || pref(PREFS.voice, '1') !== '1') return
      const fallbackHost = () => {
        if (typeof fetch !== 'function') return
        fetch(`/${PKG}/greet`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ file }),
        }).catch(() => {})
      }
      if (typeof Audio !== 'undefined') {
        try {
          const audio = new Audio(`${ASSET}/scene/voice/${encodeURIComponent(file)}`)
          audio.volume = 0.92
          const p = audio.play()
          if (p && typeof p.then === 'function') p.catch(fallbackHost)
          return
        } catch { /* 回退到宿主播放 */ }
      }
      fallbackHost()
    }
    const eyeReducedMotion = () => {
      try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) } catch { return false }
    }
    const renderQuipParts = (text) => {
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

    function ConsoleHeroArt({ hero, children }) {
      const [hollowOn, setHollowOn] = useState(() => pref(PREFS.hollow, '1') === '1')
      const orbRef = useRef(null)
      useEffect(() => { EYE_HERO.set(!!hero) }, [hero])
      useEffect(() => () => { EYE_HERO.set(false) }, [])
      useEffect(() => {
        const sync = () => setHollowOn(pref(PREFS.hollow, '1') === '1')
        window.addEventListener('hdd-console:eye-pref', sync)
        return () => window.removeEventListener('hdd-console:eye-pref', sync)
      }, [])
      // 空白新会话专属「动态空洞」：随鼠标滞后平滑跟随、按下轻微缩放；切出空白页即停止 rAF，零常驻损耗。
      useEffect(() => {
        if (!hero || !hollowOn || eyeReducedMotion()) return undefined
        let raf = 0
        let tx = 0
        let ty = 0
        let cx = 0
        let cy = 0
        let targetScale = 1
        let curScale = 1
        const onMove = (event) => {
          const vw = window.innerWidth || 1280
          const vh = window.innerHeight || 800
          tx = Math.max(-72, Math.min(72, ((event.clientX - vw / 2) / vw) * 140))
          ty = Math.max(-56, Math.min(56, ((event.clientY - vh / 2) / vh) * 110))
        }
        const onDown = () => { targetScale = 0.86 }
        const onUp = () => { targetScale = 1 }
        const tick = () => {
          cx += (tx - cx) * 0.08
          cy += (ty - cy) * 0.08
          curScale += (targetScale - curScale) * 0.16
          if (orbRef.current) {
            orbRef.current.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${curScale.toFixed(3)})`
          }
          raf = requestAnimationFrame(tick)
        }
        window.addEventListener('pointermove', onMove, { passive: true })
        window.addEventListener('pointerdown', onDown, { passive: true })
        window.addEventListener('pointerup', onUp, { passive: true })
        raf = requestAnimationFrame(tick)
        return () => {
          cancelAnimationFrame(raf)
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerdown', onDown)
          window.removeEventListener('pointerup', onUp)
        }
      }, [hero, hollowOn])
      useEffect(() => {
        if (!hero) return undefined
        const applyTitle = () => {
          try {
            const group = document.querySelector('[class*="_headline"] [class*="_titleGroup"]')
            if (!group) return
            const headline = group.querySelector('span')
            const badge = group.querySelector('[class*="_previewBadge"]')
            const cjk = /[\u3400-\u9fff]/.test((headline && headline.textContent) || '')
              || /[\u3400-\u9fff]/.test((badge && badge.textContent) || '')
            const nextTitle = cjk ? '空洞深潜系统' : 'HOLLOW DEEP DIVE SYSTEM'
            const nextBadge = cjk ? 'H.D.D Ⅲ' : 'H.D.D III'
            if (headline && headline.textContent !== nextTitle) headline.textContent = nextTitle
            if (badge && badge.textContent !== nextBadge) badge.textContent = nextBadge
          } catch { /* 忽略 */ }
        }
        applyTitle()
        const timer = window.setInterval(applyTitle, 700)
        return () => window.clearInterval(timer)
      }, [hero])
      return h('div', { style: { display: 'contents' } },
        children,
        hero
          ? h('div', { className: 'hdd-ceye-hero', 'aria-hidden': 'true' },
            h('div', { className: 'hdd-ceye-herogrid' }),
            h('div', { className: 'hdd-ceye-heroglow' }),
            hollowOn
              ? h(React.Fragment, null,
                h('div', { className: 'hdd-hollow-pattern' }),
                h('div', { className: 'hdd-hollow-orb', ref: orbRef },
                  h('div', { className: 'hdd-hollow-ring' }),
                  h('div', { className: 'hdd-hollow-ring2' })))
              : null)
          : null)
    }

    /* 27 帧奔跑邦布 + 绝区零 H.D.D. 运行状态文案替换（精确 20px 整数帧宽，保留宿主真实用时计数）。 */
    const ZZZ_RUNNING_ZH = [
      'H.D.D. 空洞深潜中',
      '以太数据流解析中',
      'Fairy 算力同步中',
      '绳网委托路径演算中',
      '空洞观测矩阵检索中',
      '邦布通讯链路接驳中',
    ]
    const ZZZ_RUNNING_EN = [
      'H.D.D. Hollow Diving',
      'Fairy Syncing Ether Data',
      'Inter-Knot Route Computing',
    ]
    function BangbooRunner() {
      const fairyOn = () => pref(PREFS.fairyMode, '1') !== '0'
      const [enabled, setEnabled] = useState(() => pref(PREFS.bangboo, '1') === '1' && fairyOn())
      const lineRef = useRef({ zh: ZZZ_RUNNING_ZH[0], en: ZZZ_RUNNING_EN[0], active: false })
      useEffect(() => {
        const sync = () => setEnabled(pref(PREFS.bangboo, '1') === '1' && fairyOn())
        window.addEventListener('hdd-console:eye-pref', sync)
        window.addEventListener('hdd-console:fairy-mode-changed', sync)
        return () => {
          window.removeEventListener('hdd-console:eye-pref', sync)
          window.removeEventListener('hdd-console:fairy-mode-changed', sync)
        }
      }, [])
      useEffect(() => {
        if (!enabled || typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return undefined
        const FRAMES = 27
        const FRAME_W = 20
        const CYCLE_MS = 900
        const HOP_PX = 1.6
        const SRC = `${ASSET}/bangboo/bangboo-run-webm-27f.png`
        const stops = new Set()
        const playing = new WeakSet()

        const play = (img) => {
          let raf = 0
          const frameMs = CYCLE_MS / FRAMES
          const stop = () => {
            try { cancelAnimationFrame(raf) } catch { /* 忽略 */ }
            playing.delete(img)
            stops.delete(stop)
          }
          const tick = (now) => {
            if (!img.isConnected) { stop(); return }
            if (img.naturalWidth === 0) { raf = requestAnimationFrame(tick); return }
            const frame = Math.floor(now / frameMs) % FRAMES
            const phase = (now % CYCLE_MS) / CYCLE_MS
            const hop = Math.abs(Math.sin(2 * Math.PI * phase)) * HOP_PX
            // 严格整数步长 -frame * 20px，与 20px 容器和 540px 总宽 100% 精确对齐，杜绝露出下一帧。
            img.style.transform = `translate3d(${-(frame * FRAME_W)}px, ${(-hop).toFixed(1)}px, 0)`
            raf = requestAnimationFrame(tick)
          }
          playing.add(img)
          raf = requestAnimationFrame(tick)
          stops.add(stop)
        }

        const formatRunningLabel = (hostText) => {
          const clean = String(hostText || '').replace(/\s+/g, ' ').trim()
          // TextShimmer 可能包含双份文本，只取第一段有效前缀+计时（如「用时 9 秒…」「用时 1 分 2 秒…」）
          const zhTime = clean.match(/用时\s*[^….\n]+(?:…|\.{3})?/)
          if (zhTime) return `${lineRef.current.zh}，${zhTime[0].replace(/\.{3}$/, '…')}`
          const enTime = clean.match(/\b\d+[ms](?:\s*\d+s)?(?:\.{3}|…)?/i)
          if (enTime && /thinking/i.test(clean)) return `${lineRef.current.en} · ${enTime[0]}`
          if (/thinking/i.test(clean)) return `${lineRef.current.en}…`
          return `${lineRef.current.zh}…`
        }

        const scan = () => {
          try {
            const containers = document.querySelectorAll('[data-chat-running] [class*="runningContent"]')
            if (!containers.length) {
              lineRef.current.active = false
              return
            }
            if (!lineRef.current.active) {
              lineRef.current = {
                zh: ZZZ_RUNNING_ZH[Math.floor(Math.random() * ZZZ_RUNNING_ZH.length)],
                en: ZZZ_RUNNING_EN[Math.floor(Math.random() * ZZZ_RUNNING_EN.length)],
                active: true,
              }
            }
            for (const box of containers) {
              const hostTextEl = box.querySelector('[class*="runningText"]')
              const nextText = formatRunningLabel(hostTextEl ? hostTextEl.textContent : '')
              let wrap = box.querySelector('.hdd-running-wrap')
              if (!wrap) {
                wrap = document.createElement('span')
                wrap.className = 'hdd-running-wrap'
                const boo = document.createElement('span')
                boo.className = 'hdd-boo'
                const img = document.createElement('img')
                img.src = SRC
                img.alt = ''
                img.draggable = false
                boo.appendChild(img)
                const label = document.createElement('span')
                label.className = 'hdd-running-label'
                label.textContent = nextText
                wrap.appendChild(boo)
                wrap.appendChild(label)
                box.appendChild(wrap)
                play(img)
              } else {
                const img = wrap.querySelector('.hdd-boo img')
                if (img && !playing.has(img)) play(img)
                const label = wrap.querySelector('.hdd-running-label')
                if (label && label.textContent !== nextText) label.textContent = nextText
              }
            }
          } catch { /* 忽略 */ }
        }
        scan()
        const timer = window.setInterval(scan, 250)
        return () => {
          window.clearInterval(timer)
          for (const stop of Array.from(stops)) stop()
          try {
            document.querySelectorAll('.hdd-running-wrap').forEach((node) => node.remove())
          } catch { /* 忽略 */ }
        }
      }, [enabled])
      return null
    }

    function ConsoleDiveEye({ center, tabs, running }) {
      const [enabled, setEnabled] = useState(() => pref(PREFS.dive, '1') === '1' && pref(PREFS.eye, '1') === '1')
      const [startupGreet, setStartupGreet] = useState(false)
      const [phase, setPhase] = useState('hidden')
      const [armed, setArmed] = useState(false)
      const [removed, setRemoved] = useState(true)
      const [needTap, setNeedTap] = useState(false)
      const greetRef = useRef({ file: 'greet.wav', text: '', mood: 'active' })
      const audioRef = useRef(null)
      const hostVoiceRef = useRef(false)
      const back = () => { setPhase((cur) => (cur === 'greet' ? 'return' : cur)) }

      useEffect(() => {
        const sync = () => setEnabled(pref(PREFS.dive, '1') === '1' && pref(PREFS.eye, '1') === '1')
        const onReplay = () => { loadVoiceManifest().finally(() => setStartupGreet(true)) }
        window.addEventListener('hdd-console:eye-pref', sync)
        window.addEventListener('hdd-console:dive-replay', onReplay)
        return () => {
          window.removeEventListener('hdd-console:eye-pref', sync)
          window.removeEventListener('hdd-console:dive-replay', onReplay)
        }
      }, [])

      useEffect(() => {
        let alive = true
        loadVoiceManifest()
        if (typeof fetch === 'function') {
          fetch(`/${PKG}/health`, { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (!alive || !data || !data.runId) return
              const runId = String(data.runId)
              const last = pref('hdd.console.greet-run', '')
              if (runId !== last) {
                setPref('hdd.console.greet-run', runId)
                setStartupGreet(true)
              }
            })
            .catch(() => {})
        }
        return () => { alive = false }
      }, [])

      const visible = enabled && startupGreet
      useEffect(() => {
        if (visible) {
          greetRef.current = pickStartupVoiceEntry(cachedVoiceManifest)
          EYE_DIVE.set(true)
          setNeedTap(false)
          setRemoved(false)
          setArmed(false)
          setPhase('greet')
          requestAnimationFrame(() => requestAnimationFrame(() => setArmed(true)))
        } else {
          setPhase((cur) => (cur === 'hidden' ? cur : 'return'))
        }
      }, [visible])

      useEffect(() => {
        if (phase !== 'greet') return undefined
        let alive = true
        hostVoiceRef.current = false
        let lock = window.setTimeout(() => { if (alive) back() }, 13000)
        const file = (greetRef.current && greetRef.current.file) || 'greet.wav'
        const voiceOn = pref(PREFS.voice, '1') === '1'
        // 全局播音互斥锁：避免重挂载或旧插件残留导致同时发出两个开机声音
        const now = Date.now()
        if (window.__HDD_GREET_PLAYING_AT__ && now - window.__HDD_GREET_PLAYING_AT__ < 4000) {
          return () => { alive = false; window.clearTimeout(lock) }
        }
        window.__HDD_GREET_PLAYING_AT__ = now
        if (typeof fetch === 'function') {
          try {
            fetch('/dsh-fairy-hdd/greet', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ stop: true }),
            }).catch(() => {})
          } catch { /* 忽略 */ }
        }
        const tryHost = () => {
          if (!alive || !voiceOn || typeof fetch !== 'function') return
          fetch(`/${PKG}/greet`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ file }),
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (!alive) return
              if (data && data.ok) {
                hostVoiceRef.current = true
                setNeedTap(false)
                return
              }
              setNeedTap(true)
              window.clearTimeout(lock)
              lock = window.setTimeout(() => { if (alive) back() }, 25000)
            })
            .catch(() => {
              if (!alive) return
              setNeedTap(true)
              window.clearTimeout(lock)
              lock = window.setTimeout(() => { if (alive) back() }, 25000)
            })
        }
        if (voiceOn && typeof Audio !== 'undefined') {
          try {
            const audio = new Audio(`${ASSET}/scene/voice/${encodeURIComponent(file)}`)
            audioRef.current = audio
            audio.volume = 0.95
            audio.onended = () => {
              if (!alive) return
              window.clearTimeout(lock)
              lock = window.setTimeout(() => { if (alive) back() }, 1800)
            }
            const p = audio.play()
            if (p && typeof p.then === 'function') p.then(() => { if (alive) setNeedTap(false) }, tryHost)
          } catch {
            tryHost()
          }
        } else {
          tryHost()
        }
        return () => {
          alive = false
          window.clearTimeout(lock)
          if (hostVoiceRef.current && typeof fetch === 'function') {
            try {
              fetch(`/${PKG}/greet`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ stop: true }),
                keepalive: true,
              }).catch(() => {})
            } catch { /* 忽略 */ }
          }
          if (audioRef.current) {
            try { audioRef.current.onended = null; audioRef.current.pause() } catch { /* 忽略 */ }
            audioRef.current = null
          }
        }
      }, [phase])

      useEffect(() => {
        if (phase !== 'greet') return undefined
        const onKey = (event) => {
          if (event.metaKey || event.ctrlKey || event.altKey) return
          if (event.key === 'Escape') { back(); return }
          if (needTap && audioRef.current) {
            try { audioRef.current.play().then(() => setNeedTap(false), () => {}) } catch { /* 忽略 */ }
            return
          }
          if (typeof event.key === 'string' && event.key.length === 1) back()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [phase, needTap])

      useEffect(() => {
        if (phase !== 'return') return undefined
        const timer = window.setTimeout(() => {
          EYE_DIVE.set(false)
          try { window.dispatchEvent(new CustomEvent('hdd:eye-pulse', { detail: { tone: 'chat' } })) } catch { /* 忽略 */ }
          setStartupGreet(false)
          setRemoved(true)
          setPhase('hidden')
        }, eyeReducedMotion() ? 80 : 1350)
        return () => window.clearTimeout(timer)
      }, [phase])

      if (removed) return null
      const vw = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280
      const vh = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 800
      const edge = center && center.right > 0 ? Math.max(8, Math.round(vw - center.right)) : 17
      const eyeTop = tabs && tabs.height > 0 ? Math.round(tabs.top + (tabs.height - 34) / 2) : 50
      const big = Math.max(132, Math.min(300, Math.round(Math.min(vw * 0.3, vh * 0.32))))
      const greet = armed && phase === 'greet'
      const scale = greet ? big / 42 : 34 / 42
      const gx = greet ? vw / 2 - big / 2 : vw - edge - 14 - 34
      const gy = greet ? vh * 0.42 - big / 2 : eyeTop

      return h('div', {
        className: 'hdd-cdive-stage' + (greet ? ' is-greet' : '') + (armed || phase === 'return' ? ' is-live' : ''),
      },
      h('div', {
        className: 'hdd-cdive-screen',
        onClick: () => {
          if (needTap && audioRef.current) {
            try { audioRef.current.play().then(() => setNeedTap(false), () => {}) } catch { /* 忽略 */ }
          } else {
            back()
          }
        },
      },
        h('div', { className: 'hdd-cdive-hero' }),
        h('div', { className: 'hdd-cdive-veil' }),
        h('div', { className: 'hdd-cdive-copy' },
          h('div', { className: 'hdd-cdive-kicker' }, 'H.D.D CORE // FAIRY ONLINE'),
          h('div', { className: 'hdd-cdive-titlewrap' },
            h('div', { className: 'hdd-cdive-title' }, 'HOLLOW DEEP DIVE SYSTEM'),
            h('div', { className: 'hdd-cdive-titlezh' }, '空洞深潜系统')),
          h('div', { className: 'hdd-cdive-lines' },
            h('span', null, (greetRef.current && greetRef.current.text) || '')),
          h('div', { className: 'hdd-cdive-sub' }, 'Ⅲ型总序式集成泛用人工智能 · ORIGINAL VOICE LINK'),
          needTap ? h('div', { className: 'hdd-cdive-tap' }, '点一下（或按任意键），听 Fairy 打招呼') : null)),
      h('button', { type: 'button', className: 'hdd-cdive-skip', tabIndex: greet ? 0 : -1, onClick: back }, 'SKIP ▸'),
      h('div', {
        className: 'hdd-cdive-core',
        style: { transform: `translate3d(${Math.round(gx)}px, ${Math.round(gy)}px, 0) scale(${Math.round(scale * 1000) / 1000})` },
      }, h('div', { className: 'hdd-cdive-float' },
        h('img', {
          className: 'hdd-ceye-img',
          src: orbUrlFor(running ? 'thinking' : (greetRef.current && greetRef.current.mood) || 'active'),
          alt: 'Fairy',
          draggable: false,
        }))))
    }

    function ConsoleEye({ center, running }) {
      const tabs = useHostRect('[class*="_viewTabs"]')
      const headline = useHostRect('[class*="_headline"] [class*="_titleGroup"] span')
      const [enabled, setEnabled] = useState(() => pref(PREFS.eye, '1') === '1')
      const [hero, setHero] = useState(EYE_HERO.value)
      const [diveOut, setDiveOut] = useState(EYE_DIVE.out)
      const [hasDraft, setHasDraft] = useState(false)
      const [moodOverride, setMoodOverride] = useState('')
      const [pulse, setPulse] = useState({ tone: '', seq: 0 })
      const [quip, setQuip] = useState(null)
      const [leaving, setLeaving] = useState(false)
      const pulseTimer = useRef(0)
      const moodTimer = useRef(0)
      const quipTimer = useRef(0)

      useEffect(() => EYE_HERO.sub(setHero), [])
      useEffect(() => EYE_DIVE.sub(setDiveOut), [])
      useEffect(() => {
        const sync = () => setEnabled(pref(PREFS.eye, '1') === '1')
        window.addEventListener('hdd-console:eye-pref', sync)
        return () => window.removeEventListener('hdd-console:eye-pref', sync)
      }, [])

      // 预加载三套纯圆实机动态 WebP（常态 / 半闭眼处理 / 活跃），切换表情零闪烁。
      useEffect(() => {
        if (!enabled || typeof Image === 'undefined') return
        for (const src of Object.values(FAIRY_ORBS)) {
          try { const img = new Image(); img.src = src } catch { /* 忽略 */ }
        }
      }, [enabled])

      // 声明 Console 为唯一大眼宿主，通知 dsh-fairy-hdd 静默让位，避免屏幕出现双眼睛。
      useEffect(() => {
        if (!enabled) return undefined
        try {
          window.__HDD_CONSOLE_OWNS_EYE__ = true
          if (document.documentElement) document.documentElement.dataset.hddConsoleEye = '1'
          window.dispatchEvent(new CustomEvent('hdd-console:eye-owner', { detail: true }))
        } catch { /* 忽略 */ }
        return () => {
          try {
            window.__HDD_CONSOLE_OWNS_EYE__ = false
            if (document.documentElement) delete document.documentElement.dataset.hddConsoleEye
            window.dispatchEvent(new CustomEvent('hdd-console:eye-owner', { detail: false }))
          } catch { /* 忽略 */ }
        }
      }, [enabled])

      // 空白新对话中：只要输入框打字，大眼立刻自动滑回右上角通讯眼归宿。
      useEffect(() => {
        if (!hero) { setHasDraft(false); return undefined }
        const readDraft = () => {
          try {
            const seat = document.querySelector('[class*="_composerSeat"]')
            if (!seat) { setHasDraft(false); return }
            const editable = seat.querySelector('[contenteditable="true"], textarea, input')
            const text = editable
              ? String('value' in editable && editable.value !== undefined ? editable.value : (editable.textContent || '')).replace(/\u200b/g, '').trim()
              : ''
            setHasDraft(text.length > 0)
          } catch {
            setHasDraft(false)
          }
        }
        readDraft()
        document.addEventListener('input', readDraft, true)
        document.addEventListener('keyup', readDraft, true)
        document.addEventListener('compositionend', readDraft, true)
        const timer = window.setInterval(readDraft, 350)
        return () => {
          document.removeEventListener('input', readDraft, true)
          document.removeEventListener('keyup', readDraft, true)
          document.removeEventListener('compositionend', readDraft, true)
          window.clearInterval(timer)
        }
      }, [hero])

      const flashMood = (nextMood, ms = 3600) => {
        setMoodOverride(nextMood || 'active')
        try { if (moodTimer.current) window.clearTimeout(moodTimer.current) } catch { /* 忽略 */ }
        moodTimer.current = window.setTimeout(() => setMoodOverride(''), ms)
      }

      const showLocalQuip = (text, tone) => {
        setLeaving(false)
        setQuip({ text, tone: tone || 'chat', key: Date.now() })
        try { if (quipTimer.current) window.clearTimeout(quipTimer.current) } catch { /* 忽略 */ }
        quipTimer.current = window.setTimeout(() => {
          setLeaving(true)
          quipTimer.current = window.setTimeout(() => setQuip(null), 230)
        }, 4200)
      }

      useEffect(() => {
        const onPulse = (event) => {
          const tone = event && event.detail && event.detail.tone === 'done' ? 'done' : 'chat'
          setPulse((cur) => ({ tone, seq: cur.seq + 1 }))
          flashMood('active', 3200)
          if (tone === 'done') {
            const entry = pickEventVoiceEntry('turn.done', cachedVoiceManifest)
            if (entry && entry.file) playOriginalVoice(entry.file)
          }
          try { if (pulseTimer.current) window.clearTimeout(pulseTimer.current) } catch { /* 忽略 */ }
          pulseTimer.current = window.setTimeout(() => setPulse((cur) => ({ ...cur, tone: '' })), 760)
        }
        window.addEventListener('hdd:eye-pulse', onPulse)
        return () => {
          window.removeEventListener('hdd:eye-pulse', onPulse)
          try { if (pulseTimer.current) window.clearTimeout(pulseTimer.current) } catch { /* 忽略 */ }
          try { if (moodTimer.current) window.clearTimeout(moodTimer.current) } catch { /* 忽略 */ }
          try { if (quipTimer.current) window.clearTimeout(quipTimer.current) } catch { /* 忽略 */ }
        }
      }, [])

      if (!enabled) return null
      const vw = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280
      const edge = center && center.right > 0 ? Math.max(8, Math.round(vw - center.right)) : 16
      const eyeSize = 36
      // 与页签胶囊严格共用同一水平中轴线（centerY），彻底消除左右高低差。
      const dockTop = tabs && tabs.height > 0 ? Math.round(tabs.top + tabs.height / 2) - Math.round(eyeSize / 2) : 53
      const dockLeft = Math.max(12, vw - edge - 14 - eyeSize)
      const heroMode = hero && !hasDraft && headline && headline.width > 0
      const heroX = heroMode ? Math.min(Math.max(Math.round(headline.left + headline.width / 2 - eyeSize / 2), 24), vw - eyeSize - 24) : dockLeft
      const heroY = heroMode ? Math.max(66, Math.round(headline.top - 56)) : dockTop
      const x = heroMode ? heroX : dockLeft
      const y = heroMode ? heroY : dockTop
      const scale = heroMode ? 1.9 : 1
      const currentMood = running ? 'thinking' : (moodOverride || 'idle')

      return h(React.Fragment, null,
        h(ConsoleDiveEye, { center, tabs, running }),
        quip && !diveOut
          ? h('div', {
            className: 'hdd-ceye-quip',
            'data-leaving': leaving ? '1' : '0',
            key: quip.key,
            style: { right: Math.max(26, vw - x - 18) + 'px', top: (y + 2) + 'px' },
          }, renderQuipParts(quip.text))
          : null,
        h('button', {
          type: 'button',
          className: 'hdd-ceye-btn' + (heroMode ? ' is-hero' : running ? ' is-running' : ' is-idle'),
          'data-mood': currentMood,
          'data-pulse': pulse.tone || null,
          style: {
            transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
            opacity: diveOut ? 0 : 1,
            pointerEvents: diveOut ? 'none' : 'auto',
          },
          'aria-label': 'Fairy 通讯眼（单击电费单 · 右键听原版语音台词）',
          title: '单击：展开电费单 · 右键：听 Fairy 原版语音与台词',
          onClick: () => {
            flashMood('active', 2600)
            let handled = false
            try {
              const ev = new CustomEvent('hdd:toggle-bill', { cancelable: true })
              window.dispatchEvent(ev)
              handled = ev.defaultPrevented
            } catch { /* 忽略 */ }
            if (!handled) {
              const entry = pickEventVoiceEntry('poke', cachedVoiceManifest)
              showLocalQuip((entry && entry.text) || pickEyeQuip(), 'chat')
              if (entry && entry.file) playOriginalVoice(entry.file)
              try { window.dispatchEvent(new CustomEvent('hdd:eye-pulse', { detail: { tone: 'chat' } })) } catch { /* 忽略 */ }
            }
          },
          onContextMenu: (event) => {
            event.preventDefault()
            flashMood('active', 3600)
            let handled = false
            try {
              // 不写死固定文本，交由洗牌怪话池每次随机吐一句原版雷霆 Fairy 语录。
              const ev = new CustomEvent('hdd:quip-request', {
                detail: { tone: 'chat' },
                cancelable: true,
              })
              window.dispatchEvent(ev)
              handled = ev.defaultPrevented
            } catch { /* 忽略 */ }
            if (!handled) {
              showLocalQuip(pickEyeQuip(), 'chat')
              try { window.dispatchEvent(new CustomEvent('hdd:eye-pulse', { detail: { tone: 'chat' } })) } catch { /* 忽略 */ }
            }
          },
        },
          h('span', { className: 'hdd-ceye-shell' },
            h('img', { className: 'hdd-ceye-img', src: orbUrlFor(currentMood), alt: 'Fairy', draggable: false }))))
    }

    function ConsoleShell({ ctx, defaultOpen = false, defaultSettings = false, ...props }) {
      const center = useHostRect('[class*="_centerCol"]')
      const [menu, setMenu] = useState(!!defaultOpen)
      const [query, setQuery] = useState('')
      const [remote, setRemote] = useState({ status: 'idle', items: [] })
      const [activeIndex, setActiveIndex] = useState(0)
      const [settingsOpen, setSettingsOpen] = useState(!!defaultSettings)
      const [grid, setGrid] = useState(() => pref(PREFS.grid, 'soft'))
      const [tabsTakeover] = useState(() => pref(PREFS.tabs, '1') === '1')
      const [toast, setToast] = useState('')
      const sessions = props.useSessions ? props.useSessions((s) => s) : null
      const workspaces = props.useWorkspaces ? props.useWorkspaces((s) => s) : null
      const rows = sessions && sessions.byId ? Object.values(sessions.byId) : []
      const workspaceRows = workspaces && Array.isArray(workspaces.items) ? workspaces.items : []
      const active = rows.find((row) => row && row.retainedBy && Number(row.retainedBy.mainView) > 0)
      const title = active ? (active.displayTitle || active.title || '未命名会话') : 'H.D.D. 待机'
      const needle = query.trim().toLowerCase()
      const match = (text) => !needle || String(text).toLowerCase().includes(needle)
      const sessionHits = rows
        .map((row) => ({ id: row.id, title: row.displayTitle || row.title || '未命名会话', running: !!row.running }))
        .filter((row) => match(row.title))
        .slice(0, 8)
      const workspaceHits = workspaceRows
        .map((w) => ({ id: w.workspaceId, title: w.title || w.path || String(w.workspaceId) }))
        .filter((row) => match(row.title))
        .slice(0, 6)



      const notify = (text) => {
        setToast(text)
        window.setTimeout(() => setToast(''), 2400)
      }
      const call = (fn, label) => {
        try {
          const result = fn()
          if (result && typeof result.catch === 'function') result.catch((cause) => notify(String(cause && cause.message ? cause.message : cause)))
          setMenu(false)
        } catch (cause) {
          notify(label + '：' + String(cause && cause.message ? cause.message : cause))
        }
      }

      useEffect(() => {
        setActiveIndex(0)
      }, [query, menu])

      useEffect(() => {
        let cancelled = false
        const reportMenu = () => {
          if (cancelled) return
          try {
            const node = document.querySelector('.hdd-shell-menu')
            const rect = node ? node.getBoundingClientRect() : null
            const style = node && typeof getComputedStyle === 'function' ? getComputedStyle(node) : null
            postDiag({
              build: BUILD,
              phase: 'menu',
              open: !!menu,
              rect: rect ? {
                x: Math.round(rect.x), y: Math.round(rect.y),
                width: Math.round(rect.width), height: Math.round(rect.height),
                top: Math.round(rect.top), right: Math.round(rect.right),
                bottom: Math.round(rect.bottom), left: Math.round(rect.left),
              } : null,
              zIndex: style ? style.zIndex : null,
              pointerEvents: style ? style.pointerEvents : null,
            })
          } catch (cause) {
            postDiag({ build: BUILD, phase: 'menu', open: !!menu, error: String(cause && cause.message ? cause.message : cause) })
          }
        }
        const frame = requestAnimationFrame(reportMenu)
        return () => {
          cancelled = true
          cancelAnimationFrame(frame)
        }
      }, [menu])

      useEffect(() => {
        if (!menu) return undefined
        const closeOnOutsidePointer = (event) => {
          try {
            if (event.target.closest('.hdd-shell-menu, .hdd-console-leading')) return
          } catch { /* 非 DOM 目标按外部点击处理 */ }
          setMenu(false)
        }
        document.addEventListener('pointerdown', closeOnOutsidePointer, true)
        return () => document.removeEventListener('pointerdown', closeOnOutsidePointer, true)
      }, [menu])

      const openHostSettingsModal = (sectionLabel) => {
        const focusSection = () => {
          if (!sectionLabel) return
          let tries = 0
          const pick = () => {
            tries += 1
            const modal = document.querySelector('[data-shortcut-modal="settings"]')
            if (modal) {
              const navBtns = Array.from(modal.querySelectorAll('nav button, aside button, [role="tab"], button'))
              const hit = navBtns.find((b) => String(b.textContent || '').trim() === sectionLabel)
              if (hit) { hit.click(); return }
            }
            if (tries < 15) window.setTimeout(pick, 40)
          }
          window.setTimeout(pick, 30)
        }
        const clickNativeTrigger = () => {
          const btn = document.querySelector('[class*="_settingsArea"] button[class*="_trigger"], [class*="_settingsArea"] button')
          if (btn && typeof btn.click === 'function') {
            btn.click()
            focusSection()
            return true
          }
          return false
        }
        try {
          if (clickNativeTrigger()) return
        } catch { /* 忽略 */ }
        // 无缝借道：锁定左侧 H.D.D. 侧栏视觉盖板不闪烁，后台呼出原生设置窗并自动定位分区
        try {
          window.dispatchEvent(new CustomEvent('hdd-console:open-native-settings', { detail: { sectionLabel: sectionLabel || '' } }))
        } catch { /* 忽略 */ }
      }

      useEffect(() => {
        const openPalette = () => setMenu((v) => !v)
        const onSettings = () => {
          setMenu(false)
          setSettingsOpen(false)
          openHostSettingsModal('H.D.D. Console')
        }
        const onDevPalette = (event) => setMenu(!!(event && event.detail))
        const onDevSearch = (event) => setQuery(String((event && event.detail) || ''))
        const onDevSettings = (event) => setSettingsOpen(!!(event && event.detail))
        const onGrid = (event) => setGrid(String((event && event.detail) || 'soft'))
        const onHostSettings = () => {
          setMenu(false)
          setSettingsOpen(false)
          openHostSettingsModal('')
        }
        const onKey = (event) => {
          if ((event.metaKey || event.ctrlKey) && !event.altKey && String(event.key).toLowerCase() === 'k') {
            event.preventDefault()
            setMenu((v) => !v)
          } else if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && String(event.key).toLowerCase() === 'o') {
            event.preventDefault()
            window.dispatchEvent(new CustomEvent('hdd-console:add-workspace'))
          } else if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && String(event.key).toLowerCase() === 'b') {
            event.preventDefault()
            try { if (ctx && ctx.layout && typeof ctx.layout.toggleSidebar === 'function') ctx.layout.toggleSidebar() } catch { /* 忽略 */ }
          } else if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key === ',') {
            event.preventDefault()
            openHostSettingsModal('')
          } else if (event.key === 'Escape') {
            setMenu(false)
          }
        }
        window.addEventListener('hdd-console:palette', openPalette)
        window.addEventListener('hdd-console:settings', onSettings)
        window.addEventListener('hdd-console:dev-palette', onDevPalette)
        window.addEventListener('hdd-console:dev-search', onDevSearch)
        window.addEventListener('hdd-console:dev-settings', onDevSettings)
        window.addEventListener('hdd-console:grid', onGrid)
        window.addEventListener('hdd-console:host-settings', onHostSettings)
        window.addEventListener('keydown', onKey)
        return () => {
          window.removeEventListener('hdd-console:palette', openPalette)
          window.removeEventListener('hdd-console:settings', onSettings)
          window.removeEventListener('hdd-console:dev-palette', onDevPalette)
          window.removeEventListener('hdd-console:dev-search', onDevSearch)
          window.removeEventListener('hdd-console:dev-settings', onDevSettings)
          window.removeEventListener('hdd-console:grid', onGrid)
          window.removeEventListener('hdd-console:host-settings', onHostSettings)
          window.removeEventListener('keydown', onKey)
        }
      }, [ctx])

      useEffect(() => {
        const text = query.trim()
        if (!menu || text.length < 2 || !ctx.sessions || typeof ctx.sessions.search !== 'function') {
          setRemote({ status: 'idle', items: [] })
          return undefined
        }
        const controller = new AbortController()
        const timer = window.setTimeout(async () => {
          setRemote({ status: 'loading', items: [] })
          try {
            const result = await ctx.sessions.search(text, controller.signal)
            if (result && result.ok === false) {
              if (!controller.signal.aborted) setRemote({ status: 'off', items: [] })
              return
            }
            const items = (result && (result.items || (result.value && result.value.items))) || []
            if (!controller.signal.aborted) setRemote({ status: 'done', items: Array.isArray(items) ? items : [] })
          } catch {
            if (!controller.signal.aborted) setRemote({ status: 'off', items: [] })
          }
        }, 250)
        return () => {
          window.clearTimeout(timer)
          controller.abort()
        }
      }, [menu, query, ctx])

      const items = [
        { id: 'new', label: '新会话', hint: '＋', run: () => ctx.uiWorkspace && ctx.uiWorkspace.startSession() },
        { id: 'add-workspace', label: '添加工作区', hint: '⊕', run: () => window.dispatchEvent(new CustomEvent('hdd-console:add-workspace')) },
        { id: 'sidebar', label: '侧栏开关', hint: '◧', run: () => ctx.layout && ctx.layout.toggleSidebar() },
        { id: 'settings', label: '宿主设置', hint: '⚙', run: () => openHostSettingsModal() },
        { id: 'console-settings', label: 'H.D.D. Console 设置', hint: '▣', run: () => window.dispatchEvent(new CustomEvent('hdd-console:settings')) },
        { id: 'restore', label: '恢复原版外壳', hint: '↺', danger: true, run: () => {
          try { localStorage.removeItem(FLAG) } catch { /* 忽略 */ }
          setPref(PREFS.shell, '0')
          setPref(PREFS.sidebar, '0')
          fetch(`/${PKG}/dev-mode`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ shell: false, replace: false }) })
            .finally(() => window.location.reload())
        } },
      ]

      const sessionOffset = 0
      const workspaceOffset = sessionHits.length
      const commandOffset = workspaceOffset + workspaceHits.length
      const navItems = [
        ...sessionHits.map((row) => ({ run: () => call(() => ctx.uiWorkspace && ctx.uiWorkspace.openSession(row.id), '打开会话') })),
        ...workspaceHits.map((row) => ({ run: () => call(() => ctx.uiWorkspace && ctx.uiWorkspace.openWorkspace(row.id), '打开工作区') })),
        ...items.map((item) => ({ run: () => call(item.run, item.label) })),
      ]

      return h('div', { className: 'hdd-shell', 'data-hdd-console': '1', 'data-grid': grid },
        h('div', { className: 'hdd-shell-grid', 'aria-hidden': 'true' }),
        tabsTakeover ? h(ConsoleViewTabs, { ctx }) : null,
        h(ConsoleEye, { center, running: !!(active && active.running) }),
        h(BangbooRunner),
        menu
          ? h('div', { className: 'hdd-shell-menu', style: { left: Math.max(12, Math.min((center ? center.left : 280) + 20, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 298)) + 'px', top: '58px' } },
            h('div', { className: 'hdd-shell-menuhead' }, h('b', null, 'H.D.D. CONSOLE'), h('span', null, title)),
            h('input', {
              className: 'hdd-shell-search',
              value: query,
              placeholder: '搜索会话 / 工作区 / 命令',
              autoFocus: true,
              onChange: (event) => setQuery(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Escape') { setMenu(false); return }
                if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((v) => (v + 1) % Math.max(1, navItems.length)); return }
                if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((v) => (v - 1 + navItems.length) % Math.max(1, navItems.length)); return }
                if (event.key === 'Enter') { event.preventDefault(); const item = navItems[activeIndex]; if (item) item.run() }
              },
            }),
            sessionHits.length
              ? h('div', { className: 'hdd-shell-group' }, h('i', null, '会话'),
                sessionHits.map((row, index) => h('button', {
                  key: 's-' + row.id,
                  type: 'button',
                  className: 'hdd-shell-item' + (activeIndex === sessionOffset + index ? ' is-active' : ''),
                  onMouseEnter: () => setActiveIndex(sessionOffset + index),
                  onClick: () => call(() => ctx.uiWorkspace && ctx.uiWorkspace.openSession(row.id), '打开会话'),
                }, h('span', null, row.title), h('i', null, row.running ? '● 运行中' : '打开'))))
              : null,
            workspaceHits.length
              ? h('div', { className: 'hdd-shell-group' }, h('i', null, '工作区'),
                workspaceHits.map((row, index) => h('button', {
                  key: 'w-' + row.id,
                  type: 'button',
                  className: 'hdd-shell-item' + (activeIndex === workspaceOffset + index ? ' is-active' : ''),
                  onMouseEnter: () => setActiveIndex(workspaceOffset + index),
                  onClick: () => call(() => ctx.uiWorkspace && ctx.uiWorkspace.openWorkspace(row.id), '打开工作区'),
                }, h('span', null, row.title), h('i', null, '进入'))))
              : null,
            remote.status === 'off'
              ? h('div', { className: 'hdd-shell-note' }, '远程搜索未启用（本部署关闭了 session search），以下为本地标题过滤。')
              : null,
            h('div', { className: 'hdd-shell-group' }, h('i', null, '命令'),
              items.map((item, index) => h('button', {
                key: item.id,
                type: 'button',
                className: 'hdd-shell-item' + (item.danger ? ' danger' : '') + (activeIndex === commandOffset + index ? ' is-active' : ''),
                onMouseEnter: () => setActiveIndex(commandOffset + index),
                onClick: () => call(item.run, item.label),
              }, h('span', null, item.label), h('i', null, item.hint)))))
          : null,
        settingsOpen
          ? h(ConsoleSettingsDialog, {
            onClose: () => {
              setSettingsOpen(false)
              try { fetch(`/${PKG}/dev-mode`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ settings: null }) }) } catch { /* 忽略 */ }
            },
          })
          : null,
        toast ? h('div', { className: 'hdd-shell-toast', style: { left: ((center ? center.left : 280) + 20) + 'px', top: '62px' } }, toast) : null,
      )
    }

    function mountSlot(ctx, key, spec, render) {
      const register = () => ctx.slots.register({ name: key, ...spec }, (props) => {
        try {
          return render(props)
        } catch (cause) {
          postDiag({ build: BUILD, phase: 'render-error', key, error: String(cause && cause.message ? cause.message : cause) })
          return null
        }
      })
      // 冷启动时目标槽位可能晚于本插件声明：优先通过 ctx.slots.inject 延迟自动挂载，彻底避免冷启动丢徽章/丢印章
      if (ctx && ctx.slots && typeof ctx.slots.inject === 'function') {
        return ctx.slots.inject(key, register)
      }
      return register()
    }

    return {
      inject: ['slots', 'theme', 'layout', 'uiWorkspace', 'locale', 'sessions', 'workspaces', 'remote', 'remote.account'],
      apply(ctx) {
        try { window.__hddConsole = { build: BUILD } } catch { /* 忽略 */ }
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.dataset.plugin = PKG
          tag.textContent = STYLE
          document.head.appendChild(tag)
          applyFontConfig(readFontConfig())
          applyKnockKnockPrefs()
          // 分体模式直发桥接：在底部普通输入框打字/贴图按 Enter 或点击发送时，120ms 后自动点击上方敲敲卡的「跳过」，免去手动先点跳过。
          const autoSkipQuestion = () => {
            try {
              if (document.documentElement.dataset.hddKkLayout !== 'above') return
              const card = document.querySelector('[data-question-key]')
              if (!card) return
              const btns = Array.from(card.querySelectorAll('[class*="_footerActions"] button'))
              const skipBtn = btns.find((b) => !b.disabled && /^(跳过|skip)$/i.test(String(b.textContent || '').trim()))
                || card.querySelector('[class*="_headerActions"] button[aria-label*="关闭"], [class*="_headerActions"] button[aria-label*="取消"], [class*="_headerActions"] button[aria-label*="Close"], [class*="_headerActions"] button[aria-label*="Cancel"]')
              if (skipBtn && !skipBtn.disabled) skipBtn.click()
            } catch { /* 忽略 */ }
          }
          const hasDraftOrMedia = (fallback) => {
            if (!fallback) return false
            if (fallback.querySelector('img, [data-attachment], [class*="attachment"], [class*="chip"]')) return true
            const ed = fallback.querySelector('textarea, [contenteditable="true"]')
            if (!ed) return false
            const txt = 'value' in ed ? ed.value : ed.textContent
            return String(txt || '').trim().length > 0
          }
          const onKeyDown = (event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
            const target = event.target
            if (!target || !target.closest) return
            const fallback = target.closest('[data-chain-overlay-fallback="conversation.composer"]')
            if (!fallback || !document.querySelector('[data-question-key]')) return
            if (!hasDraftOrMedia(fallback)) return
            window.setTimeout(autoSkipQuestion, 140)
          }
          const onClick = (event) => {
            const target = event.target
            if (!target || !target.closest) return
            const fallback = target.closest('[data-chain-overlay-fallback="conversation.composer"]')
            if (!fallback || !document.querySelector('[data-question-key]')) return
            const btn = target.closest('button')
            if (!btn || btn.disabled) return
            const cls = String(btn.className || '')
            if (!/primary|send|submit/i.test(cls) && btn.type !== 'submit') return
            if (!hasDraftOrMedia(fallback)) return
            window.setTimeout(autoSkipQuestion, 140)
          }
          document.addEventListener('keydown', onKeyDown, true)
          document.addEventListener('click', onClick, true)
          return () => {
            document.removeEventListener('keydown', onKeyDown, true)
            document.removeEventListener('click', onClick, true)
            tag.remove()
          }
        })

        let panelsStore = null
        try {
          const readPanels = () => ctx.slots.entriesOfSlot('sidebar.panellist').map(({ options, component }) => {
            const raw = options && options.label
            const label = typeof raw === 'function' ? raw() : (raw && typeof raw === 'object' && raw.label) || raw || options.id
            return { id: options.id, label: String(label), order: Number(options.order) || 0, component: typeof component === 'function' ? component : null }
          }).sort((a, b) => a.order - b.order)
          let value = readPanels()
          const listeners = new Set()
          ctx.slots.subscribe('sidebar.panellist', () => {
            value = readPanels()
            for (const fn of listeners) fn()
          })
          panelsStore = { getSnapshot: () => value, subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn) } }
        } catch { /* 忽略 */ }

        let shellDispose = null
        let leadingDispose = null
        let tailDispose = null
        let heroDispose = null
        const applyShell = (on) => {
          if (on && !shellDispose) {
            try {
              try { document.documentElement.dataset.hddConsole = '1' } catch { /* 忽略 */ }
              shellDispose = mountSlot(ctx, 'shell.overlay', { id: 'hdd-console-shell', order: 30 }, (props) => h(ConsoleShell, { ctx, ...props }))
              leadingDispose = mountSlot(ctx, 'conversation.header.leading', { id: 'hdd-console-leading', order: 30, priority: -20 }, (props) => h(ConsoleLeading, { ctx, ...props }))
              tailDispose = mountSlot(ctx, 'conversation.chat.turnTail', { id: 'hdd-console-turnstamp', order: 40 }, (props) => h(ConsoleTurnTail, props))
              heroDispose = mountSlot(ctx, 'conversation.hero.frame', { id: 'hdd-console-heroframe', priority: -2 }, (props) => h(ConsoleHeroArt, props))
              setPref(PREFS.shell, '1')
              postDiag({ build: BUILD, phase: 'shell-on' })
            } catch (cause) {
              postDiag({ build: BUILD, phase: 'shell-fail', error: String(cause && cause.message ? cause.message : cause) })
            }
            return
          }
          if (!on && shellDispose) {
            try { shellDispose() } catch { /* 忽略 */ }
            try { leadingDispose && leadingDispose() } catch { /* 忽略 */ }
            try { tailDispose && tailDispose() } catch { /* 忽略 */ }
            try { heroDispose && heroDispose() } catch { /* 忽略 */ }
            shellDispose = null
            leadingDispose = null
            tailDispose = null
            heroDispose = null
            try { delete document.documentElement.dataset.hddConsole } catch { /* 忽略 */ }
            postDiag({ build: BUILD, phase: 'shell-off' })
          }
        }

        let sidebarDispose = null
        let restoreSidebarTimer = 0
        const applyReplacement = (on) => {
          if (on && !sidebarDispose) {
            try {
              sidebarDispose = mountSlot(ctx, 'sidebar', { id: 'hdd-console', order: -20, priority: -20 }, (props) => h(ConsoleSidebar, { ctx, ...props, panelsStore }))
              // 一旦启用就记住，避免 Host 重启 / dev 归零后侧栏悄悄退回宿主
              setPref(PREFS.sidebar, '1')
              postDiag({ build: BUILD, phase: 'replace-on' })
            } catch (cause) {
              postDiag({ build: BUILD, phase: 'replace-fail', error: String(cause && cause.message ? cause.message : cause) })
            }
            return
          }
          if (!on && sidebarDispose) {
            try { sidebarDispose() } catch { /* 忽略 */ }
            sidebarDispose = null
            postDiag({ build: BUILD, phase: 'replace-off' })
          }
        }
        // 无缝借道打开宿主原生设置弹窗：先用 1:1 视觉盖板锁住左侧 H.D.D. 侧栏（z-index: 49，低于原生弹窗的 1000），
        // 再后台静默唤醒原生设置窗；关闭弹窗并恢复真实 H.D.D. 侧栏后撤掉盖板——全程零闪烁、绝不闪回原版侧栏。
        ctx.effect(() => {
          let veilEl = null
          const removeVeil = () => {
            if (!veilEl) return
            try { veilEl.remove() } catch { /* 忽略 */ }
            veilEl = null
          }
          const mountVeil = () => {
            removeVeil()
            try {
              const live = document.querySelector('.hdd-console-root')
              if (!live) return
              const rect = live.getBoundingClientRect()
              if (rect.width < 20 || rect.height < 40) return
              const wrap = document.createElement('div')
              wrap.id = 'hdd-sidebar-veil'
              wrap.setAttribute('aria-hidden', 'true')
              wrap.style.cssText = `position:fixed;left:${Math.round(rect.left)}px;top:${Math.round(rect.top)}px;width:${Math.round(rect.width)}px;height:${Math.round(rect.height)}px;z-index:49;pointer-events:none;overflow:hidden;background:#0d0e11;`
              const clone = live.cloneNode(true)
              clone.style.height = '100%'
              // 同步滚动位置，做到像素级无缝零跳动
              const origScroll = live.querySelector('.hdd-console-scroll')
              const cloneScroll = clone.querySelector('.hdd-console-scroll')
              wrap.appendChild(clone)
              document.body.appendChild(wrap)
              if (origScroll && cloneScroll) cloneScroll.scrollTop = origScroll.scrollTop
              veilEl = wrap
            } catch { /* 忽略 */ }
          }
          const onNativeSettings = (event) => {
            const targetSection = event && event.detail && event.detail.sectionLabel ? String(event.detail.sectionLabel) : ''
            const wasReplaced = !!sidebarDispose
            if (wasReplaced) {
              mountVeil()
              applyReplacement(false)
            }
            const focusTargetSection = () => {
              if (!targetSection) return
              let tries = 0
              const pick = () => {
                tries += 1
                const modal = document.querySelector('[data-shortcut-modal="settings"]')
                if (modal) {
                  const navBtns = Array.from(modal.querySelectorAll('nav button, aside button, [role="tab"], button'))
                  const hit = navBtns.find((b) => String(b.textContent || '').trim() === targetSection)
                  if (hit) { hit.click(); return }
                }
                if (tries < 15) window.setTimeout(pick, 40)
              }
              window.setTimeout(pick, 30)
            }
            let attempts = 0
            const tryOpen = () => {
              attempts += 1
              const trigger = document.querySelector('[class*="_settingsArea"] button[class*="_trigger"], [class*="_settingsArea"] button')
              if (trigger && typeof trigger.click === 'function') {
                trigger.click()
                focusTargetSection()
                if (!wasReplaced) return
                // 轮询直到宿主设置弹窗关闭，立即恢复真实 H.D.D. 侧栏并下一帧撤除盖板
                if (restoreSidebarTimer) window.clearInterval(restoreSidebarTimer)
                let seenModal = false
                let ticks = 0
                restoreSidebarTimer = window.setInterval(() => {
                  ticks += 1
                  const modal = document.querySelector('[data-shortcut-modal="settings"]')
                  if (modal) { seenModal = true; return }
                  if (seenModal || ticks > 20) {
                    window.clearInterval(restoreSidebarTimer)
                    restoreSidebarTimer = 0
                    if (pref(PREFS.sidebar, '1') === '1') applyReplacement(true)
                    window.requestAnimationFrame(() => window.requestAnimationFrame(removeVeil))
                  }
                }, 140)
                return
              }
              if (attempts < 12) window.setTimeout(tryOpen, 40)
              else {
                if (wasReplaced && pref(PREFS.sidebar, '1') === '1') applyReplacement(true)
                removeVeil()
              }
            }
            window.setTimeout(tryOpen, 20)
          }
          window.addEventListener('hdd-console:open-native-settings', onNativeSettings)
          return () => {
            window.removeEventListener('hdd-console:open-native-settings', onNativeSettings)
            if (restoreSidebarTimer) { window.clearInterval(restoreSidebarTimer); restoreSidebarTimer = 0 }
            removeVeil()
          }
        })

        const applyHostPreferences = (patch) => {
          writeFlag(false)
          for (const [key, value] of Object.entries(patch)) setPref(key, value)
          if (Object.prototype.hasOwnProperty.call(patch, PREFS.shell)) applyShell(patch[PREFS.shell] === '1')
          if (Object.prototype.hasOwnProperty.call(patch, PREFS.sidebar)) applyReplacement(patch[PREFS.sidebar] === '1')
          // 防止旧的 dev 外壳开关在下一轮轮询中覆盖用户的明确选择。
          try {
            fetch(`/${PKG}/dev-mode`, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ replace: false, shell: false }),
            }).catch(() => {})
          } catch { /* 忽略 */ }
        }
        // 独立于 Shell / sidebar 的可见回程，始终保留在宿主设置中。
        mountSlot(ctx, 'settings.section', { id: 'hdd-console-settings', label: 'H.D.D. Console', order: 30 }, () => (
          h(ConsoleSettingsSection, { onPreferences: applyHostPreferences })
        ))

        // 同一个 BUILD 最多自动刷新一次：刷新后拿到的仍是旧包时（路径改动后未重启）不能无限刷新。
        // MAX_SAFE_INTEGER 是 Host 的一次性强制刷新命令，由 Host 消费，不受此限制。
        const shouldReloadFor = (build) => {
          if (!(build > BUILD)) return false
          if (build === Number.MAX_SAFE_INTEGER) return true
          try {
            if (sessionStorage.getItem('hdd.console.reloaded-for') === String(build)) return false
            sessionStorage.setItem('hdd.console.reloaded-for', String(build))
            return true
          } catch {
            return false
          }
        }
        const checkVersion = () => {
          fetch(`/${PKG}/version`, { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => { if (data && shouldReloadFor(Number(data.build))) window.location.reload() })
            .catch(() => {})
        }
        let devBusy = false
        const devApply = () => {
          checkVersion()
          if (devBusy) return
          devBusy = true
          fetch(`/${PKG}/dev-mode`, { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : { replace: false, shell: false }))
            .then((data) => {
              if (data.replace) applyReplacement(true)
              if (data.shell) applyShell(true)
              const consumed = {}
              if (data.reload === true) {
                // 先让 Host 确认消费，再刷新，避免 reload=true 在新文档里形成死循环。
                return fetch(`/${PKG}/dev-mode`, {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ reload: null }),
                }).then((response) => {
                  if (!response.ok) throw new Error(`reload command HTTP ${response.status}`)
                  window.location.reload()
                })
              }
              if (typeof data.palette === 'boolean') {
                window.dispatchEvent(new CustomEvent('hdd-console:dev-palette', { detail: data.palette }))
                consumed.palette = null
              }
              if (typeof data.search === 'string') {
                window.dispatchEvent(new CustomEvent('hdd-console:dev-search', { detail: data.search }))
                consumed.search = null
              }
              if (typeof data.settings === 'boolean') {
                window.dispatchEvent(new CustomEvent('hdd-console:dev-settings', { detail: data.settings }))
                consumed.settings = null
              }
              if (!Object.keys(consumed).length) return null
              // 命令应用后立即消费；后续轮询不能再覆盖用户的本地菜单状态。
              return fetch(`/${PKG}/dev-mode`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(consumed),
              }).catch(() => {})
            })
            .catch(() => {})
            .finally(() => { devBusy = false })
        }

        if (pref(PREFS.shell, '1') === '1') applyShell(true)
        if (pref(PREFS.sidebar, '1') === '1') applyReplacement(true)
        if (readFlag()) {
          applyReplacement(true)
          applyShell(true)
        }
        // 整包统一挂载原 dsh-fairy-hdd 子插件（小票机、敲敲 IM 聊天气泡与附件、Fairy III 头像、雷霆怪话池、原生伊埃斯）；随本插件同步启停。
        if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.head && typeof ctx.plugin === 'function') {
          ctx.effect(() => {
            let disposed = false
            let skinFork = null
            const mountSkin = () => {
              if (disposed || skinFork) return
              try {
                const factory = window.__HDD_SKIN_FACTORY__
                if (typeof factory !== 'function') return
                const pluginDef = factory(require)
                if (pluginDef) skinFork = ctx.plugin(pluginDef)
              } catch { /* 忽略 */ }
            }
            // DSH 只看 client.js 的 mtime/ctime/size：内容没变、元数据被碰一下（同步盘、chmod）也会热重载本插件。
            // 所以卸载时保留同 BUILD 的工厂，重载时同步挂回；重新异步下载会让皮肤样式消失约 0.1 秒（闪屏）。
            // 改了 skin/client.js 要同时提升 BUILD，或手动刷新页面。
            if (typeof window.__HDD_SKIN_FACTORY__ === 'function' && window.__HDD_SKIN_BUILD__ === BUILD) {
              mountSkin()
              return () => {
                disposed = true
                try { if (skinFork && typeof skinFork.dispose === 'function') skinFork.dispose() } catch { /* 忽略 */ }
              }
            }
            try { delete window.__HDD_SKIN_FACTORY__; delete window.__HDD_SKIN_BUILD__ } catch { /* 忽略 */ }
            const script = document.createElement('script')
            script.src = `/${PKG}/skin-client.js?b=${BUILD}&t=${Date.now()}`
            script.async = true
            script.onload = () => {
              window.__HDD_SKIN_BUILD__ = BUILD
              mountSkin()
            }
            document.head.appendChild(script)
            return () => {
              disposed = true
              try { script.remove() } catch { /* 忽略 */ }
              try { if (skinFork && typeof skinFork.dispose === 'function') skinFork.dispose() } catch { /* 忽略 */ }
            }
          })
        }
        devApply()
        const timer = window.setInterval(devApply, 2000)
        ctx.effect(() => () => window.clearInterval(timer))
      },
    }
  },
})
