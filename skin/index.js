/**
 * dsh-fairy-hdd — Host：本地 assets、诊断，以及伊埃斯原生伴生进程。
 *
 *   GET /dsh-fairy-hdd/assets/<path>   开机片、字体、品牌矢量与伊埃斯脚本
 *   GET/POST /dsh-fairy-hdd/desktop-pet  桌面伴生宠开关与表情状态
 *
 * 皮肤的界面在 client.js 通过 Slot 注入。Host 不注册工具、不改模型、不写会话；
 * 只服务包内文件，并负责创建/回收桌面透明窗。
 */
import { spawn, spawnSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readdirSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileWithDarwinSdkFallback, excludeDefaultMacOsSdk, runDarwinCompiler } from './desktop/macos-sdk.js'

const ROOT = dirname(fileURLToPath(import.meta.url))
/** 宿主进程启动标识：客户端用它判断「这次启动还没问候过」。 */
const RUN_AT = Math.round(Date.now() / 1000)
const ASSETS = resolve(ROOT, 'assets')
const DESKTOP_SOURCE = resolve(ROOT, 'desktop/eous-native.swift')
const DESKTOP_WIN_PROJECT = resolve(ROOT, 'desktop/win/EousNative.csproj')
const DESKTOP_WIN_SOURCES = [
  resolve(ROOT, 'desktop/win/Program.cs'),
  DESKTOP_WIN_PROJECT,
  resolve(ROOT, 'desktop/win/app.manifest'),
  resolve(ROOT, 'desktop/win/NuGet.Config'),
]

/** 最近一次客户端自检报告（只存内存，用于本地核对 DOM 类名命中情况）。 */
let CLIENT_DIAG = null
const CLIENT_DIAGS = new Map()

const DESKTOP_PET = {
  child: null,
  enabled: false,
  state: { state: 'idle', running: false },
  logs: [],
  error: null,
  ready: false,
  readyTimer: null,
  buildPromise: null,
  starting: false,
  blocked: false,
}

function desktopLog(kind, value) {
  const text = String(value || '').trim().slice(0, 500)
  if (!text) return
  DESKTOP_PET.logs.push({ at: Date.now(), kind, text })
  if (DESKTOP_PET.logs.length > 20) DESKTOP_PET.logs.splice(0, DESKTOP_PET.logs.length - 20)
}

function desktopStatus() {
  return {
    ok: true,
    enabled: DESKTOP_PET.enabled,
    running: !!DESKTOP_PET.child,
    ready: DESKTOP_PET.ready,
    building: !!(DESKTOP_PET.buildPromise || DESKTOP_PET.starting),
    phase: !DESKTOP_PET.enabled ? 'disabled' : DESKTOP_PET.child ? DESKTOP_PET.ready ? 'running' : 'starting' : DESKTOP_PET.buildPromise || DESKTOP_PET.starting ? 'building' : DESKTOP_PET.error ? 'error' : 'idle',
    pid: DESKTOP_PET.child && DESKTOP_PET.child.pid ? DESKTOP_PET.child.pid : null,
    state: DESKTOP_PET.state,
    error: DESKTOP_PET.error,
    logs: DESKTOP_PET.logs.slice(-6),
  }
}

function stopDesktopProcess() {
  const child = DESKTOP_PET.child
  DESKTOP_PET.child = null
  DESKTOP_PET.ready = false
  if (DESKTOP_PET.readyTimer) clearTimeout(DESKTOP_PET.readyTimer)
  DESKTOP_PET.readyTimer = null
  if (!child) return
  try { child.stdin.end() } catch { /* 已断开 */ }
  try { child.kill('SIGTERM') } catch { /* 已退出 */ }
}

