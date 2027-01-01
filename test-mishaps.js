// What happens when things go wrong: node test-mishaps.js     (about 10 seconds)
// The page is real. The wallets, NEAR and BNB Chain around it are stand-ins that can be told to fail, and time runs 200 times faster.
const { spawn } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  { serve, until, nap } = require('./robot.js');
const CHROME = process.env.CHROME || os.homedir() + '/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome';

function world(S) {
  // runs inside the page, before it loads
  const wait = setTimeout,
    now = Date.now,
    t0 = now();
  window.setTimeout = (f, ms = 0, ...a) => wait(f, ms / 200, ...a);
  Date.now = () => t0 + (now() - t0) * 200;
  const saved = JSON.parse(sessionStorage.getItem('world') || 'null') || { log: [], ribbons: ['ab'.repeat(540)] },
    save = () => sessionStorage.setItem('world', JSON.stringify(saved)),
    USDT = '0x55d398326f99059fF775485246999027B3197955'.toLowerCase(),
    word = v => BigInt(v).toString(16).padStart(64, '0');
  const did = x => {
      saved.log.push(x);
      save();
    },
    no = () => {
      throw Object.assign(new Error('User rejected the request.'), { code: 4001 });
    },
    once = k => S[k] > 0 && S[k]--;
  window.WORLD = saved;
  window.S = S;
  window.ELSEWHERE = [];
  const zcash = {
    request: async ({ method, params }) =>
      ({
        zcash_requestAccounts: () => ({ shielded: S.wallet || 'u1me' }),
        zcash_getBalance: () =>
          S.noZec
            ? { spendable: '0', available: '0' }
            : S.small
              ? { spendable: '0.0101', available: '0.0091' }
              : { available: '1', spendable: '1' },
        zcash_getMaxTransfer: () => ({ maxAmount: S.small ? '0.0091' : '1' }),
        zcash_signMessage: () => (once('rejectKey') ? no() : { signature: 'always the same' }),
        zcash_sendTransaction: () => (once('rejectSeal') ? no() : (did('seal'), 'zhash')),
      })[method](),
  };
  const ethereum = {
    request: async ({ method, params: [p] = [] }) =>
      ({
        eth_requestAccounts: () => ['0x' + '33'.repeat(20)],
        eth_chainId: () => S.chain || '0x38',
        wallet_switchEthereumChain: () => {
          did('switch');
          S.chain = p.chainId;
          return null;
        },
        eth_sendTransaction: () => {
          if (p.to.toLowerCase() === USDT) {
            if (once('rejectPay')) no();
            did('pay');
            window.PAID = Number(BigInt('0x' + p.data.slice(-64)) / 10n ** 16n) / 100;
            return '0xpay' + saved.log.length;
          }
          if (once('rejectTie')) no();
          did('tie');
          S.late = S.behind || 0;
          saved.ribbons.push(p.data.slice(138, 138 + 1080));
          save();
          return '0xtie';
        },
        eth_getTransactionByHash: () => (S.vanished ? null : { hash: p }),
        eth_getTransactionReceipt: () => {
          if (S.newNumber?.includes(p.slice(2, 5)) || (S.vanished && /pay/.test(p))) return null;
          if (once('receiptDrops')) throw new Error('network changed');
          return { status: /pay/.test(p) && once('payRefused') ? '0x0' : '0x1' };
        },
      })[method](),
  };
  if (!S.noWallet) window.noirwallet = { zcash, ethereum };
  Object.defineProperty(navigator, 'languages', { get: () => S.speaks || ['en-US', 'en'] });
  window.UNSAID_TEST = { tree: '0x' + '22'.repeat(20) };
  const real = window.fetch,
    json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  window.fetch = async (u, o) => {
    u = String(u);
    if (u.includes('/quote'))
      return once('priceDown')
        ? json({ message: 'busy' }, 503)
        : json({
            quote: {
              depositAddress: S.badAddress ? 'not-an-address' : '0x' + '11'.repeat(20),
              amountOutFormatted: '0.01',
              timeEstimate: 100,
            },
          });
    if (u.includes('/status')) {
      const s = (S.swap ||= ['SUCCESS']).length > 1 ? S.swap.shift() : S.swap[0];
      if (s === 'DROP') throw new TypeError('Failed to fetch');
      return json({ status: s });
    }
    if (u.startsWith('http') && !u.startsWith(location.origin)) window.ELSEWHERE.push(u);
    if (u.includes('publicnode')) {
      if (S.nodeDown) throw new TypeError('Failed to fetch');
      const seen = saved.ribbons.length - (S.late > 0 ? (S.late--, 1) : 0);
      return json(
        JSON.parse(o.body).map(({ id, method, params: [p] }) => ({
          id,
          result:
            S.unplanted && /eth_call|eth_getCode/.test(method)
              ? '0x'
              : method === 'eth_getCode'
                ? '0x60'
                : method === 'eth_gasPrice'
                  ? '0x2faf080'
                  : method === 'eth_getBalance'
                    ? S.bnb || '0xde0b6b3a7640000'
                    : p.data.startsWith('0x70a08231')
                      ? '0x' + word(S.usdt ?? 10n ** 20n)
                      : p.data.startsWith('0x06661abd')
                        ? '0x' + word(seen)
                        : '0x' + word(1.8e9) + word(64) + word(540) + saved.ribbons[Number('0x' + p.data.slice(10))].padEnd(1088, '0'),
        })),
      );
    }
    return real(u, o);
  };
}
const press = (wish = '平安', clicks = 1) =>
  `(async()=>{const w=document.querySelector('#wish'),g=document.querySelector('#go');if(!w.value){w.value=${JSON.stringify(wish)};w.dispatchEvent(new Event('input'))}for(let i=0;i<${clicks};i++)g.click();await new Promise(r=>{const k=()=>g.disabled?requestAnimationFrame(k):r();k()})})()`;
