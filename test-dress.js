// Dress rehearsal: node test-dress.js      (needs Node 24.7+ and anvil, about 40 seconds)
// The wallet is in real-network mode and the page has its real settings: chain 56, the real USDT address, a real NEAR quote to the wallet's own real address.
// Only BNB Chain is a copy on this computer, so no real money exists. It can't cover the swap or the private note, because those need real ZEC.
const { launch, serve, useNode, approve, visit, until, nap, CACHE, HERE } = require('./robot.js'),
  { spawn } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const USDT = '0x55d398326f99059fF775485246999027B3197955',
  MAKER = '0x000000000000000000000000000000000000beef',
  PRESS = ['Connect', 'Switch', 'Sign', 'Approve', 'Confirm'];
const t0 = Date.now(),
  log = (s, m) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s  ${s}  ${m}`),
  must = (c, m) => {
    if (!c) throw new Error(m);
    log('PASS', m);
  };
(async () => {
  let b, site, chain;
  const wish = `平安喜乐 ${new Date().toISOString()}`,
    stop = async code => {
      await b?.close();
      site?.close();
      chain?.kill();
      process.exit(code);
    };
  try {
    const url = 'http://localhost:18556';
    chain = spawn('anvil', ['--chain-id', '56', '--port', '18556', '--auto-impersonate', '--silent']);
    process.on('exit', () => chain.kill());
    const call = async (to, method, params) => {
        const j = await (
          await fetch(to, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
          })
        ).json();
        if (j.error) throw new Error(method + ': ' + j.error.message);
        return j.result;
      },
      rpc = (m, ...p) => call(url, m, p),
      real = (m, ...p) => call('https://bsc-rpc.publicnode.com', m, p);
    await until('the local BNB Chain', () => rpc('eth_blockNumber').catch(() => 0), 20000);
    await rpc('anvil_setBalance', MAKER, '0xde0b6b3a7640000');
    await rpc('anvil_setCode', USDT, await real('eth_getCode', USDT, 'latest'));
    for (const s of ['0x3', '0x4', '0x5', '0x6'])
      await rpc('anvil_setStorageAt', USDT, s, await real('eth_getStorageAt', USDT, s, 'latest'));
    const usdt = async a => BigInt(await rpc('eth_call', { to: USDT, data: '0x70a08231' + a.slice(2).padStart(64, '0') }, 'latest')),
      planted = await rpc('eth_sendTransaction', {
        from: MAKER,
        data: JSON.parse(fs.readFileSync(path.join(HERE, 'out/Tree.sol/Tree.json'))).bytecode.object,
        gas: '0x200000',
      }),
      tree = (await until('the tree', () => rpc('eth_getTransactionReceipt', planted), 15000)).contractAddress;

    site = await serve(5174);
    b = await launch({ profile: path.join(CACHE, 'dress'), testMode: false });
    await useNode(b, 'BNB Chain', 'This computer', url);
    const p = await visit(b, site.url, `window.UNSAID_TEST={tree:'${tree}',node:'${url}'}`),
      fresh = async () => {
        await p.go(site.url);
        await until('the page', () => p.ev(`!!window.unsaid&&!!window.noirwallet?.zcash`));
      };
    await p.ev(`localStorage.clear()`);
    await fresh();
    const ask = async (code, ms = 60000) => {
      await p.ev(
        `(window.OUT=undefined,(async()=>(${code}))().then(r=>window.OUT={ok:r??null},e=>window.OUT={error:e.message||String(e)}),0)`,
      );
      await approve(b, PRESS, () => p.ev('!!window.OUT'), ms);
      const r = await p.ev('window.OUT');
      if (r.error) throw new Error(r.error);
      return r.ok;
    };
    const [me] = await ask(`await window.noirwallet.ethereum.request({method:'eth_requestAccounts'})`),
      { shielded } = await ask(`await window.noirwallet.zcash.request({method:'zcash_requestAccounts'})`);
    must(/^u1/.test(shielded), 'the wallet is on the real networks, with a real private ZEC address (empty, and never funded)');
    must(BigInt(await real('eth_getBalance', me, 'latest')) === 0n, 'and it holds nothing on the real BNB Chain');
    await rpc('anvil_setNonce', me, '0x' + Math.floor(Date.now() / 1000 - 1.79e9).toString(16));

    // first with empty pockets, the way many people will arrive
    const press = () =>
        p.ev(
          `(()=>{const w=document.querySelector('#wish');w.value=${JSON.stringify(wish)};w.dispatchEvent(new Event('input'));document.querySelector('#go').click()})()`,
        ),
      busy = () => p.ev(`document.querySelector('#go').disabled`),
      says = () => p.ev(`document.querySelector('#problem').textContent`);
    await press();
    await approve(b, PRESS, async () => !(await busy()), 30000);
    must(/has 0\.00 USDT/.test(await says()), `with an empty wallet it says: “${await says()}”`);
    await rpc('anvil_dealERC20', me, USDT, '0x' + (20n * 10n ** 18n).toString(16));
    await press();
    await approve(b, PRESS, async () => !(await busy()), 30000);
    must(/little BNB/.test(await says()), `with USDT but no BNB it says: “${await says()}”`);

    // with money, but changing your mind in the wallet's own payment window
    await rpc('anvil_setBalance', me, '0x' + (10n ** 16n).toString(16));
    b.windows.length = 0;
    await press();
    await approve(b, ['Connect', 'Switch', 'Reject'], async () => !(await busy()), 40000);
    must(
      b.windows.some(w => /5\.2 USDT/.test(w)) &&
        /reject/i.test(await says()) &&
        (await usdt(me)) === 20n * 10n ** 18n &&
        !(await p.ev(`localStorage.getItem('unsaid-main')`)),
      `after pressing Reject nothing was paid, and it says: “${await says()}”`,
    );

    // now for real, all the way to the swap
    let to;
    await p.answer('*/v0/status*', u => {
      to = new URL(u).searchParams.get('depositAddress');
      return { status: 'PENDING_DEPOSIT' };
    });
    b.windows.length = 0;
    await press();
    await approve(
      b,
      PRESS,
      async () => (await p.ev(`document.querySelector('#steps li.now')?.textContent.startsWith('Wait')`)) || !(await busy()),
      60000,
    );
    if (await says()) throw new Error(await says());
    await until('the deposit address', () => to, 10000);
    must(
      (await usdt(me)) === 148n * 10n ** 17n && (await usdt(to)) === 52n * 10n ** 17n,
      'real-network mode: exactly 5.20 USDT went to the deposit address NEAR made for this wallet',
    );
    must(
      b.windows.some(w => /5\.2 USDT/.test(w) && /BNB Chain/.test(w)),
      'approved in the wallet’s own window, on “BNB Chain”',
    );
    const now = await (await fetch('https://1click.chaindefuser.com/v0/status?depositAddress=' + to)).json();
    must(
      now.status === 'PENDING_DEPOSIT',
      'NEAR’s live service knows this deposit address, and says “PENDING_DEPOSIT”, the word our page expects',
    );
    await fresh();
    must(
      /already paid/.test(await p.ev(`document.querySelector('#note').textContent`)),
      'after closing the page in the middle of the swap, it remembers the payment',
    );
    await p.ev(`localStorage.clear()`);

    // the swap and the private note need real ZEC, so skip to the last step
    b.windows.length = 0;
    await ask(`await window.unsaid.hang('${me}', await window.unsaid.lock(${JSON.stringify(wish)}))`);
    log('    ', 'the ribbon’s window says: ' + (b.windows.find(w => /BNB Chain/.test(w)) || '?').slice(0, 330));
    await fresh();
    await p.ev(`document.querySelector('#read').click()`);
    await approve(b, PRESS, () => p.ev(`!document.querySelector('#read').disabled`), 40000);
    must(
      (await p.ev(`[...document.querySelectorAll('#mine article div')].map(d=>d.textContent).join()`)) === wish,
      'the ribbon was tied and opened again, word for word, with the real-network key',
    );
    log('PASS', 'DRESS REHEARSAL');
    await stop(0);
  } catch (e) {
    log('FAIL', e.message);
    log('    ', 'windows: ' + JSON.stringify(b?.windows?.slice(-2) || []).slice(0, 700));
    await stop(1);
  }
})();
