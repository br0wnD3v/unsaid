// Drives a real browser with the real NoirWallet inside it. No dependencies. Needs Node 24.7+.
// Everything it makes (throwaway wallet, browser profile) lives in .cache/ and is worthless on purpose.
const { spawn, execSync } = require('child_process'),
  fs = require('fs'),
  http = require('http'),
  path = require('path'),
  os = require('os'),
  crypto = require('crypto');
process.env.UV_THREADPOOL_SIZE ??= '10';
const HERE = __dirname,
  CACHE = path.join(HERE, '.cache'),
  EXT = path.join(CACHE, 'noir'),
  PASSWORD = 'play-money-only-1';
const NOIR = {
  url: 'https://github.com/NoirWallet/noir-wallet/releases/download/v2.3.2/noir-wallet-v2.3.2.zip',
  sha: '97b068a74daca41f0520c9fe9e2dbfebd138a78e442b1d89c6d743de71fa3271',
};
const CHROME = process.env.CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome');
const nap = ms => new Promise(r => setTimeout(r, ms));
const until = async (what, fn, ms = 20000, gap = 300) => {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try {
      last = await fn();
      if (last) return last;
    } catch (e) {
      last = e.message;
    }
    await nap(gap);
  }
  throw new Error(`gave up waiting for ${what}${last ? ' (last: ' + String(last).slice(0, 200) + ')' : ''}`);
};

