// H.D.D. System · 伊埃斯原生桌宠（Windows）
//
// macOS 版是 eous-native.swift（Cocoa + WKWebView）。这里用 WPF 透明置顶窗 +
// WebView2 复刻同一份 desktop/eous.html，并注入与 macOS 完全一致的 EousDesktop 桥：
//   JS → C# : ready / rendererError / dragStart / dragMove / dragEnd / roamToggle
//   C# → JS : cursor / walk / state / roam / reducedMotion
// Host 通过 stdin 推送 {state,running}，通过 stdout 读回 {type:"ready"}。
using System;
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

        private const int GWL_EXSTYLE = -20;
        private const int VK_LBUTTON = 0x01;
        private const int RGN_OR = 2;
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
        private readonly DispatcherTimer _cursorTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(80) };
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
        private bool _roamEnabled = true;
        private bool _reduceMotion;
        private int _walkDir;
        private DateTime _nextAction = DateTime.UtcNow.AddSeconds(2.6);
        private PetState _state = new PetState("idle", false);

        public PetWindow()
        {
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
            try { _ = Dispatcher.BeginInvoke(new Action(() => Application.Current.Shutdown())); } catch { }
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
  const callbacks = { cursor: [], walk: [], state: [], roam: [], reducedMotion: [], 'drag-ended': [] };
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
            try { Dispatcher.BeginInvoke(new Action(() => Application.Current.Shutdown())); } catch { }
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
                if (!_dragging) ApplyHitRegion();
            }
            catch (Exception ex) { Debug("hitmask", ex.Message); }
        }

        /** Windows region 同时决定绘制与命中：透明像素穿透，且首个按下无需等待 JS。 */
        private void ApplyHitRegion()
        {
            if (_hwnd == IntPtr.Zero) return;
            if (_dragging)
            {
                // 拖出角色原始轮廓后仍保持整窗接收，直到左键释放。
                SetWindowRgn(_hwnd, IntPtr.Zero, true);
                return;
            }
            if (_hitMask == null || _hitMaskWidth < 1 || _hitMaskHeight < 1) return;
            IntPtr region = CreateRectRgn(0, 0, 0, 0);
            if (region == IntPtr.Zero) return;
            bool any = false;
            for (int y = 0; y < _hitMaskHeight; y++)
            {
                int start = -1;
                for (int x = 0; x <= _hitMaskWidth; x++)
                {
                    bool painted = false;
                    if (x < _hitMaskWidth)
                    {
                        int bit = (y * _hitMaskWidth) + x;
                        painted = (_hitMask[bit >> 3] & (1 << (bit & 7))) != 0;
                    }
                    if (painted && start < 0) start = x;
                    if (painted || start < 0) continue;
                    IntPtr row = CreateRectRgn(start, y, x, y + 1);
                    if (row == IntPtr.Zero)
                    {
                        DeleteObject(region);
                        SetWindowRgn(_hwnd, IntPtr.Zero, true);
                        Debug("region", "row creation failed; full-window fallback");
                        return;
                    }
                    int combined = CombineRgn(region, region, row, RGN_OR);
                    DeleteObject(row);
                    if (combined == 0)
                    {
                        DeleteObject(region);
                        SetWindowRgn(_hwnd, IntPtr.Zero, true);
                        Debug("region", "combine failed; full-window fallback");
                        return;
                    }
                    any = true;
                    start = -1;
                }
            }
            if (!any)
            {
                // 资源尚未完成时的安全回退：宁可暂时显示整窗，也不让角色永久消失。
                DeleteObject(region);
                SetWindowRgn(_hwnd, IntPtr.Zero, true);
                return;
            }
            int result = SetWindowRgn(_hwnd, region, true);
            Debug("region", $"SetWindowRgn result={result}");
            if (result == 0) DeleteObject(region); // 成功后 region 由系统接管。
        }

        private void UpdateCursorAndHover()
        {
            if (_hwnd == IntPtr.Zero || _core == null) return;
            if (!GetCursorPos(out POINT pt)) return;
            if (!GetWindowRect(_hwnd, out RECT rect)) return;
            double scale = Math.Max(1.0, GetDpiForWindow(_hwnd) / 96.0);
            bool inside = pt.X >= rect.Left && pt.X < rect.Right && pt.Y >= rect.Top && pt.Y < rect.Bottom;

            if (inside && !_dragging)
            {
                Send("cursor", new { x = (pt.X - rect.Left) / scale, y = (pt.Y - rect.Top) / scale });
            }

            if (_dragging)
            {
                if (!_hover) _hover = true;
                // WebView2 的 pointermove/pointerup 可能因穿透切换或离窗释放而丢失。
                // 原生轮询提供同一拖拽的可靠移动与释放兜底，不依赖页面焦点。
                if ((GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0) MoveDrag();
                else EndDrag();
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
            if (!GetCursorPos(out POINT pt)) return;
            if (!GetWindowRect(_hwnd, out RECT rect)) return;
            _dragging = true;
            _dragOffset = new POINT { X = pt.X - rect.Left, Y = pt.Y - rect.Top };
            _hover = true;
            ApplyHitRegion();
            SetWalk(0);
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
        }

        private void EndDrag()
        {
            _dragging = false;
            _dragOffset = null;
            _nextAction = DateTime.UtcNow.AddSeconds(5);
            // 原生轮询可能比 WebView2 更早发现左键已释放；专门通知 renderer
            // 清理本地 dragging，但不能让它再回发 dragEnd 形成循环。
            Send("drag-ended", true);
            ApplyHitRegion();
            Debug("drag", "end");
            UpdateCursorAndHover();
        }

        private void ToggleRoam()
        {
            _roamEnabled = !_roamEnabled;
            Debug("roam", _roamEnabled ? "resumed" : "paused");
            SetWalk(0);
            _nextAction = DateTime.UtcNow.AddSeconds(1.8);
            Send("roam", new { enabled = _roamEnabled, notify = true, reducedMotion = _reduceMotion });
        }

        /* ───────────── 漫步 / 减少动态 ───────────── */

        private void TickRoaming()
        {
            if (!_roamEnabled || _reduceMotion || _dragging || _hover || _state.Running) return;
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
            SystemParameters.StaticPropertyChanged -= OnSystemParametersChanged;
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

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetCursorPos(out POINT lpPoint);

        [DllImport("user32.dll")]
        private static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("gdi32.dll")]
        private static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);

        [DllImport("gdi32.dll")]
        private static extern int CombineRgn(IntPtr dest, IntPtr source1, IntPtr source2, int mode);

        [DllImport("gdi32.dll")]
        private static extern bool DeleteObject(IntPtr hObject);

        [DllImport("user32.dll")]
        private static extern int SetWindowRgn(IntPtr hWnd, IntPtr hRgn, bool redraw);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        private static extern uint GetDpiForWindow(IntPtr hwnd);

        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromPoint(POINT pt, uint dwFlags);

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