const look = `({lang:document.documentElement.lang,text:document.body.innerText,guide:[...document.querySelectorAll('#need li,#how li')].length,links:[...document.querySelectorAll('.guide a')].map(a=>a.hostname).join(' '),net:document.documentElement.dataset.net,on:document.querySelector('.net [aria-current]')?.textContent,steps:document.querySelectorAll('#steps li').length,elsewhere:window.ELSEWHERE,offering:document.querySelector('.coins').offsetHeight>0,did:WORLD.log.join(' '),ribbons:WORLD.ribbons.length-1,says:document.querySelector('#problem').textContent,done:document.querySelector('#done').innerText,box:document.querySelector('#wish').value,note:document.querySelector('#note').textContent,count:document.querySelector('#count').textContent,drawn:document.querySelectorAll('#ribbons > *').length})`;
const FULL = 'pay seal tie';
// English words that belong in the Chinese page too: names, coins, and the wallet's own menu, which is in English
const NAMES = /Unsaid|English|AI|NoirWallet|Chrome|USDT|BNB|Chain|ZEC|BscScan|NEAR|Developer Settings|Settings|Testnet Mode/g,
  leftover = text => /[A-Za-z]{2,}/.test(text.replace(NAMES, ''));
// every sentence exists in every language, with the same blanks to fill in
const WORDS = require('./words.js'),
  shape = (o, at = '') =>
    Object.entries(o).flatMap(([k, v]) =>
      typeof v === 'string' ? `${at}${k} ${(v.match(/\{\w+\}/g) || []).sort()}` : shape(v, `${at}${k}.`),
    );
for (const l in WORDS) {
  const odd = shape(WORDS[l])
    .filter(x => !shape(WORDS.en).includes(x))
    .concat(shape(WORDS.en).filter(x => !shape(WORDS[l]).includes(x)));
  if (odd.length) throw new Error(`words.js: ${l} doesn’t match English: ${odd.slice(0, 5).join(' | ')}`);
}