function getWallet() {
  // official release, checked against its published checksum
  if (fs.existsSync(path.join(EXT, 'manifest.json'))) return;
  fs.mkdirSync(EXT, { recursive: true });
  const zip = path.join(CACHE, 'noir.zip');
  execSync(`curl -fsSL -o "${zip}" ${NOIR.url}`);
  const got = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
  if (got !== NOIR.sha) throw new Error('NoirWallet checksum does not match');
  execSync(`unzip -qo "${zip}" -d "${EXT}"`);
}
function serve(port = 0) {
  // the wallet only talks to https pages and http://localhost. Hidden files are never served
  const live = Object.fromEntries(
    JSON.parse(fs.readFileSync(path.join(HERE, 'vercel.json'))).headers[0].headers.map(h => [h.key, h.value]),
  );
  const type = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.md': 'text/markdown; charset=utf-8',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
  };
  const s = http.createServer((q, r) => {
    let u = path.normalize(decodeURIComponent(q.url.split('?')[0]));
    if (u.endsWith('/')) u += 'index.html';
    if (/(^|\/)\.|\.\./.test(u)) u = '/nope';
    const f = path.join(HERE, u);
    fs.readFile(f, (e, b) => {
      r.writeHead(e ? 404 : 200, { ...live, 'content-type': type[path.extname(f)] || 'text/plain' });
      r.end(e ? 'not found' : b);
    });
  });
  return new Promise(ok => s.listen(port, 'localhost', () => ok({ url: `http://localhost:${s.address().port}/`, close: () => s.close() })));
}
async function launch({ profile = path.join(CACHE, 'profile'), testMode = true } = {}) {
  getWallet();
  const fresh = !fs.existsSync(path.join(profile, 'wallet-ready'));
  if (fresh) fs.rmSync(profile, { recursive: true, force: true });
  fs.mkdirSync(profile, { recursive: true });
  const proc = spawn(
    CHROME,
    [
      '--headless=new',
      '--no-sandbox',
      '--no-first-run',
      '--window-size=1100,900',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  process.on('exit', () => proc.kill('SIGKILL')); // never leave a browser behind, even after a crash
  const url = await new Promise((ok, no) => {
    let s = '';
    proc.stderr.on('data', d => {
      s += d;
      const m = s.match(/ws:\/\/\S+/);
      if (m) ok(m[0]);
    });
    proc.on('exit', () => no(new Error('browser closed: ' + s.slice(-300))));
  });
  const ws = new WebSocket(url),
    wait = {},
    hooks = {};
  let n = 0;
  await new Promise(r => (ws.onopen = r));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && wait[m.id]) {
      wait[m.id](m);
      delete wait[m.id];
    } else if (m.method === 'Fetch.requestPaused') hooks[m.sessionId]?.(m.params);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, no) => {
      const id = ++n,
        late = setTimeout(() => (delete wait[id], no(new Error(method + ': no answer, the window probably closed'))), 20000); // a window that closes mid-question never answers
      wait[id] = m => (clearTimeout(late), m.error ? no(new Error(method + ': ' + m.error.message)) : ok(m.result));
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const targets = async () => (await send('Target.getTargets')).targetInfos;
  const id = await until(
    'the wallet to load',
    async () =>
      ((await targets())
        .map(t => t.url)
        .join(' ')
        .match(/chrome-extension:\/\/([a-p]{32})\/(?:service-worker-loader|src\/offscreen)/) || [])[1],
  );
  const attach = async targetId => {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }),
      c = (m, p) => send(m, p, sessionId);
    await c('Page.enable');
    await c('Runtime.enable');
    const ev = async x => {
      const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300));
      return r.result.value;
    };
    const answer = async (urlPattern, reply) => {
      // reply to some of the page's web requests ourselves. Nothing means the connection drops
      hooks[sessionId] = e => {
        const r = reply(e.request.url),
          requestId = e.requestId;
        (r
          ? c('Fetch.fulfillRequest', {
              requestId,
              responseCode: 200,
              responseHeaders: [
                { name: 'content-type', value: 'application/json' },
                { name: 'access-control-allow-origin', value: '*' },
              ],
              body: Buffer.from(JSON.stringify(r)).toString('base64'),
            })
          : c('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' })
        ).catch(() => {});
      };
      await c('Fetch.enable', { patterns: [{ urlPattern }] });
    };
    const p = {
      targetId,
      ev,
      answer,
      go: u => c('Page.navigate', { url: u }),
      first: s => c('Page.addScriptToEvaluateOnNewDocument', { source: s }),
      close: () => send('Target.closeTarget', { targetId }).catch(() => {}),
      text: () => ev(`document.body.innerText`),
      has: t => ev(`document.body.innerText.includes(${JSON.stringify(t)})`),
      see: (t, ms) => until(`"${t}"`, () => p.has(t), ms),
      click: (t, ms = 15000) =>
        until(
          `button "${t}"`,
          () =>
            ev(
              `(()=>{const q=${JSON.stringify(t)}.toLowerCase(),f=b=>(b.innerText||b.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ').toLowerCase(),L=[...document.querySelectorAll('button,a,[role=button],[role=menuitem],[role=switch],[role=tab]')].filter(b=>b.offsetParent&&!b.disabled),b=L.find(b=>f(b)===q)||L.find(b=>f(b).startsWith(q));if(!b)return false;b.click();return true})()`,
            ),
          ms,
        ),
      tap: async (t, ms = 15000) => {
        const at = await until(
          `"${t}" to tap`,
          () =>
            ev(
              `(()=>{const q=${JSON.stringify(t)}.toLowerCase(),b=[...document.querySelectorAll('button,a,[role=button],[role=tab],li,div')].filter(b=>b.offsetParent&&(b.innerText||b.getAttribute('aria-label')||'').trim().toLowerCase().startsWith(q)).pop();if(!b)return 0;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
            ),
          ms,
        );
        for (const type of ['mousePressed', 'mouseReleased'])
          await c('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      }, // a real mouse click, for tabs that ignore scripted ones
      type: async (i, v) => {
        await until('input ' + i, () =>
          ev(`(()=>{const x=document.querySelectorAll('input,textarea')[${i}];if(!x)return false;x.focus();return true})()`),
        );
        await c('Input.insertText', { text: v });
      },
      shot: async f => fs.writeFileSync(f, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    };
    return p;
  };
  const page = async (u, before) => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }),
      p = await attach(targetId);
    if (before) await p.first(before);
    await p.go(u);
    await until('page load', () => p.ev(`document.readyState==='complete'&&location.href!=='about:blank'`));
    return p;
  };
  const windows = [],
    home = `chrome-extension://${id}/index.html`,
    close = async () => {
      await Promise.race([send('Browser.close').catch(() => {}), nap(2000)]);
      await nap(300);
      proc.kill();
    };
  const b = { page, attach, targets, home, id, close, profile, windows };
  if (fresh) {
    await createWallet(b, testMode);
    fs.writeFileSync(path.join(profile, 'wallet-ready'), new Date().toISOString());
    await close();
    await nap(800);
    return launch({ profile, testMode });
  }
  return b;
}
async function createWallet(b, testMode) {
  // the recovery phrase never leaves the browser
  const w = await b.page(b.home);
  await w.click('Create Wallet');
  await w.type(0, PASSWORD);
  await w.type(1, PASSWORD);
  await w.ev(`document.querySelector('[role=checkbox],input[type=checkbox]').click()`);
  await w.click('Create');
  await w.click('Continue', 30000);
  await w.click('Start backup');
  await w.click('Reveal recovery phrase');
  await until('24 words', () =>
    w.ev(
      `(()=>{const m=[...document.body.innerText.matchAll(/(\\d+)\\.\\s*\\n\\s*([a-z]+)/g)].map(x=>x[2]);window.name=m.join(' ');return m.length===24})()`,
    ),
  );
  await w.ev(`document.querySelector('[role=checkbox],input[type=checkbox]').click()`);
  await w.click('Next');
  await w.see('Select the');
  await w.ev(
    `(async()=>{const W=window.name.split(' ');for(const m of document.body.innerText.match(/Select the[^\\n]*/)[0].matchAll(/(\\d+)(?:st|nd|rd|th)/g)){[...document.querySelectorAll('button')].find(x=>x.innerText.trim()===W[m[1]-1]).click();await new Promise(r=>setTimeout(r,200))}window.name=''})()`,
  );
  await w.click('Confirm');
  await w.click('Got it', 30000);
  await w.click('Later', 8000).catch(() => {});
  if (!testMode) return w.close();
  await w.click('Open menu');
  await w.click('Settings');
  await w.click('Developer Settings');
  await w.see('Testnet Mode');
  await w.click('Testnet Mode');
  await w.click('Enable & Restart');
  await nap(2500);
  await w.close(); // the wallet restarts itself in test mode
}
async function unlock(w) {
  if (
    (await until('wallet screen', async () => ((await w.has('Unlock')) ? 'locked' : (await w.has('Total')) ? 'open' : false), 25000)) ===
    'locked'
  ) {
    await w.type(0, PASSWORD);
    await w.click('Unlock');
    await w.see('Total', 30000);
  }
}
async function approve(b, buttons, done, ms = 60000) {
  // work through the wallet's pop-ups until the page has its answer
  const end = Date.now() + ms,
    seen = {};
  while (!(await done())) {
    if (Date.now() > end)
      throw new Error(
        'the wallet never finished. The window left open says: ' +
          String(await b.lastPopup?.text().catch(() => 'nothing'))
            .replace(/\s+/g, ' ')
            .slice(0, 500),
      );
    const t = (await b.targets())
      .filter(t => t.type === 'page' && t.url.startsWith(`chrome-extension://${b.id}/`) && t.url !== b.home)
      .pop();
    if (t)
      try {
        const p = (seen[t.targetId] ||= await b.attach(t.targetId));
        b.lastPopup = p;
        if (await p.has('Enter your password')) {
          await p.type(0, PASSWORD);
          await p.click('Unlock', 3000);
        } else {
          const read = await p.ev(
            `(()=>{const f=b=>(b.innerText||b.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ').toLowerCase(),L=[...document.querySelectorAll('button,[role=button]')].filter(b=>b.offsetParent&&!b.disabled);for(const q of ${JSON.stringify(buttons.map(l => l.toLowerCase()))}){const b=L.find(b=>f(b)===q)||L.find(b=>f(b).startsWith(q));if(b){const t=document.body.innerText;if(t.length<60)return '';b.click();return t}}return ''})()`,
          );
          if (read) b.windows.push(read.replace(/\s+/g, ' '));
        }
      } catch {
        /* the window closed under us, look again */
      }
    await nap(400);
  }
}
async function useNode(b, network, name, url) {
  // the wallet's own setting: read one of its networks from a node on this computer
  const w = await b.page(b.home),
    at = url.replace('http://', '');
  await unlock(w);
  await w.click('Open menu');
  await w.click('Settings');
  await w.click('Networks');
  await until(
    `the ${network} page`,
    async () => {
      await nap(500);
      await w.tap(network, 2000).catch(() => {});
      return until('it', () => w.has('RPC Endpoint'), 2500).catch(() => 0);
    },
    30000,
  ); // the list slides in, so a tap can miss
  if (!new RegExp('RPC Endpoint[^]{0,40}' + at).test(await w.text())) {
    await w.click('RPC Endpoint');
    await w.see('Custom RPC');
    if (!(await w.has(at))) {
      await w.click('Add');
      await w.see('Verify & Add');
      await w.type(0, name);
      await w.type(1, url);
      await w.click('Verify & Add');
      await nap(1500);
    }
    if (await w.has('Custom RPC')) await w.click(name, 4000).catch(() => {});
    await nap(800);
  }
  const now = (await w.text()).replace(/\s+/g, ' ');
  await w.close();
  return now;
}
async function addToken(b, address) {
  // on a test network the wallet only pays with tokens it has been told about
  const w = await b.page(b.home),
    button = l =>
      w.ev(
        `[...document.querySelectorAll('button')].some(x=>x.offsetParent&&(x.innerText||x.getAttribute('aria-label')||'').trim().startsWith('${l}'))`,
      );
  await unlock(w);
  await w.tap('Portfolio options');
  await w.click('Manage tokens');
  await w.see('Manage Tokens');
  await w.type(0, address);
  if (
    (await until(
      'the token',
      async () => ((await w.has(address.slice(0, 6))) && (await button('Add')) ? 'new' : (await button('Disable USDT')) ? 'known' : 0),
      15000,
    )) === 'new'
  ) {
    await w.click('Add');
    await until('the token to be added', async () => !(await button('Add')) || (await button('Disable USDT')), 8000);
  }
  await w.close();
}
async function visit(b, url, before) {
  const p = await b.page(url, before);
  await until('the wallet inside the page', () => p.ev('!!window.noirwallet?.zcash'));
  return p;
}
async function freeZec(address) {
  // 0.1 play-money ZEC, paid for with a small puzzle instead of a captcha. Two claims a day per address
  const api = async (u, body) => {
    const r = await (
      await fetch('https://zcash-faucet.vercel.app/api/' + u, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
      })
    ).json();
    if (r.error) throw new Error('faucet: ' + r.error);
    return r;
  };
  const c = await api('challenge?address=' + address),
    salt = Buffer.from(c.seed, 'hex'),
    zeros = b => {
      let n = 0;
      for (const x of b) {
        if (x) return n + Math.clz32(x) - 24;
        n += 8;
      }
      return n;
    };
  let next = 0,
    found;
  const dig = async () => {
    while (found === undefined) {
      const n = String(next++);
      const h = await new Promise((ok, no) =>
        crypto.argon2('argon2id', { ...c.params, message: n, nonce: salt }, (e, b) => (e ? no(e) : ok(b))),
      );
      if (zeros(h) >= c.difficulty) found ??= n;
    }
  };
  await Promise.all(Array.from({ length: 10 }, dig));
  let r = await api('claim', {
    address,
    async: true,
    pow: { seed: c.seed, difficulty: c.difficulty, exp: c.exp, sig: c.sig, nonce: found },
  });
  const id = r.id; // slow (about 100 s) and it sometimes forgets a claim for a moment, so keep asking
  return until('the faucet to pay', async () => (await api('claim/' + id)).txid, 240000, 4000);
}
module.exports = { useNode, addToken, freeZec, launch, serve, unlock, approve, visit, until, nap, CACHE, HERE };
