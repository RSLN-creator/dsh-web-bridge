// reconnect-note.test.mjs — 会话重建时给网页模型的那句说明（0.22.5）。
//
// 为什么单独一个文件：这句话是**外发正文**，它的三条约束（不谎称同一条会话、
// 不省略事实、不引入第二种协议）每一条都能被一条断言钉住；而它出错时的症状
// （「重连之后它失忆了」）在真机上要花很长时间才能归因到这一句。
//
// 用户原话（2026-11-25）：「网站重连提示词……都得修复」。
import test from 'node:test';
import assert from 'node:assert/strict';
import { reconnectNote, serializeFirstTurn } from '../lib/agent-preset.js';

test('★ 0.22.5 重建说明：说清「被重置 + 已重放」，且不谎称是原来那条会话', () => {
  const t = reconnectNote({ chars: 12345, sinceLastMs: 5000 });
  // ① 事实：网页侧被重置（三种真实成因都要能对上，不猜是哪一种）。
  assert.match(t, /会话重建/, '必须自称「会话重建」——这是模型据此改变行为的关键词');
  assert.match(t, /被删|过期|风控/, '必须给出重置的成因范围（被删/过期/风控），不能只说「出错了」');
  // ② 事实：上下文已整段重放，且内容一致。
  assert.match(t, /原样重放|完整对话/, '必须说明上下文已重放');
  // ③ 行动：接着做，不重来。
  assert.match(t, /接着/, '必须明确要求「接着此处继续」');
  assert.match(t, /不要重新自我介绍|不要重复确认/, '必须显式禁止重来一遍——那正是失忆症状');
  // ④ 读数：带字符数（可核对），且不谎报。
  assert.match(t, /12345/, '有字符数时必须写出来（排查时它是「重放了多少」的唯一读数）');
  assert.match(t, /5s/, '有间隔时必须写出来（区分「刚重建过」与「很久以前」）');
});

test('★ 0.22.5 重建说明：不引入第二种协议（不被解析成工具调用）', () => {
  const t = reconnectNote({ chars: 900 });
  // 红线 3：协议只有 agent-preset 一处定义。这句是**普通正文**，绝不能带任何
  // 会被 parseAgentReply 抓成调用的形态。
  assert.ok(!/[<>]/.test(t), '不得含任何角度括号（<tool_call> 家族的入口）');
  assert.ok(!/```/.test(t), '不得含代码围栏（GLM 的调用形态走 ```json）');
  assert.ok(!/mcp_action/.test(t), '不得含 mcp_action —— 那是调用信封的字段名');
  assert.ok(!/\{"|\{ "/.test(t), '不得含 JSON 对象字面量（会被当成调用参数）');
});

test('★ 0.22.5 重建说明：零参数也要成句（不出现空读数或 NaN）', () => {
  const t = reconnectNote();
  assert.ok(t.length > 40, '即使没有读数也必须是完整的两三句话');
  assert.ok(!/NaN|undefined|null|\[object/.test(t), '读数为空时不得出现 NaN/undefined 之类的残渣');
  assert.ok(!/0 字符/.test(t), '字符数为 0 时不该写「重放约 0 字符」——那是假读数');
});

test('★ 0.22.5 重建说明：只在该路径出现，首次开会话与增量轮逐字不变', () => {
  const base = { messages: [{ role: 'user', content: 'hi' }], tools: [], siteId: 'deepseek' };
  const plain = serializeFirstTurn(base);
  const rebuilt = serializeFirstTurn({ ...base, reconnectScene: { chars: 3000 } });
  assert.ok(!plain.includes('会话重建'), '首次开会话不得出现重建说明（默认路径零位移）');
  assert.ok(rebuilt.includes('会话重建'), '传了 reconnectScene 就必须带上说明');
  // 说明必须排在 [会话开始] 之前：先交代「这是续接」，再给正文。
  assert.ok(rebuilt.indexOf('会话重建') < rebuilt.indexOf('[会话开始]'),
    '重建说明必须在正文之前——放在后面模型会先按「新任务」读一遍再看到更正');
  // 除说明之外，其余部分逐字相同（不许顺手改写预设正文）。
  assert.ok(rebuilt.includes(plain.trim()), '除重建说明外，重放文本必须与首次开会话逐字一致');
});
