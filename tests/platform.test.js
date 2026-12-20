import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const client = read('../client.js')
const host = read('../skin/index.js')
const swift = read('../skin/desktop/eous-native.swift')
const windows = read('../skin/desktop/win/Program.cs')
const renderer = read('../skin/desktop/eous-renderer.js')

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

test('Windows 原生拖拽使用同步像素区域，并具备原生移动与释放兜底', () => {
  assert.doesNotMatch(windows, /WS_EX_TRANSPARENT/)
  assert.match(windows, /case "hitMask": UpdateHitMask\(value\); break;/)
  assert.match(windows, /CreateRectRgn\(start, y, x, y \+ 1\)/)
  assert.match(windows, /SetWindowRgn\(_hwnd, IntPtr.Zero, true\)/)
  assert.match(renderer, /EousDesktop\.hitMask\(\{ width: width, height: height, data: btoa\(binary\) \}\)/)
  assert.match(windows, /GetAsyncKeyState\(VK_LBUTTON\)[^)]*\) != 0\) MoveDrag\(\)/)
  assert.match(windows, /else EndDrag\(\)/)
  assert.match(windows, /private static extern short GetAsyncKeyState/)
  assert.match(windows, /if \(_dragging\)[\s\S]*?SetWindowRgn\(_hwnd, IntPtr.Zero, true\)/)
  assert.match(windows, /if \(row == IntPtr.Zero\)[\s\S]*?full-window fallback/)
  assert.match(windows, /if \(combined == 0\)[\s\S]*?full-window fallback/)
  assert.match(windows, /MaxHitMaskPixels = 4000000/)
  assert.doesNotMatch(windows, /width > 512|height > 512/)
  for (const scale of [1, 1.5, 2, 3, 4]) {
    const width = Math.round(132 * scale)
    const height = Math.round(172 * scale)
    assert.ok(width * height <= 4000000, `${scale * 100}% DPI 的掩码必须被接受`)
  }
})

test('原生伊埃斯右键暂停走 pointerup，contextmenu 只负责阻止系统菜单', () => {
  assert.match(renderer, /addEventListener\('pointerup', function \(event\) \{\s*if \(event\.button !== 2 \|\| !insidePainted\(event\)\) return[\s\S]*?EousDesktop\.roamToggle\(\)/)
  const contextMenu = renderer.match(/addEventListener\('contextmenu'[\s\S]*?\}, true\)/)
  assert.ok(contextMenu)
  assert.doesNotMatch(contextMenu[0], /roamToggle/)
  assert.match(windows, /case "roamToggle": ToggleRoam\(\); break;/)
  assert.match(windows, /_roamEnabled = !_roamEnabled/)
})

test('原生释放会单向同步 renderer，避免页面永久停留拖拽态或回发循环', () => {
  assert.match(windows, /Send\("drag-ended", true\)/)
  assert.match(windows, /onNativeDragEnd: fn => subscribe\('drag-ended', fn\)/)
  assert.match(renderer, /if \(typeof EousDesktop\.onNativeDragEnd === 'function'\)/)
  assert.match(renderer, /onNativeDragEnd\(function \(\) \{\s*[\s\S]*?clearLocalDrag\(false\)/)
  assert.match(renderer, /function clearLocalDrag\(notifyNative\)[\s\S]*?if \(notifyNative\) EousDesktop\.dragEnd\(\)/)
})
