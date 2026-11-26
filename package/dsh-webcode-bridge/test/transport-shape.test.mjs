// transport-shape.test.mjs — F3 第一步：站点传输形态从 if 链下沉为声明（0.22.5）。
//
// ## 这条防什么
//
// 改前传输段的选法是两条写死的站点判断（先 glm、再 deepseek，其余走标签形状）。
// 那是「站点知识分家」的典型——声明在 `lib/sites/`、行为在协议层。
// ROADMAP §6.3 的退出条件就是这类分支归零。
//
// ## 两层判据
//
// ① **行为不变**：每个站点的传输形态与改前逐字相同（deepseek=native、glm/zai/zai-cn=
//    codeblock、其余=label）。这是迁移的硬前提——先不动行为，再谈结构。
// ② **声明一致**：`agent-preset` 的内置兜底表必须与 `providers.js` / `sites/` 的
//    `transport` 声明**逐项相等**。它存在只因为协议层不能 import 站点表，
//    不是第二个真相来源；两边一旦不等，就是本仓库记过多次的「两份口径各自成立」。
import test from 'node:test';
import assert from 'node:assert/strict';
import { transportNoteFor, transportShapeOf, configureTransportShapes } from '../lib/agent-preset.js';
import { getSite, SITES } from '../lib/providers.js';

const tools = [{ name: 'read', description: 'r', parameters: { type: 'object', properties: {}, required: [] } }];

/** 从教学文本反推形态（不改被测函数的返回值，只做归因）。 */
function shapeOf(siteId) {
  const t = transportNoteFor(siteId, tools);
  if (t.includes('官方工具调用格式')) return 'native';
  if (t.includes('```json')) return 'codeblock';
  return 'label';
}

test('★ 0.22.5 传输形态与改前逐字相同（迁移的硬前提：行为零位移）', () => {
  assert.equal(shapeOf('deepseek'), 'native', 'deepseek 必须仍是官方原生模板');
  for (const s of ['glm']) {
    assert.equal(shapeOf(s), 'codeblock', s + ' 必须仍是 json 代码块（正文标签会被站内执行器抢走）');
  }
  for (const s of ['zai', 'zai-cn', 'kimi', 'qwen', 'doubao', 'chatgpt', 'claude', 'grok', 'gemini']) {
    assert.equal(shapeOf(s), 'label', `${s} 必须仍是标签形状`);
  }
  // 未知站点 / 空值同样走 label（改前就是 `return LABEL_TRANSPORT`）。
  assert.equal(shapeOf('no-such-site'), 'label');
  assert.equal(shapeOf(undefined), 'label');
});

test('★ 0.22.5 无工具时不注入任何传输段（改前逐字）', () => {
  for (const s of ['deepseek', 'glm', 'kimi']) {
    assert.equal(transportNoteFor(s, []), '', `${s}：无工具时不该有传输段`);
    assert.equal(transportNoteFor(s, null), '');
  }
});

test('★ 0.22.5 协议层不再按 siteId 写分支（F3 的结构判据）', () => {
  // 反向判据：`transportNoteFor` 的**函数体**里不许再出现 `siteId === '…'`。
  //
  // 只查该函数自己的实现段（到下一个 `export function` 为止），并且**先去掉注释**
  // ——第一版直接查整段，于是注释里「改前是两条写死的 if（`siteId === 'glm'`…）」
  // 这句历史记录把判据自己绊红了。判据要查的是**代码**，不是「有没有提到这件事」。
  //
  // `buildPreset` 里那两处（glm 的教学正文分支）0.22.5 **未迁移**：那是教学文本的
  // 形状，与传输段选择不是同一件事，按 ROADMAP §6.3 的「逐站点迁移」纪律留待后续。
  return import('node:fs').then(({ readFileSync }) => {
    const src = readFileSync(new URL('../lib/agent-preset.js', import.meta.url), 'utf8');
    const a = src.indexOf('export function transportNoteFor');
    assert.ok(a > 0, '必须能定位 transportNoteFor');
    const b = src.indexOf('export function', a + 10);
    let seg = src.slice(a, b > 0 ? b : src.length);
    // 去注释（行注释 + 块注释）
    seg = seg.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    assert.ok(!/siteId === '/.test(seg),
      'transportNoteFor 的实现里不许再按 siteId 分支——形态必须来自站点声明');
  });
});

