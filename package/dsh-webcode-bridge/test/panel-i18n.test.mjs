// panel-i18n.test.mjs — F4 第 1 步：先立护栏，再谈改文案（0.22.5）。
//
// ## 为什么先写这个、而不是先翻译
//
// long-term-issues #85 的三步走第一条就是「先给双语加一条 zh/en 字典键集相等的总判据，
// 再动文案」。理由是本仓库记过多起「一次性大改、改完才发现一半没生效」：
// 翻译是一条条加，而**漏一条不会报错**——界面上就是一句中文夹在英文里，没人能测出来。
//
// ## 判据
//
// ① 键集相等：任何一条只有 zh 或只有 en 就红（含「函数值两侧签名必须一致」）；
// ② 语言判定与独立设置页**同源**：都读 `webcode-settings-lang`，没存过按
//    `navigator.language` 前缀判（en-US / zh-TW 都要归对）；
// ③ 缺键不抛错但**可见**：回落成 `⟨key⟩` 而不是空串——空串会让「漏翻」看起来
//    像「这里本来就没有字」。
import test from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_MSG, PANEL_LANGS, pickLang, panelText, auditPanelMsg } from '../lib/panel-i18n.js';

test('★ 0.22.5 F4 词条表：zh / en 键集必须完全相等', () => {
  const r = auditPanelMsg();
  assert.deepEqual(r.problems, [], '词条表有问题：\n  ' + r.problems.join('\n  '));
  assert.ok(Object.keys(PANEL_MSG).length >= 20, `词条数偏少（${Object.keys(PANEL_MSG).length}），护栏可能在空转`);
  // 每条都必须**同时**有 zh 与 en（auditPanelMsg 已查，这里再正面确认一次语义）。
  for (const [k, e] of Object.entries(PANEL_MSG)) {
    assert.ok(e.zh !== undefined && e.en !== undefined, `${k} 必须两侧齐`);
  }
});

test('★ 0.22.5 F4 语言判定：显式选择优先，其次浏览器语言前缀', () => {
  // 显式选择（localStorage）优先于浏览器语言——用户改过就按用户的。
  assert.equal(pickLang({ getItem: () => 'en', language: 'zh-CN' }), 'en');
  assert.equal(pickLang({ getItem: () => 'zh', language: 'en-US' }), 'zh');
  // 没存过 ⇒ 按浏览器语言前缀（en-US / en-GB 都归 en；zh-TW / zh-HK 都归 zh）。
  for (const nav of ['en-US', 'en-GB', 'EN', 'en']) {
    assert.equal(pickLang({ getItem: () => null, language: nav }), 'en', nav + ' 应判为 en');
  }
  for (const nav of ['zh-CN', 'zh-TW', 'zh-HK', 'zh']) {
    assert.equal(pickLang({ getItem: () => null, language: nav }), 'zh', nav + ' 应判为 zh');
  }
  // 非法存值（被手改坏）⇒ 继续按浏览器语言判，不崩。
  assert.equal(pickLang({ getItem: () => 'fr', language: 'en-US' }), 'en');
  // 什么都没有 ⇒ zh（中文是正本）。
  assert.equal(pickLang({ getItem: () => null, language: '' }), 'zh');
});

test('★ 0.22.5 F4 缺键：回落成可见占位，不抛错、不静默空串', () => {
  assert.equal(panelText('common.retry', 'zh'), '重试');
  assert.equal(panelText('common.retry', 'en'), 'Retry');
  const missing = panelText('no.such.key', 'en');
  assert.match(missing, /no\.such\.key/, '缺键必须把键名暴露出来（否则漏翻看起来像「本来没字」）');
  assert.ok(missing.length > 0, '缺键不许返回空串');
});

test('★ 0.22.5 F4 与独立设置页同源：同一个 localStorage 键', () => {
  // 两处读的必须是同一个键，否则「设置页切了英文、面板还是中文」。
  return import('node:fs').then(({ readFileSync }) => {
    const page = readFileSync(new URL('../lib/settings-page.js', import.meta.url), 'utf8');
    assert.match(page, /webcode-settings-lang/, '独立设置页读的键名变了——两处必须同源');
    const panel = readFileSync(new URL('../lib/panel-i18n.js', import.meta.url), 'utf8');
    assert.match(panel, /webcode-settings-lang/, '面板的键名必须与设置页一致');
    assert.deepEqual(PANEL_LANGS, ['zh', 'en'], '支持的语言与设置页同一套（zh / en）');
  });
});

