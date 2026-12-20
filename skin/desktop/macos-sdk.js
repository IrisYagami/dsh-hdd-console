/** 判断 Swift 编译器与默认 SDK 的工具链不匹配，而不是普通源码错误。 */
export function isSwiftSdkMismatch(value) {
  const text = String(value || '')
  return /this SDK is not supported by the compiler/i.test(text)
    || /Please select a toolchain which matches the SDK/i.test(text)
}

/** 只接受带明确版本号的 macOS SDK，按版本从新到旧排列并去重。 */
export function orderMacOsSdkPaths(paths) {
  const rows = []
  const seen = new Set()
  for (const raw of Array.isArray(paths) ? paths : []) {
    const path = String(raw || '').trim()
    if (!path || seen.has(path)) continue
    seen.add(path)
    const name = path.split(/[\\/]/).pop() || ''
    const match = /^MacOSX(\d+(?:\.\d+)*)\.sdk$/i.exec(name)
    if (!match) continue
    const version = match[1].split('.').map((part) => Number(part))
    if (version.some((part) => !Number.isFinite(part))) continue
    rows.push({ path, version })
  }
  rows.sort((a, b) => {
    const length = Math.max(a.version.length, b.version.length)
    for (let index = 0; index < length; index += 1) {
      const diff = (b.version[index] || 0) - (a.version[index] || 0)
      if (diff) return diff
    }
    return a.path.localeCompare(b.path)
  })
  return rows.map((row) => row.path)
}

/** 用调用方提供的 realpath 规则排除默认 SDK，包括 MacOSX.sdk 符号链接别名。 */
export function excludeDefaultMacOsSdk(paths, defaultSdk, canonicalize = (path) => path) {
  const target = defaultSdk ? canonicalize(String(defaultSdk)) : ''
  return orderMacOsSdkPaths(paths).filter((path) => !target || canonicalize(path) !== target)
}

/**
 * 先试系统默认 SDK；仅当错误明确是 SDK/编译器不匹配时才枚举并回退。
 * compile('') 表示默认 SDK，compile('/…/MacOSX26.5.sdk') 表示显式 SDK。
 * 返回成功的 SDK 路径；空字符串表示默认 SDK 直接成功。
 */
export async function compileWithDarwinSdkFallback(compile, discoverCandidates) {
  let firstError
  try {
    await compile('')
    return ''
  } catch (error) {
    if (!isSwiftSdkMismatch(error && error.message ? error.message : error)) throw error
    firstError = error
  }

  const candidates = orderMacOsSdkPaths(await discoverCandidates())
  if (!candidates.length) throw firstError
  let lastError = firstError
  for (const sdkPath of candidates) {
    try {
      await compile(sdkPath)
      return sdkPath
    } catch (error) {
      if (!isSwiftSdkMismatch(error && error.message ? error.message : error)) throw error
      lastError = error
    }
  }
  throw lastError
}

let darwinCompileSequence = 0

/**
 * 运行一次 swiftc。每次尝试使用独立输出，超时立即 reject，再终止进程组；
 * 即使驱动或前端进程迟退，也不会与下一次构建共用目标文件。
 */
export function runDarwinCompiler({ source, outputBase, sdkPath = '', spawnProcess = spawn, timeoutMs = 120000 }) {
  return new Promise((resolveBuild, rejectBuild) => {
    const attemptOutput = `${outputBase}.${Date.now()}.${++darwinCompileSequence}`
    const args = sdkPath ? ['-sdk', sdkPath] : []
    args.push('-O', source, '-o', attemptOutput, '-framework', 'Cocoa', '-framework', 'WebKit')
    const builder = spawnProcess('swiftc', args, {
      stdio: ['ignore', 'ignore', 'pipe'],
      // macOS 上让 swiftc 与 swift-frontend 同组，超时时可以整组回收。
      detached: process.platform === 'darwin',
    })
    let stderrStart = ''
    let stderrEnd = ''
    let settled = false
    const cleanup = () => { try { rmSync(attemptOutput, { force: true }) } catch {} }
    const finish = (error) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      if (error) {
        cleanup()
        rejectBuild(error)
      } else {
        resolveBuild(attemptOutput)
      }
    }
    const terminate = () => {
      try {
        if (process.platform === 'darwin' && builder.pid) process.kill(-builder.pid, 'SIGKILL')
        else builder.kill('SIGKILL')
      } catch {
        try { builder.kill('SIGKILL') } catch {}
      }
    }
    builder.stderr.on('data', (chunk) => {
      const text = String(chunk)
      // Swift 的模块错误常带一条很长的 module-flags 尾行；同时保留首尾，
      // 否则“SDK is not supported by the compiler”可能被截掉，导致无法触发回退。
      if (stderrStart.length < 4000) stderrStart = (stderrStart + text).slice(0, 4000)
      stderrEnd = (stderrEnd + text).slice(-4000)
    })
    const timeout = setTimeout(() => {
      const error = new Error(`swiftc timeout after ${timeoutMs}ms`)
      error.code = 'ETIMEDOUT'
      // 先 settle，不能依赖 kill 成功或 close 到达；超时原因优先于编译 stderr。
      finish(error)
      terminate()
    }, timeoutMs)
    builder.once('error', (error) => finish(error))
    builder.once('close', (code, signal) => {
      if (settled) {
        cleanup()
        return
      }
      if (code === 0) {
        finish()
        return
      }
      const stderr = stderrEnd === stderrStart ? stderrEnd : `${stderrStart}\n${stderrEnd}`
      finish(new Error(String(stderr || `swiftc exit ${code} ${signal || ''}`).slice(0, 8000)))
    })
  })
}
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
