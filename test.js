// Hangs a wish with no hands: node test.js      (needs Node 24.7+ and anvil). WAIT=160 node test.js sits through a realistic swap, NET=test node test.js takes the Testnet side of the switch
// Real: NoirWallet approving everything in its own windows, the page, NEAR's price and deposit address, the private ZEC note (ZEC's public test network).
// Stand-ins: a BNB Chain on this computer running the real USDT contract's code, NEAR's "has it arrived yet" answers, and faucet ZEC playing the part of the swapped money.
const { launch, serve, useNode, addToken, approve, visit, until, nap, freeZec, CACHE, HERE } = require('./robot.js'),
  { spawn } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const USDT = '0x55d398326f99059fF775485246999027B3197955',
  STRANGER = '0x000000000000000000000000000000000000beef',
  WAIT = (+process.env.WAIT || 0) * 1000,
  TESTNET = process.env.NET === 'test';
const QUOTE_TO =
  'u1mjxfl7a5t7v39rn7f4w8cqccwepa25gru8sz287v8pcj44yg6wllupmylwq2z3purd4m68n8z5cs6rc7v3p46wclld3j47stw7nngp35jvw38re3wfnj3u2psff9u3ul30696azh4e5ehee2f046qy6l2havwffsf2tappl3ky6e9m47'; // a throwaway real-network address. NEAR won't quote test ones. Nothing is ever paid to it
