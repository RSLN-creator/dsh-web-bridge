// css-real-render.test.mjs — 0.22.8：**真实浏览器**里的 CSS 几何护栏。
//
// ## 为什么必须有这个文件（前三轮反复回退的根因）
//
// `test/client-render.test.mjs` 的 `document` 是空壳：
//
//     global.document = { createElement: () => ({ textContent: '', remove() {} }), … }
//
// 于是 `style.textContent = [...]` 被整个丢掉，**真实 CSS 从未参与过任何断言**。
// 前两轮「按钮改完又变回去」「工具调用按钮大小不对」正是这样漏掉的：测试全绿，
// 界面没变。本文件把 client.cjs 真实加载进 Chromium，让 `apply()` 真的把
// `<style>` 挂到 `head`，再用 `getComputedStyle` / `getBoundingClientRect` 断言
// **用户真正看到的**几何。
//
// 无浏览器时**跳过**（不是失败）：CI 机器可能没有 playwright 的 Chromium；
// 有浏览器时它就是权威判据。跳过时打印原因，绝不静默。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CLIENT = path.join(import.meta.dirname, '..', 'lib', 'client.cjs');

/** 找一个可用的 Chromium/Edge；找不到就返回 null（调用方 skip）。 */
function findBrowser() {
  const candidates = [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright'),
    '',
  ].filter(Boolean);
  for (const base of candidates) {
    let dirs = [];
    try { dirs = fs.readdirSync(base).filter(d => d.startsWith('chromium-')); } catch { continue; }
    for (const d of dirs) {
      for (const sub of ['chrome-win64', 'chrome-win', 'chrome-linux', 'chrome-mac']) {
        const p = path.join(base, d, sub, sub === 'chrome-mac' ? 'Chromium.app/Contents/MacOS/Chromium' : 'chrome.exe');
        if (fs.existsSync(p)) return p;
      }
    }
  }
  for (const p of [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ]) if (fs.existsSync(p)) return p;
  return null;
}

/**
 * 把一个「自带设计」的按钮样本放进真实 DOM，返回它的计算样式。
 * 结构逐字对应 client.cjs 里该组件的真实类名层级——判据要量的是那一层。
 */
const SAMPLE = `
<section class="hwb-settings" id="root">
  <div class="hwb-settings-head"><span class="hwb-brand"><h2>Harness Web Bridge</h2></span>
    <span class="hwb-head-actions">
      <a class="hwb-version" id="ver" href="#">v0.22.7</a>
      <button class="hwb-head-btn hwb-update-btn" id="upd">检查更新</button>
      <a class="hwb-head-btn hwb-repo-link" id="gh" href="#">GitHub</a>
    </span></div>
  <div class="hwb-card">
    <div class="hwb-row"><span class="hwb-row-label">本地工具调用</span>
      <div class="hwb-row-main">
        <span class="hwb-modewrap"><button class="hwb-modetrigger" id="toolsBtn">
          <span class="hwb-modetrigger-icon"></span>
          <span class="hwb-modetrigger-label">本地工具 · 关</span>
          <span class="hwb-modechevron"></span>
        </button></span>
        <button id="plainBtn">保存</button>
      </div></div>
  </div>
  <div class="hwb-site-row"><span class="hwb-site-identity">DeepSeek</span>
    <span class="hwb-row-actions" id="acts">
      <button id="b1">更换账户</button><button id="b2">检测</button><button id="b3">导入</button>
    </span></div>
</section>`;

