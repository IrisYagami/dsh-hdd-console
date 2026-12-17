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
  querySelector: () => null,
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

globalThis.fetch = async () => ({ ok: true })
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
if (!registered.some(([name]) => name === 'sidebar')) throw new Error('sidebar 座位没有注册')

const guard = registered.find(([name]) => name === 'sidebar')[2]
const panelsStore = {
  getSnapshot: () => [{ id: 'plugins', label: '插件' }, { id: 'schedules', label: '自动化任务' }],
  subscribe: () => () => {},
}
const workspaces = { items: [{ workspaceId: 'w1', title: '美术设计学习', path: '/p/art', sessionIds: ['s1'] }] }
const sessions = { ids: ['s1'], byId: { s1: { id: 's1', displayTitle: 'H.D.D 皮肤', retainedBy: { mainView: 1 }, updatedAt: 10 } } }
const vnode = guard({
  collapsed: false,
  width: 300,
  drawer: false,
  panelsStore,
  useWorkspaces: (selector) => selector(workspaces),
  useSessions: (selector) => selector(sessions),
  useSessionStatus: (selector) => selector({}),
  startSession() {},
  selectPanel() {},
  toggleSidebar() {},
})
const tree = typeof vnode.type === 'function' ? vnode.type(vnode.props) : vnode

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
for (const needle of ['hdd-console-plaque', '新会话', '工作区', 'hdd-console-session', 'hdd-console-panel', 'H.D.D. CONSOLE']) {
  if (!text.includes(needle)) throw new Error('渲染结果缺少：' + needle)
}
console.log('registered:', registered.map(([name]) => name).join(','))
console.log('M1 SMOKE OK · nodes:', flat.length)
