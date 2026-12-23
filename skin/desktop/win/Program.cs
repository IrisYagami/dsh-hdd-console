// H.D.D. System · 伊埃斯原生桌宠（Windows）
//
// macOS 版是 eous-native.swift（Cocoa + WKWebView）。这里用 WPF 透明置顶窗 +
// WebView2 复刻同一份 desktop/eous.html，并注入与 macOS 完全一致的 EousDesktop 桥：
//   JS → C# : ready / rendererError / dragStart / dragMove / dragEnd / roamToggle
//   C# → JS : cursor / walk / state / roam / reducedMotion
// Host 通过 stdin 推送 {state,running}，通过 stdout 读回 {type:"ready"}。
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace EousNative
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            try { Console.OutputEncoding = new UTF8Encoding(false); } catch { /* 无管道时忽略 */ }
            try
            {
                var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
                app.Run(new PetWindow());
            }
            catch (Exception ex)
            {
                try
                {
                    Console.Out.WriteLine(JsonSerializer.Serialize(new { type = "renderer-error", message = ex.ToString() }));
                    Console.Out.Flush();
                }
                catch { }
                Environment.ExitCode = 1;
            }
        }
    }

    internal sealed class PetWindow : Window
    {
        private const int WindowWidthDip = 132;
        private const int WindowHeightDip = 172;

        private const uint WM_NCHITTEST = 0x0084;
        private const int HTCLIENT = 1;
        private const int HTTRANSPARENT = -1;
        private const int WH_MOUSE_LL = 14;
        private const int SW_HIDE = 0;
        private const int SW_SHOWNOACTIVATE = 4;
        private const int WM_MOUSEMOVE = 0x0200;
        private const int WM_LBUTTONDOWN = 0x0201;
        private const int WM_LBUTTONUP = 0x0202;
        private const int WM_RBUTTONDOWN = 0x0204;
        private const int WM_RBUTTONUP = 0x0205;
        private const int GWL_EXSTYLE = -20;
        private const int VK_LBUTTON = 0x01;
        private const int VK_RBUTTON = 0x02;
        private const int MaxHitMaskDimension = 4096;
        private const int MaxHitMaskPixels = 4000000;
        private const long WS_EX_TOOLWINDOW = 0x00000080L;
        private const long WS_EX_NOACTIVATE = 0x08000000L;
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOZORDER = 0x0004;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint MONITOR_DEFAULTTONEAREST = 0x00000002;
        private const uint MONITOR_DEFAULTTOPRIMARY = 0x00000001;

        private readonly WebView2 _web = new WebView2();
        private readonly DispatcherTimer _cursorTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(30) };
        private readonly DispatcherTimer _roamTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(50) };
        private readonly Random _rng = new Random();
        private readonly bool _debug = Environment.GetEnvironmentVariable("DSH_FAIRY_HDD_DEBUG") == "1";

        private IntPtr _hwnd;
        private CoreWebView2 _core;
        private bool _dragging;
        private POINT? _dragOffset;
        private bool _hover;
        private bool _hitTestInFlight;
        private byte[] _hitMask;
        private int _hitMaskWidth;
        private int _hitMaskHeight;
        private bool _leftButtonDown;
        private bool _rightButtonDown;
        private bool _rightPressHit;
        private DateTime _lastRoamToggle = DateTime.MinValue;
        private DateTime _lastDragDebug = DateTime.MinValue;
        private DateTime _lastFullscreenCheck = DateTime.MinValue;
        private bool _suspendedByFullscreen;
        private int _fullscreenClearStreak;
        private readonly HashSet<IntPtr> _subclassedWindows = new HashSet<IntPtr>();
        private readonly SubclassCallback _subclassCallback;
        private readonly LowLevelMouseCallback _mouseHookCallback;
        private IntPtr _mouseHook = IntPtr.Zero;
        private bool _roamEnabled = true;
        private bool _reduceMotion;
        private int _walkDir;
        private DateTime _nextAction = DateTime.UtcNow.AddSeconds(2.6);
        private PetState _state = new PetState("idle", false);

        public PetWindow()
        {
            _subclassCallback = HitTestSubclassProc;
            _mouseHookCallback = MouseHookProc;
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ShowInTaskbar = false;
            Topmost = true;
            ResizeMode = ResizeMode.NoResize;
            Width = WindowWidthDip;
            Height = WindowHeightDip;
            ShowActivated = false;
            Title = "伊埃斯";

            _web.DefaultBackgroundColor = System.Drawing.Color.Transparent;
            Content = _web;

            SourceInitialized += OnSourceInitialized;
            Loaded += OnLoaded;
            Closing += (_, _) => Stop();
            _cursorTimer.Tick += (_, _) => UpdateCursorAndHover();
            _roamTimer.Tick += (_, _) => TickRoaming();
            SystemParameters.StaticPropertyChanged += OnSystemParametersChanged;
        }

        /* ───────────── 启动 ───────────── */

        private void OnSourceInitialized(object sender, EventArgs e)
        {
            _hwnd = new WindowInteropHelper(this).Handle;
            ReapplyExtendedStyles();
            InstallMouseHook();
        }

        private void OnLoaded(object sender, RoutedEventArgs e)
        {
            Debug("lifecycle", "window loaded");
            if (_hwnd == IntPtr.Zero) _hwnd = new WindowInteropHelper(this).Handle;
            ReapplyExtendedStyles();
            PlaceAtCorner();
            _ = InitWebAsync();
        }

        private void ReapplyExtendedStyles()
        {
            if (_hwnd == IntPtr.Zero) return;
            long ex = GetWindowLongPtr(_hwnd, GWL_EXSTYLE).ToInt64();
            long next = ex | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW;
            if (next != ex) SetWindowLongPtr(_hwnd, GWL_EXSTYLE, new IntPtr(next));
        }

        private void PlaceAtCorner()
        {
            if (_hwnd == IntPtr.Zero || !GetWindowRect(_hwnd, out RECT rect)) return;
            double scale = Math.Max(1.0, GetDpiForWindow(_hwnd) / 96.0);
            RECT area = WorkAreaForPoint(new POINT { X = rect.Left + 1, Y = rect.Top + 1 });
            int w = rect.Right - rect.Left;
            int h = rect.Bottom - rect.Top;
            if (w <= 0 || h <= 0) { w = (int)Math.Round(WindowWidthDip * scale); h = (int)Math.Round(WindowHeightDip * scale); }
            int x = area.Right - w - (int)Math.Round(28 * scale);
            int y = area.Bottom - h - (int)Math.Round(12 * scale);
            SetWindowPos(_hwnd, IntPtr.Zero, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
        }

        private async Task InitWebAsync()
        {
            try
            {
                string root = Environment.GetEnvironmentVariable("DSH_FAIRY_HDD_ROOT");
                if (string.IsNullOrEmpty(root)) throw new Exception("DSH_FAIRY_HDD_ROOT 未设置");
                string page = Path.Combine(root, "desktop", "eous.html");
                if (!File.Exists(page)) throw new Exception("eous.html 不存在: " + page);
                Debug("init", "root=" + root);
                string userData = Environment.GetEnvironmentVariable("DSH_FAIRY_HDD_USERDATA");
                if (string.IsNullOrEmpty(userData)) userData = Path.Combine(Path.GetTempPath(), "dsh-fairy-hdd-eous-webview2");
                Directory.CreateDirectory(userData);

                Debug("init", "creating WebView2 environment");
                var env = await CoreWebView2Environment.CreateAsync(null, userData);
                Debug("init", "ensuring WebView2 controller");
                await _web.EnsureCoreWebView2Async(env);
                Debug("init", "WebView2 controller ready");
                _core = _web.CoreWebView2;
                _core.Settings.AreDefaultContextMenusEnabled = false;
                _core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                _core.Settings.IsStatusBarEnabled = false;
                _core.Settings.IsZoomControlEnabled = false;
                _core.Settings.AreDevToolsEnabled = _debug;
                _core.Settings.IsPasswordAutosaveEnabled = false;
                _core.Settings.IsGeneralAutofillEnabled = false;
                _core.WebMessageReceived += OnWebMessage;
                _core.NavigationCompleted += OnNavigationCompleted;
                _core.ProcessFailed += OnProcessFailed;
                await _core.AddScriptToExecuteOnDocumentCreatedAsync(BridgeScript);

                _reduceMotion = !SystemParameters.ClientAreaAnimation;
                Debug("init", "navigating desktop/eous.html through file URL");
                _core.Navigate(new Uri(page).AbsoluteUri);

                _cursorTimer.Start();
                _roamTimer.Start();
                // Console.In.ReadLineAsync 在部分 Windows/.NET 组合上会同步阻塞。
                // 绝不能留在 WPF UI 线程，否则第二行状态等待会冻结导航与渲染消息循环。
                _ = Task.Run(ReadStdinAsync);
            }
            catch (Exception ex)
            {
                RendererFailed(ex.Message);
            }
        }

        /* ───────────── Host 通道（stdin / stdout） ───────────── */

        private static readonly object StdoutLock = new object();

        private void NotifyHost(object message)
        {
            try
            {
                string json = JsonSerializer.Serialize(message);
                lock (StdoutLock)
                {
                    Console.Out.WriteLine(json);
                    Console.Out.Flush();
                }
            }
            catch { /* 管道已断 */ }
        }

        private void Debug(string kind, string text)
        {
            if (!_debug) return;
            try { Console.Error.WriteLine("[" + kind + "] " + text); } catch { }
        }

        private async Task ReadStdinAsync()
        {
            try
            {
                while (true)
                {
                    string line = await Console.In.ReadLineAsync();
                    if (line == null) break;
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    try
                    {
                        using var doc = JsonDocument.Parse(line);
                        var root = doc.RootElement;
                        string state = root.TryGetProperty("state", out var s) && s.ValueKind == JsonValueKind.String ? s.GetString() : "idle";
                        bool running = root.TryGetProperty("running", out var r) && r.ValueKind == JsonValueKind.True;
                        _ = Dispatcher.BeginInvoke(new Action(() =>
                        {
                            _state = new PetState(state ?? "idle", running);
                            SetWalk(0);
                            _nextAction = DateTime.UtcNow.AddSeconds(2.4);
                            Send("state", new { state = _state.State, running = _state.Running });
                        }));
                    }
                    catch (JsonException) { /* 非状态行忽略 */ }
                }
            }
            catch (Exception ex) { Debug("stdin", ex.Message); }
            // stdin EOF：宿主回收了桌宠，自己退出。
            try { _ = Dispatcher.BeginInvoke(new Action(() => ShutdownNative(0))); } catch { }
        }

        /* ───────────── C# → JS 消息 ───────────── */

        private void Send(string name, object value)
        {
            if (_core == null) return;
            try
            {
                var payload = JsonSerializer.Serialize(new { name, value });
                _core.PostWebMessageAsJson(payload);
            }
            catch (Exception ex) { Debug("send", ex.Message); }
        }

        private void SetWalk(int dir)
        {
            _walkDir = dir;
            Send("walk", dir);
        }

        /* ───────────── JS 桥 ───────────── */

        private const string BridgeScript = @"(() => {
  if (!window.chrome || !window.chrome.webview) return;
  const callbacks = { cursor: [], walk: [], state: [], roam: [], reducedMotion: [], 'drag-started': [], 'drag-ended': [] };
  const latest = Object.create(null);
  const send = (name, value) => window.chrome.webview.postMessage({ name, value: value === undefined ? null : value });
  const subscribe = (name, fn) => {
    callbacks[name].push(fn);
    if (Object.prototype.hasOwnProperty.call(latest, name)) fn(latest[name]);
  };
  window.EousDesktop = {
    ready: () => send('ready'),
    rendererError: message => send('rendererError', String(message || 'renderer error')),
    dragStart: () => send('dragStart'),
    dragMove: () => send('dragMove'),
    dragEnd: () => send('dragEnd'),
    roamToggle: () => send('roamToggle'),
    hitMask: value => send('hitMask', value),
    onNativeDragStart: fn => subscribe('drag-started', fn),
    onNativeDragEnd: fn => subscribe('drag-ended', fn),
    onCursor: fn => subscribe('cursor', fn),
    onWalk: fn => subscribe('walk', fn),
    onState: fn => subscribe('state', fn),
    onRoam: fn => subscribe('roam', fn),
    onReducedMotion: fn => subscribe('reducedMotion', fn),
  };
  window.__eousDesktopHitTest = (x, y) => {
    const target = document.elementFromPoint(x, y);
    if (!target || !target.closest) return false;
    const svg = target.closest('.eous');
    return !!svg && String(target.tagName || '').toLowerCase() !== 'svg';
  };
  window.__eousDesktopDispatch = (name, value) => {
    latest[name] = value;
    (callbacks[name] || []).forEach(fn => fn(value));
  };
  window.chrome.webview.addEventListener('message', ev => {
    const data = ev.data;
    if (data && typeof data === 'object' && data.name) window.__eousDesktopDispatch(data.name, data.value);
  });
})();";

        private void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                using var doc = JsonDocument.Parse(e.WebMessageAsJson);
                var root = doc.RootElement;
                if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("name", out var nameEl)) return;
                string name = nameEl.GetString();
                Debug("webmessage", name);
                root.TryGetProperty("value", out var value);
                switch (name)
                {
                    case "ready": OnReady(); break;
                    case "rendererError":
                        RendererFailed(value.ValueKind == JsonValueKind.String ? value.GetString() : "renderer error");
                        break;
                    case "dragStart": BeginDrag(); break;
                    case "dragMove": MoveDrag(); break;
                    case "dragEnd": EndDrag(); break;
                    case "roamToggle": ToggleRoam(); break;
                    case "hitMask": UpdateHitMask(value); break;
                }
            }
            catch (Exception ex) { Debug("webmessage", ex.Message); }
        }

        private void OnReady()
        {
            Debug("renderer", "ready");
            NotifyHost(new { type = "ready" });
            Send("state", new { state = _state.State, running = _state.Running });
            Send("roam", new { enabled = _roamEnabled, notify = false, reducedMotion = _reduceMotion });
            Send("reducedMotion", _reduceMotion);
            InstallHitTestSubclass();
            UpdateCursorAndHover();
        }

        private void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            Debug("navigation", "success=" + e.IsSuccess + " status=" + e.WebErrorStatus);
            if (!e.IsSuccess) RendererFailed("WebView2 navigation failed: " + e.WebErrorStatus);
        }

        private void OnProcessFailed(object sender, CoreWebView2ProcessFailedEventArgs e)
        {
            RendererFailed("WebView2 process failed: " + e.ProcessFailedKind);
        }

        private void RendererFailed(string message)
        {
            Debug("renderer", "failed: " + message);
            NotifyHost(new { type = "renderer-error", message = message });
            try { Dispatcher.BeginInvoke(new Action(() => ShutdownNative(1))); } catch { }
        }

        /* ───────────── 鼠标 / 悬停 / 拖拽 ───────────── */

        private void UpdateHitMask(JsonElement value)
        {
            try
            {
                int width = value.GetProperty("width").GetInt32();
                int height = value.GetProperty("height").GetInt32();
                string encoded = value.GetProperty("data").GetString();
                byte[] mask = Convert.FromBase64String(encoded ?? "");
                if (width < 1 || height < 1 || width > MaxHitMaskDimension || height > MaxHitMaskDimension) return;
                if (((long)width * height) > MaxHitMaskPixels) return;
                if (mask.Length != ((width * height) + 7) / 8) return;
                if (_hitMask != null && mask.AsSpan().SequenceEqual(_hitMask)) return;
                Debug("hitmask", $"{width}x{height}, hasPixels={Array.Exists(mask, b => b != 0)}");
                _hitMask = mask;
                _hitMaskWidth = width;
                _hitMaskHeight = height;
                InstallHitTestSubclass();
            }
            catch (Exception ex) { Debug("hitmask", ex.Message); }
        }

        private void UpdateCursorAndHover()
        {
            if (_hwnd == IntPtr.Zero) return;
            UpdateFullscreenSuspension();
            if (_suspendedByFullscreen || _core == null) return;
            if (!GetCursorPos(out POINT pt)) return;
            if (!GetWindowRect(_hwnd, out RECT rect)) return;
            PollNativeMouseButtons(pt, rect);
            double scale = Math.Max(1.0, GetDpiForWindow(_hwnd) / 96.0);
            bool inside = pt.X >= rect.Left && pt.X < rect.Right && pt.Y >= rect.Top && pt.Y < rect.Bottom;

            if (inside && !_dragging)
            {
                Send("cursor", new { x = (pt.X - rect.Left) / scale, y = (pt.Y - rect.Top) / scale });
            }

            if (_dragging)
            {
                if (!_hover) _hover = true;
                // 钩子安装后由钩子的 move/up 独占管理；只有回退轮询模式才在这里读按键。
                // 钩子吞掉按下后 GetAsyncKeyState 仍可能为 0，混用会立刻误结束拖拽。
                if (_mouseHook == IntPtr.Zero)
                {
                    if ((GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0) MoveDrag();
                    else EndDrag();
                }
                return;
            }
            if (!inside)
            {
                _hover = false;
                return;
            }
            if (_hitTestInFlight) return;

            _hitTestInFlight = true;
            double x = (pt.X - rect.Left) / scale;
            double y = (pt.Y - rect.Top) / scale;
            string script = string.Format(CultureInfo.InvariantCulture,
                "typeof window.__eousDesktopHitTest === 'function' ? window.__eousDesktopHitTest({0:F1},{1:F1}) : false", x, y);
            _ = HitTestAsync(script, pt);
        }

        private void UpdateFullscreenSuspension()
        {
            DateTime now = DateTime.UtcNow;
            if ((now - _lastFullscreenCheck).TotalMilliseconds < 250) return;
            _lastFullscreenCheck = now;
            bool fullscreen = IsForegroundFullscreen();
            if (fullscreen)
            {
                _fullscreenClearStreak = 0;
                if (!_suspendedByFullscreen) SuspendForFullscreen();
                return;
            }
            if (!_suspendedByFullscreen) return;
            _fullscreenClearStreak += 1;
            if (_fullscreenClearStreak >= 2) ResumeFromFullscreen();
        }

        /** 仅识别真正铺满所在显示器的非本进程前台窗口；普通最大化有任务栏，不算全屏。 */
        private bool IsForegroundFullscreen()
        {
            IntPtr fg = GetForegroundWindow();
            if (fg == IntPtr.Zero || fg == _hwnd) return false;
            if (fg == GetShellWindow() || fg == GetDesktopWindow()) return false;
            if (!IsWindowVisible(fg) || IsIconic(fg) || IsZoomed(fg)) return false;
            GetWindowThreadProcessId(fg, out uint processId);
            if (processId == (uint)Environment.ProcessId) return false;

            var className = new StringBuilder(128);
            GetClassName(fg, className, className.Capacity);
            string name = className.ToString();
            if (name == "Progman" || name == "WorkerW" || name == "Shell_TrayWnd" || name == "Shell_SecondaryTrayWnd") return false;

            if (!GetWindowRect(fg, out RECT windowRect)) return false;
            IntPtr monitor = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
            if (monitor == IntPtr.Zero) return false;
            var info = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
            if (!GetMonitorInfo(monitor, ref info)) return false;
            RECT screen = info.rcMonitor;
            const int tolerance = 2;
            return windowRect.Left <= screen.Left + tolerance
                && windowRect.Top <= screen.Top + tolerance
                && windowRect.Right >= screen.Right - tolerance
                && windowRect.Bottom >= screen.Bottom - tolerance;
        }

        private void SuspendForFullscreen()
        {
            _suspendedByFullscreen = true;
            _fullscreenClearStreak = 0;
            if (_dragging) EndDrag();
            SetWalk(0);
            _hover = false;
            _rightPressHit = false;
            _leftButtonDown = false;
            _rightButtonDown = false;
            ShowWindow(_hwnd, SW_HIDE);
            Debug("fullscreen", "hidden and frozen");
        }

        private void ResumeFromFullscreen()
        {
            _suspendedByFullscreen = false;
            _fullscreenClearStreak = 0;
            _nextAction = DateTime.UtcNow.AddSeconds(1.4);
            ShowWindow(_hwnd, SW_SHOWNOACTIVATE);
            Debug("fullscreen", "restored in place");
        }

        private bool HitMaskContains(POINT pt, RECT rect)
        {
            if (_hitMask == null) return false;
            int x = pt.X - rect.Left;
            int y = pt.Y - rect.Top;
            if (x < 0 || y < 0 || x >= _hitMaskWidth || y >= _hitMaskHeight) return false;
            int bit = (y * _hitMaskWidth) + x;
            return (_hitMask[bit >> 3] & (1 << (bit & 7))) != 0;
        }

        private void InstallHitTestSubclass()
        {
            if (_hwnd == IntPtr.Zero) return;
            int added = 0;
            if (InstallOn(_hwnd)) added += 1;
            EnumChildWindows(_hwnd, (child, _) => {
                if (InstallOn(child)) added += 1;
                return true;
            }, IntPtr.Zero);
            if (added > 0) Debug("subclass", $"installed={added}, total={_subclassedWindows.Count}");
        }

        private bool InstallOn(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || _subclassedWindows.Contains(hwnd)) return false;
            if (!SetWindowSubclass(hwnd, _subclassCallback, IntPtr.Zero, IntPtr.Zero)) return false;
            _subclassedWindows.Add(hwnd);
            return true;
        }

        private IntPtr HitTestSubclassProc(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam, IntPtr id, IntPtr data)
        {
            if (message == WM_NCHITTEST)
            {
                if (_dragging) return new IntPtr(HTCLIENT);
                if (_hitMask != null && GetWindowRect(_hwnd, out RECT rect))
                {
                    long packed = lParam.ToInt64();
                    POINT pt = new POINT {
                        X = (short)(packed & 0xffff),
                        Y = (short)((packed >> 16) & 0xffff),
                    };
                    // 同步决定首个按下归属，不再让底层 DSH 同时收到角色上的点击。
                    return new IntPtr(HitMaskContains(pt, rect) ? HTCLIENT : HTTRANSPARENT);
                }
            }
            return DefSubclassProc(hwnd, message, wParam, lParam);
        }

        private void RemoveHitTestSubclasses()
        {
            foreach (IntPtr hwnd in _subclassedWindows)
            {
                try { RemoveWindowSubclass(hwnd, _subclassCallback, IntPtr.Zero); } catch { }
            }
            _subclassedWindows.Clear();
        }

        private void InstallMouseHook()
        {
            if (_mouseHook != IntPtr.Zero) return;
            try
            {
                _mouseHook = SetWindowsHookEx(WH_MOUSE_LL, _mouseHookCallback, GetModuleHandle(null), 0);
                Debug("hook", _mouseHook == IntPtr.Zero ? "install failed" : "installed");
            }
            catch (Exception ex) { Debug("hook", ex.Message); }
        }

        private void RemoveMouseHook()
        {
            if (_mouseHook == IntPtr.Zero) return;
            try { UnhookWindowsHookEx(_mouseHook); } catch { }
            _mouseHook = IntPtr.Zero;
        }

        /**
         * 在系统把鼠标消息发给桌面/DSH 之前处理命中角色的事件。
         * 返回 1 表示吞掉本次事件；透明像素和拖拽之外的非命中事件原样放行。
         */
        private IntPtr MouseHookProc(int code, IntPtr wParam, IntPtr lParam)
        {
            if (_suspendedByFullscreen) return CallNextHookEx(_mouseHook, code, wParam, lParam);
            if (code >= 0)
            {
                int message = wParam.ToInt32();
                try
                {
                    if (_dragging)
                    {
                        if (message == WM_MOUSEMOVE)
                        {
                            MoveDrag();
                            // 不能吞掉 WM_MOUSEMOVE：否则系统光标本身会冻结。
                            // 按下已被吞掉，底层应用没有 mousedown，不会因这些移动产生选区。
                        }
                        if (message == WM_LBUTTONUP)
                        {
                            EndDrag();
                            return new IntPtr(1);
                        }
                        if (message == WM_LBUTTONDOWN) return new IntPtr(1);
                    }
                    if (_hwnd != IntPtr.Zero && _hitMask != null
                        && (message == WM_LBUTTONDOWN || message == WM_RBUTTONDOWN || message == WM_RBUTTONUP))
                    {
                        MSLLHOOKSTRUCT info = Marshal.PtrToStructure<MSLLHOOKSTRUCT>(lParam);
                        if (GetWindowRect(_hwnd, out RECT rect))
                        {
                            bool hit = HitMaskContains(info.pt, rect);
                            if (message == WM_LBUTTONDOWN && hit)
                            {
                                Debug("hook", "left down swallowed");
                                BeginDrag();
                                return new IntPtr(1);
                            }
                            if (message == WM_RBUTTONDOWN && hit)
                            {
                                _rightPressHit = true;
                                Debug("hook", "right down swallowed");
                                return new IntPtr(1);
                            }
                            if (message == WM_RBUTTONUP && _rightPressHit)
                            {
                                _rightPressHit = false;
                                if (hit) ToggleRoam();
                                Debug("hook", "right up swallowed");
                                return new IntPtr(1);
                            }
                        }
                    }
                }
                catch (Exception ex) { Debug("hook", ex.Message); }
            }
            return CallNextHookEx(_mouseHook, code, wParam, lParam);
        }

        /** 不依赖 WebView2 是否派发鼠标事件：原生像素命中 + 物理按键状态就是完整输入兜底。 */
        private void PollNativeMouseButtons(POINT pt, RECT rect)
        {
            // 低级钩子吞掉按下事件后，GetAsyncKeyState 可能看不到这次按键；
            // 钩子已接管时必须停用轮询，否则它会把正在进行的拖拽误判为已松开。
            if (_mouseHook != IntPtr.Zero) return;
            bool leftDown = (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0;
            bool rightDown = (GetAsyncKeyState(VK_RBUTTON) & 0x8000) != 0;
            bool hit = HitMaskContains(pt, rect);

            if (!_dragging && leftDown && !_leftButtonDown && hit)
            {
                Debug("input", "native left press hit");
                BeginDrag();
            }
            if (rightDown && !_rightButtonDown) _rightPressHit = hit;
            if (!rightDown && _rightButtonDown)
            {
                if (_rightPressHit && hit && !_dragging) ToggleRoam();
                _rightPressHit = false;
            }
            _leftButtonDown = leftDown;
            _rightButtonDown = rightDown;
        }

        private async Task HitTestAsync(string script, POINT tested)
        {
            try
            {
                string result = await _core.ExecuteScriptAsync(script);
                _hitTestInFlight = false;
                if (_dragging) { _hover = true; return; }
                if (!GetCursorPos(out POINT pt) || !GetWindowRect(_hwnd, out RECT rect) ||
                    pt.X < rect.Left || pt.X >= rect.Right || pt.Y < rect.Top || pt.Y >= rect.Bottom)
                {
                    _hover = false;
                    return;
                }
                if (pt.X != tested.X || pt.Y != tested.Y) { UpdateCursorAndHover(); return; }
                _hover = string.Equals(result, "true", StringComparison.OrdinalIgnoreCase);
            }
            catch (Exception ex)
            {
                _hitTestInFlight = false;
                Debug("hittest", ex.Message);
            }
        }

        private void BeginDrag()
        {
            if (_dragging) return;
            if (!GetCursorPos(out POINT pt)) return;
            if (!GetWindowRect(_hwnd, out RECT rect)) return;
            _dragging = true;
            _dragOffset = new POINT { X = pt.X - rect.Left, Y = pt.Y - rect.Top };
            _hover = true;
            SetWalk(0);
            Send("drag-started", true);
            Debug("drag", "begin");
        }

        private void MoveDrag()
        {
            if (!_dragging || _dragOffset == null) return;
            if (!GetCursorPos(out POINT pt)) return;
            if (!GetWindowRect(_hwnd, out RECT rect)) return;
            RECT area = WorkAreaForPoint(pt);
            int w = rect.Right - rect.Left;
            int h = rect.Bottom - rect.Top;
            POINT offset = _dragOffset.Value;
            int x = Math.Max(area.Left, Math.Min(pt.X - offset.X, area.Right - w));
            int y = Math.Max(area.Top, Math.Min(pt.Y - offset.Y, area.Bottom - h));
            SetWindowPos(_hwnd, IntPtr.Zero, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
            DateTime now = DateTime.UtcNow;
            if ((x != rect.Left || y != rect.Top) && (now - _lastDragDebug).TotalMilliseconds >= 120)
            {
                _lastDragDebug = now;
                Debug("drag", $"move x={x} y={y}");
            }
        }

        private void EndDrag()
        {
            if (!_dragging) return;
            _dragging = false;
            _dragOffset = null;
            _nextAction = DateTime.UtcNow.AddSeconds(5);
            // 原生轮询可能比 WebView2 更早发现左键已释放；专门通知 renderer
            // 清理本地 dragging，但不能让它再回发 dragEnd 形成循环。
            Send("drag-ended", true);
            Debug("drag", "end");
            UpdateCursorAndHover();
        }

        private void ToggleRoam()
        {
            DateTime now = DateTime.UtcNow;
            // 若 WebView2 与原生兜底同时送达，只执行一次。
            if ((now - _lastRoamToggle).TotalMilliseconds < 250) return;
            _lastRoamToggle = now;
            _roamEnabled = !_roamEnabled;
            Debug("roam", _roamEnabled ? "resumed" : "paused");
            SetWalk(0);
            _nextAction = DateTime.UtcNow.AddSeconds(1.8);
            Send("roam", new { enabled = _roamEnabled, notify = true, reducedMotion = _reduceMotion });
        }

        /* ───────────── 漫步 / 减少动态 ───────────── */

        private void TickRoaming()
        {
            if (_suspendedByFullscreen || !_roamEnabled || _reduceMotion || _dragging || _hover || _state.Running) return;
            DateTime now = DateTime.UtcNow;
            if (now >= _nextAction)
            {
                if (_walkDir == 0)
                {
                    SetWalk(_rng.Next(0, 2) == 0 ? -1 : 1);
                    _nextAction = now.AddSeconds(1.0 + _rng.NextDouble() * 2.6);
                }
                else
                {
                    SetWalk(0);
                    _nextAction = now.AddSeconds(2.0 + _rng.NextDouble() * 4.0);
                }
            }
            if (_walkDir != 0)
            {
                if (!GetCursorPos(out POINT pt) || !GetWindowRect(_hwnd, out RECT rect)) return;
                RECT area = WorkAreaForPoint(pt);
                double scale = Math.Max(1.0, GetDpiForWindow(_hwnd) / 96.0);
                double x = rect.Left + _walkDir * 1.15 * scale;
                int w = rect.Right - rect.Left;
                x = Math.Max(area.Left, Math.Min(x, area.Right - w));
                SetWindowPos(_hwnd, IntPtr.Zero, (int)Math.Round(x), rect.Top, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
            }
        }

        private void OnSystemParametersChanged(object sender, PropertyChangedEventArgs e)
        {
            if (e.PropertyName == null || !e.PropertyName.Contains("ClientAreaAnimation")) return;
            ApplyReducedMotion(!SystemParameters.ClientAreaAnimation);
        }

        private void ApplyReducedMotion(bool enabled)
        {
            bool changed = _reduceMotion != enabled;
            _reduceMotion = enabled;
            if (changed)
            {
                SetWalk(0);
                _nextAction = DateTime.UtcNow.AddSeconds(1.8);
            }
            Send("reducedMotion", enabled);
        }

        private void Stop()
        {
            _cursorTimer.Stop();
            _roamTimer.Stop();
            RemoveMouseHook();
            RemoveHitTestSubclasses();
            SystemParameters.StaticPropertyChanged -= OnSystemParametersChanged;
        }

        private void ShutdownNative(int exitCode)
        {
            // 先卸载鼠标钩子与 WebView2，再退出伴生进程，避免残留。
            try { _cursorTimer.Stop(); } catch { }
            try { _roamTimer.Stop(); } catch { }
            RemoveMouseHook();
            RemoveHitTestSubclasses();
            try { _web.Dispose(); } catch { }
            // 伴生进程没有需要保留的窗口状态；完成上述资源清理后显式退出，
            // 确保 Host 禁用/回收时不留孤儿进程。
            Environment.Exit(exitCode);
        }

        /* ───────────── Win32 ───────────── */

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT { public int X; public int Y; }

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        private struct MONITORINFO
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MSLLHOOKSTRUCT
        {
            public POINT pt;
            public uint mouseData;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate IntPtr SubclassCallback(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam, IntPtr id, IntPtr data);
        private delegate bool EnumChildCallback(IntPtr hwnd, IntPtr lParam);
        private delegate IntPtr LowLevelMouseCallback(int code, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetCursorPos(out POINT lpPoint);

        [DllImport("user32.dll")]
        private static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        private static extern bool EnumChildWindows(IntPtr parent, EnumChildCallback callback, IntPtr lParam);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int hookId, LowLevelMouseCallback callback, IntPtr module, uint threadId);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool UnhookWindowsHookEx(IntPtr hook);

        [DllImport("user32.dll")]
        private static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr GetModuleHandle(string moduleName);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern IntPtr GetShellWindow();

        [DllImport("user32.dll")]
        private static extern IntPtr GetDesktopWindow();

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint processId);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool IsWindowVisible(IntPtr hwnd);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool IsZoomed(IntPtr hwnd);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool IsIconic(IntPtr hwnd);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool ShowWindow(IntPtr hwnd, int command);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetClassName(IntPtr hwnd, StringBuilder className, int maxCount);

        [DllImport("comctl32.dll", SetLastError = true)]
        private static extern bool SetWindowSubclass(IntPtr hwnd, SubclassCallback callback, IntPtr id, IntPtr data);

        [DllImport("comctl32.dll")]
        private static extern bool RemoveWindowSubclass(IntPtr hwnd, SubclassCallback callback, IntPtr id);

        [DllImport("comctl32.dll")]
        private static extern IntPtr DefSubclassProc(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        private static extern uint GetDpiForWindow(IntPtr hwnd);

        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromPoint(POINT pt, uint dwFlags);

        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
        private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
        private static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

        private static RECT WorkAreaForPoint(POINT pt)
        {
            IntPtr monitor = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
            if (monitor != IntPtr.Zero)
            {
                var info = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
                if (GetMonitorInfo(monitor, ref info)) return info.rcWork;
            }
            IntPtr primary = MonitorFromPoint(new POINT { X = 0, Y = 0 }, MONITOR_DEFAULTTOPRIMARY);
            var fallback = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
            if (primary != IntPtr.Zero && GetMonitorInfo(primary, ref fallback)) return fallback.rcWork;
            return new RECT { Left = 0, Top = 0, Right = 1920, Bottom = 1080 };
        }

        private sealed class PetState
        {
            public string State { get; }
            public bool Running { get; }
            public PetState(string state, bool running) { State = state; Running = running; }
        }
    }
}