test('真实渲染：设置界面与工具调用按钮的几何（Chromium 实测）', async (t) => {
  const exe = findBrowser();
  if (!exe) { t.skip('本机没有可用的 Chromium/Edge，跳过真实渲染判据'); return; }
  let chromium;
  try { ({ chromium } = require('playwright-core')); } catch { t.skip('playwright-core 不可用，跳过'); return; }

  const src = fs.readFileSync(CLIENT, 'utf8');
  const browser = await chromium.launch({ headless: true, executablePath: exe });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    fs.writeFileSync('.tmp-css-probe.html', '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div id="mount"></div></body></html>');
    await page.goto('file:///' + path.join(process.cwd(), '.tmp-css-probe.html').replace(/\\/g, '/'));

    // 极简 React 桩：本判据只关心 CSS 与几何，不需要 React 语义。
    await page.evaluate(() => {
      window.React = {
        createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
        useState: (i) => [typeof i === 'function' ? i() : i, () => {}],
        useEffect: () => {}, useCallback: (f) => f, useRef: (v) => ({ current: v }),
        useMemo: (f) => f(), useSyncExternalStore: () => null, Fragment: 'fragment',
      };
    });

    // 真的执行 client.cjs，让 apply() 把 <style> 挂进 head。
    const cssLen = await page.evaluate(([code, sample]) => {
      const captured = { def: null };
      window.__ModuleLoader__ = { load: (d) => { captured.def = d; } };
      const req = (id) => {
        if (id === 'react') return window.React;
        if (id === 'react-dom') return { createPortal: (n) => n };
        if (id === 'react-dom/client') return { createRoot: () => ({ render() {}, unmount() {} }) };
        const Icon = (p) => window.React.createElement('svg', { width: p?.size || 14, height: p?.size || 14 });
        return new Proxy({}, { get: (_t, k) => (k === '__esModule' ? true : Icon) });
      };
      // eslint-disable-next-line no-new-func
      new Function('module', 'exports', 'require', 'window', 'document', code)({ exports: {} }, {}, req, window, document);
      const def = captured.def;
      if (!def || typeof def.factory !== 'function') throw new Error('client.cjs 未通过 ModuleLoader 注册 factory');
      const ex = def.factory(req, { exports: {} });
      if (typeof ex.apply !== 'function') throw new Error('factory 未返回 apply()');
      const noop = () => () => {};
      const ctx = {
        slots: { register: () => () => {}, inject: (_n, f) => { try { return f() || noop(); } catch { return noop(); } } },
        sidebarRightTabs: { register: () => () => {} }, sidebarRight: {},
        locale: { bind: () => (k) => k }, on: () => {}, effect: () => {}, emit: () => {},
      };
      try { ex.apply(ctx); } catch { /* 缺槽的注册会失败，style 已建 */ }
      const css = [...document.querySelectorAll('style')].map(s => s.textContent || '').join('\n');
      document.getElementById('mount').innerHTML = sample;
      return css.length;
    }, [src, SAMPLE]);

    assert.ok(cssLen > 10000, `apply() 没有把 CSS 挂进 <head>（只有 ${cssLen} 字符）——真实样式没生效`);

    const styleOf = (id) => page.evaluate((i) => {
      const el = document.getElementById(i);
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        w: +r.width.toFixed(1), h: +r.height.toFixed(1), y: +r.y.toFixed(1),
        radius: cs.borderRadius, pad: cs.padding, fs: cs.fontSize,
        border: cs.borderTopWidth, bg: cs.backgroundColor,
      };
    }, id);

    // ---- ① 顶部两颗动作按钮：等宽等高对齐 ----
    const upd = await styleOf('upd'), gh = await styleOf('gh');
    assert.ok(Math.abs(upd.w - gh.w) <= 0.5, `顶部两按钮不等宽（${upd.w} vs ${gh.w}）`);
    assert.ok(Math.abs(upd.h - gh.h) <= 0.5, `顶部两按钮不等高（${upd.h} vs ${gh.h}）——<button> 的 UA min-height 必须归零`);
    assert.ok(Math.abs(upd.y - gh.y) <= 0.5, `顶部两按钮顶边不对齐（${upd.y} vs ${gh.y}）`);

    // ---- ② 工具调用按钮：必须是官方胶囊，不能被普通按钮同化 ----
    const tools = await styleOf('toolsBtn');
    const plain = await styleOf('plainBtn');
    assert.ok(parseFloat(tools.radius) >= 20,
      `工具调用按钮圆角被同化（实测 ${tools.radius}）——它应是 24px 胶囊`);
    assert.ok(parseFloat(tools.pad.split(' ')[1] || '0') <= 8,
      `工具调用按钮内边距被同化（实测 ${tools.pad}）——它应贴边（0 4px 0 8px）`);
    assert.ok(parseFloat(tools.border) === 0, `工具调用按钮被加了边框（实测 ${tools.border}）——它应无边框`);
    assert.ok(tools.bg === 'rgba(0, 0, 0, 0)' || tools.bg === 'transparent',
      `工具调用按钮被加了底色（实测 ${tools.bg}）——它应透明`);
    assert.ok(parseFloat(tools.h) >= 26 && parseFloat(tools.h) <= 30, `工具调用按钮高度异常（${tools.h}）`);
    // 同时确认普通按钮**确实**被通用规则命中（两条路都要成立，不能一刀切成没样式）
    assert.ok(parseFloat(plain.border) > 0, `普通按钮没拿到外观基线（实测 border ${plain.border}）`);
    assert.ok(parseFloat(plain.radius) <= 14, `普通按钮圆角异常（${plain.radius}）`);

    // ---- ③ 账户行：等高（间距由 .hwb-row-actions 的 gap 提供，见下一条）----
    const bs = [];
    for (const id of ['b1', 'b2', 'b3']) bs.push(await styleOf(id));
    assert.equal(new Set(bs.map(b => Math.round(b.h))).size, 1, `账户行按钮不等高（${bs.map(b => b.h)}）`);
    assert.ok(bs.every(b => b.h > 24 && b.h < 36), `账户行按钮高度异常（${bs.map(b => b.h)}）`);
    const gap = await page.evaluate(() => getComputedStyle(document.getElementById('acts')).gap);
    assert.equal(parseFloat(gap), 8, `账户行按钮间距应为 8（实测 ${gap}）`);

    fs.unlinkSync('.tmp-css-probe.html');
  } finally {
    await browser.close();
  }
});
