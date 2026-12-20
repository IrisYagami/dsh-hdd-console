import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const client = read('../client.js')
const host = read('../skin/index.js')
const swift = read('../skin/desktop/eous-native.swift')
const windows = read('../skin/desktop/win/Program.cs')

test('Windows 侧栏开关使用原生 caption 几何，macOS 保留独立布局', () => {
  assert.match(client, /html\[data-windows-titlebar\] \.hdd-console-collapse\{[^}]*position:fixed/s)
  assert.match(client, /html\[data-windows-titlebar\] \.hdd-console-collapse\{[^}]*left:12px/s)
  assert.match(client, /html\[data-windows-titlebar\] \.hdd-console-collapse\{[^}]*var\(--dsh-windows-titlebar-height\)/s)
  assert.match(client, /html\[data-windows-titlebar\] \.hdd-console-collapse\{[^}]*app-region:no-drag/s)
  assert.match(client, /html\[data-platform='darwin'\] \.hdd-console-collapse\{\s*position:absolute;top:12px;right:12px/)
  assert.match(client, /html\[data-windows-titlebar\] \.hdd-console-railbtn\.is-rail-new\{[^}]*left:48px/s)
  assert.match(client, /--dsh-windows-menu-start:84px/)
})

test('Windows 展开与收起状态共用可识别的侧栏开关', () => {
  const toggles = client.match(/hdd-console-collapse/g) || []
  assert.ok(toggles.length >= 2, '展开态与 rail 态都必须渲染 caption 开关')
  assert.match(client, /className: 'hdd-console-railbtn hdd-console-collapse is-rail-toggle'/)
  assert.match(client, /title: `打开侧栏（\$\{MOD_KEY\}B）`/)
  assert.match(client, /title: `收起侧栏（\$\{MOD_KEY\}B）`/)
})

test('macOS 原生面板允许加入其他应用的全屏 Space', () => {
  assert.match(swift, /collectionBehavior\s*=\s*\[[^\]]*\.canJoinAllSpaces[^\]]*\.fullScreenAuxiliary/s)
  assert.match(swift, /panel\.level\s*=\s*\.statusBar/)
  assert.match(swift, /panel\.hidesOnDeactivate\s*=\s*false/)
})

test('Windows 原生伊埃斯已接入 Host，并保留置顶与不抢焦点契约', () => {
  assert.match(host, /process\.platform === 'win32'\) return windowsNativeExecutable\(\)/)
  assert.match(host, /desktop\/win\/publish/)
  assert.match(host, /'build', DESKTOP_WIN_PROJECT/)
  assert.match(windows, /Topmost\s*=\s*true/)
  assert.match(windows, /AllowsTransparency\s*=\s*true/)
  assert.match(windows, /ShowActivated\s*=\s*false/)
  assert.match(windows, /WS_EX_NOACTIVATE/)
  assert.match(windows, /CoreWebView2/)
  assert.match(windows, /Task\.Run\(ReadStdinAsync\)/, 'stdin 读取必须离开 WPF UI 线程')
  assert.match(windows, /new Uri\(page\)\.AbsoluteUri/)
})
