// stop-reason.test.mjs — F2「长跑不中断」：这一轮为什么停，必须能一句话读出来。
//
// ## 用户要求（2026-11-25）
//
// 「长跑不中断」——ROADMAP §6.2 的判据：任何非正常结束都必须落一条可读的停机原因，
// 而不是让用户去读日志、或者干脆重发一遍碰运气。
//
// ## 这条测的是什么
//
// `lib/stop-reason.js:summarizeStop()` 是**纯函数**，因此每一条映射都能离线断言。
// 重点是四类边界，它们各自都能在真机上把排查带偏：
//   ① 主动中止 ≠ 停机（不该给重试建议，用户自己叫停的）；
//   ② 有码但未登记 ⇒ 必须**如实带出 code**，不许回落成「未知错误」；
//   ③ 无码但有现场（复读 / 协议未解析 / 只出思考 / 续跑预算用完）⇒ 要能归因；
//   ④ 正常结束 ≠ 故障（`retryable` 必须是 null 而不是 false —— false 的意思是
//      「别重试」，而这里的意思是「不需要重试」）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeStop, STOP_KINDS } from '../lib/stop-reason.js';

test('★ 0.22.5 有明确错误码：归到「该找谁」并给可执行下一步', () => {
  const lost = summarizeStop({ code: 'WEB_SESSION_LOST' });
  assert.equal(lost.kind, STOP_KINDS.web, '会话丢失属于网页侧');
  assert.equal(lost.retryable, true, '会话丢失重发即可恢复（桥会整段重建）');
  assert.match(lost.headline, /会话/, 'headline 要说清发生了什么');
  assert.match(lost.hint, /重发/, 'hint 必须是可执行动作');

  const login = summarizeStop({ code: 'NEED_LOGIN' });
  assert.equal(login.kind, STOP_KINDS.config);
  assert.equal(login.retryable, false, '未登录重发一万次也不会好——必须明确说不可重试');
  assert.match(login.hint, /登录/, 'hint 要指向真正的出路');

  const watchdog = summarizeStop({ code: 'WEB_NO_PROGRESS' });
  assert.equal(watchdog.kind, STOP_KINDS.web);
  assert.match(watchdog.hint, /deliveryTrace/, '看门狗超时要指向逐层取证，而不是只说「重试」');
});

test('★ 0.22.5 未登记的错误码：如实带出 code，不回落成「未知错误」', () => {
  const r = summarizeStop({ code: 'SOME_FUTURE_CODE' });
  assert.equal(r.kind, STOP_KINDS.unknown);
  assert.match(r.headline, /SOME_FUTURE_CODE/, '必须把原始 code 写进 headline——那是唯一的归因入口');
  assert.equal(r.code, 'SOME_FUTURE_CODE');
  assert.equal(r.retryable, null, '归因不到时不许给重试建议（那是猜）');
  assert.match(r.hint, /issue/, 'hint 要把用户导向补登记，而不是让他自己猜');
});

test('★ 0.22.5 无码但有现场：四种形态各能归因', () => {
  // ① 退化复读
  const rep = summarizeStop({ repeated: true });
  assert.equal(rep.kind, STOP_KINDS.bridge);
  assert.match(rep.headline, /复读/);
  // ② 协议被识别但没解析出调用
  const wh = summarizeStop({ withheld: 812 });
  assert.match(wh.headline, /没能解析|没认出来|解析不出来/, 'withheld>0 要说清「发了但没解析出来」');
  // ③ 只出思考
  const th = summarizeStop({ thinkingOnly: 'wip-settled' });
  assert.match(th.headline, /思考/);
  assert.match(th.headline, /wip-settled/, '把收束原因带进 headline——它是唯一的现场');
  // ④ 续跑预算用完
  const cb = summarizeStop({ continueRounds: 8, continueMax: 8 });
  assert.match(cb.headline, /8 轮预算/, '要把真实轮数写出来，不能只说「预算用完」');
  assert.equal(cb.retryable, true, '保护性收束不是故障，重发有意义');
});

test('★ 0.22.5 主动中止与正常结束都不是「故障」', () => {
  const aborted = summarizeStop({ aborted: true });
  assert.equal(aborted.kind, STOP_KINDS.ok, '主动中止不是停机');
  assert.equal(aborted.retryable, null, '自己叫停的不该建议重试');

  const done = summarizeStop({ endReason: 'finished' });
  assert.equal(done.kind, STOP_KINDS.ok);
  assert.equal(done.retryable, null, '正常结束用 null（不需要重试），不是 false（别重试）');

  // 没有 endReason 也按正常处理——那是「还没开始跑」而不是「失败了」。
  assert.equal(summarizeStop({}).kind, STOP_KINDS.ok);
});

test('★ 0.22.5 兜底：有收束原因但归不到任何一类，如实说出来', () => {
  const r = summarizeStop({ endReason: 'weird-future-reason' });
  assert.equal(r.kind, STOP_KINDS.unknown);
  assert.match(r.headline, /weird-future-reason/, '必须带出真实原因，不能只说「未知」');
  assert.match(r.hint, /lastEndReason/, 'hint 要指向可提供的现场');
});

test('★ 0.22.5 deliveryTrace 只透传不重算', () => {
  const withTrace = summarizeStop({ code: 'WEB_NO_PROGRESS', firstLossAt: 'decoder' });
  assert.match(withTrace.detail, /decoder/, '首个分叉层要透传出来');
  const without = summarizeStop({ code: 'WEB_NO_PROGRESS' });
  assert.equal(without.detail, '', '没有 trace 时留空，不编造');
});
