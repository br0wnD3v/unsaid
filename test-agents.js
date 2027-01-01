// Everything AGENTS.md promises, tried for real: node test-agents.js     (needs Foundry, about 15 seconds)
// 1. The code in AGENTS.md locks a wish and ties it to a tree on this computer, with no website and no NoirWallet.
// 2. An agent in Chrome finds the page's tools (WebMCP), ties a practice wish with one, and sees the ribbon from part 1 with another.
const { spawn, execFileSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  crypto = require('crypto'),
  { serve, until, nap, HERE } = require('./robot.js');
const CHROME = process.env.CHROME || os.homedir() + '/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',
  CAST = fs.existsSync(os.homedir() + '/.foundry/bin/cast') ? os.homedir() + '/.foundry/bin/cast' : 'cast';
const must = (ok, what) => {
  if (!ok) throw new Error(what);
  console.log('PASS ', what);
};
(async () => {
  const dir = fs.mkdtempSync(os.tmpdir() + '/agents-'),
    url = 'http://localhost:18560',
    me = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
  let chain, br, site;
  const stop = code => {
    br?.kill('SIGKILL');
    chain?.kill();
    site?.close();
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    } catch {}
    process.exit(code);
  };
  try {
    const guide = fs.readFileSync(path.join(HERE, 'AGENTS.md'), 'utf8'),
      code = [...guide.matchAll(/```js\n([\s\S]*?)```/g)].map(m => m[1]).find(c => c.includes('createCipheriv')),
      send = /cast send (0x\w+) '(.*?)'/.exec(guide);
    chain = spawn('anvil', ['--port', '18560', '--silent']);
    const rpc = async (method, ...params) =>
      (
        await (
          await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
          })
        ).json()
      ).result;
    await until('a chain', () => rpc('eth_blockNumber').catch(() => 0), 15000);
    const tx = await rpc('eth_sendTransaction', {
        from: me,
        data: JSON.parse(fs.readFileSync(path.join(HERE, 'out/Tree.sol/Tree.json'))).bytecode.object,
        gas: '0x200000',
      }),
      tree = (await until('the tree', () => rpc('eth_getTransactionReceipt', tx), 10000)).contractAddress;

    const wish = '愿每个代理都守口如瓶, and ship on time';
    fs.writeFileSync(dir + '/lock.mjs', code);
    const out = execFileSync('node', [dir + '/lock.mjs', wish]).toString(),
      key = /KEY=(\w+)/.exec(out)[1],
      locked = /LOCKED=(0x\w+)/.exec(out)[1];
    must(
      JSON.parse(execFileSync(CAST, ['send', tree, send[2], locked, '--rpc-url', url, '--unlocked', '--from', me, '--json'])).status ===
        '0x1',
      'from code: the lines in AGENTS.md lock a wish and tie it to the tree',
    );
    const r = await rpc('eth_call', { to: tree, data: '0x07f699d0' + '0'.repeat(64) }, 'latest'),
      b = Buffer.from(r.slice(194, 194 + 1080), 'hex'),
      d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'hex'), b.subarray(0, 12));
    d.setAuthTag(b.subarray(524));
    const plain = Buffer.concat([d.update(b.subarray(12, 524)), d.final()]);
    must(plain.subarray(2, 2 + plain.readUInt16BE(0)).toString() === wish, 'from code: the key opens it again, word for word');

    site = await serve(0);
    br = spawn(
      CHROME,
      [
        '--headless=new',
        '--no-sandbox',
        '--enable-features=WebMCP,WebMCPTesting',
        '--remote-debugging-port=0',
        '--user-data-dir=' + dir + '/chrome',
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    const ws = new WebSocket(
        await new Promise(ok => {
          let s = '';
          br.stderr.on('data', x => {
            s += x;
            const m = s.match(/ws:\/\/\S+/);
            if (m) ok(m[0]);
          });
        }),
      ),
      wait = {};
    let n = 0;
    await new Promise(r => (ws.onopen = r));
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) {
        wait[m.id](m);
        delete wait[m.id];
      }
    };
    const call = (method, params = {}, sessionId) =>
      new Promise(r => {
        wait[++n] = r;
        ws.send(JSON.stringify({ id: n, method, params, sessionId }));
      });
    const open = async (query, before) => {
      const {
          result: { targetId },
        } = await call('Target.createTarget', { url: 'about:blank' }),
        {
          result: { sessionId },
        } = await call('Target.attachToTarget', { targetId, flatten: true });
      await call('Page.enable', {}, sessionId);
      await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
      if (before) await call('Page.addScriptToEvaluateOnNewDocument', { source: before }, sessionId);
      await call('Page.navigate', { url: site.url + query }, sessionId);
      const ev = async x => {
        const r = (await call('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sessionId)).result;
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
        return r.result.value;
      };
      await until('the page', () => ev('!!window.unsaid').catch(() => 0), 10000);
      return ev;
    };
    const use = (name, input) =>
        `(async()=>{const c=document.modelContext,tool=(await c.getTools()).find(x=>x.name==='${name}');return JSON.stringify(await c.executeTool(tool,${JSON.stringify(input)}))})()`,
      answer = s => JSON.parse(JSON.parse(JSON.parse(s)).content[0].text);
    const practice = await open('?net=practice');
    must(
      (await practice(`document.modelContext.getTools().then(l=>l.map(x=>x.name).sort().join())`)) ===
        'look_at_the_tree,open_my_wishes,tie_a_wish',
      'in Chrome: an agent finds the page’s three tools',
    );
    must(
      answer(await practice(use('tie_a_wish', { wish: 'a practice wish from an agent' }))).ribbon === 15,
      'in Chrome: the agent ties a practice wish with one of them',
    );
    must(answer(await practice(use('open_my_wishes', {})))[0].wish === 'a practice wish from an agent', 'in Chrome: and opens it again');
    const main = await open('', `window.UNSAID_TEST={node:'${url}',tree:'${tree}'}`),
      seen = answer(await main(use('look_at_the_tree', {})));
    must(seen.count === 1 && '0x' + seen.ribbons[0].locked === locked, 'in Chrome: the agent sees the ribbon that was tied from code');
    console.log('PASS  EVERYTHING FOR AGENTS');
    stop(0);
  } catch (e) {
    console.log('FAIL ', e.message.slice(0, 600));
    stop(1);
  }
})();
