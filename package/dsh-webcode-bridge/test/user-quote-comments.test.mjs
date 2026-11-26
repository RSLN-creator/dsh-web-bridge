// user-quote-comments.test.mjs — 代码注释里不许再抄整句用户原话（0.22.5）。
//
// ## 用户要求（2026-11-25）
//
// 「过滤整理代码中的用户记录（更新或者简洁，或者换位置放置，按照注释规范放注释
// 而不是现在用户的话在注释中）」
//
// ## 判据
//
// `doc/user-voice-log.md` 是**脚本生成的全量原话库**（`scripts/user-voice-log.mjs`，
// 按时间去重收录用户每一条消息）。代码注释再抄一份整句原话是**重复存储**：
//   · 原话会被后续编辑改写走样（本仓库对「两份实现各说一套」记过多次）；
//   · 注释该回答「为什么这么写」，不是「用户当时说了什么」——后者属于 doc。
//
// 因此 `lib/` 下的注释里**不允许**出现这种形态：
//
//   用户原话：「……」（整句引用）
//   用户报「……」
//   用户明令「……」
//
// 正确写法是**陈述症状/要求本身**，需要原话时指向 doc：
//
//   // 真机症状（0.14.7）：右侧切到账户2 后，界面显示的仍是账户1 的登录身份。
//   // 用户当时的原话见 doc/user-voice-log.md。
//
// ## 为什么只查 A 形态、不查所有引号
//
// 「≥40 字的直接引用」里绝大多数是**代码示例、站点提示文案、技术描述**
//（实测 17 条全为误报）。把它们也禁掉会逼出大量 `// @nolint` 豁免，反而让闸门
// 失去意义。A 形态（明确写着「用户原话/报/明令」+ 引号）没有歧义。
//
// 回归：`node scripts/audit-user-quotes.mjs` 可看全量清单（含误报，供人工判断）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const libDir = path.resolve(here, '../lib');

/**
 * A 形态：`用户<原话|报|明令|指令|要求|说|指出>…「整句」`。
 *
 * 判据刻意**不要求**「原话」二字：第一版只认它，于是 `用户报「…」` / `用户指令「…」`
 * 这类全漏了（实测漏 14 处）。真正的分界是「有没有一整句用户的话被抄进注释」，
 * 而不是「有没有写原话两个字」。
 *
 * 同时排除两类误判：
 *   · `用户可见` / `用户消息` / `用户界面` —— 这些是技术词，后面没有引号；
 *   · 引号内不足 12 字 —— 那是术语或短标签（如「新建终端」），不是整句话。
 */
const A_FORM = /用户(?:原话|报障原话|报|明令|指令|要求|说|指出)[^「"'\n]{0,10}[「"][^」"\n]{12,}[」"]/;

test('★ 0.22.5 代码注释里不得抄整句用户原话（原话归 doc/user-voice-log.md）', () => {
  const files = fs.readdirSync(libDir).filter((f) => /\.(js|cjs)$/.test(f));
  assert.ok(files.length > 30, `lib/ 下应当有 30+ 个模块（实际 ${files.length}），否则这条闸门在空转`);

  const offenders = [];
  for (const f of files) {
    const lines = fs.readFileSync(path.join(libDir, f), 'utf8').split('\n');
    lines.forEach((line, i) => {
      const t = line.trim();
      // 只看注释行：`//`、`*`（块注释续行）、`/*`
      if (!/^(\/\/|\*|\/\*)/.test(t)) return;
      if (A_FORM.test(t)) offenders.push(`${f}:${i + 1}  ${t.slice(0, 80)}`);
    });
  }
  assert.deepEqual(offenders, [],
    '这些注释在抄用户原话。改成陈述症状/要求，需要原话时指向 doc/user-voice-log.md：\n  '
    + offenders.join('\n  '));
});