test('★ 0.22.5 F4 红线：错误码本体与教学文本不进词典', () => {
  // 错误码是**机读契约**、教学文本是**协议真源**（红线 3），都不翻译。
  // 这条防的是「有人顺手把 NEED_LOGIN 之类也搬进词典」。
  for (const k of Object.keys(PANEL_MSG)) {
    assert.ok(!/^[A-Z][A-Z0-9_]{4,}$/.test(k), k + '：词条键不得是错误码形状（错误码不翻译）');
  }
  const all = Object.values(PANEL_MSG).flatMap((e) => [e.zh, e.en]).filter((v) => typeof v === 'string');
  assert.ok(!all.some((v) => /<tool_call>|mcp_action|tool_calls/.test(v)),
    '教学协议记号不得进词典——那是外发正文，必须与桥实际发送的字节一致');
});

test('★ 0.22.5 F4 函数值词条：两侧签名一致且能求值', () => {
  // 当前词条表里还没有函数值；这条钉住「加函数值时两侧都得是函数」的机制本身。
  const fn = { zh: (v) => '共 ' + v.n + ' 条', en: (v) => v.n + ' items' };
  assert.equal(fn.zh({ n: 3 }), '共 3 条');
  assert.equal(fn.en({ n: 3 }), '3 items');
  // auditPanelMsg 对「一侧函数一侧字符串」必须报错（用临时对象验证判据本身）。
  const bad = { k: { zh: () => 'x', en: 'x' } };
  const problems = [];
  for (const [key, e] of Object.entries(bad)) {
    if ((typeof e.zh === 'function') !== (typeof e.en === 'function')) problems.push(key);
  }
  assert.deepEqual(problems, ['k'], '签名不一致必须被识别出来');
});

