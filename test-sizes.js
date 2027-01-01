// Small screens to big ones: node test-sizes.js     (about a minute)
// 1. Uses the whole page by touch on a laptop, a tablet, a phone and a 290px screen. A tap only counts if the right thing is under the finger.
// 2. Checks the layout at 25 window sizes from 280 to 2560px. Both in all three languages.
// SITE=https://your.site/ node test-sizes.js does the same on the live site.
const { spawn } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  { serve, until, nap } = require('./robot.js');
const CHROME = process.env.CHROME || os.homedir() + '/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',
  LANGS = ['en', 'zh-Hans', 'zh-Hant'];
const SCREENS = [
  [1366, 768],
  [820, 1180],
  [390, 844],
  [290, 600],
];
const WINDOWS =
  '280x560 290x600 320x568 340x700 341x700 360x740 380x740 381x740 414x896 480x800 481x800 600x960 768x1024 844x390 1024x768 1240x720 1241x720 1280x720 1280x1024 1366x768 1440x900 1536x864 1920x1080 2560x1300 1440x2000';

// runs inside the page and lists everything that looks wrong
function layout() {
  const odd = new Set(),
    name = e => e.id || e.getAttribute('class') || e.textContent.trim().slice(0, 20) || e.tagName,
    shown = e => e.offsetParent && e.getBoundingClientRect().width,
    all = s => [...document.querySelectorAll(s)];
  const root = document.documentElement,
    bar = document.querySelector('header').getBoundingClientRect(),
    main = document.querySelector('main').getBoundingClientRect();
  if (root.scrollWidth > root.clientWidth) odd.add(`the page slides sideways by ${root.scrollWidth - root.clientWidth}px`);
  for (const e of all('header, header *, main, main *')) {
    if ((e.closest('svg') && e.tagName !== 'svg') || e.matches('.twig, .hole, option, select') || !shown(e)) continue;
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e);
    if (!e.matches('.seal') && (r.right > innerWidth + 1 || r.left < -1)) odd.add(`${name(e)} runs off the screen`);
    if (e.textContent.trim() && !e.matches('svg') && parseFloat(s.fontSize) < 13) odd.add(`${name(e)} is too small to read`);
    // one spacing scale: everything is a multiple of 4
    if (e.tagName !== 'MAIN')
      for (const k of ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'rowGap', 'columnGap']) {
        const v = Math.abs(parseFloat(s[k])) || 0;
        if (v !== 2 && Math.abs(v / 4 - Math.round(v / 4)) > 0.01) odd.add(`${name(e)} has an odd ${k}: ${s[k]}`);
      }
  }
  for (const e of all('main > *:not(.twig, .guide)'))
    if (shown(e) && Math.abs(e.getBoundingClientRect().left - main.left) > 1) odd.add(`${name(e)} isn’t lined up on the left`);
  for (const e of all('.name, .kai, .net a, #go span, #read, .ask, .coin b')) {
    if (!shown(e)) continue;
    const text = document.createRange();
    text.selectNodeContents(e);
    if (new Set([...text.getClientRects()].filter(r => r.width > 1).map(r => Math.round((r.top + r.height / 2) / 12))).size > 1)
      odd.add(`${name(e)} breaks onto two lines`);
  }
  const parts = all('header > *')
    .map(e => [name(e), e.getBoundingClientRect()])
    .filter(([, r]) => r.width);
  parts.forEach(([a, r], i) => {
    const next = parts[i + 1];
    if (next && r.right > next[1].left + 1) odd.add(`${a} overlaps ${next[0]}`);
    if (!next && r.right > bar.right + 1) odd.add('the top bar is too full');
  });
  for (const li of all('#steps li, .knots li')) {
    const [knot, string] = ['::before', '::after'].map(x => getComputedStyle(li, x)),
      middle = s => parseFloat(s.left) + parseFloat(s.width) / 2;
    if (shown(li) && !/none|normal/.test(string.content) && Math.abs(middle(knot) - middle(string)) > 0.6)
      odd.add('a knot is off its string');
  }
  if (
    innerWidth > 340 &&
    new Set(
      all('.coin span')
        .filter(shown)
        .map(e => Math.round(e.getBoundingClientRect().height)),
    ).size > 1
  )
    odd.add('the coin captions wrap differently');
  if (!matchMedia('(width <= 1240px), (aspect-ratio <= 7/5)').matches) {
    const blossom = all('#front .c.on')
      .map(e => e.getBoundingClientRect())
      .filter(r => r.width);
    for (const e of all('h1, .lead, .new')) {
      const text = document.createRange();
      text.selectNodeContents(e);
      for (const r of text.getClientRects())
        if (
          blossom.some(
            b => Math.min(r.right, b.right) - Math.max(r.left, b.left) > 6 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 6,
          )
        )
          odd.add('blossom runs under the intro text');
    }
  }
  return [...odd];
}