const CASES = {
  'a normal wish: paid once, sealed once, tied once': [
    {},
    async t => {
      const s = await t.go();
      return s.did === FULL && /Ribbon 2 is yours/.test(s.done);
    },
  ],
  'the ZEC is small, and the wallet sets a fee aside from it: carries on': [{ small: 1 }, async t => (await t.go()).did === FULL],
  // the guide and the three languages
  'the guide says what you need and how it works, with links to the wallet': [
    {},
    async t => {
      const s = await t.see();
      return s.lang === 'en' && s.guide === 8 && /zknoir/.test(s.links) && /What you need/.test(s.text) && /5\.20 USDT/.test(s.text);
    },
  ],
  'on Testnet the guide is about free money, and never asks for an offering': [
    { net: 'test', wallet: 'utest1me' },
    async t => {
      const s = await t.see();
      return s.guide === 6 && /zcash-faucet/.test(s.links) && /bnbchain/.test(s.links) && !/5\.20/.test(s.text);
    },
  ],
  'a browser in Simplified Chinese gets Simplified, with no English left over': [
    { speaks: ['zh-CN', 'zh', 'en'] },
    async t => {
      const s = await t.see();
      return s.lang === 'zh-Hans' && /有些话/.test(s.text) && !leftover(s.text);
    },
  ],
  'a browser in Taiwan or Hong Kong gets Traditional, with no English left over': [
    { speaks: ['zh-HK', 'en'], net: 'test', wallet: 'utest1me' },
    async t => {
      const s = await t.see();
      return s.lang === 'zh-Hant' && /有些話/.test(s.text) && !leftover(s.text);
    },
  ],
  'a browser in a language we don’t have gets English': [{ speaks: ['fr-FR', 'de'] }, async t => (await t.see()).lang === 'en'],
  'you switch language after a mistake: your wish stays, the message follows, and it is remembered': [
    { usdt: '1000000000000000000' },
    async t => {
      const a = await t.go(),
        pick = l => `(()=>{const s=document.querySelector('.lang select');s.value='${l}';s.dispatchEvent(new Event('change'))})()`;
      await t.ev(pick('zh-Hant'));
      const b = await t.see();
      await t.reload({});
      const c = await t.see();
      return /needs 5\.20/.test(a.says) && b.box === '平安' && /需要 5\.20 USDT/.test(b.says) && !b.did && c.lang === 'zh-Hant';
    },
  ],
  'a whole wish in Chinese, from the first step to the finish': [
    { speaks: ['zh-CN'] },
    async t => {
      const s = await t.go();
      return s.did === FULL && /第 2 条丝带是你的/.test(s.done) && !leftover(s.text);
    },
  ],

  // agents, calling the page instead of clicking it
  'an agent ties a wish in one call, with any amount it likes': [
    {},
    async t => {
      const r = await t.ev(`unsaid.wish('平安', 7)`),
        s = await t.see();
      return r.ribbon === 2 && s.did === FULL && (await t.ev('PAID')) === 7;
    },
  ],
  'an agent is told why it failed, and calling again never pays twice': [
    { rejectSeal: 1 },
    async t => {
      const a = await t.ev(`unsaid.wish('平安').catch(e=>e.message)`),
        b = await t.ev(`unsaid.wish('平安')`);
      return /said no.*won’t pay again/.test(a) && b.ribbon === 2 && (await t.see()).did === FULL;
    },
  ],
  'an agent opens its wishes and reads the tree': [
    {},
    async t => {
      await t.ev(`unsaid.wish('first')`);
      await t.ev(`unsaid.wish('second')`);
      const mine = await t.ev(`unsaid.wishes()`),
        tree = await t.ev(`unsaid.tree()`);
      return mine.map(w => w.wish).join() === 'second,first' && tree.count === 3 && tree.ribbons.length === 3 && tree.network === 'main';
    },
  ],
  'an agent can read the tree with no wallet, and a silly request costs nothing': [
    { noWallet: 1 },
    async t => {
      const tree = await t.ev(`unsaid.tree()`),
        empty = await t.ev(`unsaid.wish(' ').catch(e=>e.message)`),
        free = await t.ev(`unsaid.wish('x', -5).catch(e=>e.message)`);
      return tree.count === 1 && /between 1 and 510/.test(empty) && /amount of USDT/.test(free) && !(await t.see()).did;
    },
  ],

  // the switch between the two networks
  'Mainnet is where you start, and the switch says so': [
    {},
    async t => {
      const s = await t.see();
      return s.net === 'main' && s.on === 'Mainnet' && s.offering;
    },
  ],
  'Testnet: a whole wish with no offering and no payment': [
    { net: 'test', wallet: 'utest1me', chain: '0xaa36a7' },
    async t => {
      const a = await t.see(),
        b = await t.go();
      return (
        a.on === 'Testnet' &&
        !a.offering &&
        /play money/.test(a.note) &&
        b.did === 'switch seal tie' &&
        b.steps === 3 &&
        /Ribbon 2 is yours/.test(b.done)
      );
    },
  ],
  'Testnet with a real-money wallet: stops before anything happens': [
    { net: 'test', wallet: 'u1me' },
    async t => {
      const a = await t.go();
      return !a.did && /Turn on Testnet Mode/.test(a.says);
    },
  ],
  'Mainnet with a test wallet: stops before anything happens': [
    { wallet: 'utest1me' },
    async t => {
      const a = await t.go();
      return !a.did && /Turn it off/.test(a.says);
    },
  ],
  'Testnet without test ZEC: says where to get it': [
    { net: 'test', wallet: 'utest1me', chain: '0x61', noZec: 1 },
    async t => {
      const a = await t.go();
      return !a.did && /test ZEC/.test(a.says);
    },
  ],
  'Testnet without test BNB: says where to get it': [
    { net: 'test', wallet: 'utest1me', chain: '0x61', bnb: '0x1' },
    async t => {
      const a = await t.go();
      return !a.did && /test BNB/.test(a.says);
    },
  ],
  'Testnet: you reject the last step, and trying again only repeats that step': [
    { net: 'test', wallet: 'utest1me', chain: '0x61', rejectTie: 1 },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return a.did === 'seal' && b.did === 'seal tie';
    },
  ],
  'no tree on this network yet: says so, and never pays or ties': [
    { unplanted: 1 },
    async t => {
      const a = await t.see(),
        b = await t.go();
      return /hasn’t been planted/.test(a.count) && !b.did && /hasn’t been planted/.test(b.says);
    },
  ],
  'a payment on Mainnet is never mistaken for one on Testnet': [
    { swap: ['PROCESSING'] },
    async t => {
      await t.go();
      await t.reload({ net: 'test', wallet: 'utest1me' });
      const a = await t.see();
      await t.reload({});
      const b = await t.see();
      return !/already paid/.test(a.note) && /already paid/.test(b.note);
    },
  ],
  'practice: needs no wallet, moves nothing, and contacts nobody': [
    { net: 'practice', noWallet: 1 },
    async t => {
      const a = await t.go();
      return !a.did && !a.elsewhere.length && /practice ribbon is up/.test(a.done);
    },
  ],
  'NEAR has no price: nothing is paid, the wish stays in the box, and trying again works': [
    { priceDown: 1 },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return !a.did && /No price/.test(a.says) && a.box === '平安' && b.did === FULL;
    },
  ],
  'NEAR sends a broken address: nothing is paid': [
    { badAddress: 1 },
    async t => {
      const a = await t.go();
      return !a.did && /bad address/.test(a.says);
    },
  ],
  'not enough USDT: told before anything moves': [
    { usdt: '1000000000000000000' },
    async t => {
      const a = await t.go();
      return !a.did && /has 1\.00 USDT.*needs 5\.20/.test(a.says);
    },
  ],
  'no BNB for fees: told before anything moves': [
    { bnb: '0x1' },
    async t => {
      const a = await t.go();
      return !a.did && /little BNB/.test(a.says);
    },
  ],
  'you reject the payment: nothing is paid, and trying again pays once': [
    { rejectPay: 1 },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return !a.did && /said no/.test(a.says) && b.did === FULL;
    },
  ],
  'BNB Chain refuses the payment: no money moved, so trying again pays': [
    { payRefused: 1, swap: ['PENDING_DEPOSIT', 'SUCCESS'] },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return a.did === 'pay' && /refused/.test(a.says) && !/won’t pay again/.test(a.says) && b.did === 'pay ' + FULL;
    },
  ],
  'the connection drops while the payment confirms: carries on': [{ receiptDrops: 3 }, async t => (await t.go()).did === FULL],
  'the connection drops during the swap: carries on': [
    { swap: ['PENDING_DEPOSIT', 'DROP', 'DROP', 'PROCESSING', 'DROP', 'SUCCESS'] },
    async t => (await t.go()).did === FULL,
  ],
  'you speed the payment up in the wallet, so its number changes: carries on': [
    { newNumber: ['pay'], swap: ['PENDING_DEPOSIT', 'PROCESSING', 'SUCCESS'] },
    async t => (await t.go()).did === FULL,
  ],
  'you speed the last step up in the wallet: one ribbon, not two': [
    { newNumber: ['tie'] },
    async t => {
      const s = await t.go();
      return s.did === FULL && s.ribbons === 1 && /Ribbon 2/.test(s.done);
    },
  ],
  'the payment vanishes and never lands: says nothing was paid, and trying again pays': [
    { vanished: 1, swap: ['PENDING_DEPOSIT'] },
    async t => {
      const a = await t.go();
      await t.ev(`S.vanished=0,S.swap=['SUCCESS']`);
      const b = await t.go();
      return /never reached/.test(a.says) && !/won’t pay again/.test(a.says) && b.did === 'pay ' + FULL;
    },
  ],
  'NEAR refunds the swap: says so, and trying again pays': [
    { swap: ['PROCESSING', 'REFUNDED', 'SUCCESS'] },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return a.did === 'pay' && /sent back/.test(a.says) && b.did === 'pay ' + FULL;
    },
  ],
  'the swap never ends: says you can keep waiting, and never charges again': [
    { swap: ['PROCESSING'] },
    async t => {
      const a = await t.go();
      await t.ev(`S.swap=['SUCCESS']`);
      const b = await t.go();
      return a.did === 'pay' && /longer than 20 minutes/.test(a.says) && /won’t pay again/.test(a.says) && b.did === FULL;
    },
  ],
  'you reject the key after paying: trying again never charges twice': [
    { rejectKey: 1 },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return a.did === 'pay' && /won’t pay again/.test(a.says) && b.did === FULL;
    },
  ],
  'you reject the private note after paying: trying again never charges twice': [
    { rejectSeal: 1 },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return a.did === 'pay' && b.did === FULL;
    },
  ],
  'you reject the last step: trying again only repeats the last step': [
    { rejectTie: 1 },
    async t => {
      const a = await t.go(),
        b = await t.go();
      return a.did === 'pay seal' && b.did === FULL;
    },
  ],
  'you close the page in the middle of the swap: it remembers you paid': [
    { swap: ['PROCESSING'] },
    async t => {
      await t.go();
      await t.reload({});
      const n = await t.see(),
        b = await t.go();
      return /already paid/.test(n.note) && b.did === FULL && !b.note;
    },
  ],
  'your wallet is on another network: switched before paying': [{ chain: '0x1' }, async t => (await t.go()).did === 'switch ' + FULL],
  'you click twice: paid once': [{}, async t => (await t.go('平安', 2)).did === FULL],
  'no wallet installed: the tree still shows, and it says what to do': [
    { noWallet: 1 },
    async t => {
      const a = await t.see(),
        b = await t.go();
      return a.drawn === 1 && /One wish/.test(a.count) && /NoirWallet/.test(b.says);
    },
  ],
  'BNB Chain can’t be reached: the page says so and doesn’t break': [
    { nodeDown: 1 },
    async t => {
      const a = await t.see(),
        b = await t.go();
      return /Can’t reach BNB Chain/.test(a.count) && !b.did && !!b.says;
    },
  ],
  'a wish too long to lock: refused before paying': [
    {},
    async t => {
      const a = await t.go('愿'.repeat(171));
      return !a.did && !a.done;
    },
  ],
  'two wishes in a row, then open them: both yours, the stranger’s stays shut': [
    { behind: 2 },
    async t => {
      const a = await t.go('first'),
        b = (await t.ev(`document.querySelector('#done button').click()`), await t.go('second'));
      await t.ev(`document.querySelector('#read').click()`);
      await nap(600);
      const w = await t.ev(`[...document.querySelectorAll('#mine article div')].map(d=>d.textContent).join()`);
      return /Ribbon 2/.test(a.done) && /Ribbon 3/.test(b.done) && b.did === `${FULL} ${FULL}` && w === 'second,first';
    },
  ],
};

