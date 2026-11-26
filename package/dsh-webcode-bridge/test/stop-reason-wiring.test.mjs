// stop-reason-wiring.test.mjs — F2 的**接线**护栏（0.22.5）。
//
// ## 为什么要单独一个文件
//
// `lib/stop-reason.js` 的纯函数判定已经有 `stop-reason.test.mjs` 覆盖。但本仓库最贵的
// 一类返工不是「算法错」，而是「算法对、接线断」——本文件专门钉**四跳齐全**：
//
//   ① index.js 在**轮次真正结束**时记账（正常收束要清空、最终抛错要写入）；
//   ② index.js 的 driverStatus 把现场喂给 summarizeStop 并放进 `stop` 字段；
//   ③ web-control 的**兜底分支**也有 `stop` 位置（给 null，不是编一个「正常」）；
//   ④ client.cjs 真的读它并显示（否则用户还是看不到）。
//
// 四跳缺任何一跳，用户看到的现象都是「这条功能做了但没生效」——而它不会报错。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(path.resolve(here, '../lib/', f), 'utf8');

const index = src('index.js');
const control = src('web-control.js');
const client = src('client.cjs');

test('★ 0.22.5 F2 接线①：index.js 在轮次结束时记账（正常清空 + 失败写入）', () => {
  // 声明与 import
  assert.match(index, /import \{ summarizeStop \} from '\.\/stop-reason\.js'/, '必须 import 纯函数');
  assert.match(index, /let stopScene = null/, '必须有现场容器');
  assert.match(index, /function noteStopScene\(/, '必须有写入入口');
  // 正常收束：必须**清空**上一轮的形态 —— 否则「这次成功了界面还说上次超时」。
  assert.match(index, /noteStopScene\(\{\s*\n\s*reset: true, endReason: 'finished'/,
    '正常收束必须 reset 并记 finished（否则 stop 段永远停在上一轮那次失败）');
  // 最终抛错：取真实持有字段，不引用别的层级的局部量。
  const throwIdx = index.indexOf('noteStopScene({', index.indexOf('noteStopScene({\n              reset: true,\n              endReason: opts.signal'));
  const finalThrow = index.indexOf("endReason: opts.signal?.aborted ? 'aborted' : 'error'");
  assert.ok(finalThrow > 0, '最终抛错点必须记 aborted/error');
  // 反向：不许在这里引用 `withheld`（它是 parseAgentReply 那一层的局部量，
  // 引用会抛 ReferenceError，而 node --check 查不出作用域错误）。
  const seg = index.slice(finalThrow - 400, finalThrow + 200);
  assert.ok(!/withheld\s*:\s*withheld/.test(seg),
    '这一层拿不到 withheld（别层的局部量）——引用它会在运行期抛 ReferenceError');
});

test('★ 0.22.5 F2 接线②：driverStatus 把现场喂给纯函数并放进 stop 字段', () => {
  const i = index.indexOf('stop: summarizeStop({');
  assert.ok(i > 0, 'driverStatus 必须产出 stop 字段');
  const seg = index.slice(i, i + 700);
  for (const k of ['code', 'endReason', 'repeated', 'thinkingOnly', 'firstLossAt']) {
    assert.ok(seg.includes(k + ':'), `summarizeStop 的入参必须带 ${k}`);
  }
  // firstLossAt 必须来自**透传**，不许在这里重算（两处各算一份必然漂移）。
  assert.match(seg, /firstLossAt: stopScene\?\.firstLossAt/, 'deliveryTrace 的结论只透传不重算');
});

test('★ 0.22.5 F2 接线③：兜底分支有 stop 位置，且如实给 null', () => {
  const i = control.indexOf('stop: null,');
  assert.ok(i > 0, 'web-control 的兜底分支必须带 stop 字段（否则独立启动时键缺失）');
  const seg = control.slice(Math.max(0, i - 400), i + 100);
  // 反向：不许给它编一个「正常结束」——那会让独立启动的用户以为从没失败过。
  assert.ok(!/kind: 'ok'/.test(seg), '兜底分支不得编造「正常结束」');
});

test('★ 0.22.5 F2 接线④：面板真的读并显示 stop', () => {
  assert.match(client, /const \[stopInfo, setStopInfo\] = React\.useState\(null\)/, '面板必须有 stop 状态');
  assert.match(client, /s\?\.driver\?\.stop \|\| s\?\.stop/, '两个入口都要读（driver.stop 与顶层 stop）');
  assert.match(client, /st\.kind !== 'ok'/, '只保留「明确不是正常结束」的那一条（正常结束不制造噪音）');
  // 显示位置：连接正常时才由 stop 接管状态词；连接都断了的话，连接态优先。
  const i = client.indexOf('const toolbarStateText');
  const seg = client.slice(i, i + 400);
  assert.match(seg, /stopInfo \? stopInfo\.headline/, '状态词必须能显示停机结论');
  assert.ok(seg.indexOf("connectState.kind === 'ok'") < seg.indexOf('stopInfo ?'),
    '连接态必须优先于停机结论（网页都连不上时，说「上次超时」没有意义）');
  // 同一次轮询：两枚读数都来自 /status，分两次请求会短暂不一致。
  const rb = client.indexOf('const refreshBrowser = React.useCallback');
  const rbSeg = client.slice(rb, rb + 700);
  assert.match(rbSeg, /setBrowserState\(s\.browser\)/, '浏览器就绪度');
  assert.match(rbSeg, /setStopInfo\(/, '停机结论必须走同一个 status 请求');
});