function nativeExecutable() {
  if (process.platform === 'win32') return windowsNativeExecutable()
  if (process.platform !== 'darwin') return Promise.reject(new Error('原生伊埃斯目前仅支持 macOS 和 Windows'))
  const cache = resolve(homedir(), '.dsh/cache/dsh-fairy-hdd')
  const binary = resolve(cache, 'eous-native')
  mkdirSync(cache, { recursive: true })
  const stale = !existsSync(binary) || statSync(DESKTOP_SOURCE).mtimeMs > statSync(binary).mtimeMs
  if (!stale) return Promise.resolve(binary)
  if (DESKTOP_PET.buildPromise) return DESKTOP_PET.buildPromise

  const temporary = `${binary}.${process.pid}.tmp`
  // 注意：DSH 的隔离模块运行时里，async 函数返回的是可 await 的 thenable，
  // 但不保证带 Promise.prototype.catch/finally（2026-12-22 实测 .catch is not a function）。
  // 因此清理逻辑必须放在 async 函数体内，不要在返回值上链式调用。
  DESKTOP_PET.buildPromise = (async () => {
    try {
      let builtOutput = ''
      const selectedSdk = await compileWithDarwinSdkFallback(async (sdkPath) => {
        desktopLog('build', sdkPath ? `swiftc eous-native.swift -sdk ${sdkPath}` : 'swiftc eous-native.swift (default SDK)')
        builtOutput = await runDarwinCompiler({ source: DESKTOP_SOURCE, outputBase: temporary, sdkPath })
      }, darwinSdkCandidates)
      renameSync(builtOutput, binary)
      if (selectedSdk) desktopLog('build', `compatible macOS SDK selected: ${selectedSdk}`)
      return binary
    } catch (error) {
      try { rmSync(temporary, { force: true }) } catch { /* 忽略临时文件清理失败 */ }
      throw error
    } finally {
      DESKTOP_PET.buildPromise = null
    }
  })()
  return DESKTOP_PET.buildPromise
}

/** 只枚举本机已经安装的 SDK；不下载、不切换系统默认工具链。 */
function darwinSdkCandidates() {
  const commandOutput = (command, args) => {
    try {
      const result = spawnSync(command, args, { encoding: 'utf8', timeout: 4000, windowsHide: true })
      return result && result.status === 0 ? String(result.stdout || '').trim() : ''
    } catch {
      return ''
    }
  }
  const defaultSdk = commandOutput('xcrun', ['--show-sdk-path'])
  const developerDir = commandOutput('xcode-select', ['-p'])
  const roots = new Set([
    '/Library/Developer/CommandLineTools/SDKs',
    '/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs',
  ])
  if (developerDir) roots.add(join(developerDir, 'Platforms/MacOSX.platform/Developer/SDKs'))
  if (process.env.DEVELOPER_DIR) roots.add(join(process.env.DEVELOPER_DIR, 'Platforms/MacOSX.platform/Developer/SDKs'))

  const paths = []
  for (const root of roots) {
    try {
      for (const name of readdirSync(root)) paths.push(join(root, name))
    } catch { /* 不存在的 Xcode / CLT 分支直接跳过 */ }
  }
  const canonicalize = (path) => {
    try { return realpathSync(path) } catch { return resolve(path) }
  }
  return excludeDefaultMacOsSdk(paths, defaultSdk, canonicalize)
}

