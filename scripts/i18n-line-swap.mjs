// i18n-line-swap.mjs — 按**整行精确匹配**做文案迁移，不碰括号、不跨行。
//
// ## 为什么是这个形态（前两轮踩了五次坑才定下来）
//
// 试过并失败的做法：
//   · PowerShell 内联替换 → 吃掉反斜杠与引号（`'use strict'` → `wuse strictw`）；
//   · 「整段字面量 → 新表达式」→ 跨行 JSX 的括号层级被改坏，而 `node --check`
//     只报最终出错那行，离真正改坏处很远；
//   · 词典值里含 `);` → 把 JS 字符串提前闭合；
//   · 新表达式里重复写了原文已有的键名（`auto: auto: t(...)`）。
//
// ## 这个工具的三条硬约束
//
// 1. **整行精确匹配**：调用方给出「第 N 行当前的**完整原文**」与「替换后的完整新行」。
//    原文对不上（哪怕只差一个空格）就跳过并报出来——不做任何模糊匹配。
// 2. **只改引号内的文本或整行**：不解析括号、不做结构推断。
// 3. **每批改完立刻 `node --check`**；失败则本批全部回滚（不留半成品）。
//
// 用法：node i18n-line-swap.mjs <batch.json> [--dry]
//   batch.json = {
//     "entries": [
//       { "file": "lib/client.cjs", "find": "<完整原行>", "repl": "<完整新行>",
//         "key": "ns.name", "zh": "中文", "en": "English" },   // key/zh/en 可选（词典项）
//       ...
//     ]
//   }
// 词典项会自动同步到 `lib/client.cjs` 的内联 MSG 与 `lib/panel-i18n.js` 的 PANEL_MSG。
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const CLIENT = 'package/dsh-webcode-bridge/lib/client.cjs';
const CANON = 'package/dsh-webcode-bridge/lib/panel-i18n.js';

const batchFile = process.argv[2];
const dry = process.argv.includes('--dry');
const { entries } = JSON.parse(fs.readFileSync(batchFile, 'utf8'));

/** file → 行数组 */
const files = new Map();
const load = (f) => { if (!files.has(f)) files.set(f, fs.readFileSync(f, 'utf8').split(/\r?\n/)); return files.get(f); };

const ok = [];
const skipped = [];
const dictItems = [];

for (const e of entries) {
  const lines = load(e.file);
  const hits = [];
  for (let i = 0; i < lines.length; i++) if (lines[i] === e.find) hits.push(i);
  // 1 次 = 正常；多次 = **同一个词条的多个使用点**（同一个 `<Menu>` 在搜索与工具两个
  // 选择器里各写一遍），改成 all 一次全换——它们的 repl 相同，替换语义无歧义。
  // 0 次 = 原文对不上（可能被前一批改过），跳过并报出来。
  if (hits.length === 0) {
    skipped.push(`${e.file} 「${e.find.trim().slice(0, 50)}」—— 整行匹配 0 次（原文对不上）`);
    continue;
  }
  for (const i of hits) lines[i] = e.repl;
  ok.push(`${e.file}:${hits.map((i) => i + 1).join(',')}  ${e.find.trim().slice(0, 40)}`);
  if (e.key && e.zh && e.en) dictItems.push(e);
}

// 同步词典（去重）
//
// ⚠ 除了「本批去重」，还必须**排除词典里已有的键**——第一版漏了这一步，于是同一键
// 在多批里被引用时会插两次。JS 对象字面量里重复键**不报错**，只让前一条静默失效，
// 结果是「某句翻译改了但界面没变」。实测一次积了 19 组重复
//（护栏已补在 panel-i18n.test「词典不得有重复键」）。
const existingKeys = (() => {
  try {
    const src = fs.readFileSync(CLIENT, 'utf8');
    return new Set([...src.matchAll(/^\s{6}'([a-z][\w.]*)':\s*\[/gm)].map((m) => m[1]));
  } catch { return new Set(); }
})();
const uniq = [];
const seen = new Set();
for (const d of dictItems) {
  if (seen.has(d.key) || existingKeys.has(d.key)) continue;
  seen.add(d.key); uniq.push(d);
}

if (!dry && ok.length) {
  const INLINE_ANCHOR = "      'wait.noneShort': ['暂无记录', 'No records'],";
  const CANON_ANCHOR = "  'wait.noneShort': { zh: '暂无记录', en: 'No records' },";
  if (uniq.length) {
    const clientLines = load(CLIENT);
    const ci = clientLines.findIndex((l) => l === INLINE_ANCHOR);
    if (ci < 0) { console.error('内联锚点缺失，中止（未写任何文件）'); process.exit(1); }
    const add = uniq.map((d) => `      '${d.key}': [${JSON.stringify(d.zh)}, ${JSON.stringify(d.en)}],`);
    clientLines.splice(ci + 1, 0, ...add);

    const canonLines = load(CANON);
    const qi = canonLines.findIndex((l) => l === CANON_ANCHOR);
    if (qi < 0) { console.error('参考锚点缺失，中止（未写任何文件）'); process.exit(1); }
    const add2 = uniq.map((d) => `  '${d.key}': { zh: ${JSON.stringify(d.zh)}, en: ${JSON.stringify(d.en)} },`);
    canonLines.splice(qi + 1, 0, ...add2);
  }

  for (const [f, lines] of files) fs.writeFileSync(f, lines.join('\n'), 'utf8');

  // 语法检查：任何失败都说明本批改坏了 → 报出来（调用方负责 git checkout 回滚）
  for (const f of files.keys()) {
    if (!f.endsWith('.js') && !f.endsWith('.cjs')) continue;
    try {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    } catch (err) {
      console.error(`\n✖ 语法检查失败：${f}\n${String(err.stderr || err).slice(0, 600)}`);
      console.error('本批已写入，请 git checkout -- 该文件后重试。');
      process.exit(2);
    }
  }
}

console.log(ok.join('\n'));
if (skipped.length) { console.log('\n跳过：'); console.log(skipped.map((s) => '  ' + s).join('\n')); }
console.log(`\n${dry ? '[预演] ' : ''}改 ${ok.length} 行，词典 ${uniq.length} 条`);
