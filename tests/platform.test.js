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

test('原生构建不依赖隔离模块运行时的 Promise catch/finally 链', () => {
  // 2026-12-22：DSH 模块沙箱里 async IIFE 的返回值可能是没有 catch 的 thenable，
  // (async () => {}).catch(...) 会在构建刚开始时就抛 TypeError。
  const mac = host.match(/DESKTOP_PET\.buildPromise = \(async \(\) => \{[\s\S]*?\n  \}\)\(\)/)
  assert.ok(mac, 'macOS 构建应保留 async IIFE 主体')
  assert.match(mac[0], /try \{[\s\S]*\} catch \(error\) \{[\s\S]*\} finally \{/)
  assert.doesNotMatch(mac[0], /\}\)\.catch|\}\)\.finally/)
  assert.match(host, /buildPromise\.then\(clearBuild, clearBuild\)/)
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

test('Windows 原生输入使用 alpha 命中掩码且不重设窗口区域，避免动画闪烁', () => {
  assert.doesNotMatch(windows, /WS_EX_TRANSPARENT|SetWindowRgn|CreateRectRgn|CombineRgn|ApplyHitRegion/)
  assert.match(windows, /case "hitMask": UpdateHitMask\(value\); break;/)
  assert.match(windows, /_hitMask = mask;/)
  assert.match(windows, /InstallHitTestSubclass\(\);/)
  assert.match(renderer, /EousDesktop\.hitMask\(\{ width: width, height: height, data: btoa\(binary\) \}\)/)
  assert.match(windows, /GetAsyncKeyState\(VK_LBUTTON\)[^)]*\) != 0\) MoveDrag\(\)/)
  assert.match(windows, /else EndDrag\(\)/)
  assert.match(windows, /private static extern short GetAsyncKeyState/)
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

test('Windows 原生像素输入可独立完成拖拽和右键暂停，不依赖 WebView2 回调', () => {
  assert.match(windows, /VK_RBUTTON = 0x02/)
  assert.match(windows, /HitMaskContains\(POINT pt, RECT rect\)/)
  assert.match(windows, /PollNativeMouseButtons\(pt, rect\)/)
  assert.match(windows, /!_dragging && leftDown && !_leftButtonDown && hit/)
  assert.match(windows, /if \(_rightPressHit && hit && !_dragging\) ToggleRoam\(\)/)
  assert.match(windows, /onNativeDragStart: fn => subscribe\('drag-started', fn\)/)
  assert.match(renderer, /onNativeDragStart\(function \(\) \{\s*[\s\S]*?pet\.setState\('dragging'\)/)
  assert.match(windows, /if \(_dragging\) return;\s*if \(!GetCursorPos/)
  assert.match(windows, /if \(!_dragging\) return;\s*_dragging = false/)
})

test('Windows 拖拽由钩子独占且不冻结光标，单一右键动作直接切换', () => {
  assert.doesNotMatch(windows, /SetCapture\(|ReleaseOwnCapture/)
  assert.doesNotMatch(windows, /OpenNativeMenu|DSH_FAIRY_HDD_OPEN_MENU|_nativeMenu/)
  assert.match(renderer, /event\.button !== 0 \|\| !insidePainted\(event\)\) return\s*event\.preventDefault\(\)/)
})

test('Windows 用 WM_NCHITTEST 同步隔离角色与底层内容，并在退出时移除子类', () => {
  assert.match(windows, /WM_NCHITTEST = 0x0084/)
  assert.match(windows, /SetWindowSubclass\(hwnd, _subclassCallback/)
  assert.match(windows, /HitMaskContains\(pt, rect\) \? HTCLIENT : HTTRANSPARENT/)
  assert.match(windows, /if \(_dragging\) return new IntPtr\(HTCLIENT\)/)
  assert.match(windows, /DefSubclassProc\(hwnd, message, wParam, lParam\)/)
  assert.match(windows, /RemoveWindowSubclass\(hwnd, _subclassCallback/)
})

test('Windows 低级鼠标钩子在派发前吞掉命中角色的点击与拖拽', () => {
  assert.match(windows, /WH_MOUSE_LL = 14/)
  assert.match(windows, /SetWindowsHookEx\(WH_MOUSE_LL, _mouseHookCallback, GetModuleHandle\(null\), 0\)/)
  assert.match(windows, /private IntPtr MouseHookProc\(int code, IntPtr wParam, IntPtr lParam\)/)
  assert.match(windows, /if \(message == WM_LBUTTONDOWN && hit\)[\s\S]*?BeginDrag\(\);[\s\S]*?return new IntPtr\(1\)/)
  assert.match(windows, /if \(message == WM_RBUTTONDOWN && hit\)[\s\S]*?_rightPressHit = true;[\s\S]*?return new IntPtr\(1\)/)
  assert.match(windows, /if \(message == WM_LBUTTONUP\)[\s\S]*?EndDrag\(\);[\s\S]*?return new IntPtr\(1\)/)
  assert.match(windows, /return CallNextHookEx\(_mouseHook, code, wParam, lParam\)/)
  assert.match(windows, /RemoveMouseHook\(\)/)
  assert.match(windows, /if \(_mouseHook != IntPtr\.Zero\) return;\s*\/\/|private void PollNativeMouseButtons[\s\S]*?if \(_mouseHook != IntPtr\.Zero\) return;/)
  assert.match(windows, /if \(_mouseHook == IntPtr\.Zero\)\s*\{\s*if \(\(GetAsyncKeyState\(VK_LBUTTON\) & 0x8000\) != 0\) MoveDrag\(\);\s*else EndDrag\(\);/)
  const moveBranch = windows.match(/if \(message == WM_MOUSEMOVE\)\s*\{([\s\S]*?)\n\s*\}/)
  assert.ok(moveBranch)
  assert.match(moveBranch[1], /MoveDrag\(\)/)
  assert.doesNotMatch(moveBranch[1], /return new IntPtr\(1\)/, '不能吞掉 WM_MOUSEMOVE，否则光标冻结')
})

test('Windows 前台全屏时隐藏并冻结伊埃斯，退出全屏后原地无激活恢复', () => {
  assert.match(windows, /GetForegroundWindow\(\)/)
  assert.match(windows, /if \(!IsWindowVisible\(fg\) \|\| IsIconic\(fg\) \|\| IsZoomed\(fg\)\) return false;/)
  assert.match(windows, /windowRect\.Left <= screen\.Left \+ tolerance[\s\S]*?windowRect\.Bottom >= screen\.Bottom - tolerance/)
  assert.match(windows, /if \(_suspendedByFullscreen\) return CallNextHookEx/)
  assert.match(windows, /_suspendedByFullscreen \|\| !_roamEnabled \|\| _reduceMotion/)
  assert.match(windows, /ShowWindow\(_hwnd, SW_HIDE\)/)
  assert.match(windows, /ShowWindow\(_hwnd, SW_SHOWNOACTIVATE\)/)
  assert.match(windows, /private void SuspendForFullscreen\(\)[\s\S]*?if \(_dragging\) EndDrag\(\);[\s\S]*?SetWalk\(0\);/)
  const resume = windows.match(/private void ResumeFromFullscreen\(\)\s*\{([\s\S]*?)\n\s*\}/)
  assert.ok(resume)
  assert.match(resume[1], /ShowWindow\(_hwnd, SW_SHOWNOACTIVATE\)/)
  assert.doesNotMatch(resume[1], /PlaceAtCorner|SetWindowPos/, '恢复必须保留隐藏前的位置')
})
