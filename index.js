/**
 * dsh-hdd-console — Host 半。
 *
 * 只做三件事：
 *   GET /dsh-hdd-console/assets/<path>   本项目静态资源（牌匾、图标、以后的状态照片）
 *   GET /dsh-hdd-console/health          Client 是否加载、是否已接管 sidebar
 *   GET|POST /dsh-hdd-console/diag       Client 自检报告（快照形状、座位声明、错误）
 *
 * 不注册工具、不改模型、不写会话。真正的交互全部在 client.js。
 */
import { spawn } from 'node:child_process'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply as applySkinHost } from './skin/index.js'

const ROOT = dirname(fileURLToPath(import.meta.url))
const ASSETS = resolve(ROOT, 'assets')
const SKIN_CLIENT = resolve(ROOT, 'skin/client.js')
const PKG = 'dsh-hdd-console'
const RUN_AT = Date.now()

/** 磁盘上的 client.js BUILD；读不到时为 0。 */
function diskBuild() {
  const hit = /const BUILD = (\d+)/.exec(readFileSync(new URL('./client.js', import.meta.url), 'utf8'))
  return hit ? Number(hit[1]) : 0
}

/** 本地克隆时返回短 commit；从包安装、没有 .git 时返回空字符串。 */
function gitCommit() {
  try {
    const git = join(ROOT, '.git')
    const head = readFileSync(join(git, 'HEAD'), 'utf8').trim()
    if (!head.startsWith('ref: ')) return head.slice(0, 7)
    const ref = head.slice(5)
    if (existsSync(join(git, ref))) return readFileSync(join(git, ref), 'utf8').trim().slice(0, 7)
    const row = readFileSync(join(git, 'packed-refs'), 'utf8').split('\n').find((line) => line.endsWith(' ' + ref))
    return row ? row.slice(0, 7) : ''
  } catch {
    return ''
  }
}

/** Host 启动时加载的版本。更新文件后没有重启 DSH，它会与磁盘上的不同。 */
const HOST = { build: 0, version: '', commit: gitCommit() }
try { HOST.build = diskBuild() } catch { /* 忽略 */ }
try { HOST.version = String(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version || '') } catch { /* 忽略 */ }

let CLIENT_DIAG = null
let DEV_MODE = { replace: false, shell: false, palette: null, search: null, settings: null, workspaceMenu: false, reload: null }

const TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
}

function typeOf(file) {
  const dot = file.lastIndexOf('.')
  return (dot >= 0 && TYPES[file.slice(dot).toLowerCase()]) || 'application/octet-stream'
}

function sendJson(res, status, value) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(value))
}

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
  res.setHeader('content-type', typeOf(file))
  res.setHeader('cache-control', 'public, max-age=300')
  res.setHeader('content-length', String(stat.size))
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(file).pipe(res)
}

const KNOCKKNOCK_PROMPT = `## 敲敲选择卡（ask_user_question）偏好

- 当任务存在 **2–4 个离散且有实质差异的方向** 需要用户拍板时——例如多方案取舍、视觉/交互风格选择、大改动前的模式确认、或完成一阶段后选择下一步打磨重点——优先调用 \`ask_user_question\` 弹出选择卡，而不是只在纯文本里问「你要 A 还是 B？」。
- 选项控制在 **2–4 个**，第一项放推荐方案并在 label 末尾加 \`(Recommended)\`，每个选项配一句简洁清晰的取舍说明；问题本身写短、写直白，方便在顶部黑胶囊中一眼读懂。
- 明确单一的小修补、事实问答、或用户已指定具体做法时直接执行，不要为了弹卡而多此一举打断流程。`

export const inject = ['webServer', 'systemPrompt']

