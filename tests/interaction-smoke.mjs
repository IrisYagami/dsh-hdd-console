import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const storage = new Map([
  ['hdd.console.shell', '0'],
  ['hdd.console.sidebar', '0'],
])
const registered = []
const intervals = []
const reactEffects = []
const stateCalls = []
const dispatched = []
const posts = []
const diags = []
let menuNode = null
const windowListeners = new Map()
const documentListeners = new Map()
const devMode = { replace: false, shell: false, palette: null, search: null, settings: null, reload: null }
let stateIndex = 0
let reloads = 0

const listen = (map, type, fn, options) => {
  if (!map.has(type)) map.set(type, [])
  map.get(type).push({ fn, options })
}
const unlisten = (map, type, fn, options) => {
  const rows = map.get(type) || []
  map.set(type, rows.filter((row) => row.fn !== fn))
}
const listener = (map, type) => (map.get(type) || []).map((row) => row.fn)

const documentStub = {
  documentElement: { dataset: {} },
  createElement: () => ({ dataset: {}, style: {}, remove() {}, appendChild() {} }),
  head: { appendChild() {} },
  querySelector: (selector) => (selector === '.hdd-shell-menu' ? menuNode : null),
  addEventListener: (type, fn, options) => listen(documentListeners, type, fn, options),
  removeEventListener: (type, fn, options) => unlisten(documentListeners, type, fn, options),
}
const windowStub = {
  innerWidth: 1200,
  innerHeight: 800,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener: (type, fn, options) => listen(windowListeners, type, fn, options),
  removeEventListener: (type, fn, options) => unlisten(windowListeners, type, fn, options),
  dispatchEvent: (event) => {
    dispatched.push(event)
    for (const fn of listener(windowListeners, event.type)) fn(event)
    return true
  },
  setTimeout: (fn) => { fn(); return 1 },
  clearTimeout() {},
  setInterval: (fn) => { intervals.push(fn); return intervals.length },
  clearInterval() {},
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  },
  sessionStorage: { getItem: () => null, setItem() {} },
  location: { reload: () => { reloads += 1 } },
  navigator: { language: 'zh-CN' },
  document: documentStub,
}

const runEffect = (fn) => {
  const cleanup = fn()
  if (typeof cleanup === 'function') reactEffects.push(cleanup)
}
const React = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
  Fragment: 'Fragment',
  memo: (fn) => fn,
  useCallback: (fn) => fn,
  useEffect: runEffect,
  useLayoutEffect: runEffect,
  useMemo: (fn) => fn(),
  useRef: (value) => ({ current: value }),
  useState: (initial) => {
    const index = stateIndex++
    const value = typeof initial === 'function' ? initial() : initial
    return [value, (update) => stateCalls.push({ index, initial: value, update })]
  },
}

globalThis.window = windowStub
globalThis.document = documentStub
globalThis.localStorage = windowStub.localStorage
globalThis.requestAnimationFrame = (fn) => fn(0)
globalThis.cancelAnimationFrame = () => {}
globalThis.getComputedStyle = () => ({ zIndex: '65', pointerEvents: 'auto' })
globalThis.CustomEvent = class CustomEvent {
  constructor(type, options = {}) { this.type = type; this.detail = options.detail }
}
globalThis.fetch = async (url, options = {}) => {
  const method = options.method || 'GET'
  if (String(url).includes('diag') && method === 'POST') diags.push(JSON.parse(options.body || '{}'))
  if (String(url).includes('dev-mode')) {
    if (method === 'POST') {
      const body = JSON.parse(options.body || '{}')
      posts.push(body)
      for (const key of ['replace', 'shell', 'workspaceMenu']) {
        if (Object.prototype.hasOwnProperty.call(body, key)) devMode[key] = !!body[key]
      }
      for (const key of ['palette', 'settings']) {
        if (Object.prototype.hasOwnProperty.call(body, key)) devMode[key] = typeof body[key] === 'boolean' ? body[key] : null
      }
      if (Object.prototype.hasOwnProperty.call(body, 'search')) devMode.search = typeof body.search === 'string' ? body.search : null
      if (Object.prototype.hasOwnProperty.call(body, 'reload')) devMode.reload = body.reload === true ? true : null
    }
    return { ok: true, json: async () => ({ ...devMode }) }
  }
  if (String(url).includes('version')) return { ok: true, json: async () => ({ build: 0 }) }
  return { ok: true, json: async () => ({}) }
}

let factoryResult = null
windowStub.__ModuleLoader__ = {
  load: (definition) => {
    factoryResult = definition.factory((name) => {
      if (name === 'react') return React
      throw new Error('unexpected require: ' + name)
    })
  },
}
new Function(src)()

