import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compileWithDarwinSdkFallback, excludeDefaultMacOsSdk, isSwiftSdkMismatch, orderMacOsSdkPaths, runDarwinCompiler } from '../skin/desktop/macos-sdk.js'

const mismatch = "failed to build module 'Swift'; this SDK is not supported by the compiler. Please select a toolchain which matches the SDK"

test('只识别真实 SDK/编译器不匹配，不把普通源码错误当成工具链问题', () => {
  assert.equal(isSwiftSdkMismatch(mismatch), true)
  assert.equal(isSwiftSdkMismatch("error: cannot find 'EOUS' in scope"), false)
  assert.equal(isSwiftSdkMismatch(''), false)
})

test('SDK 候选按版本从新到旧排列，支持 26.10 > 26.5，并忽略 MacOSX.sdk 别名', () => {
  const paths = [
    '/SDKs/MacOSX26.5.sdk',
    '/SDKs/MacOSX.sdk',
    '/SDKs/MacOSX27.0.sdk',
    '/SDKs/MacOSX26.10.sdk',
    '/SDKs/MacOSX26.5.sdk',
    '/SDKs/Notes.txt',
  ]
  assert.deepEqual(orderMacOsSdkPaths(paths), [
    '/SDKs/MacOSX27.0.sdk',
    '/SDKs/MacOSX26.10.sdk',
    '/SDKs/MacOSX26.5.sdk',
  ])
})

test('默认 SDK 通过 MacOSX.sdk 符号链接指向版本目录时也会正确去重', () => {
  const canonicalize = (path) => path === '/SDKs/MacOSX.sdk' ? '/SDKs/MacOSX27.0.sdk' : path
  assert.deepEqual(excludeDefaultMacOsSdk([
    '/SDKs/MacOSX26.5.sdk',
    '/SDKs/MacOSX27.0.sdk',
  ], '/SDKs/MacOSX.sdk', canonicalize), ['/SDKs/MacOSX26.5.sdk'])
})

test('默认 SDK 成功时不枚举或尝试其他版本', async () => {
  const attempts = []
  let discoveries = 0
  const selected = await compileWithDarwinSdkFallback(async (sdk) => {
    attempts.push(sdk)
  }, () => { discoveries += 1; return [] })
  assert.equal(selected, '')
  assert.deepEqual(attempts, [''])
  assert.equal(discoveries, 0)
})

test('复现朋友机器：默认 SDK 27 不匹配时自动回退到可用的 26.5', async () => {
  const attempts = []
  const selected = await compileWithDarwinSdkFallback(async (sdk) => {
    attempts.push(sdk)
    if (!sdk || sdk.includes('27.0')) throw new Error(mismatch)
  }, () => [
    '/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk',
    '/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk',
  ])
  assert.equal(selected, '/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk')
  assert.deepEqual(attempts, ['', '/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk', '/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk'])
})

test('真实报告中的长 module-flags 错误仍能识别 SDK 不匹配', () => {
  const report = "error: failed to build module 'Swift'; this SDK is not supported by the compiler\n"
    + '-enable-library-evolution -module-link-name swiftCore '.repeat(200)
  assert.equal(isSwiftSdkMismatch(report), true)
})

test('普通源码错误立即停止，不逐个 SDK 重试', async () => {
  const attempts = []
  await assert.rejects(compileWithDarwinSdkFallback(async (sdk) => {
    attempts.push(sdk)
    throw new Error("error: cannot find 'EOUS' in scope")
  }, () => ['/SDKs/MacOSX26.5.sdk']), /cannot find 'EOUS'/)
  assert.deepEqual(attempts, [''])
})

test('所有候选均不匹配时保留最后一次真实编译错误', async () => {
  await assert.rejects(compileWithDarwinSdkFallback(async () => {
    throw new Error(mismatch)
  }, () => ['/SDKs/MacOSX27.0.sdk', '/SDKs/MacOSX26.5.sdk']), /SDK is not supported by the compiler/i)
})

test('swiftc 硬超时：kill 失败且没有 close 也会结束，并优先报告 timeout', async () => {
  const child = new EventEmitter()
  child.stderr = new EventEmitter()
  child.kill = () => false
  const start = Date.now()
  await assert.rejects(runDarwinCompiler({
    source: '/project/eous-native.swift',
    outputBase: join(tmpdir(), `dsh-swift-timeout-${process.pid}`),
    spawnProcess: () => child,
    timeoutMs: 25,
  }), (error) => error && error.code === 'ETIMEDOUT' && /timeout/.test(error.message))
  assert.ok(Date.now() - start < 1000, '不能等待 close 才结束')
  assert.equal(isSwiftSdkMismatch('swiftc timeout after 25ms'), false)
})

test('每次 swiftc 尝试使用独立输出，迟退进程不会覆盖后续构建', async () => {
  const outputs = []
  const spawnProcess = (_command, args) => {
    const child = new EventEmitter()
    child.stderr = new EventEmitter()
    child.kill = () => true
    outputs.push(args[args.indexOf('-o') + 1])
    queueMicrotask(() => child.emit('close', 1, null))
    return child
  }
  const options = {
    source: '/project/eous-native.swift',
    outputBase: join(tmpdir(), `dsh-swift-unique-${process.pid}`),
    spawnProcess,
    timeoutMs: 1000,
  }
  await assert.rejects(runDarwinCompiler(options), /swiftc exit 1/)
  await assert.rejects(runDarwinCompiler(options), /swiftc exit 1/)
  assert.notEqual(outputs[0], outputs[1])
})
