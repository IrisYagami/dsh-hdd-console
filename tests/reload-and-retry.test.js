import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import { apply as applySkin } from '../skin/index.js'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const client = read('../client.js')
const skin = read('../skin/client.js')

function mountSkin() {
  const routes = {}
  const cleanups = []
  applySkin({
    webServer: { register: (route) => { routes[route.path] = route.handler; return () => {} } },
    effect: (run) => { const stop = run(); if (stop) cleanups.push(stop); return stop },
    inject() {},
  })
  return { routes, dispose: () => cleanups.forEach((stop) => stop()) }
}

function call(handler, method, body) {
  return new Promise((resolve) => {
    const req = new EventEmitter()
    req.method = method
    const res = { statusCode: 200, setHeader() {}, end: (text) => resolve({ status: res.statusCode, body: JSON.parse(text) }) }
    handler(req, res)
    if (body !== undefined) { req.emit('data', Buffer.from(JSON.stringify(body))); req.emit('end') }
  })
}

test('greet 路由确实注册到 Host', async () => {
  const host = mountSkin()
  const handler = host.routes['/dsh-fairy-hdd/greet']
  assert.equal(typeof handler, 'function')
  assert.equal((await call(handler, 'GET')).status, 405)
  assert.deepEqual((await call(handler, 'POST', { stop: true })).body, { ok: true, stopped: true })
  assert.equal((await call(handler, 'POST', { file: '../x.wav' })).status, 400)
  host.dispose()
})

test('热重载同 BUILD 时同步复用皮肤工厂，不删除后重新下载', () => {
  assert.doesNotMatch(client, /skinFork\.dispose\(\) \} catch \{ \/\* 忽略 \*\/ \}\s*try \{ delete window\.__HDD_SKIN_FACTORY__/)
})

test('同一个 BUILD 只自动刷新一次，Host 强制刷新不受限', () => {
  const source = client.match(/const shouldReloadFor = \(build\) => \{[\s\S]*?\n        \}/)
  assert.ok(source)
  const store = new Map()
  const sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  const should = vm.runInNewContext(`const BUILD = 10; ${source[0]}; shouldReloadFor`, { sessionStorage })
  assert.deepEqual([9, 10, NaN, 11, 11, 12].map(should), [false, false, false, true, false, true])
  assert.equal(should(Number.MAX_SAFE_INTEGER), true)
  assert.equal(should(Number.MAX_SAFE_INTEGER), true)
})

test('连续 3 次状态请求失败才回退页面伊埃斯', () => {
  assert.match(skin, /if \(transportFailed && desktopFailures\.current < 3\) return/)
})

test('编译失败后不随对话状态反复重编，关闭再开启才重试', { skip: process.platform !== 'darwin' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'hdd-build-'))
  try {
    writeFileSync(join(dir, 'swiftc'), '#!/bin/sh\necho x >> "$HDD_COUNT"\necho "error: broken" >&2\nexit 1\n')
    chmodSync(join(dir, 'swiftc'), 0o755)
    const count = join(dir, 'count')
    const script = `
      const { apply } = await import(${JSON.stringify(new URL('../skin/index.js', import.meta.url).href)})
      const { EventEmitter } = await import('node:events')
      const routes = {}
      apply({ webServer: { register: (r) => { routes[r.path] = r.handler } }, effect: (f) => { f() }, inject() {} })
      const post = async (body) => {
        const req = new EventEmitter(); req.method = 'POST'
        routes['/dsh-fairy-hdd/desktop-pet'](req, { setHeader() {}, end() {} })
        req.emit('data', JSON.stringify(body)); req.emit('end')
        await new Promise((done) => setTimeout(done, 700))
      }
      for (const running of [false, true, false, true]) await post({ enabled: true, state: { state: 'idle', running } })
      await post({ enabled: false }); await post({ enabled: true })
      process.exit()`
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      env: { ...process.env, HOME: dir, HDD_COUNT: count, PATH: `${dir}:${process.env.PATH}` }, encoding: 'utf8', timeout: 20000,
    })
    assert.equal(run.status, 0, run.stderr)
    assert.ok(existsSync(count))
    assert.equal(readFileSync(count, 'utf8').trim().split('\n').length, 2, '首次 1 次 + 手动重试 1 次')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