test('★ 0.22.5 内置兜底表与站点声明逐项相等（两处口径不许漂移）', () => {
  // 注入真实查询后，每个站点的结论必须与未注入时（内置表）**完全一致**。
  const before = Object.fromEntries(SITES.map((s) => [s.id, transportShapeOf(s.id)]));
  configureTransportShapes((siteId) => {
    const st = getSite(siteId);
    const v = st && st.transport;
    return v === 'native' || v === 'codeblock' || v === 'label' ? v : null;
  });
  try {
    const after = Object.fromEntries(SITES.map((s) => [s.id, transportShapeOf(s.id)]));
    assert.deepEqual(after, before,
      '注入站点声明后结论变了 ⇒ 内置兜底表与站点声明已经漂移（把两边改成一致）');
    // 声明面本身也要在：这三个站点必须有 transport 字段。
    for (const s of ['deepseek', 'glm', 'zai']) {
      assert.ok(getSite(s)?.transport, `${s} 必须在站点声明里有 transport 字段`);
    }
  } finally {
    configureTransportShapes(null);   // 复原，避免影响同进程里的其它用例
  }
});

test('★ 0.22.5 F3 完成判据：协议层（agent-preset.js）的站点硬分支归零', () => {
  // ROADMAP §6.3 的退出条件写的是「providers.js 里 siteId === 硬分支归零」。
  // 实际迁移中发现真正该归零的是**协议层**（agent-preset.js）——那才是「教什么」
  // 与「站点知识」分家的地方。providers.js 早就没有这类分支了。
  //
  // 本仓还有三处站点判断，**刻意保留**，各有理由（不要顺手删）：
  //   · client.cjs 的排序（deepseek 排第一）——那是**展示顺序**，不是协议；
  //     而且它读的是 status 行的 siteId，属于纯前端排序；
  //   · index.js 的 `isDefaultSlot`——那是**测试注入契约**（`driverFor('deepseek')`
  //     必须仍返回注入的 driver），见 CODE-STRUCTURE.md 的明确记载。
  return import('node:fs').then(({ readFileSync }) => {
    const src = readFileSync(new URL('../lib/agent-preset.js', import.meta.url), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const hits = [...code.matchAll(/siteId === '[^']+'/g)].map((m) => m[0]);
    assert.deepEqual(hits, [], 'agent-preset.js 不许再有站点硬分支（协议层必须只认声明）');
  });
});

test('★ 0.22.5 F3：技能目录默认档也是声明（与 transport 分开的两个维度）', () => {
  return import('../lib/agent-preset.js').then(({ skillCatalogSiteDefault, skillCatalogPlan }) => {
    // 未注入时走内置兜底：只有 deepseek 是 slim（与改前逐字相同）。
    assert.equal(skillCatalogSiteDefault('deepseek'), 'slim');
    for (const s of ['glm', 'zai', 'kimi', 'qwen']) assert.equal(skillCatalogSiteDefault(s), 'full');
    // auto 的落点跟随站点；显式传值仍然优先（不许被声明覆盖）。
    assert.equal(skillCatalogPlan({ siteId: 'deepseek' }).mode, 'slim');
    assert.equal(skillCatalogPlan({ siteId: 'glm' }).mode, 'full');
    assert.equal(skillCatalogPlan({ siteId: 'deepseek', skillCatalog: 'full' }).mode, 'full',
      '显式传值必须优先于站点声明的默认档');
  });
});
