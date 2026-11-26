// status-field-parity.test.mjs — `/status` 两个入口的 driver 字段集必须相等（0.22.5）。
//
// ## 这条防的是一个**真实缺陷**（不是风格问题）
//
// `WEB_NO_PROGRESS` 的报错文本写着：
//
//   交付链首个分叉层=decoder（详见 status().deliveryTrace）
//
// 而 `browser-driver.js:1969` 的 `status()` **确实**产出了 `deliveryTrace`。
// 问题在于 `/status` 有**两条**拼装路径：
//
//   · relay 入口 —— `relay.config.driverStatus()`（index.js），用 `...base` 透传，
//     `deliveryTrace` 在；
//   · 兜底入口 —— `web-control.js` 里的**解构白名单**，`deliveryTrace` **不在**。
//
// 于是用户按报错指引去查，走哪条路径决定他能不能看到——这正是本仓库反复记的
// 「两个入口字段集不一致」那一族（`doc/progress.md` 0.14.0 段记过同一形状）。
//
// ## 判据
//
// 从 `web-control.js` 的解构白名单里取出字段名，逐个确认它在**解构体**里有对应输出。
// 再加一条反向：报错文案里点名让用户去看的字段，必须在白名单里。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const control = readFileSync(path.resolve(here, '../lib/web-control.js'), 'utf8');
const index = readFileSync(path.resolve(here, '../lib/index.js'), 'utf8');
const driver = readFileSync(path.resolve(here, '../lib/browser-driver.js'), 'utf8');

/** 取出兜底入口的解构参数名 + 它后面对象体里实际输出的键。 */
function fallbackShape() {
  const i = control.indexOf('driver: relay?.config?.driverStatus?.() ?? (driver ? (({');
  assert.ok(i > 0, '找不到兜底入口的解构白名单（形状变了就同步改本判据）');
  const close = control.indexOf('}) => ({', i);
  const destructured = control.slice(control.indexOf('(({', i) + 3, close)
    .split(',').map((s) => s.trim()).filter(Boolean);
  // 对象体从 `=> ({` **之后**开始（不是从 close 处的 `({` 前后算）——
  // 第一版用 `indexOf('({', close)` 抓到了解构括号本身，于是所有字段都「缺失」。
  const bodyStart = close + '}) => ({'.length;
  const bodyEnd = control.indexOf('}))(', bodyStart);
  const body = control.slice(bodyStart, bodyEnd > 0 ? bodyEnd : bodyStart + 3000);
  return { destructured, body };
}

/**
 * 该字段在对象体里是否**真的被用上**。
 *
 * 三种形态都算：
 *   · `key: value,`   —— 重命名/原样转出
 *   · `key,`          —— 对象简写
 *   · `key)` / `key.` —— 被加工后输出（如 `conversationCount: Object.keys(conversations).length`）
 *
 * 前两版分别只认第一种和「前两种」，把简写体与加工体里的字段判成了缺失——判据自己
 * 写错了两次。现在改成「字段名在体里作为独立标识符出现过」，判据简单且不会再误伤。
 * 它仍然能抓到真正要防的形态：**解构了但对象体里一次都没提**。
 */
function outputs(body, field) {
  const esc = field.replace(/\$/g, '\\$');
  return new RegExp('(^|[\\s{,(])' + esc + '(?=[\\s,:.})])', 'm').test(body);
}

test('★ 0.22.5 兜底入口：解构出来的每个字段都必须真的被输出', () => {
  const { destructured, body } = fallbackShape();
  assert.ok(destructured.length > 10, `解构字段只有 ${destructured.length} 个，判据可能在空转`);
  const missing = destructured.filter((f) => !outputs(body, f));
  assert.deepEqual(missing, [],
    '这些字段被解构了却没输出（解构白名单加了、对象体忘加 → 读到的永远是 undefined）：\n  ' + missing.join('\n  '));
});

test('★ 0.22.5 报错文案点名的字段，必须在 /status 里真的能读到', () => {
  // 报错里写「详见 status().<字段>」的每一处，都必须能在 driver 段找到同名键。
  const claims = [...index.matchAll(/详见\s*status\(\)\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
  assert.ok(claims.length >= 1, '报错文案里应当有「详见 status().X」的指引（否则这条判据在空转）');
  const { body } = fallbackShape();
  for (const field of new Set(claims)) {
    assert.ok(outputs(body, field),
      `报错让用户去看 status().${field}，但兜底入口的 driver 段没有这个字段 —— 指引指向了空处`);
    // 上游必须真的产出它（否则加了也只是 null）。
    assert.ok(driver.includes(field + ':'), `browser-driver 的 status() 没有产出 ${field}（报错指引无法兑现）`);
  }
});

test('★ 0.22.5 「网页有回复、桥没收到」那一族的五个现场读数都在兜底入口上', () => {
  const { body } = fallbackShape();
  for (const f of ['deliveryTrace', 'thinkingOnlyTurns', 'lastStalledSettle', 'lastActivityAt', 'domReplyChars']) {
    assert.ok(outputs(body, f),
      `${f} 必须在兜底入口的 driver 段里——它是「内容丢在哪一层」的那组读数之一`);
  }
});