const t0 = Date.now(),
  log = (s, m) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s  ${s}  ${m}`),
  must = (c, m) => {
    if (!c) throw new Error(m);
    log('PASS', m);
  };
const PRESS = ['Connect', 'Switch', 'Sign', 'Approve', 'Confirm'];

(async () => {
  let b, site, chain;
  const wish = process.argv[2] || `愿爸妈身体健康，and may I pass the exam 🎋 ${new Date().toISOString()}`;
  const stop = async code => {
    await b?.close();
    site?.close();
    chain?.kill();
    process.exit(code);
  };
  try {
    // a BNB Chain on this computer, with a tree that already holds a stranger's ribbon
    const port = 18545,
      url = `http://localhost:${port}`;
    chain = spawn('anvil', ['--chain-id', '97', '--port', String(port), '--auto-impersonate', '--silent']);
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
      rpc = (method, ...params) => call(url, method, params);
    await until('the local BNB Chain', () => rpc('eth_blockNumber').catch(() => 0), 20000);
    await rpc('anvil_setBalance', STRANGER, '0xde0b6b3a7640000');
    const real = (method, params) => call('https://bsc-rpc.publicnode.com', method, params);
    await rpc('anvil_setCode', USDT, await real('eth_getCode', [USDT, 'latest']));
    for (const slot of ['0x3', '0x4', '0x5', '0x6'])
      await rpc('anvil_setStorageAt', USDT, slot, await real('eth_getStorageAt', [USDT, slot, 'latest'])); // its supply, decimals, symbol and name
    const mined = async tx => until('a receipt', () => rpc('eth_getTransactionReceipt', tx), 15000, 200),
      usdt = async a => BigInt(await rpc('eth_call', { to: USDT, data: '0x70a08231' + a.slice(2).padStart(64, '0') }, 'latest'));
    const tree = (
      await mined(
        await rpc('eth_sendTransaction', {
          from: STRANGER,
          data: JSON.parse(fs.readFileSync(path.join(HERE, 'out/Tree.sol/Tree.json'))).bytecode.object,
          gas: '0x200000',
        }),
      )
    ).contractAddress;
    await mined(
      await rpc('eth_sendTransaction', {
        from: STRANGER,
        to: tree,
        data: '0x3041d3af' + (32).toString(16).padStart(64, '0') + (540).toString(16).padStart(64, '0') + 'ab'.repeat(540) + '00000000',
        gas: '0x200000',
      }),
    );
    log('    ', 'local BNB Chain is up, with a stranger’s ribbon already on the tree');

    // the real wallet, told to use that chain, and the real page
    site = await serve(5173);
    b = await launch();
    await useNode(b, 'BSC Testnet', 'This computer', url);
    if (!TESTNET) await addToken(b, USDT);
    const at = site.url + (TESTNET ? '?net=test' : '');
    const p = await visit(
      b,
      at,
      `window.UNSAID_TEST={node:'${url}',tree:'${tree}'${TESTNET ? '' : `,chain:'0x61',zec:'utest1',quoteTo:'${QUOTE_TO}'`}}`,
    );
    await p.ev(`localStorage.clear()`);
    await p.go(at);
    await until('the page', () => p.ev(`!!window.unsaid&&!!window.noirwallet?.zcash`)); // forget anything a broken run left behind
    const ask = async (code, ms = 60000) => {
      await p.ev(
        `(window.OUT=undefined,Promise.resolve().then(()=>${code}).then(r=>window.OUT={ok:r??null},e=>window.OUT={error:e.message||String(e)}),0)`,
      );
      await approve(b, PRESS, () => p.ev('!!window.OUT'), ms);
      const r = await p.ev('window.OUT');
      if (r.error) throw new Error(r.error);
      return r.ok;
    };
    const me = (await ask(`window.noirwallet.zcash.request({method:'zcash_requestAccounts'})`)).shielded,
      balance = () => ask(`window.noirwallet.zcash.request({method:'zcash_getBalance'}).then(r=>+r.available)`),
      [ME] = await ask(`window.noirwallet.ethereum.request({method:'eth_requestAccounts'})`);
    await rpc('anvil_setNonce', ME, '0x' + Math.floor(Date.now() / 1000 - 1.79e9).toString(16)); // the wallet remembers its past transactions, so this chain has to count on from after them
    await rpc('anvil_setBalance', ME, '0x' + (10n ** 16n).toString(16));
    await rpc('anvil_dealERC20', ME, USDT, '0x' + (100n * 10n ** 18n).toString(16));
    if (!(await until('test ZEC', async () => (await balance()) > 0.005, 12000, 2000).catch(() => 0))) {
      // coins from the last run may still be confirming, about 75 seconds
      if ((await ask(`window.noirwallet.zcash.request({method:'zcash_getBalance'}).then(r=>+r.shielded)`)) < 0.005) {
        log('    ', 'out of test ZEC, asking the faucet (slow)');
        await freeZec(me);
      }
      await until('test ZEC to confirm', async () => (await balance()) > 0.005, 400000, 5000);
    }
    log('    ', `the wallet holds ${await balance()} test ZEC, 100 USDT and 0.01 BNB`);
    must(
      await until(
        'the tree',
        () => p.ev(`document.querySelectorAll('#ribbons > *').length===1&&/One wish/.test(document.querySelector('#count').textContent)`),
        8000,
      ),
      'the tree shows the stranger’s ribbon before any wallet is connected',
    );

    // NEAR has no test network, so its "has it arrived yet" answers are scripted: waiting, then a dropped connection, then working on it, then done
    let to,
      asked = 0,
      since;
    await p.answer('*/v0/status*', u => {
      to = new URL(u).searchParams.get('depositAddress');
      since ??= Date.now();
      return ++asked === 1
        ? { status: 'PENDING_DEPOSIT' }
        : asked === 2
          ? null
          : { status: Date.now() - since >= WAIT ? 'SUCCESS' : 'PROCESSING' };
    });

    // a visitor types a wish and presses the button
    b.windows.length = 0;
    const before = await usdt(ME);
    await p.ev(
      `(()=>{const w=document.querySelector('#wish');w.value=${JSON.stringify(wish)};w.dispatchEvent(new Event('input'));document.querySelector('#go').click()})()`,
    );
    const state = () =>
      p.ev(
        `({done:document.querySelectorAll('#steps li.done').length,busy:document.querySelector('#go').disabled,problem:document.querySelector('#problem').textContent,says:document.querySelector('#done').innerText})`,
      );
    await approve(b, PRESS, async () => !(await state()).busy, 60000 + WAIT);
    const s = await state();
    fs.writeFileSync(path.join(CACHE, 'windows.json'), JSON.stringify(b.windows, null, 1));
    if (s.problem) throw new Error(`stopped after step ${s.done}: ${s.problem}`);
    if (TESTNET)
      must(
        before === (await usdt(ME)) && !asked && s.done === 3 && /Ribbon 2 is yours/.test(s.says),
        'Testnet: nothing was paid, all three steps finished, and it says which ribbon is yours',
      );
    else
      must(
        before - (await usdt(ME)) === 52n * 10n ** 17n && (await usdt(to)) === 52n * 10n ** 17n,
        'the real wallet paid exactly 5.20 USDT to the deposit address NEAR gave us',
      );
    if (!TESTNET) {
      must(
        b.windows.filter(w => /BSC Testnet/.test(w)).length >= 2,
        'the payment and the ribbon were both approved in the wallet’s own BNB windows',
      );
      must(asked >= 3, 'it kept waiting through a dropped connection');
      must(s.done === 5 && /Ribbon 2 is yours/.test(s.says), 'all five steps finished, and it says which ribbon is yours');
    }
    must(Number(await rpc('eth_call', { to: tree, data: '0x06661abd' }, 'latest')) === 2, 'the ribbon is on the tree');
    const last = (await rpc('eth_getBlockByNumber', 'latest', false)).transactions[0];
    must(
      !(await rpc('eth_getTransactionByHash', last)).input.includes(Buffer.from(wish).toString('hex')),
      'the wish can’t be read from the chain',
    );
    log('    ', `tying it used ${Number((await mined(last)).gasUsed).toLocaleString('en')} gas`);

    // the visitor comes back later: a fresh page, nothing remembered
    await p.go(at);
    await until('the page', () => p.ev(`!!window.unsaid&&!!window.noirwallet?.zcash`));
    await p.ev(`document.querySelector('#read').click()`);
    await approve(b, PRESS, () => p.ev(`!document.querySelector('#read').disabled`), 40000);
    const got = await p.ev(`[...document.querySelectorAll('#mine article div')].map(d=>d.textContent)`);
    must(got.length === 1 && got[0] === wish, 'the same wish came back word for word, and the stranger’s ribbon stayed shut');
    await p.shot(path.join(CACHE, 'done.png'));

    // and the wallet's own private ZEC note holds the same words
    const w = await b.page(b.home);
    await until('the wallet', () => w.has('Total'), 20000);
    await w.tap('Activity');
    const note = async n => {
      if (
        !(await w.ev(
          `(()=>{const b=[...document.querySelectorAll('button')].filter(b=>/0\\.0\\d+ ZEC/.test(b.innerText)&&/Send|Receive/.test(b.innerText))[${n}];if(!b)return false;b.click();return true})()`,
        ))
      )
        return null;
      await until('the note to open', () => w.has('Transaction Hash'), 6000);
      const hit = await w.has(wish);
      if (!hit) {
        await w.click('Close', 3000);
        await until('the note to close', async () => !(await w.has('Transaction Hash')), 4000);
      }
      return hit;
    };
    must(
      await until(
        'this wish in the wallet’s notes',
        async () => {
          for (let n = 0; n < 8; n++) {
            const r = await note(n);
            if (r) return true;
            if (r === null) return false;
          }
        },
        45000,
        1500,
      ).catch(e => (log('    ', e.message), false)),
      'the private ZEC note in the wallet holds the same wish',
    );
    await w.shot(path.join(CACHE, 'note.png'));
    log('PASS', 'EVERYTHING');
    await stop(0);
  } catch (e) {
    // say exactly where it stopped and what every window showed
    log('FAIL', e.message);
    let n = 0;
    for (const x of (await b?.targets().catch(() => [])) || [])
      if (x.type === 'page' && /^(http|chrome-extension)/.test(x.url))
        try {
          const q = await b.attach(x.targetId);
          await q.shot(path.join(CACHE, `fail${n++}.png`));
          log(
            '    ',
            x.url.slice(0, 20) +
              '…' +
              x.url.slice(-46) +
              ' : ' +
              (await q.text()).replace(/\s+/g, ' ').slice(0, 330) +
              ' || now: ' +
              (await q.ev(`document.querySelector('#steps li.now')?.textContent||''`)),
          );
        } catch {}
    await stop(1);
  }
})();