export function apply(ctx) {
  if (ctx.systemPrompt && typeof ctx.systemPrompt.section === 'function') {
    ctx.effect(() =>
      ctx.systemPrompt.section({
        name: 'hdd-knockknock-choice',
        order: 9010,
        text: KNOCKKNOCK_PROMPT,
      }),
    )
  }
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/version`,
      handler: (req, res) => {
        try {
          const build = diskBuild()
          const forceReload = DEV_MODE.reload === true
          if (forceReload) DEV_MODE.reload = null
          sendJson(res, 200, {
            build: forceReload ? Number.MAX_SAFE_INTEGER : build,
            hostBuild: HOST.build,
            version: HOST.version,
            commit: HOST.commit,
          })
        } catch (error) {
          sendJson(res, 500, { error: String(error && error.message ? error.message : error) })
        }
      },
    }),
  )

  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/dev-mode`,
      handler: (req, res) => {
        if (req.method === 'GET') {
          sendJson(res, 200, { ...DEV_MODE, at: Date.now() })
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method not allowed' })
          return
        }
        let body = ''
        req.on('data', (chunk) => { body += chunk })
        req.on('end', () => {
          try {
            const value = body ? JSON.parse(body) : {}
            if (Object.prototype.hasOwnProperty.call(value, 'replace')) DEV_MODE.replace = !!value.replace
            if (Object.prototype.hasOwnProperty.call(value, 'workspaceMenu')) DEV_MODE.workspaceMenu = !!value.workspaceMenu
            if (Object.prototype.hasOwnProperty.call(value, 'shell')) DEV_MODE.shell = !!value.shell
            if (Object.prototype.hasOwnProperty.call(value, 'palette')) DEV_MODE.palette = typeof value.palette === 'boolean' ? value.palette : null
            if (Object.prototype.hasOwnProperty.call(value, 'search')) DEV_MODE.search = typeof value.search === 'string' ? value.search : null
            if (Object.prototype.hasOwnProperty.call(value, 'settings')) DEV_MODE.settings = typeof value.settings === 'boolean' ? value.settings : null
            if (Object.prototype.hasOwnProperty.call(value, 'reload')) DEV_MODE.reload = value.reload === true ? true : null
            sendJson(res, 200, { ok: true, ...DEV_MODE })
          } catch (error) {
            sendJson(res, 400, { error: String(error && error.message ? error.message : error) })
          }
        })
      },
    }),
  )

  // 本机自定义壁纸存储：避免撑爆浏览器 localStorage，刷新/重启后永久保留。
  const CUSTOM_BG_FILE = join(ROOT, '.user-bg.bin')
  const CUSTOM_BG_META = join(ROOT, '.user-bg.meta')
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/custom-bg`,
      handler: (req, res) => {
        if (req.method === 'GET') {
          try {
            if (!existsSync(CUSTOM_BG_FILE)) {
              sendJson(res, 404, { ok: false, reason: 'no custom background' })
              return
            }
            const mime = existsSync(CUSTOM_BG_META)
              ? String(readFileSync(CUSTOM_BG_META, 'utf8') || '').trim() || 'image/webp'
              : 'image/webp'
            const buf = readFileSync(CUSTOM_BG_FILE)
            res.statusCode = 200
            res.setHeader('content-type', mime)
            res.setHeader('cache-control', 'no-store')
            res.end(buf)
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error && error.message ? error.message : error) })
          }
          return
        }
        if (req.method === 'DELETE') {
          try { if (existsSync(CUSTOM_BG_FILE)) unlinkSync(CUSTOM_BG_FILE) } catch { /* 忽略 */ }
          try { if (existsSync(CUSTOM_BG_META)) unlinkSync(CUSTOM_BG_META) } catch { /* 忽略 */ }
          sendJson(res, 200, { ok: true, cleared: true })
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method not allowed' })
          return
        }
        const chunks = []
        let total = 0
        let aborted = false
        req.on('data', (chunk) => {
          total += chunk.length
          if (total > 16 * 1024 * 1024) {
            aborted = true
            sendJson(res, 413, { ok: false, error: 'image too large' })
            req.destroy()
            return
          }
          chunks.push(chunk)
        })
        req.on('end', () => {
          if (aborted) return
          try {
            const raw = Buffer.concat(chunks).toString('utf8')
            const payload = raw ? JSON.parse(raw) : {}
            if (!payload.dataUrl) {
              try { if (existsSync(CUSTOM_BG_FILE)) unlinkSync(CUSTOM_BG_FILE) } catch { /* 忽略 */ }
              try { if (existsSync(CUSTOM_BG_META)) unlinkSync(CUSTOM_BG_META) } catch { /* 忽略 */ }
              sendJson(res, 200, { ok: true, cleared: true })
              return
            }
            const m = String(payload.dataUrl).match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i)
            if (!m) {
              sendJson(res, 400, { ok: false, error: 'invalid image dataUrl' })
              return
            }
            const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase()
            const buf = Buffer.from(m[2], 'base64')
            writeFileSync(CUSTOM_BG_FILE, buf)
            writeFileSync(CUSTOM_BG_META, mime, 'utf8')
            sendJson(res, 200, { ok: true, size: buf.length, mime })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
          }
        })
      },
    }),
  )

  // 侧栏图标包实时直读（assets/icons/zzz-pack/*.svg）+ 用户上传的逐面板自定义图标持久化。
  const ZZZ_PACK_DIR = join(ASSETS, 'icons', 'zzz-pack')
  const CUSTOM_ICONS_FILE = join(ROOT, '.user-panel-icons.json')
  const readCustomIcons = () => {
    try {
      if (!existsSync(CUSTOM_ICONS_FILE)) return {}
      const parsed = JSON.parse(readFileSync(CUSTOM_ICONS_FILE, 'utf8') || '{}')
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  const sanitizeSvg = (raw) => {
    const text = String(raw || '').trim()
    if (!/<svg[\s>]/i.test(text)) return ''
    return text
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
  }
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/icons`,
      handler: (req, res) => {
        if (req.method === 'GET') {
          try {
            const pack = []
            if (existsSync(ZZZ_PACK_DIR)) {
              const files = readdirSync(ZZZ_PACK_DIR).filter((f) => /\.svg$/i.test(f)).sort()
              for (const file of files) {
                const id = file.replace(/\.svg$/i, '')
                const svg = sanitizeSvg(readFileSync(join(ZZZ_PACK_DIR, file), 'utf8'))
                if (svg) pack.push({ id, svg })
              }
            }
            sendJson(res, 200, { ok: true, pack, custom: readCustomIcons(), packDir: 'assets/icons/zzz-pack/' })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error && error.message ? error.message : error) })
          }
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method not allowed' })
          return
        }
        let body = ''
        let aborted = false
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 2 * 1024 * 1024) {
            aborted = true
            sendJson(res, 413, { ok: false, error: 'icon too large' })
            req.destroy()
          }
        })
        req.on('end', () => {
          if (aborted) return
          try {
            const payload = body ? JSON.parse(body) : {}
            const panelId = String(payload.panelId || '').trim()
            if (!panelId) {
              sendJson(res, 400, { ok: false, error: 'missing panelId' })
              return
            }
            const store = readCustomIcons()
            if (payload.action === 'clear' || !payload.data) {
              delete store[panelId]
              writeFileSync(CUSTOM_ICONS_FILE, JSON.stringify(store, null, 2), 'utf8')
              sendJson(res, 200, { ok: true, custom: store })
              return
            }
            const data = String(payload.data)
            if (payload.kind === 'svg') {
              const svg = sanitizeSvg(data)
              if (!svg) { sendJson(res, 400, { ok: false, error: 'invalid svg' }); return }
              store[panelId] = { kind: 'svg', data: svg }
            } else if (/^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(data)) {
              store[panelId] = { kind: 'img', data }
            } else {
              sendJson(res, 400, { ok: false, error: 'unsupported icon format' })
              return
            }
            writeFileSync(CUSTOM_ICONS_FILE, JSON.stringify(store, null, 2), 'utf8')
            sendJson(res, 200, { ok: true, custom: store })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
          }
        })
      },
    }),
  )

  // 救援路由：Client 源码被误删时，从 clientModules 内存里的上一版 bundle 取回。
  try {
    ctx.inject(['clientModules'], (scoped) => {
      scoped.effect(() =>
        scoped.webServer.register({
          kind: 'exact',
          path: `/${PKG}/recover`,
          handler: async (req, res) => {
            try {
              const graph = scoped.clientModules.graph()
              const rows = Array.isArray(graph) ? graph : (graph && (graph.entries || graph.rows || graph.list)) || []
              const target = new URL(req.url ?? '/', 'http://localhost').searchParams.get('id') || PKG
              const entry = rows.find((row) => row.id === target) || rows.find((row) => String(row.id).includes(target))
              if (!entry || !entry.url) {
                sendJson(res, 404, { error: 'no cached bundle entry', graphKeys: graph && Object.keys(graph), ids: rows.map((row) => row.id).slice(0, 20) })
                return
              }
              const response = await scoped.clientModules.fetchBundle(new Request('http://dsh.invalid' + entry.url))
              const text = await response.text()
              res.statusCode = 200
              res.setHeader('content-type', 'text/plain; charset=utf-8')
              res.setHeader('cache-control', 'no-store')
              res.end(text)
            } catch (error) {
              sendJson(res, 500, { error: String(error && error.message ? error.message : error) })
            }
          },
        }),
      )
    })
  } catch {
    /* 无 clientModules 时跳过 */
  }

  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/health`,
      handler: (req, res) => {
        sendJson(res, 200, {
          ok: true,
          package: PKG,
          runId: process.pid + '-' + RUN_AT,
          assets: ASSETS,
          clientReport: CLIENT_DIAG ? { at: CLIENT_DIAG.at, build: CLIENT_DIAG.report && CLIENT_DIAG.report.build } : null,
        })
      },
    }),
  )

  // 游戏原版语音 + 原版台词清单（实时读取磁盘，放入新音频并登记即可生效，不走 AI TTS 合成）。
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/voice-manifest`,
      handler: (req, res) => {
        if (req.method !== 'GET') {
          sendJson(res, 405, { ok: false })
          return
        }
        try {
          const manifestPath = join(ASSETS, 'scene', 'voice', 'manifest.json')
          const data = JSON.parse(readFileSync(manifestPath, 'utf8'))
          sendJson(res, 200, { ok: true, manifest: data })
        } catch (error) {
          sendJson(res, 200, { ok: false, error: String(error && error.message ? error.message : error), manifest: null })
        }
      },
    }),
  )

  // 原版语音兜底播放：浏览器自动播放策略拦截时，由宿主进程使用 macOS afplay 播放。
  let greetChild = null
  ctx.effect(() => () => {
    if (greetChild) { try { greetChild.kill() } catch {} greetChild = null }
  })
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/greet`,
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
          const raw = String((body && body.file) || '')
          const file = basename(raw)
          if (!file || file !== raw || !/^[a-zA-Z0-9._\-\u4e00-\u9fff]+\.(wav|mp3|ogg|m4a)$/i.test(file)) {
            sendJson(res, 400, { ok: false, reason: 'bad file' })
            return
          }
          const voiceDir = resolve(ASSETS, 'scene', 'voice')
          const audioPath = resolve(voiceDir, file)
          if (!audioPath.startsWith(voiceDir + sep) || !existsSync(audioPath)) {
            sendJson(res, 404, { ok: false, reason: 'audio not found' })
            return
          }
          if (process.platform !== 'darwin') {
            sendJson(res, 200, { ok: false, reason: 'darwin only' })
            return
          }
          if (greetChild) { try { greetChild.kill() } catch {} greetChild = null }
          const child = spawn('afplay', [audioPath], { stdio: 'ignore' })
          greetChild = child
          const clear = () => { if (greetChild === child) greetChild = null }
          child.on('error', clear)
          child.on('exit', clear)
          sendJson(res, 200, { ok: true })
        })
      },
    }),
  )

  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'prefix',
      path: `/${PKG}/diag`,
      handler: (req, res) => {
        if (req.method === 'GET') {
          sendJson(res, 200, CLIENT_DIAG ?? { ok: false, reason: 'no client report yet' })
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method not allowed' })
          return
        }
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 400000) req.destroy()
        })
        req.on('end', () => {
          try {
            CLIENT_DIAG = { ok: true, at: Date.now(), report: JSON.parse(body) }
            sendJson(res, 200, { ok: true })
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
      path: `/${PKG}/assets`,
      handler: (req, res) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const rest = decodeURIComponent(url.pathname.slice(`/${PKG}/assets`.length))
        const file = resolve(ASSETS, '.' + rest)
        if (!file.startsWith(ASSETS + sep)) {
          sendJson(res, 403, { error: 'forbidden' })
          return
        }
        sendFile(req, res, file)
      },
    }),
  )

  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      path: `/${PKG}/skin-client.js`,
      handler: (req, res) => {
        res.setHeader('cache-control', 'no-store')
        sendFile(req, res, SKIN_CLIENT)
      },
    }),
  )

  // 合并加载原 dsh-fairy-hdd Host 能力（/dsh-fairy-hdd/assets、小票机/头像、原生桌面伊埃斯进程）。
  applySkinHost(ctx)
}