const ctx = {
  effect: (fn) => { const off = fn(); return () => off && off() },
  slots: {
    register: (spec, component) => {
      const entry = { name: spec.name, spec, component, active: true }
      registered.push(entry)
      return () => { entry.active = false }
    },
    entriesOfSlot: () => [],
    subscribe: () => () => {},
  },
  locale: { getSnapshot: () => ({ active: 'zh-CN' }), register() {} },
  layout: { selectPanel() {}, toggleSidebar() {} },
  uiWorkspace: { startSession() {}, openSession() {}, openWorkspace() {} },
}
factoryResult.apply(ctx)
const flush = async () => {
  for (let index = 0; index < 6; index += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}
await flush()

const active = (name) => registered.filter((entry) => entry.active && (!name || entry.name === name))
const onlyActiveNames = () => [...new Set(active().map((entry) => entry.name))]
assert.deepEqual(onlyActiveNames(), ['settings.section'], 'shell/sidebar 关闭时仍必须保留独立宿主设置入口')

const walk = (node, out = []) => {
  if (node == null || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') { out.push(node); return out }
  if (Array.isArray(node)) { for (const child of node) walk(child, out); return out }
  out.push(node)
  for (const child of node.children || []) walk(child, out)
  if (node.props && node.props.children) walk(node.props.children, out)
  return out
}
const textOf = (node) => walk(node).filter((item) => typeof item === 'string' || typeof item === 'number').join('')
const findButton = (tree, text) => walk(tree).find((node) => typeof node === 'object' && node.type === 'button' && textOf(node).includes(text))

const settingsGuard = active('settings.section')[0].component
assert.equal(typeof settingsGuard, 'function', 'settings.section 必须注册一个组件')
const settingsVnode = settingsGuard({})
assert.ok(settingsVnode && settingsVnode.type, 'settings.section 组件必须返回有效 vnode')
// 验证 onPreferences 回调能正确挂载/卸载 Shell 和侧栏
const reopenPrefs = { 'hdd.console.shell': '1', 'hdd.console.sidebar': '1' }
settingsVnode.props.onPreferences(reopenPrefs)
assert.ok(active('shell.overlay').length === 1 && active('sidebar').length === 1, '恢复入口没有重新挂载 Shell 和侧栏')
assert.equal(storage.get('hdd.console.shell'), '1')
assert.equal(storage.get('hdd.console.sidebar'), '1')

settingsVnode.props.onPreferences({ 'hdd.console.shell': '0', 'hdd.console.sidebar': '0' })
assert.equal(active('shell.overlay').length, 0)
assert.equal(active('sidebar').length, 0)
assert.equal(active('settings.section').length, 1, '关闭外壳后宿主设置入口也消失了')
settingsVnode.props.onPreferences(reopenPrefs)
assert.ok(active('shell.overlay').length === 1 && active('sidebar').length === 1, '第二次恢复失败')

// Shell：菜单外 pointer 关闭，菜单内与触发按钮不关闭。
stateIndex = 0
reactEffects.length = 0
stateCalls.length = 0
const shellGuard = active('shell.overlay')[0].component
const shellVnode = shellGuard({
  useSessions: (selector) => selector({ ids: [], byId: {} }),
  useWorkspaces: (selector) => selector({ items: [] }),
})
menuNode = {
  getBoundingClientRect: () => ({ x: 320, y: 58, width: 286, height: 420, top: 58, right: 606, bottom: 478, left: 320 }),
}
const shellTree = shellVnode.type({ ...shellVnode.props, defaultOpen: true, defaultSettings: true })
const openMenuDiag = diags.filter((report) => report.phase === 'menu').at(-1)
assert.equal(openMenuDiag.open, true)
assert.equal(openMenuDiag.zIndex, '65')
assert.equal(openMenuDiag.pointerEvents, 'auto')
assert.deepEqual(openMenuDiag.rect, { x: 320, y: 58, width: 286, height: 420, top: 58, right: 606, bottom: 478, left: 320 })
const pointers = listener(documentListeners, 'pointerdown')
assert.equal(pointers.length, 1, '菜单打开时应只有一个 outside pointer 监听器')
const onPointer = pointers[0]
stateCalls.length = 0
onPointer({ target: { closest: () => ({}) } })
assert.equal(stateCalls.length, 0, '菜单内 pointer 不应关闭菜单')
onPointer({ target: { closest: () => null } })
assert.ok(stateCalls.some((call) => call.update === false), '菜单外 pointer 没有关闭菜单')

// 普通设置只写外壳 dev 开关，绝不夹带 palette/search/settings。
const dialogVnode = walk(shellTree).find((node) => typeof node === 'object' && typeof node.type === 'function' && node.type.name === 'ConsoleSettingsDialog')
assert.ok(dialogVnode, 'Shell 设置弹层不存在')
const dialogTree = dialogVnode.type(dialogVnode.props)
const firstRow = walk(dialogTree).find((node) => typeof node === 'object' && node.props && node.props.className === 'hdd-console-setrow')
const firstPreferenceButton = walk(firstRow).find((node) => typeof node === 'object' && node.type === 'button')
const postsBeforePreference = posts.length
firstPreferenceButton.props.onClick()
await flush()
assert.ok(posts.length > postsBeforePreference)
const preferencePost = posts.at(-1)
assert.deepEqual(Object.keys(preferencePost).sort(), ['replace', 'shell'])
assert.ok(reloads > 0)
menuNode = null
stateIndex = 0
shellVnode.type({ ...shellVnode.props, defaultOpen: false, defaultSettings: false })
const closedMenuDiag = diags.filter((report) => report.phase === 'menu').at(-1)
assert.equal(closedMenuDiag.open, false)
assert.equal(closedMenuDiag.rect, null)
assert.equal(closedMenuDiag.zIndex, null)
assert.equal(closedMenuDiag.pointerEvents, null)
for (const cleanup of reactEffects.splice(0)) cleanup()
assert.equal(listener(documentListeners, 'pointerdown').length, 0, 'Shell 卸载后 outside pointer 未清理')

// 一次性 dev palette open：应用后消费；第二次轮询不得重复覆盖本地菜单。
devMode.palette = true
devMode.search = 'Fairy'
devMode.settings = true
const dispatchedBefore = dispatched.length
assert.ok(intervals.length > 0)
intervals[0]()
await flush()
const commandEvents = dispatched.slice(dispatchedBefore).map((event) => [event.type, event.detail])
assert.deepEqual(commandEvents, [
  ['hdd-console:dev-palette', true],
  ['hdd-console:dev-search', 'Fairy'],
  ['hdd-console:dev-settings', true],
])
assert.equal(devMode.palette, null)
assert.equal(devMode.search, null)
assert.equal(devMode.settings, null)
const consumedPost = posts.at(-1)
assert.ok(Object.prototype.hasOwnProperty.call(consumedPost, 'palette'))
assert.ok(Object.prototype.hasOwnProperty.call(consumedPost, 'search'))
assert.ok(Object.prototype.hasOwnProperty.call(consumedPost, 'settings'))
const dispatchedAfterConsumption = dispatched.length
intervals[0]()
await flush()
assert.equal(dispatched.length, dispatchedAfterConsumption, '已消费命令在后续轮询中重复执行')

// 一次性整页刷新：Host 先消费，再 reload；后续轮询不得重复刷新。
const reloadsBeforeCommand = reloads
devMode.reload = true
intervals[0]()
await flush()
assert.equal(devMode.reload, null)
assert.equal(reloads, reloadsBeforeCommand + 1)
assert.deepEqual(posts.at(-1), { reload: null })
intervals[0]()
await flush()
assert.equal(reloads, reloadsBeforeCommand + 1, 'reload 命令消费后仍重复刷新')

// 侧栏 resize：effect 重跑/卸载必须移除同一个监听函数。
stateIndex = 0
reactEffects.length = 0
const sidebarGuard = active('sidebar')[0].component
const panelsStore = { getSnapshot: () => [], subscribe: () => () => {} }
const resizeBefore = listener(windowListeners, 'resize')
const sidebarVnode = sidebarGuard({
  collapsed: false,
  width: 300,
  drawer: false,
  panelsStore,
  useWorkspaces: (selector) => selector({ items: [], archivedSessionIds: [] }),
  useSessions: (selector) => selector({ ids: [], byId: {} }),
  useSessionStatus: (selector) => selector({}),
  startSession() {}, selectPanel() {}, toggleSidebar() {},
})
sidebarVnode.type(sidebarVnode.props)
const resizeAdded = listener(windowListeners, 'resize').filter((fn) => !resizeBefore.includes(fn))
assert.equal(resizeAdded.length, 1, '侧栏应注册一个 resize 监听器')
for (const cleanup of reactEffects.splice(0)) cleanup()
assert.ok(resizeAdded.every((fn) => !listener(windowListeners, 'resize').includes(fn)), '侧栏 resize 匿名监听器没有被移除')

console.log('INTERACTION SMOKE OK · host return, one-shot palette/reload, menu diagnostics, outside pointer, resize cleanup')
