// Top bar audit: every look x light/dark x 360/390 wide x play/edit x short/long stack name.
// Title at the left (ellipsis when long), buttons grouped at the right edge, no overlap, one line, 44px targets, bottom bar unchanged.
import assert from 'node:assert/strict';

const LONG = 'The Very Long Stack Name Of Forty Chars!!'.slice(0, 40);

export async function verifyTopbar({ mk, url }) {
  const problems = [];
  for (const width of [360, 390]) {
    const ctx = await mk({ viewport: { width, height: width === 360 ? 640 : 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url); await page.waitForSelector('.obj');
    const ids = await page.evaluate(() => [...document.querySelectorAll('.look-tile')].map((b) => b.dataset.lookId));
    assert.equal(ids.length, 15, 'topbar audit: expected 15 looks, got ' + ids.length);
    for (const id of ids) for (const scheme of ['light', 'dark']) for (const mode of ['play', 'edit']) for (const name of ['Cards', LONG]) {
      const tag = id + '/' + scheme + '/' + width + 'px/' + mode + '/' + (name.length > 10 ? 'long' : 'short') + ' name';
      const m = await page.evaluate(async ({ id, scheme, mode, name }) => {
        const el = document.documentElement; el.dataset.look = id; el.dataset.scheme = scheme;
        document.getElementById('title').textContent = name;
        const edit = document.getElementById('modeBtn').getAttribute('aria-pressed') === 'true';
        if ((mode === 'edit') !== edit) document.getElementById('modeBtn').click();
        await new Promise((r) => setTimeout(r, 30));
        const bar = document.querySelector('header.bar'), cs = getComputedStyle(bar), br = bar.getBoundingClientRect();
        const t = document.getElementById('title'), tr = t.getBoundingClientRect();
        const btns = ['modeBtn', 'helpBtn', 'menuBtn'].map((b) => document.getElementById(b).getBoundingClientRect());
        const bot = document.querySelector('.bar.bottom').getBoundingClientRect(), nav = document.getElementById('counter').getBoundingClientRect();
        return {
          padL: parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), padR: parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth),
          barL: br.left, barR: br.right, barTop: br.top, barH: br.height,
          tL: tr.left, tR: tr.right, tClipped: t.scrollWidth > t.clientWidth, tOver: getComputedStyle(t).textOverflow,
          b: btns.map((r) => [r.left, r.right, r.top, r.bottom, r.width, r.height]),
          rowTops: [tr.top + tr.height / 2, ...btns.map((r) => r.top + r.height / 2)],
          botCenter: (bot.left + bot.right) / 2, navCenter: (nav.left + nav.right) / 2, scroll: el.scrollWidth - innerWidth,
        };
      }, { id, scheme, mode, name });
      const f = [];
      const first = m.b[0][0], last = m.b[2][1];
      if (m.tR > first + 0.5) f.push('title overlaps buttons');
      if (m.tL - m.barL > m.padL + 12) f.push('title not at left (starts ' + Math.round(m.tL - m.barL) + 'px from the bar edge)');
      if (Math.abs(m.barR - last - m.padR) > 2) f.push('buttons right edge is ' + Math.round(m.barR - last) + 'px from the bar edge, bar padding is ' + m.padR + 'px');
      if (first - m.tR > 80 && name.length > 10) f.push('long title does not use the free space');
      if (name === LONG && !m.tClipped) f.push('long title fits, test name too short');
      if (name === LONG && m.tOver !== 'ellipsis') f.push('title has no ellipsis');
      if (Math.max(...m.rowTops) - Math.min(...m.rowTops) > 6 || m.barH > 90) f.push('top bar wraps to a second line (height ' + Math.round(m.barH) + ')');
      if (m.b.some((r) => r[4] < 43.5 || r[5] < 43.5)) f.push('a button is under 44px');
      if (m.b[0][1] > m.b[1][0] + 0.5 || m.b[1][1] > m.b[2][0] + 0.5) f.push('buttons overlap each other');
      if (Math.abs(m.botCenter - m.navCenter) > 2) f.push('bottom bar navigator is off center');
      if (m.scroll > 0) f.push('sideways scroll');
      if (f.length) problems.push(tag + ': ' + f.join('; '));
    }
    await ctx.close();
  }
  assert.equal(problems.length, 0, 'TOP BAR check failed for ' + [...new Set(problems.map((p) => p.split('/')[0]))].join(', ') + ':\n' + problems.slice(0, 40).join('\n'));
}
