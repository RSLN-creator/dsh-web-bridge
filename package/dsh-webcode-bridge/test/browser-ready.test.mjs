// browser-ready.test.mjs — F1「装完即可用」：浏览器就绪度必须可读、可装（0.22.5）。
//
// ## 这条防的是什么
//
// 本机 `ms-playwright` 为空时，桥起不了 Chromium ⇒ 任何一次发送都失败。但失败点
// 在驱动深处，报错只说「页面没就绪」。而本插件的卖点恰恰是「下载插件即可用全部
// 功能」——用户卡在这一步时，既看不到「缺浏览器」这个原因，也没有就地安装的入口。
//
// 0.18.0 已经实现了 `resolveBrowserExecutable()` / `installBundledChromium()` 与
// 两个控制面路由（`GET browser-runtime` / `POST browser-install`），但：
//   · `/status` 里**没有**这个读数 ⇒ 面板首屏无从判断；
//   · 原生面板**没有**调用它的界面 ⇒ 只有独立设置页有按钮，右栏里没有。
//
// ## 判据
//
// ① `/status.browser` 必须存在且字段齐全（ready/source/executable/line/hint/installable）；
// ② 它必须与 `GET browser-runtime` **同源**（都调 `resolveBrowserExecutable`），
//    不许另写一份扫描逻辑——本仓库记过多次「两份实现各说一套」；
// ③ 原生面板必须有「未就绪时给下载按钮」的渲染分支，且下载走 `POST browser-install`；
// ④ 未读到状态（`null`）时**不得**显示警告——把「未知」画成「没装」会让每一台
//    正常机器在首屏闪一下假警报。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
import * as panelI18n from '../lib/panel-i18n.js';
const control = readFileSync(path.resolve(here, '../lib/web-control.js'), 'utf8');
const client = readFileSync(path.resolve(here, '../lib/client.cjs'), 'utf8');

test('★ 0.22.5 /status 透出 browser 就绪度，且与 browser-runtime 同源', () => {
  const statusIdx = control.indexOf("'GET status'");
  assert.ok(statusIdx > 0, '必须能找到 GET status');
  const statusSeg = control.slice(statusIdx, control.indexOf("'GET browser-runtime'", statusIdx));
  // ① 字段齐全（六个都要有；缺一个界面就得自己推，而推算必然与这里漂移）。
  for (const k of ['ready', 'source', 'executable', 'line', 'hint', 'installable']) {
    assert.ok(statusSeg.includes(`${k}:`), `/status.browser 必须带 ${k} 字段`);
  }
  // ② 同源：必须调用 resolveBrowserExecutable，而不是自己扫目录。
  assert.match(statusSeg, /resolveBrowserExecutable\(\)/,
    '/status.browser 必须与 browser-runtime 同源（都调 resolveBrowserExecutable）');
  // ③ 只透出文件名，不透出完整本机路径（/status 是对外可读入口）。
  assert.match(statusSeg, /split\(\/\[\\\\\/\]\/\)\.pop\(\)/,
    'executable 只该是文件名——完整路径属于不必要的暴露面');
});

test('★ 0.22.5 原生面板：未就绪时给下载按钮，走 POST browser-install', () => {
  // ① 读状态：从 /status 取，不另调一份。
  assert.match(client, /s\.browser\) setBrowserState/, '面板必须从 /status.browser 读就绪度');
  // ② 初值 null 时**不**渲染警告（不能把「未知」画成「没装」）。
  assert.match(client, /browserState && browserState\.ready === false &&/,
    '只有明确读到 ready === false 才显示横幅；null（未读到）时不得显示');
  // ③ 下载动作必须真的调 POST browser-install（传 body ⇒ api 走 POST）。
  assert.match(client, /api\('browser-install', \{\}/,
    '下载按钮必须调 POST browser-install（传 {} 让 api() 走 POST）');
  // ④ 「重新检测」必须走 GET browser-runtime（不传 body），否则会 405。
  assert.match(client, /api\('browser-runtime'\)/,
    '重新检测必须调 GET browser-runtime（不传 body）——传 {} 会变成 POST 并落到 405');
  // ⑤ 下载中必须给出「可能要几分钟、别关页面」的预期，且禁用重复点击。
  //
  // 0.22.5（F4）：文案已迁到 `t('browser.downloading')`，源码里不再有中文字面量。
  // 判据改成「引用了该键，且词典里的 zh 值确实带体量与『别关』的预期」——
  // 仍然验证用户看得到预期，只是经由词典。
  assert.match(client, /browserBusy \? t\('browser\.downloading'\)/,
    '下载中要引用 browser.downloading 词条（否则用户会以为卡死）');
  {
    const { PANEL_MSG } = panelI18n;
    assert.ok(PANEL_MSG['browser.downloading'], 'browser.downloading 必须在词典里');
    assert.match(PANEL_MSG['browser.downloading'].zh, /MB/,
      '下载中的文案必须给出体量预期（这是「不是卡死」的判据）');
    assert.match(PANEL_MSG['browser.downloading'].zh, /请勿关闭|别关/,
      '下载中的文案必须提醒不要关闭页面');
  }
  assert.match(client, /disabled: browserBusy/, '下载中必须禁用按钮（避免并发下载写坏同一目录）');
});

test('★ 0.22.5 独立设置页仍有它的浏览器区块（两处入口不互相替代）', () => {
  const page = readFileSync(path.resolve(here, '../lib/settings-page.js'), 'utf8');
  assert.match(page, /id="browserInstall"/, '独立设置页的下载按钮必须还在');
  assert.match(page, /id="browserLine"/, '独立设置页的状态行必须还在');
});
