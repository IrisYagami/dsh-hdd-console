import Cocoa
import WebKit

private let windowWidth: CGFloat = 132
private let windowHeight: CGFloat = 172

private struct PetState: Codable {
  let state: String
  let running: Bool
}

private final class PetPanel: NSPanel {
  override var canBecomeKey: Bool { false }
  override var canBecomeMain: Bool { false }
}

private final class DesktopPet: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
  private var window: PetPanel?
  private var webView: WKWebView?
  private var dragging = false
  private var dragOffset: NSPoint?
  private var hover = false
  private var hitTestInFlight = false
  private var roamEnabled = true
  private var reduceMotionEnabled = false
  private var reduceMotionObserver: NSObjectProtocol?
  private var walkDir = 0
  private var nextAction = Date().addingTimeInterval(2.6)
  private var currentState = PetState(state: "idle", running: false)
  private var stdinBuffer = Data()
  private let rootURL: URL
  private var activity: NSObjectProtocol?
  private var cursorTimer: DispatchSourceTimer?
  private var roamTimer: DispatchSourceTimer?
  private let debug = ProcessInfo.processInfo.environment["DSH_FAIRY_HDD_DEBUG"] == "1"
  private var lastDebug = Date.distantPast

  override init() {
    let root = ProcessInfo.processInfo.environment["DSH_FAIRY_HDD_ROOT"] ?? ""
    rootURL = URL(fileURLWithPath: root, isDirectory: true)
    super.init()
  }

  deinit {
    if let reduceMotionObserver {
      NSWorkspace.shared.notificationCenter.removeObserver(reduceMotionObserver)
    }
    if let activity { ProcessInfo.processInfo.endActivity(activity) }
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    if debug { print("eous native did finish launching"); fflush(stdout) }
    activity = ProcessInfo.processInfo.beginActivity(
      options: [.userInitiatedAllowingIdleSystemSleep, .latencyCritical],
      reason: "Eous desktop companion animation"
    )
    NSApp.setActivationPolicy(.accessory)
    makeWindow()
    observeReducedMotion()
    startStdin()
    startTimers()
  }

  private func startTimers() {
    let cursor = DispatchSource.makeTimerSource(queue: .main)
    cursor.schedule(deadline: .now() + 0.08, repeating: 0.08)
    cursor.setEventHandler { [weak self] in self?.updateCursorAndHover() }
    cursor.resume()
    cursorTimer = cursor

    let roam = DispatchSource.makeTimerSource(queue: .main)
    roam.schedule(deadline: .now() + 0.05, repeating: 0.05)
    roam.setEventHandler { [weak self] in self?.tickRoaming() }
    roam.resume()
    roamTimer = roam
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

  // The native shell is the only writer of ignoresMouseEvents. Dragging always
  // keeps the panel interactive; otherwise the exact WebKit hit result decides.
  private func applyMousePolicy() {
    guard let window else { return }
    let shouldIgnore = !dragging && !hover
    if window.ignoresMouseEvents != shouldIgnore {
      window.ignoresMouseEvents = shouldIgnore
    }
  }

  private func makeWindow() {
    let area = (NSScreen.main ?? NSScreen.screens[0]).visibleFrame
    let frame = NSRect(x: area.maxX - windowWidth - 28, y: area.minY + 12, width: windowWidth, height: windowHeight)
    let panel = PetPanel(contentRect: frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
    panel.level = .statusBar
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = false
    panel.isMovable = false
    panel.hidesOnDeactivate = false
    // canJoinAllSpaces 只覆盖普通桌面 Space；fullScreenAuxiliary 才让这块
    // 非激活辅助面板也能进入其他 App 的全屏 Space。statusBar 层级保持置顶，
    // 同时不抢键盘焦点，也不把全屏 App 切回普通桌面。
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
    panel.isReleasedWhenClosed = false

    let controller = WKUserContentController()
    for name in ["ready", "rendererError", "dragStart", "dragMove", "dragEnd", "roamToggle"] {
      controller.add(self, name: name)
    }
    let bridge = """
    (() => {
      const callbacks = { cursor: [], walk: [], state: [], roam: [], reducedMotion: [] };
      const latest = Object.create(null);
      const send = (name, value) => {
        const handler = window.webkit && window.webkit.messageHandlers[name];
        if (handler) handler.postMessage(value === undefined ? null : value);
      };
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
    })();
    """
    controller.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let config = WKWebViewConfiguration()
    config.userContentController = controller
    let web = WKWebView(frame: NSRect(x: 0, y: 0, width: windowWidth, height: windowHeight), configuration: config)
    web.navigationDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    web.wantsLayer = true
    web.layer?.backgroundColor = NSColor.clear.cgColor
    panel.contentView = web
    webView = web
    window = panel
    applyMousePolicy()
    panel.orderFrontRegardless()
    let page = rootURL.appendingPathComponent("desktop/eous.html")
    web.loadFileURL(page, allowingReadAccessTo: rootURL)
  }

  private func observeReducedMotion() {
    if #available(macOS 14.0, *) {
      reduceMotionEnabled = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
      reduceMotionObserver = NSWorkspace.shared.notificationCenter.addObserver(
        forName: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification,
        object: nil,
        queue: .main
      ) { [weak self] _ in
        self?.applyReducedMotion(NSWorkspace.shared.accessibilityDisplayShouldReduceMotion)
      }
    }
  }

  private func applyReducedMotion(_ enabled: Bool) {
    let changed = reduceMotionEnabled != enabled
    reduceMotionEnabled = enabled
    if changed {
      setWalk(0)
      nextAction = Date().addingTimeInterval(1.8)
    }
    evaluate("reducedMotion", enabled)
  }

  private func area() -> NSRect {
    let screen = NSScreen.screens.first(where: { $0.frame.contains(NSEvent.mouseLocation) }) ?? NSScreen.main ?? NSScreen.screens[0]
    return screen.visibleFrame
  }

  private func evaluate(_ name: String, _ value: Any) {
    guard let webView else { return }
    guard let data = try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed]), let json = String(data: data, encoding: .utf8) else { return }
    webView.evaluateJavaScript("window.__eousDesktopDispatch && window.__eousDesktopDispatch(\(jsonSafe(name)), \(json));") { _, _ in }
  }

  private func jsonSafe(_ value: String) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: [value]), let text = String(data: data, encoding: .utf8) else { return "\"\"" }
    return String(text.dropFirst().dropLast())
  }

  private func notifyHost(_ message: [String: Any]) {
    guard var data = try? JSONSerialization.data(withJSONObject: message) else { return }
    data.append(10)
    try? FileHandle.standardOutput.write(contentsOf: data)
  }

  private func rendererFailed(_ message: String) {
    notifyHost(["type": "renderer-error", "message": message])
    NSApp.terminate(nil)
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    rendererFailed("WebView navigation failed: \(error.localizedDescription)")
  }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    rendererFailed("WebView load failed: \(error.localizedDescription)")
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    rendererFailed("WebView content process terminated")
  }

  private func setWalk(_ dir: Int) {
    walkDir = dir
    evaluate("walk", dir)
  }

  private func updateCursorAndHover() {
    guard let window, let webView else { return }
    let mouse = NSEvent.mouseLocation
    if window.frame.contains(mouse) && !dragging {
      let base = window.frame.origin
      evaluate("cursor", ["x": mouse.x - base.x, "y": windowHeight - (mouse.y - base.y)])
    }
    if dragging {
      hover = true
      applyMousePolicy()
      return
    }
    guard window.frame.contains(mouse) else {
      hover = false
      applyMousePolicy()
      return
    }
    guard !hitTestInFlight else { return }

    let base = window.frame.origin
    let x = mouse.x - base.x
    let y = windowHeight - (mouse.y - base.y)
    let script = "typeof window.__eousDesktopHitTest === 'function' ? window.__eousDesktopHitTest(\(x), \(y)) : false"
    hitTestInFlight = true
    webView.evaluateJavaScript(script) { [weak self] result, _ in
      guard let self else { return }
      self.hitTestInFlight = false
      if self.dragging {
        self.hover = true
        self.applyMousePolicy()
        return
      }
      guard let currentWindow = self.window, currentWindow.frame.contains(NSEvent.mouseLocation) else {
        self.hover = false
        self.applyMousePolicy()
        return
      }
      if NSEvent.mouseLocation != mouse {
        self.updateCursorAndHover()
        return
      }
      self.hover = (result as? NSNumber)?.boolValue ?? false
      self.applyMousePolicy()
    }
  }

  private func tickRoaming() {
    if debug, Date().timeIntervalSince(lastDebug) > 1 {
      lastDebug = Date()
      print("tick hover=\(hover) drag=\(dragging) roam=\(roamEnabled) reduce=\(reduceMotionEnabled) running=\(currentState.running) dir=\(walkDir) next=\(nextAction.timeIntervalSinceNow) frame=\(window?.frame ?? .zero)")
      fflush(stdout)
    }
    guard roamEnabled, !reduceMotionEnabled, !dragging, !hover, !currentState.running, let window else { return }
    let now = Date()
    if now >= nextAction {
      if walkDir == 0 {
        setWalk(Int.random(in: 0...1) == 0 ? -1 : 1)
        nextAction = now.addingTimeInterval(Double.random(in: 1.0...3.6))
      } else {
        setWalk(0)
        nextAction = now.addingTimeInterval(Double.random(in: 2.0...6.0))
      }
    }
    if walkDir != 0 {
      let step = 1.15
      let bounds = area()
      var origin = window.frame.origin
      origin.x = max(bounds.minX, min(origin.x + CGFloat(walkDir) * step, bounds.maxX - windowWidth))
      window.setFrameOrigin(origin)
    }
  }

  private func startStdin() {
    FileHandle.standardInput.readabilityHandler = { [weak self] handle in
      guard let self else { return }
      let data = handle.availableData
      if data.isEmpty {
        DispatchQueue.main.async { NSApp.terminate(nil) }
        return
      }
      self.stdinBuffer.append(data)
      while let newline = self.stdinBuffer.firstIndex(of: 10) {
        let line = self.stdinBuffer.prefix(upTo: newline)
        self.stdinBuffer.removeSubrange(...newline)
        guard let message = try? JSONDecoder().decode(PetState.self, from: line) else { continue }
        DispatchQueue.main.async {
          self.currentState = message
          self.setWalk(0)
          self.nextAction = Date().addingTimeInterval(2.4)
          self.evaluate("state", ["state": message.state, "running": message.running])
        }
      }
    }
  }

  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    switch message.name {
    case "ready":
      notifyHost(["type": "ready"])
      evaluate("state", ["state": currentState.state, "running": currentState.running])
      evaluate("roam", ["enabled": roamEnabled, "notify": false, "reducedMotion": reduceMotionEnabled])
      evaluate("reducedMotion", reduceMotionEnabled)
      updateCursorAndHover()
    case "rendererError":
      rendererFailed(String(describing: message.body))
    case "dragStart":
      dragging = true
      let mouse = NSEvent.mouseLocation
      let origin = window?.frame.origin ?? .zero
      dragOffset = NSPoint(x: mouse.x - origin.x, y: mouse.y - origin.y)
      hover = true
      applyMousePolicy()
      setWalk(0)
    case "dragMove":
      guard dragging, let dragOffset, let window else { return }
      let mouse = NSEvent.mouseLocation
      let bounds = area()
      let x = max(bounds.minX, min(mouse.x - dragOffset.x, bounds.maxX - windowWidth))
      let y = max(bounds.minY, min(mouse.y - dragOffset.y, bounds.maxY - windowHeight))
      window.setFrameOrigin(NSPoint(x: x, y: y))
    case "dragEnd":
      dragging = false
      dragOffset = nil
      nextAction = Date().addingTimeInterval(5)
      applyMousePolicy()
      updateCursorAndHover()
    case "roamToggle":
      roamEnabled.toggle()
      setWalk(0)
      nextAction = Date().addingTimeInterval(1.8)
      evaluate("roam", ["enabled": roamEnabled, "notify": true, "reducedMotion": reduceMotionEnabled])
    default:
      break
    }
  }
}

private let app = NSApplication.shared
private let delegate = DesktopPet()
app.delegate = delegate
app.run()