/** Windows 使用同目录内的 WPF + WebView2 伴生程序；首次启用或源码更新时构建到用户缓存。 */
function windowsNativeExecutable() {
  const rid = process.arch === 'x64' ? 'win-x64' : process.arch === 'arm64' ? 'win-arm64' : ''
  const packaged = rid ? resolve(ROOT, 'desktop/win/publish', rid, 'eous-native.exe') : ''
  // 发布包可携带 self-contained 产物，最终用户无需安装 .NET SDK。
  if (packaged && existsSync(packaged)) return Promise.resolve(packaged)
  const cache = resolve(homedir(), '.dsh/cache/dsh-fairy-hdd/windows')
  const binary = resolve(cache, 'eous-native.exe')
  mkdirSync(cache, { recursive: true })
  const newestSource = Math.max(...DESKTOP_WIN_SOURCES.map((file) => statSync(file).mtimeMs))
  const stale = !existsSync(binary) || newestSource > statSync(binary).mtimeMs
  if (!stale) return Promise.resolve(binary)
  if (DESKTOP_PET.buildPromise) return DESKTOP_PET.buildPromise

  desktopLog('build', 'dotnet build EousNative.csproj (async)')
  const builder = spawn('dotnet', [
    'build', DESKTOP_WIN_PROJECT,
    '--configuration', 'Release',
    '--output', cache,
    '--nologo',
    '--verbosity', 'minimal',
  ], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  let output = ''
  let timedOut = false
  const capture = (chunk) => { output = (output + String(chunk)).slice(-4000) }
  builder.stdout.on('data', capture)
  builder.stderr.on('data', capture)
  const timeout = setTimeout(() => {
    timedOut = true
    try { builder.kill('SIGKILL') } catch { /* 已退出 */ }
  }, 180000)

  const buildPromise = new Promise((resolveBuild, rejectBuild) => {
    builder.once('error', (error) => {
      clearTimeout(timeout)
      rejectBuild(new Error('无法启动 dotnet；Windows 原生伊埃斯需要 .NET 9 SDK：' + error.message))
    })
    builder.once('close', (code, signal) => {
      clearTimeout(timeout)
      if (code === 0 && existsSync(binary)) {
        resolveBuild(binary)
        return
      }
      rejectBuild(new Error(String(output || (timedOut ? 'dotnet build timeout' : `dotnet build exit ${code} ${signal || ''}`)).slice(0, 1600)))
    })
  })
  DESKTOP_PET.buildPromise = buildPromise
  // 同 macOS：不依赖运行时 Promise 的 finally 方法；用 then 的两个回调清理。
  const clearBuild = () => { DESKTOP_PET.buildPromise = null }
  buildPromise.then(clearBuild, clearBuild)
  return buildPromise
}

function writeDesktopState(child) {
  if (!child || !child.stdin || !child.stdin.writable || child.stdin.destroyed) return
  try { child.stdin.write(JSON.stringify(DESKTOP_PET.state) + '\n') } catch (error) {
    desktopLog('stdin', error && error.message ? error.message : error)
  }
}

async function syncDesktopPet() {
  if (!DESKTOP_PET.enabled) {
    stopDesktopProcess()
    return
  }
  const existing = DESKTOP_PET.child
  if (existing) {
    writeDesktopState(existing)
    return
  }
  if (DESKTOP_PET.blocked || DESKTOP_PET.starting) return
  DESKTOP_PET.starting = true
  try {
    const executable = await nativeExecutable()
    // 编译期间的所有状态更新都保存在 DESKTOP_PET.state；完成后只启动一个进程。
    if (!DESKTOP_PET.enabled || DESKTOP_PET.child || DESKTOP_PET.blocked) return
    const child = spawn(executable, [], {
      env: { ...process.env, DSH_FAIRY_HDD_ROOT: ROOT },
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: false,
    })
    DESKTOP_PET.child = child
    DESKTOP_PET.ready = false
    DESKTOP_PET.error = null
    let childError = null
    let stdoutBuffer = ''
    // write() 的 EPIPE 是异步 error 事件，try/catch 无法代替监听器。
    child.stdin.on('error', (error) => desktopLog('stdin', error && error.message ? error.message : error))
    child.stdout.on('data', (chunk) => {
      stdoutBuffer += String(chunk)
      const lines = stdoutBuffer.split('\n')
      stdoutBuffer = lines.pop() || ''
      for (const line of lines) {
        let message = null
        try { message = JSON.parse(line) } catch { /* 普通 stdout 日志 */ }
        if (!message || DESKTOP_PET.child !== child) {
          if (line.trim()) desktopLog('stdout', line)
          continue
        }
        if (message.type === 'ready') {
          DESKTOP_PET.ready = true
          if (DESKTOP_PET.readyTimer) clearTimeout(DESKTOP_PET.readyTimer)
          DESKTOP_PET.readyTimer = null
          if (!childError) DESKTOP_PET.error = null
          desktopLog('ready', 'renderer initialized')
        } else if (message.type === 'renderer-error') {
          childError = String(message.message || '原生渲染器初始化失败').slice(0, 500)
          DESKTOP_PET.error = childError
          desktopLog('renderer', childError)
        }
      }
    })
    child.stderr.on('data', (chunk) => desktopLog('stderr', chunk))
    child.on('error', (error) => {
      childError = String(error && error.message ? error.message : error)
      if (DESKTOP_PET.child === child) DESKTOP_PET.error = childError
      desktopLog('error', childError)
    })
    child.on('close', (code, signal) => {
      const unexpected = DESKTOP_PET.child === child
      if (unexpected) {
        DESKTOP_PET.child = null
        DESKTOP_PET.ready = false
        if (DESKTOP_PET.readyTimer) clearTimeout(DESKTOP_PET.readyTimer)
        DESKTOP_PET.readyTimer = null
        if (DESKTOP_PET.enabled) {
          DESKTOP_PET.error = childError || `原生伊埃斯已退出 code=${code} signal=${signal || ''}`
          DESKTOP_PET.blocked = true
        }
      }
      desktopLog('exit', `code=${code} signal=${signal || ''}`)
    })
    DESKTOP_PET.readyTimer = setTimeout(() => {
      if (DESKTOP_PET.child !== child || DESKTOP_PET.ready) return
      childError = '原生伊埃斯渲染就绪超时'
      DESKTOP_PET.error = childError
      DESKTOP_PET.blocked = true
      desktopLog('ready', childError)
      try { child.kill('SIGTERM') } catch { /* close 会继续清理 */ }
    }, 10000)
    desktopLog('spawn', `pid=${child.pid || 0}`)
    writeDesktopState(child)
  } catch (error) {
    DESKTOP_PET.error = String(error && error.message ? error.message : error)
    // 构建失败后停下，等用户关闭再开启；否则每次对话状态变化都会把所有 SDK 重编一遍。
    DESKTOP_PET.blocked = true
    desktopLog('error', DESKTOP_PET.error)
  } finally {
    DESKTOP_PET.starting = false
  }
}

let DESKTOP_EXIT_HOOK = false
function ensureDesktopExitHook() {
  if (DESKTOP_EXIT_HOOK) return
  DESKTOP_EXIT_HOOK = true
  process.once('exit', stopDesktopProcess)
}

const TYPES = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
}