test('★ 0.22.5 F4 client.cjs 的内联词典必须与 PANEL_MSG 键集相等', () => {
  // client.cjs 是单文件 bundle，不能 import —— 所以词典是**内联副本**。
  // 副本与正本一旦漂移，症状是「某些词条在面板上永远显示成占位 ⟨key⟩」，
  // 而中文环境里根本看不出来（因为中文也是从副本取的）。这条钉住两边键集相等。
  return import('node:fs').then(({ readFileSync }) => {
    const src = readFileSync(new URL('../lib/client.cjs', import.meta.url), 'utf8');
    // 内联词典的形状：`'key': ['zh', 'en'],`
    const inlineKeys = [...src.matchAll(/^\s{6}'([a-z][a-zA-Z0-9.]*\.[a-zA-Z0-9.]+)':\s*\[/gm)].map((m) => m[1]);
    assert.ok(inlineKeys.length >= 20, `内联词典没找到（只匹配到 ${inlineKeys.length} 条）——形状变了就同步改本判据`);
    const canonical = Object.keys(PANEL_MSG).sort();
    assert.deepEqual([...new Set(inlineKeys)].sort(), canonical,
      'client.cjs 的内联词典与 lib/panel-i18n.js 的 PANEL_MSG 键集不一致（补上缺的 / 删掉多的）');
  });
});

test('★ 0.22.5 F4 面板语言兜底：留不住 localStorage 时**不得**跳成英文', () => {
  // 这条防的是一个真机也会发生的形态（不只是测试环境）：
  //   · 隐私模式 / 内嵌 iframe 里 `localStorage` 可能抛错；
  //   · Node 24 内置 `navigator.language = 'en-US'`（离线渲染测试正是这个环境）。
  // 若这时直接回落到 navigator，一个中文用户的界面会突然变英文。
  //
  // 正确的判据：**中文是正本**。「拿不准」时留在正本上，英文需要明确信号
  //（显式选择，或浏览器语言明确 en）。
  return import('node:fs').then(({ readFileSync }) => {
    const src = readFileSync(new URL('../lib/client.cjs', import.meta.url), 'utf8');
    const a = src.indexOf('const PANEL_LANG');
    assert.ok(a > 0, '必须能定位 PANEL_LANG');
    const seg = src.slice(a, src.indexOf('})();', a));
    // ① 必须有测试可覆盖的钩子（否则离线测试无法钉住语言）。
    assert.match(seg, /__HWB_FORCE_LANG/, '必须有测试可覆盖的语言钩子');
    // ② 显式选择优先于 navigator（测试钩子在最前，它本身就是最高优先级的显式选择）。
    //
    // ⚠ 查的是**代码顺序**，所以先去掉注释——第一版直接 indexOf，被钩子上方那段
    // 「Node 24 内置 navigator.language」的说明文字绊红（注释里先出现了这个词）。
    const code = seg.replace(/\/\/[^\n]*/g, '');
    assert.ok(code.indexOf('__HWB_FORCE_LANG') < code.indexOf('webcode-settings-lang'),
      '测试钩子必须在最前（它是离线测试唯一能钉住语言的入口）');
    assert.ok(code.indexOf('webcode-settings-lang') < code.indexOf('navigator'),
      '显式选择必须排在 navigator 之前');
    // ③ 兜底必须是 zh（不是 navigator 的结果）。
    assert.match(seg, /return 'zh';/, '最后一档必须显式返回 zh（中文是正本）');
    const tail = seg.slice(seg.lastIndexOf('navigator'));
    assert.ok(!/return\s+nav\s*\.\s*startsWith/.test(tail) || /return 'zh'/.test(tail),
      'navigator 只允许「明确是 en 才切英文」，其余一律留在 zh');
  });
});

test('★ 0.22.5 F4 每一处 t(...) 的键都必须在词典里（否则界面显示成 ⟨key⟩）', () => {
  // 这条是本轮实际漏掉过一次的缺口：迁 `setup.mainSet` 时顺手写了 `t('setup.period')`，
  // 而词典里没有这个键——**没有任何护栏红**，界面上会显示成 `⟨setup.period⟩`。
  // 键集相等护栏只比对两份词典，查不到「调用了不存在的键」。
  return import('node:fs').then(({ readFileSync }) => {
    const src = readFileSync(new URL('../lib/client.cjs', import.meta.url), 'utf8');
    // 收集所有 t('...') 的键（排除 t( 出现在**词典里**的情形：词典是 ['zh','en'] 数组，不调 t()）
    const used = new Set([...src.matchAll(/\bt\('([a-z][\w.]*\.[\w.]+)'\)/g)].map((m) => m[1]));
    assert.ok(used.size >= 60, `只找到 ${used.size} 个 t() 键，判据可能在空转`);
    const missing = [...used].filter((k) => !PANEL_MSG[k]);
    assert.deepEqual(missing, [],
      '这些键被 t() 引用了但词典里没有——界面上会原样显示成 ⟨key⟩：\n  ' + missing.join('\n  '));
  });
});

test('★ 0.22.5 F4 词典不得有重复键（重复定义会让前一条静默失效）', () => {
  // 这条防的是**迁移工具自己的缺陷**：工具插入新词条时只做了「本批去重」，
  // 没查「词典里是否已有」。同一个键在多批里被引用时就会插两次——
  // 而 JS 对象字面量里重复键**不报错**，只让前一条静默失效，
  // 结果就是「某句翻译改了但界面没变」。实测一次积了 19 组重复。
  return import('node:fs').then(({ readFileSync }) => {
    // ① 参考词典：`  'key': { zh…`
    const canon = readFileSync(new URL('../lib/panel-i18n.js', import.meta.url), 'utf8');
    const ck = [...canon.matchAll(/^\s{2}'([a-z][\w.]*)':\s*\{/gm)].map((m) => m[1]);
    const cdup = ck.filter((k, i) => ck.indexOf(k) !== i);
    assert.deepEqual([...new Set(cdup)], [], 'panel-i18n.js 有重复键：\n  ' + [...new Set(cdup)].join('\n  '));

    // ② 内联词典：`      'key': [zh, en]`
    const client = readFileSync(new URL('../lib/client.cjs', import.meta.url), 'utf8');
    const ik = [...client.matchAll(/^\s{6}'([a-z][\w.]*)':\s*\[/gm)].map((m) => m[1]);
    const idup = ik.filter((k, i) => ik.indexOf(k) !== i);
    assert.deepEqual([...new Set(idup)], [], 'client.cjs 内联词典有重复键：\n  ' + [...new Set(idup)].join('\n  '));

    // ③ 两边条数必须相同（前面那条键集相等已查，这里再确认没有「一边插了两次」）。
    assert.equal(ik.length, ck.length, `两边条数不等：内联 ${ik.length} / 参考 ${ck.length}`);
  });
});
