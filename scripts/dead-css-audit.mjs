// dead-css-audit.mjs — 找出 client.cjs 里「有 CSS 规则、但没有任何元素会命中」的死样式。
//
// 为什么需要它（2026-11-25 的真实起因）：0.22.0 的提交信息写「纯减法，client.cjs
// −3,053 行」，删掉了任务板与并发会话的组件，但它们的 CSS 留在了 `style.textContent`
// 里。121 行 / 15,162 字符 / 93 个类名，没有任何元素会命中——而死规则不会报错，
// 只会让下一个改样式的人把时间花在它上面。
//
// 判据（三步，缺一条就会误判）：
//   1. 定位内联样式表区间（`style.textContent = [` … `].join('')`），把它整个挖掉；
//   2. 在剩下的代码里**去掉注释**——注释里提到 `.hwb-xxx` 不是「在用」；
//   3. 一条 CSS 规则里**只要有一个 hwb 类名**在纯 JS 文本里零引用，这条规则就是死的
//      （它渲染的那个元素已经不存在了）。
//
// 用「只要有一个」而不是「全部」：`.hwb-panel .hwb-hint.bad{}` 里 `.hwb-hint` 是活的，
// 但 `.hwb-panel` 死了 ⇒ 这条规则永远不会命中，它就是死规则。
//
// 用法：
//   node dead-css-audit.mjs                       # 审计工作树的 client.cjs
//   node dead-css-audit.mjs <client.cjs 路径>
//   node dead-css-audit.mjs --json                # 机读输出
//
// 退出码：0 = 无死规则；1 = 发现死规则（可当闸门用）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const json = args.includes('--json');
const file = args.find((a) => !a.startsWith('--'))
  || path.resolve(here, '../package/dsh-webcode-bridge/lib/client.cjs');

const lines = fs.readFileSync(file, 'utf8').split('\n');

// ── 1. 样式表区间 ────────────────────────────────────────────────────────────
let cssStart = -1, cssEnd = -1;
lines.forEach((l, i) => {
  if (cssStart < 0 && /style\.textContent\s*=\s*\[/.test(l)) cssStart = i;
  if (cssStart >= 0 && cssEnd < 0 && /\]\s*\.join\(''\)/.test(l)) cssEnd = i;
});
if (cssStart < 0 || cssEnd < 0) {
  console.error('[dead-css] 找不到内联样式表区间（脚本的定位判据过期了？）');
  process.exit(2);
}

// ── 2. 纯 JS 文本（挖掉样式表 + 去注释）──────────────────────────────────────
const jsLines = lines.filter((_, i) => i < cssStart || i > cssEnd);
let inBlock = false;
const stripped = jsLines.map((l) => {
  let out = '', i = 0;
  while (i < l.length) {
    if (inBlock) {
      const e = l.indexOf('*/', i);
      if (e === -1) return out;
      inBlock = false; i = e + 2; continue;
    }
    if (l[i] === '/' && l[i + 1] === '*') { inBlock = true; i += 2; continue; }
    if (l[i] === '/' && l[i + 1] === '/') break;
    out += l[i++];
  }
  return out;
});
const js = stripped.join('\n');
const alive = (n) => new RegExp('(?<![a-zA-Z0-9_-])' + n + '(?![a-zA-Z0-9_-])').test(js);

// ── 3. 判死 ─────────────────────────────────────────────────────────────────
const dead = [];
const deadNames = new Set();
for (let i = cssStart; i <= cssEnd; i++) {
  const l = lines[i];
  if (!/^\s*"/.test(l)) continue;                       // 注释行跳过
  const hwb = [...l.matchAll(/\.(hwb-[a-zA-Z0-9_-]+)/g)].map((m) => m[1]);
  if (!hwb.length) continue;
  const gone = hwb.filter((n) => !alive(n));
  if (!gone.length) continue;
  dead.push({ line: i + 1, dead: gone, names: hwb, text: l.trim() });
  gone.forEach((n) => deadNames.add(n));
}

// ── 4. 报告 ─────────────────────────────────────────────────────────────────
const chars = dead.reduce((s, d) => s + d.text.length, 0);
const ranges = [];
for (const d of dead) {
  const last = ranges[ranges.length - 1];
  if (last && d.line === last[1] + 1) last[1] = d.line;
  else ranges.push([d.line, d.line]);
}

if (json) {
  console.log(JSON.stringify({ file, cssStart: cssStart + 1, cssEnd: cssEnd + 1, deadRules: dead.length, deadNames: [...deadNames].sort(), chars, ranges }, null, 2));
} else {
  console.log(`[dead-css] ${file}`);
  console.log(`  样式表 L${cssStart + 1}..L${cssEnd + 1}`);
  console.log(`  死规则 ${dead.length} 条 / 约 ${chars} 字符 / 涉及 ${deadNames.size} 个类名`);
  if (!dead.length) {
    console.log('  ✔ 无死规则（每一条 CSS 的类名在 JS 里至少出现一次）');
  } else {
    console.log('  连续区间：');
    for (const [a, b] of ranges) console.log(`    ${a}-${b}  (${b - a + 1} 行)`);
    console.log('  死类名：');
    console.log('    ' + [...deadNames].sort().join(' '));
  }
}
process.exit(dead.length ? 1 : 0);