function typeOf(file) {
  const dot = file.lastIndexOf('.')
  return (dot >= 0 && TYPES[file.slice(dot).toLowerCase()]) || 'application/octet-stream'
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(body)
}

/** 发文件：视频要支持 Range，否则桌面端拖动进度条会整段重下。 */
function sendFile(req, res, file) {
  let stat
  try {
    stat = statSync(file)
  } catch {
    sendJson(res, 404, { error: 'not found' })
    return
  }
  if (!stat.isFile()) {
    sendJson(res, 404, { error: 'not found' })
    return
  }
  const size = stat.size
  const type = typeOf(file)
  const range = req.headers.range
  res.setHeader('content-type', type)
  res.setHeader('accept-ranges', 'bytes')
  res.setHeader('cache-control', 'public, max-age=300')
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
    if (match) {
      const start = match[1] === '' ? size - Number(match[2]) : Number(match[1])
      const end = match[1] === '' || match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < size) {
        res.statusCode = 206
        res.setHeader('content-range', `bytes ${start}-${end}/${size}`)
        res.setHeader('content-length', String(end - start + 1))
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        createReadStream(file, { start, end }).pipe(res)
        return
      }
      res.statusCode = 416
      res.setHeader('content-range', `bytes */${size}`)
      res.end()
      return
    }
  }
  res.statusCode = 200
  res.setHeader('content-length', String(size))
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(file).pipe(res)
}

export const inject = ['webServer']