(async () => {
  const site = process.env.SITE ? { url: process.env.SITE } : await serve(0),
    dir = fs.mkdtempSync(os.tmpdir() + '/sizes-'),
    br = spawn(CHROME, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
  process.on('exit', () => {
    br.kill('SIGKILL');
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    } catch {}
  });
  const ws = new WebSocket(
      await new Promise(ok => {
        let s = '';
        br.stderr.on('data', d => {
          s += d;
          const m = s.match(/ws:\/\/\S+/);
          if (m) ok(m[0]);
        });
      }),
    ),
    wait = {};
  let n = 0,
    bad = 0;
  await new Promise(r => (ws.onopen = r));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) {
      wait[m.id](m);
      delete wait[m.id];
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise(r => {
      wait[++n] = r;
      ws.send(JSON.stringify({ id: n, method, params, sessionId }));
    });

  async function visit(W, H, lang, use) {
    const {
        result: { browserContextId },
      } = await send('Target.createBrowserContext'),
      {
        result: { targetId },
      } = await send('Target.createTarget', { url: 'about:blank', browserContextId }),
      {
        result: { sessionId },
      } = await send('Target.attachToTarget', { targetId, flatten: true }),
      c = (m, p) => send(m, p, sessionId),
      touch = W < 1000,
      odd = [];
    const ev = async x => {
        const r = (await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result;
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 200));
        return r.result.value;
      },
      must = (ok, what) => ok || odd.push(what);
    const look = async where => odd.push(...(await ev(`(${layout})()`)).map(x => `${where}: ${x}`)),
      go = async net => {
        await c('Page.navigate', { url: `${site.url}?net=${net}&lang=${lang}` });
        await until(
          'the page',
          () =>
            ev(
              `!!window.unsaid && document.documentElement.dataset.net === '${net}' && !!document.querySelector('#count').textContent`,
            ).catch(() => 0),
          15000,
        );
        await nap(300);
      };
    const tap = async (find, what) => {
      const at = await ev(
        `(()=>{const e=${find};e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return{x,y,w:r.width,h:r.height,hit:!!h&&(e.contains(h)||h.contains(e))}})()`,
      );
      must(at.hit, `${what}: something else is under the finger`);
      must(!touch || (at.w >= 40 && at.h >= 40), `${what}: too small for a finger`);
      if (touch) {
        await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
        await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else
        for (const type of ['mousePressed', 'mouseReleased'])
          await c('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
      await nap(200);
    };
    try {
      await c('Page.enable');
      await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: touch });
      if (touch) await c('Emulation.setTouchEmulationEnabled', { enabled: true });
      await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await use({ go, look, tap, must, ev, type: text => c('Input.insertText', { text }) });
    } catch (e) {
      odd.push('stopped: ' + e.message);
    }
    await send('Target.disposeBrowserContext', { browserContextId });
    if (odd.length) {
      bad++;
      console.log(`FAIL  ${W}x${H} ${lang}\n      - ${[...new Set(odd)].join('\n      - ')}`);
    }
    return !odd.length;
  }

  const everything = async ({ go, look, tap, must, ev, type }) => {
    await go('main');
    await tap(`document.querySelector('#wish')`, 'the wish box');
    await type('平安');
    await tap(`document.querySelector('#go')`, 'the button');
    must(await ev(`!!document.querySelector('#problem').innerText`), 'no message without a wallet');
    await look('with an error');
    await go('test');
    await look('Testnet');
    await go('practice');
    await tap(`document.querySelector('.new')`, 'the “how it works” link');
    must(Math.abs(await ev(`document.querySelector('#guide').getBoundingClientRect().top`)) < 80, 'the link doesn’t land on the guide');
    await tap(`document.querySelectorAll('#faq summary')[1]`, 'a question');
    must(await ev(`document.querySelectorAll('#faq details')[1].open`), 'the question didn’t open');
    await tap(`document.querySelector('#wish')`, 'the wish box');
    await type('I hope my mother gets well soon, and that I find the courage to call her. 希望妈妈早日康复。');
    await tap(`document.querySelectorAll('.coin')[1]`, 'the second coin');
    must((await ev(`new FormData(document.querySelector('#form')).get('offer')`)) === '8.88', 'the coin didn’t get picked');
    await look('with a wish');
    await tap(`document.querySelector('#go')`, 'the button');
    await look('while tying');
    await until('the finish', () => ev(`!!document.querySelector('#done').innerText`), 8000);
    await nap(300);
    must(
      await ev(`(r=>r.top>=0&&r.bottom<=innerHeight+40)(document.querySelector('#done').getBoundingClientRect())`),
      'the finish is off the screen',
    );
    await look('finished');
    await tap(`document.querySelector('#read')`, 'open my wishes');
    must(await ev(`!!document.querySelector('#mine article div')`), 'the wish didn’t open');
    await look('opened');
    await tap(`document.querySelector('.lang select')`, 'the language button');
    await tap(`document.querySelectorAll('.net a')[1]`, 'the Testnet switch');
    await until('Testnet', () => ev(`location.search.includes('net=test')`).catch(() => 0), 5000);
  };
  for (const lang of LANGS) await Promise.all(SCREENS.map(([W, H]) => visit(W, H, lang, everything)));
  console.log(bad ? '' : 'PASS  the whole page works by touch on 4 screens, in 3 languages');
  const list = WINDOWS.split(' ').map(x => x.split('x').map(Number)),
    before = bad;
  for (let i = 0; i < list.length; i += 5)
    await Promise.all(
      list.slice(i, i + 5).flatMap(([W, H]) =>
        LANGS.map(lang =>
          visit(W, H, lang, async ({ go, look }) => {
            await go('practice');
            await look('practice');
          }),
        ),
      ),
    );
  if (bad === before) console.log(`PASS  the layout is clean at ${list.length} window sizes, in 3 languages`);
  process.exit(bad ? 1 : 0);
})();
