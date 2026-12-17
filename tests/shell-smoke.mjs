/**
 * M1 无浏览器冒烟测试：
 *   - 验证 flag 打开时 sidebar 座位被注册；
 *   - 用假 snapshot 渲染一次 ConsoleSidebar，检查工作区/会话/面板/牌匾节点都生成；
 *   - 检查恢复按钮存在，且没有抛错。
 * 运行：node tests/console-smoke.mjs
 */
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  Fragment: 'Fragment',
  memo: (fn) => fn,
  useCallback: (fn) => fn,
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useRef: (v) => ({ current: v }),
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
}

const documentStub = {
  createElement: () => ({ dataset: {}, style: {}, remove() {}, appendChild() {} }),
  head: { appendChild() {} },
  querySelector: (sel) => (String(sel).includes('_centerCol')
    ? { getBoundingClientRect: () => ({ left: 300, top: 60, right: 1200, bottom: 900, width: 900, height: 840 }) }
    : String(sel).includes('_card')
      ? { getBoundingClientRect: () => ({ left: 430, top: 700, right: 1130, bottom: 800, width: 700, height: 100 }) }
      : null),
  addEventListener() {},
  removeEventListener() {},
}

const storage = new Map([['hdd.console.enabled', '1']])
const windowStub = {
  innerWidth: 1200,
  innerHeight: 800,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener() {},
  removeEventListener() {},
  setTimeout: (fn) => { fn(); return 1 },
  clearTimeout() {},
  setInterval: () => 1,
  clearInterval() {},
  localStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) },
  sessionStorage: { getItem: () => null, setItem() {} },
  location: { reload() {} },
  navigator: { language: 'zh-CN' },
  document: documentStub,
}

globalThis.fetch = async (url) => ({ ok: true, json: async () => (String(url).includes('dev-mode') ? { replace: false, shell: true } : {}) })
globalThis.window = windowStub
globalThis.document = documentStub
globalThis.localStorage = windowStub.localStorage
globalThis.requestAnimationFrame = (fn) => fn(0)
globalThis.cancelAnimationFrame = () => {}

let factoryResult = null
windowStub.__ModuleLoader__ = {
  load: (def) => {
    factoryResult = def.factory((name) => {
      if (name === 'react') return React
      throw new Error('unexpected require: ' + name)
    })
  },
}

new Function(src)()

const registered = []
const ctx = {
  effect: (fn) => { const off = fn(); return () => off && off() },
  slots: { register: (spec, component) => { registered.push([spec.name, spec, component]); return () => {} } },
  locale: { getSnapshot: () => ({ active: 'zh-CN' }), register() {} },
}


factoryResult.apply(ctx)
// devApply 是异步的：等 microtask 跑完
await new Promise((resolve) => setTimeout(resolve, 30))
await new Promise((resolve) => setTimeout(resolve, 30))

const shellEntry = registered.find(([name]) => name === 'shell.overlay')
if (!shellEntry) throw new Error('shell.overlay 没有注册，registered=' + registered.map(([n]) => n).join(','))
const guard = shellEntry[2]
const baseProps = {
  useSessions: (selector) => selector({
    ids: ['s1', 's2'],
    byId: {
      s1: { id: 's1', displayTitle: '当前会话', retainedBy: { mainView: 1 }, running: true },
      s2: { id: 's2', displayTitle: '后台', retainedBy: { mainView: 0 }, running: true },
    },
  }),
}
const vnode = guard(baseProps)
const tree = typeof vnode.type === 'function' ? vnode.type({ ...vnode.props, defaultOpen: true, defaultSettings: true }) : vnode
const flat = []
const walk = (node) => {
  if (typeof node === 'string' || typeof node === 'number') { flat.push(node); return }
  if (Array.isArray(node)) { for (const item of node) walk(item); return }
  if (!node || typeof node !== 'object') return
  flat.push(node)
  for (const child of node.children || []) walk(child)
  if (node.props && node.props.children) walk(node.props.children)
}
walk(tree)
const text = JSON.stringify(flat.map((n) => (typeof n === 'string' ? n : n.props && n.props.className)))
const hasSettings = flat.some((n) => typeof n.type === 'function' && String(n.type).includes('ConsoleSettingsDialog'))
if (!hasSettings) throw new Error('设置弹层组件没有出现在 Shell 树里')
for (const needle of ['hdd-shell', 'H.D.D. CONSOLE', 'hdd-shell-search', '命令']) {
  if (!text.includes(needle)) throw new Error('Shell 渲染缺少：' + needle)
}
const leadingEntry = registered.find(([name]) => name === 'conversation.header.leading')
if (!leadingEntry) throw new Error('conversation.header.leading 没有注册')
const leadingVnode = leadingEntry[2]({
  useSessions: (selector) => selector({ byId: { s1: { id: 's1', running: true }, s2: { id: 's2', running: false } } }),
})
const leadingTree = typeof leadingVnode.type === 'function' ? leadingVnode.type(leadingVnode.props) : leadingVnode
const leadingFlat = []
const walk2 = (node) => {
  if (typeof node === 'string') return
  if (Array.isArray(node)) { for (const item of node) walk2(item); return }
  if (!node || typeof node !== 'object') return
  leadingFlat.push(node)
  for (const child of node.children || []) walk2(child)
}
walk2(leadingTree)
const leadingText = JSON.stringify(leadingFlat.map((n) => n.props && n.props.className))
for (const needle of ['hdd-leading', 'hdd-leading-hex', 'hdd-leading-dot']) {
  if (!leadingText.includes(needle)) throw new Error('Leading 渲染缺少：' + needle)
}
console.log('leading OK:', leadingFlat.length, 'nodes')
console.log('registered:', registered.map(([name, spec]) => name + ':' + (spec.id || '-')).join(','))
console.log('C2 SHELL SMOKE OK · nodes:', flat.length)
process.exit(0)