export function apply(ctx) {
  ensureDesktopExitHook()
  ctx.effect(() => () => {
    DESKTOP_PET.enabled = false
    stopDesktopProcess()
  })

  // 诊断用：宿主是否真的把本包的 Client 模块编进了启动图。
  // 只读，不暴露任何凭据；clientModules 不在（例如无 Web 层的 profile）时不注册。
  try {
    ctx.inject(['clientModules'], (scoped) => {
      scoped.effect(() =>
        scoped.webServer.register({
          kind: 'exact',
          path: '/dsh-fairy-hdd/health',
          handler: (_req, res) => {
            const report = { ok: true, package: 'dsh-fairy-hdd', runId: process.pid + '-' + RUN_AT }
            try {
              const graph = JSON.stringify(scoped.clientModules.graph())
              report.graphBytes = graph.length
              report.inGraph = graph.includes('dsh-fairy-hdd')
              try {
                const clientPath = scoped.clientModules.clientPath('dsh-fairy-hdd')
                // 不把本机绝对路径发到接口上，只报文件大小
                report.clientBytes = clientPath ? statSync(clientPath).size : 0
              } catch {
                report.clientBytes = null
              }
            } catch (error) {
              report.error = String(error && error.message ? error.message : error)
            }
            sendJson(res, 200, report)
          },
        }),
      )
    })
  } catch {
    /* 没有 clientModules 时跳过诊断路由 */
  }

  // 开机问候语音兜底（Lord 原版同思路）：浏览器自动播放被策略拦下时，
  // 由宿主进程直接 afplay 这段 wav（macOS 原生，不受浏览器策略限制）。
  let greetChild = null
  ctx.effect(() => () => {
    if (greetChild) { try { greetChild.kill() } catch {} greetChild = null }
  })
  try {
    ctx.effect(() =>
      ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-fairy-hdd/greet',
        handler: (req, res) => {
          if (req.method !== 'POST') {
            sendJson(res, 405, { ok: false })
            return
          }
          const chunks = []
          let size = 0
          req.on('data', (chunk) => {
            size += chunk.length
            if (size > 2048) { req.destroy(); return }
            chunks.push(chunk)
          })
          req.on('end', () => {
            let body = {}
            try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { body = {} }
            if (body && body.stop) {
              if (greetChild) { try { greetChild.kill() } catch {} greetChild = null }
              sendJson(res, 200, { ok: true, stopped: true })
              return
            }
            const file = String((body && body.file) || '')
            if (!/^(greet-(morning|noon|afternoon|evening|night)|greet)\.wav$/.test(file)) {
              sendJson(res, 400, { ok: false, reason: 'bad file' })
              return
            }
            if (process.platform !== 'darwin') {
              sendJson(res, 200, { ok: false, reason: 'darwin only' })
              return
            }
            if (greetChild) { try { greetChild.kill() } catch {} greetChild = null }
            const wav = join(ASSETS, 'scene', 'voice', file)
            const child = spawn('afplay', [wav], { stdio: 'ignore' })
            greetChild = child
            const clear = () => { if (greetChild === child) greetChild = null }
            // 没有 error 监听时，afplay 启动失败会让整个 Host 崩溃。
            child.on('error', clear)
            child.on('exit', clear)
            sendJson(res, 200, { ok: true })
          })
        },
      }),
    )
  } catch (error) {
    // 不能静默：这里曾因漏写 ctx. 而一直没注册上，却没有任何日志。
    console.warn('[dsh-fairy-hdd] greet 路由注册失败', error)
  }

  // 客户端自检回执：页面把「哪些选择器命中了、伊埃斯有没有起来」POST 回来，
  // 方便在拿不到浏览器控制权时核对实机状态。只收本地同源请求，不落盘。
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: '/dsh-fairy-hdd/diag',
      handler: (req, res) => {
        if (req.method === 'GET') {
          const url = new URL(req.url ?? '/', 'http://localhost')
          if (url.searchParams.get('all') === '1') {
            sendJson(res, 200, { ok: true, reports: Array.from(CLIENT_DIAGS.values()) })
          } else {
            sendJson(res, 200, CLIENT_DIAG || { ok: false, reason: 'no client report yet' })
          }
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method not allowed' })
          return
        }
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 200000) req.destroy()
        })
        req.on('end', () => {
          try {
            const report = JSON.parse(body)
            const instance = String(report.instance || 'legacy')
            CLIENT_DIAG = { ok: true, at: Date.now(), instance, report }
            CLIENT_DIAGS.delete(instance)
            CLIENT_DIAGS.set(instance, CLIENT_DIAG)
            while (CLIENT_DIAGS.size > 20) CLIENT_DIAGS.delete(CLIENT_DIAGS.keys().next().value)
            sendJson(res, 200, { ok: true })
          } catch (error) {
            sendJson(res, 400, { error: String(error && error.message ? error.message : error) })
          }
        })
      },
    }),
  )

  // 伴生桌宠：Client 只发开关与表情；进程/窗口生命周期全部由 Host 回收。
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: '/dsh-fairy-hdd/desktop-pet',
      handler: (req, res) => {
        if (req.method === 'GET') {
          sendJson(res, 200, desktopStatus())
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method not allowed' })
          return
        }
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 64000) req.destroy()
        })
        req.on('end', () => {
          try {
            const input = JSON.parse(body || '{}')
            if (typeof input.enabled === 'boolean') {
              const wasEnabled = DESKTOP_PET.enabled
              DESKTOP_PET.enabled = input.enabled
              if (!input.enabled || !wasEnabled) {
                DESKTOP_PET.blocked = false
                DESKTOP_PET.error = null
              }
            }
            if (input.state && typeof input.state === 'object') {
              DESKTOP_PET.state = {
                state: String(input.state.state || 'idle').slice(0, 30),
                running: !!input.state.running,
              }
            }
            syncDesktopPet()
            sendJson(res, 200, desktopStatus())
          } catch (error) {
            sendJson(res, 400, { error: String(error && error.message ? error.message : error) })
          }
        })
      },
    }),
  )

  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'prefix',
      path: '/dsh-fairy-hdd/assets',
      handler: (req, res) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const rest = decodeURIComponent(url.pathname.slice('/dsh-fairy-hdd/assets'.length))
        const file = resolve(ASSETS, '.' + rest)
        if (!file.startsWith(ASSETS + sep)) {
          sendJson(res, 403, { error: 'forbidden' })
          return
        }
        sendFile(req, res, file)
      },
    }),
  )
}
