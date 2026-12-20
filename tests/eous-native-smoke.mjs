import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const executable = process.argv[2] || resolve(homedir(), '.dsh/cache/dsh-fairy-hdd/windows/eous-native.exe')
const userData = mkdtempSync(join(tmpdir(), 'dsh-eous-native-smoke-'))
const holdMs = Math.max(0, Number(process.env.DSH_EOUS_SMOKE_HOLD_MS) || 0)
const child = spawn(executable, process.argv.slice(3), {
  env: {
    ...process.env,
    DSH_FAIRY_HDD_ROOT: resolve('skin'),
    DSH_FAIRY_HDD_USERDATA: userData,
    DSH_FAIRY_HDD_DEBUG: '1',
  },
  stdio: ['pipe', 'pipe', 'pipe'],
  windowsHide: true,
})

let stdout = ''
let stderr = ''
let ready = false
let exited = false
let forcedExit = false
let closeGuard = null
let readySettled = false
const closed = new Promise((resolveClose) => {
  child.once('close', (code, signal) => {
    exited = true
    resolveClose({ code, signal })
  })
})
const waitReady = new Promise((resolveReady, rejectReady) => {
  const rejectOnce = (error) => {
    if (readySettled) return
    readySettled = true
    rejectReady(error)
  }
  const timer = setTimeout(() => {
    try { child.kill() } catch {}
    rejectOnce(new Error(`原生伊埃斯 15 秒未就绪\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`))
  }, 15000)
  child.once('error', rejectOnce)
  child.once('close', (code, signal) => {
    clearTimeout(timer)
    if (!ready) rejectOnce(new Error(`原生伊埃斯退出 code=${code} signal=${signal || ''}\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`))
  })
  child.stdout.on('data', (chunk) => {
    const text = String(chunk)
    stdout = (stdout + text).slice(-12000)
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue
      console.log('[stdout]', line)
      try {
        const message = JSON.parse(line)
        if (message.type === 'renderer-error') {
          try { child.kill() } catch {}
          rejectOnce(new Error(String(message.message || 'renderer error')))
        } else if (message.type === 'ready' && !readySettled) {
          ready = true
          readySettled = true
          clearTimeout(timer)
          const finish = () => child.stdin.end(JSON.stringify({ state: 'done', running: false }) + '\n')
          if (holdMs > 0) setTimeout(finish, holdMs)
          else finish()
          resolveReady()
        }
      } catch { /* 普通诊断行 */ }
    }
  })
})
child.stderr.on('data', (chunk) => {
  const text = String(chunk)
  stderr = (stderr + text).slice(-12000)
  console.error('[stderr]', text.trimEnd())
})
child.stdin.on('error', () => {})
child.stdin.write(JSON.stringify({ state: 'idle', running: false }) + '\n')

let failure = null
try {
  await waitReady
  closeGuard = setTimeout(() => {
    if (exited) return
    forcedExit = true
    try { child.kill() } catch {}
  }, 5000)
  const exit = await closed
  if (forcedExit) throw new Error('原生伊埃斯在关闭菜单后仍无法自行退出')
  if (exit.code !== 0) throw new Error(`原生伊埃斯就绪后异常退出 code=${exit.code} signal=${exit.signal || ''}`)
  console.log('EOUS NATIVE SMOKE OK')
} catch (error) {
  failure = error
} finally {
  if (closeGuard) clearTimeout(closeGuard)
  if (!exited) {
    try { child.kill() } catch {}
    await closed
  }
  let cleanupError = null
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      rmSync(userData, { recursive: true, force: true })
      cleanupError = null
      break
    } catch (error) {
      cleanupError = error
      await new Promise((resolveWait) => setTimeout(resolveWait, 150))
    }
  }
  if (cleanupError) {
    if (failure) console.error('[cleanup]', cleanupError.message)
    else failure = cleanupError
  }
}
if (failure) throw failure
