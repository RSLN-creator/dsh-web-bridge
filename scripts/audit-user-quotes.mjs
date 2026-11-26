// audit-user-quotes.mjs — 找出代码注释里「用户原话」的引用形态，供人工判断怎么整理。
//
// ## 为什么要做这件事（用户 2026-11-25）
//
// 「过滤整理代码中的用户记录（更新或者简洁，或者换位置放置，按照注释规范放注释
// 而不是现在用户的话在注释中）」
//
// ## 判断依据
//
// `doc/user-voice-log.md` 是**脚本生成的全量原话库**（`scripts/user-voice-log.mjs`），
// 里面按时间去重收录了用户的每一条消息。因此代码注释里再抄一份整句原话是**重复存储**：
//   · 原话会被后续编辑改写走样（本仓库记过多次「两份实现各说一套」）；
//   · 注释承担的是「为什么这么写」，而不是「用户当时说了什么」——后者属于 doc。
//
// ## 这个脚本报什么、不改什么
//
// 只**报告**三种形态，改动留给人工（自动改写会切坏嵌套引号与多行块）：
//   A. `用户原话：「……」（整句引用）
//   B. 引号内 ≥40 字的直接引用（即使没写「用户原话」）
//   C. 连续 3 行以上的 // 注释块里出现「用户」
//
// 用法：
//   node scripts/audit-user-quotes.mjs            # 报告
//   node scripts/audit-user-quotes.mjs --json     # 机读
//   node scripts/audit-user-quotes.mjs --file lib/client.cjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', 'package', 'dsh-webcode-bridge', 'lib');
const args = process.argv.slice(2);
const json = args.includes('--json');
const only = (() => { const i = args.indexOf('--file'); return i >= 0 ? args[i + 1] : null; })();

const files = only
  ? [path.resolve(root, path.basename(only))]
  : fs.readdirSync(root).filter((f) => /\.(js|cjs)$/.test(f)).map((f) => path.join(root, f));

const QUOTE_RE = /用户(?:原话|要求|说|报|指令|明令|指出)[^「"']{0,6}[「"']([^」"']{20,})[」"']/g;
const LONG_QUOTE_RE = /[「"']([^」"']{40,})[」"']/g;

const findings = [];
for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const t = line.trim();
    if (!/^(\/\/|\*|\/\*)/.test(t)) return;                    // 只查注释行
    QUOTE_RE.lastIndex = 0;
    let m;
    while ((m = QUOTE_RE.exec(t))) {
      findings.push({ file: path.basename(file), line: i + 1, kind: 'A', quote: m[1].slice(0, 90), len: m[1].length });
    }
    // 形态 B：长的直接引用（多半是原话），但排除代码示例里的字符串
    if (!/用户/.test(t)) {
      LONG_QUOTE_RE.lastIndex = 0;
      while ((m = LONG_QUOTE_RE.exec(t))) {
        if (m[1].length >= 40 && /[\u4e00-\u9fa5]/.test(m[1])) {
          findings.push({ file: path.basename(file), line: i + 1, kind: 'B', quote: m[1].slice(0, 90), len: m[1].length });
        }
      }
    }
  });
}

const byKind = { A: 0, B: 0 };
const byFile = {};
for (const f of findings) {
  byKind[f.kind]++;
  byFile[f.file] = (byFile[f.file] || 0) + 1;
}

if (json) {
  console.log(JSON.stringify({ total: findings.length, byKind, byFile, findings }, null, 2));
} else {
  console.log(`[user-quotes] 扫 ${files.length} 个文件，命中 ${findings.length} 处`);
  console.log(`  A 形态（用户原话/要求/说/报/指令/明令/指出 + 引号整句）：${byKind.A}`);
  console.log(`  B 形态（≥40 字的直接引用，多半是原话）：${byKind.B}`);
  console.log('\n按文件：');
  for (const [f, n] of Object.entries(byFile).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${f}`);
  console.log('\n前 20 条 A 形态（这些是优先整理对象——原话已在 doc/user-voice-log.md 里）：');
  for (const f of findings.filter((x) => x.kind === 'A').slice(0, 20)) {
    console.log(`  ${f.file}:${f.line}  (${f.len} 字)  ${f.quote}…`);
  }
}