(async () => {
  const t0 = Date.now(),
    site = await serve(0),
    prof = fs.mkdtempSync(os.tmpdir() + '/mis-'),
    br = spawn(CHROME, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + prof, 'about:blank'], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
  process.on('exit', () => {
    br.kill('SIGKILL');
    fs.rmSync(prof, { recursive: true, force: true });
  });
  const url = await new Promise(ok => {
      let s = '';
      br.stderr.on('data', d => {
        s += d;
        const m = s.match(/ws:\/\/\S+/);
        if (m) ok(m[0]);
      });
    }),
    ws = new WebSocket(url),
    w = {};
  let n = 0;
  await new Promise(r => (ws.onopen = r));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) {
      w[m.id](m);
      delete w[m.id];
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise(r => {
      w[++n] = r;
      ws.send(JSON.stringify({ id: n, method, params, sessionId }));
    });
  let bad = 0;
  await Promise.all(
    Object.entries(CASES).map(async ([name, [S, run]]) => {
      const {
          result: { browserContextId },
        } = await send('Target.createBrowserContext'),
        {
          result: { targetId },
        } = await send('Target.createTarget', { url: 'about:blank', browserContextId }),
        {
          result: { sessionId },
        } = await send('Target.attachToTarget', { targetId, flatten: true }),
        c = (m, p) => send(m, p, sessionId);
      let script;
      const ev = async x => {
        const r = (await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result;
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 200));
        return r.result.value;
      };
      const open = async S => {
        if (script) await c('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
        script = (await c('Page.addScriptToEvaluateOnNewDocument', { source: `(${world})(${JSON.stringify(S)})` })).result.identifier;
        await c('Page.navigate', { url: site.url + (S.net ? '?net=' + S.net : '') });
        await until('the page', () => ev(`!!window.unsaid`));
        await nap(400);
      };
      const t = {
        ev,
        see: () => ev(look),
        go: async (wish, clicks) => {
          await ev(press(wish, clicks));
          return ev(look);
        },
        reload: open,
      };
      let ok = false,
        why = '';
      try {
        await c('Page.enable');
        await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        await open(S);
        ok = await Promise.race([
          run(t),
          nap(25000).then(() => {
            throw new Error('never finished');
          }),
        ]);
      } catch (e) {
        why = e.message;
      }
      if (!ok) {
        bad++;
        why += ' ' + JSON.stringify(await t.see().catch(() => 0));
      }
      console.log(ok ? 'PASS ' : 'FAIL ', name, ok ? '' : '\n       ' + why);
    }),
  );
  console.log(
    bad
      ? `${bad} of ${Object.keys(CASES).length} FAILED`
      : `PASS  all ${Object.keys(CASES).length} mishaps handled, in ${((Date.now() - t0) / 1000).toFixed(0)} seconds`,
  );
  process.exit(bad ? 1 : 0);
})();
