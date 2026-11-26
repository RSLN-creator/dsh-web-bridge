// rebuild-fresh-landing.test.mjs — 重建时把「页面到底落在哪」记成可核对读数（0.22.5）。
//
// ## 这条防的是什么
//
// `gotoFreshChat()` 在「origin 与 pathname 都是根」时会**跳过导航**。于是有两种
// 完全不同的现场在旧实现里长得一模一样（都只记「导航动作发出去了」）：
//
//   A. 真的开了一个新对话                    —— 正常
//   B. 站点 SPA 把根地址**重定向回既有会话**  —— 真实行为（DeepSeek 就这么做）
//
// B 不是故障：`runTurn` 的 noteLanded 正是靠**读页面地址**来记槽的，「落地即落盘」
// 依赖这件事。但它必须**可见**——否则排查时无法区分「重建真的开了新对话」与
// 「重建落到老会话上、上下文可能重复」。
//
// ## 为什么这版是记录而不是拦截
//
// 第一版把它写成了硬判死（页面上仍解析得出会话 id 就不发送）。护栏
// `session-continuity ①c` 当场变红，且它是对的：那条用例保护的正是「站点自动恢复
// 会话 → 仍要把落地会话落盘」。判死会把这条既有行为打掉。所以判据退到读数层：
// 结论进 navTrace 与 warn 日志，由界面与排查的人自己看。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { conversationIdFromUrl, getSite, SITES } from '../lib/providers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.resolve(here, '../lib/browser-driver.js'), 'utf8');

test('★ 0.22.5 重建落地读数：记在 gotoFreshChat 之后，且两种结论都记', () => {
  // 按整个文件定位（分段截取会被分支内部的 `} else {` 打乱）。
  const navIdx = src.indexOf("if (navigate === 'fresh') {");
  assert.ok(navIdx > 0, '必须能找到重建分支');
  const gotoIdx = src.indexOf('gotoFreshChat()', navIdx);
  const recIdx = src.indexOf('const freshLandedId', navIdx);
  const ifIdx = src.indexOf('if (freshLandedId) {', navIdx);
  assert.ok(gotoIdx > 0 && recIdx > 0 && ifIdx > 0, '重建分支里必须有 gotoFreshChat / freshLandedId / 两支判断');
  // ① 读数在导航之后（在此之前页面还停在旧地址上）。
  assert.ok(gotoIdx < recIdx, '落地读数必须发生在 gotoFreshChat 之后');
  // ② 参数顺序必须是 (siteId, url) —— 传反会让它恒为 null，读数永远「正常」。
  assert.match(src.slice(recIdx, recIdx + 200), /conversationIdFromUrl\(siteId, freshUrl\)/,
    'conversationIdFromUrl 的参数顺序必须是 (siteId, url)；传反会让判据静默失效');
  // ③ 两种结论都要留痕（只记坏的那种，就无法证明「正常时真的查过」）。
  const trueBranch = src.slice(ifIdx, src.indexOf('} else {', ifIdx));
  const falseBranch = src.slice(src.indexOf('} else {', ifIdx), src.indexOf('} else {', src.indexOf('} else {', ifIdx) + 10));
  assert.match(trueBranch, /phase: 'fresh-landing'[\s\S]*landedOnConversation: true/,
    '落到既有会话时必须记录（这是「站点重定向」这种真实行为的唯一读数）');
  assert.match(falseBranch, /phase: 'fresh-landing'[\s\S]*landedOnConversation: false/,
    '落到新对话时也必须记录（否则「查过但正常」与「根本没查」无法区分）');
  // ④ 不得把读数写成硬判死：这条路径必须仍然走到发送（既有护栏 ①c 依赖它）。
  assert.ok(!/WEB_SESSION_LOST[^']*重建后页面仍停在旧会话/.test(src),
    '不得把它改回硬判死——站点自动恢复会话是合法行为，判死会打掉「落地即落盘」');
});

test('★ 0.22.5 九个站点的根路径都解析不出会话 id（读数不会恒报「落到老会话」）', () => {
  for (const siteId of Object.keys(SITES)) {
    const st = getSite(siteId);
    if (!st?.origin) continue;
    assert.equal(conversationIdFromUrl(siteId, st.origin + '/'), null,
      `${siteId} 的根路径不该解析出会话 id——否则每次重建都会误报「落到老会话」`);
  }
});

test('★ 0.22.5 真实会话地址能解析出 id（读数不是恒放行）', () => {
  // 三个有真机形状证据的站点各取一条实录地址（出处见 providers.js 的
  // CONVERSATION_URL_SHAPES 注释）。这是「读数有牙」的正面证据。
  assert.equal(conversationIdFromUrl('deepseek',
    'https://chat.deepseek.com/a/chat/s/a1b2c3d4-e5f6-7890-abcd-ef1234567890'),
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890');
  assert.equal(conversationIdFromUrl('kimi',
    'https://www.kimi.com/chat/1a0e26b2-8e72-8a5a-8000-09c279d31e8d'),
  '1a0e26b2-8e72-8a5a-8000-09c279d31e8d');
  assert.equal(conversationIdFromUrl('glm',
    'https://chatglm.cn/main/alltoolsdetail?lang=zh&cid=6aa6f08454b3a5a4e4f64a77'),
  '6aa6f08454b3a5a4e4f64a77');
});
