import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../skin/client.js', import.meta.url), 'utf8')

test('小票标题、标签和数字统一使用安装包自带的绝区零字体，不回退系统等宽字体', () => {
  const font = css.match(/--hdd-ticket-font:([^;]+);/)
  assert.ok(font, '必须定义统一的小票绝区零字体变量')
  const stack = font[1]
  assert.match(stack, /'ZZZ Hongmeng Light'/)
  assert.match(stack, /'ZZZ Hongmeng Bold'/)
  assert.match(stack, /'印品鸿蒙体'/)
  assert.ok(stack.indexOf("'ZZZ Hongmeng Light'") < stack.indexOf("'ZZZ Hongmeng Bold'"), '小票应优先使用绝区零细体')
  assert.doesNotMatch(stack, /Menlo|Consolas|Cascadia|monospace|SFMono/)
  assert.match(css, /@font-face\{[^}]*font-family:'ZZZ Hongmeng Bold';[^}]*zzz-hongmeng-bold\.woff2/)

  for (const selector of ['.hdd-ticket', '.hdd-ticket-title', '.hdd-ticket-row b', '.hdd-ticket-total strong', '.hdd-ticket-sum', '.hdd-ticket-mono', '.hdd-mini-bill-total']) {
    const start = css.indexOf(selector + '{')
    assert.ok(start >= 0, `缺少 ${selector}`)
    const block = css.slice(start, css.indexOf('}', start) + 1)
    assert.match(block, /var\(--hdd-ticket-font\)/, `${selector} 必须使用统一绝区零字体`)
    assert.doesNotMatch(block, /Menlo|monospace|Consolas|Cascadia/, `${selector} 不能再落到系统等宽字体`)
  }
  assert.match(css, /\.hdd-ticket-row b\{[^}]*font-variant-numeric:tabular-nums/)
  assert.match(css, /\.hdd-ticket-total strong\{[^}]*font-variant-numeric:tabular-nums/)
})
