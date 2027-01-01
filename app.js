// Unsaid: write a wish, lock it, and tie it to a tree on BNB Chain.
(() => {
  'use strict';
  // Two real networks and a practice tree. A page is one of them from the moment it loads, so they can never mix.
  const NETS = {
    main: {
      name: 'BNB Chain',
      chain: '0x38',
      node: 'https://bsc-rpc.publicnode.com',
      scan: 'https://bscscan.com',
      tree: '0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4',
      usdt: '0x55d398326f99059fF775485246999027B3197955',
      zec: 'u1',
      swaps: true,
    },
    test: {
      name: 'BNB testnet',
      chain: '0x61',
      node: 'https://bsc-testnet-rpc.publicnode.com',
      scan: 'https://testnet.bscscan.com',
      tree: '0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4',
      zec: 'utest1',
      swaps: false,
    }, // NEAR has no test network, so there's no offering here
    practice: { tree: '' },
  };
  // Wishes only open at the web address where they were made. Once the site has its permanent address, put it here and every other address will send people to it.
  const HOME = '',
    local = location.hostname === 'localhost';
  if (HOME && !local && location.origin !== HOME) location.replace(HOME + location.pathname + location.search);
  const T = (local && window.UNSAID_TEST) || {}; // only the test robot sets this, and only on this computer
  const asked = new URLSearchParams(location.search).get('net'),
    NET = NETS[asked] ? asked : document.documentElement.dataset.net || 'main',
    N = { ...NETS[NET], ...T },
    TREE = N.tree,
    LIVE = NET !== 'practice',
    NEAR = 'https://1click.chaindefuser.com/v0/';
  document.documentElement.dataset.net = NET;
  const $ = s => document.querySelector(s),
    nap = ms => new Promise(r => setTimeout(r, ms)),
    hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const utf = new TextEncoder(),
    MAX = 510,
    pad = v => BigInt(v).toString(16).padStart(64, '0'),
    bytes = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
  const until = async (what, fn, ms, gap = 4000) => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error(what);
      await nap(gap);
    }
  };

  // --- wallets
  const zec = (method, params) => {
    const w = window.noirwallet?.zcash;
    if (!w) throw new Error('Open this page in desktop Chrome with NoirWallet installed.');
    return w.request(params ? { method, params } : { method });
  }; // params is always a list
  const eth = (method, params = []) => {
    const w = T.ethereum || window.noirwallet?.ethereum || window.ethereum;
    if (!w) throw new Error('No BNB Chain wallet found.');
    return w.request({ method, params });
  };
  const sign = (from, to, data) => eth('eth_sendTransaction', [{ from, to, data }]);
  const receipt = hash => eth('eth_getTransactionReceipt', [hash]).catch(() => null),
    undone = m => Object.assign(new Error(m), { undone: true }),
    refused = 'BNB Chain refused the transaction, so nothing was sent.',
    slow = 'BNB Chain hasn’t confirmed this yet. Press the button to keep waiting.',
    unplanted = 'The tree hasn’t been planted on this network yet.';
  const rpc = async calls => {
    // read through a public node, so the tree shows with no wallet, or with one on another network
    if (!calls.length) return [];
    const L = await (
      await fetch(N.node, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(calls.map(([method, ...params], id) => ({ jsonrpc: '2.0', id, method, params }))),
      })
    ).json();
    return calls.map((_, id) => {
      const r = Array.isArray(L) && L.find(x => x.id === id)?.result;
      if (!r) throw new Error('BNB Chain didn’t answer. Try again in a moment.');
      return r;
    });
  };
  const views = list => rpc(list.map(data => ['eth_call', { to: TREE, data }, 'latest']));

  async function connect(both) {
    // the wallet, on the same network as this page
    const { shielded } = await zec('zcash_requestAccounts');
    if (!shielded.startsWith(N.zec))
      throw new Error(
        NET === 'test'
          ? 'NoirWallet is on the real networks. Turn on Testnet Mode in its Developer Settings, or switch this page to Mainnet.'
          : 'NoirWallet is in Testnet Mode. Turn it off in its Developer Settings, or switch this page to Testnet.',
      );
    $('#lantern').classList.add('lit');
    if (!both) return { shielded };
    const [from] = await eth('eth_requestAccounts');
    if ((await eth('eth_chainId')) !== N.chain) await eth('wallet_switchEthereumChain', [{ chainId: N.chain }]);
    return { shielded, from };
  }
  async function ready(from, amount) {
    // checked before anything moves: the tree is there, and this wallet can afford it
    const [code, bnb, gas, have] = await rpc([
      ['eth_getCode', TREE, 'latest'],
      ['eth_getBalance', from, 'latest'],
      ['eth_gasPrice'],
      ...(amount ? [['eth_call', { to: N.usdt, data: '0x70a08231' + pad(from) }, 'latest']] : []),
    ]);
    if (code === '0x') throw new Error(unplanted);
    if (amount && BigInt(have) < amount)
      throw new Error(
        `This wallet has ${(Number(BigInt(have) / 10n ** 16n) / 100).toFixed(2)} USDT on BNB Chain. This offering needs ${(Number(amount / 10n ** 16n) / 100).toFixed(2)}.`,
      );
    if (BigInt(bnb) < BigInt(gas) * 700000n)
      throw new Error(
        NET === 'test'
          ? 'This wallet needs a little test BNB for network fees. It’s free, from the link above.'
          : 'This wallet needs a little BNB for network fees. A few cents’ worth is plenty.',
      );
  }

  // --- the four things the product does
  async function quote(from, to, usdt) {
    // a price and a deposit address. USDT on BNB Chain in, ZEC to your own wallet out
    const amount = BigInt(Math.round(usdt * 100)) * 10n ** 16n;
    await ready(from, amount);
    const r = await fetch(NEAR + 'quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        dry: false,
        swapType: 'EXACT_INPUT',
        slippageTolerance: 100,
        originAsset: 'nep141:bnb-0x55d398326f99059ff775485246999027b3197955.omdep.near',
        depositType: 'ORIGIN_CHAIN',
        destinationAsset: 'nep141:zec.omft.near',
        amount: String(amount),
        refundTo: from,
        refundType: 'ORIGIN_CHAIN',
        connectedWallets: [from],
        recipient: T.quoteTo || to,
        recipientType: 'DESTINATION_CHAIN',
        deadline: new Date(Date.now() + 36e5).toISOString(),
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error('No price right now: ' + (j.message || r.status));
    const q = j.quote;
    if (!/^0x[0-9a-fA-F]{40}$/.test(q.depositAddress)) throw new Error('The price service sent a bad address.');
    return {
      depositAddress: q.depositAddress,
      amountOutFormatted: q.amountOutFormatted,
      timeEstimate: q.timeEstimate,
      data: '0xa9059cbb' + pad(q.depositAddress) + pad(amount),
    };
  }
  const swap = async q =>
    (
      await fetch(NEAR + 'status?depositAddress=' + q.depositAddress)
        .then(r => r.json())
        .catch(() => ({}))
    ).status; // a dropped connection isn't a failed swap, so keep asking
  async function paid({ hash, q }) {
    // speeding a payment up in the wallet changes its number, so NEAR seeing the money counts too
    for (const end = Date.now() + 120000; ; await nap(1500)) {
      const r = await receipt(hash);
      if (r?.status === '0x1' || /KNOWN|PROCESSING|SUCCESS/.test(await swap(q))) return;
      if (r) throw undone(refused);
      if (Date.now() > end)
        throw (await eth('eth_getTransactionByHash', [hash]).catch(() => 1))
          ? new Error(slow)
          : undone('Your payment never reached BNB Chain, so nothing was paid.');
    }
  }
  async function arrive(q) {
    // wait for the swap, then for the wallet to be able to spend it
    await until(
      'The swap is taking longer than 20 minutes. Press the button to keep waiting. The ZEC will still reach your own wallet.',
      async () => {
        const s = await swap(q);
        if (s === 'REFUNDED') throw undone('The swap didn’t go through, so your USDT was sent back to your wallet.');
        if (s === 'FAILED')
          throw undone(
            `The swap failed on NEAR’s side. Keep this deposit address, in case you have to ask them about it: ${q.depositAddress}`,
          );
        return s === 'SUCCESS';
      },
      12e5,
      6000,
    );
    await until(
      'The ZEC arrived but isn’t spendable yet. Try again in a few minutes.',
      async () => {
        const b = await zec('zcash_getBalance');
        return +(b.spendable ?? b.available) >= +q.amountOutFormatted * 0.97;
      },
      9e5,
      6000,
    ); // not 'available': the wallet takes a fee off that first, so small offerings would wait forever
  }
  let key; // only your wallet can produce it: the same message always gives the same signature
  const unlock = async () =>
    (key ||= await crypto.subtle.importKey(
      'raw',
      await crypto.subtle.digest(
        'SHA-256',
        utf.encode('unsaid1' + (await zec('zcash_signMessage', ['Unsaid: open my wishes', { signingMode: 'derived' }])).signature),
      ),
      'AES-GCM',
      false,
      ['encrypt', 'decrypt'],
    ));
  async function lock(wish) {
    // always 540 bytes, whatever the length of the wish
    const k = await unlock(),
      w = utf.encode(wish),
      plain = new Uint8Array(512),
      iv = crypto.getRandomValues(new Uint8Array(12));
    plain.set([w.length >> 8, w.length & 255]);
    plain.set(w, 2);
    return hex(iv) + hex(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, plain));
  }
  async function open(locked) {
    const b = bytes(locked),
      p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await unlock(), b.slice(12)));
    return new TextDecoder().decode(p.slice(2, 2 + ((p[0] << 8) | p[1])));
  }
  async function seal(to, wish, amount) {
    // a private ZEC note to yourself, with the wish written inside
    const most = +(await zec('zcash_getMaxTransfer', [{ to, memo: wish }])).maxAmount;
    return zec('zcash_sendTransaction', [{ to, memo: wish, amount: Math.min(+amount, most).toFixed(8) }]);
  }
  const total = async () => {
    const [n] = await views(['0x06661abd']);
    if (n === '0x') throw new Error(unplanted);
    return Number(n);
  };
  const ribbons = async (from, to) =>
    (await views(Array.from({ length: to - from }, (_, k) => '0x07f699d0' + pad(from + k)))).map((r, k) => ({
      number: from + k + 1,
      at: parseInt(r.slice(2, 66), 16),
      locked: r.slice(194, 194 + parseInt(r.slice(130, 194), 16) * 2),
    }));
  const onTree = async locked => {
    const n = await total();
    return (await ribbons(Math.max(0, n - 24), n)).find(r => r.locked === locked)?.number;
  };
  async function hang(from, locked) {
    // never twice: if it's already up there, there's nothing to do
    if (await onTree(locked)) return;
    const hash = await sign(from, TREE, '0x3041d3af' + pad(32) + pad(locked.length / 2) + locked + '00000000');
    await until(
      slow,
      async () => {
        const r = await receipt(hash);
        if (r && r.status !== '0x1') throw new Error(refused);
        return r || onTree(locked).catch(() => 0);
      },
      120000,
      1500,
    );
  }
  async function read() {
    // try the newest 200 ribbons with your key. Other people's simply don't open
    await unlock();
    const n = await total(),
      L = await Promise.all(
        (await ribbons(Math.max(0, n - 200), n)).reverse().map(async r => {
          try {
            return { ...r, wish: await open(r.locked) };
          } catch {
            return null;
          }
        }),
      );
    return L.filter(Boolean);
  }

  // --- the scene
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    narrow = matchMedia('(max-width:1120px)'),
    noise = n => crypto.getRandomValues(new Uint8Array(n));
  const sprays = Scene.still($('#still'));
  Scene.life($('#life'));
  $('header svg').innerHTML = Cats.headArt();
  const frame = () => {
    // fit the scene to the window, and keep tonight's moon in the open sky
    const { clientWidth: w, clientHeight: h } = $('#still'),
      low = narrow.matches && w / h < 1.15,
      [x, y, W, H] = low ? [640, -150, 960, 1120] : [0, Scene.SKY, Scene.W, Scene.H - Scene.SKY],
      s = Math.max(w / W, h / H),
      top = y + H - h / s;
    for (const id of ['#still', '#life']) {
      $(id).setAttribute('viewBox', `${x} ${y} ${W} ${H}`);
      $(id).setAttribute('preserveAspectRatio', low ? 'xMidYMax slice' : 'xMaxYMax slice');
    }
    const up = Math.max(0, top + 18),
      [mx, my, size] = !narrow.matches
        ? [-Math.min(58, up), up, 1]
        : !low
          ? [-292, 226, 1]
          : w / s > 920
            ? [163, 477, 0.8]
            : [610, top - 6, 1]; // desktop, tablet, small tablet, phone
    $('#moon').setAttribute('transform', `translate(${mx} ${my})scale(${size})`);
  };
  frame();
  addEventListener('resize', frame);
  $('#lucky').onclick = e => {
    const s = e.currentTarget;
    if (s.getAttribute('class')) return;
    s.classList.add('love');
    setTimeout(() => s.classList.remove('love'), 1500);
  }; // she likes being petted
  const mood = m => {
    $('#lucky').setAttribute('class', m || '');
  };
  const bloom = n =>
    sprays.forEach((c, i) => {
      c.style.setProperty('--w', i < 150 ? i * 3 : 0);
      c.classList.toggle('on', i < 150 + n * 2);
    }); // every wish opens two more sprays
  addEventListener(
    'pointermove',
    e => {
      const r = $('#lucky').getBoundingClientRect(),
        x = e.clientX - r.x - r.width / 2,
        y = e.clientY - r.y - r.height / 2,
        d = Math.hypot(x, y) || 1,
        k = Math.min(1, d / 160);
      $('#lucky').style.setProperty('--ex', `${(x / d) * 6 * k}px`);
      $('#lucky').style.setProperty('--ey', `${(y / d) * 5 * k}px`);
    },
    { passive: true },
  );
  $('.twig').innerHTML = (() => {
    const at = [
        [62, 30],
        [118, 18],
        [186, 34],
        [410, 40],
        [470, 26],
        [516, 44],
      ],
      petal = 'M0 0C-7-3-8-11-3-14-1.500-12.500 1.500-12.500 3-14 8-11 7-3 0 0Z',
      fl = (x, y, s, c, h) =>
        `<g transform="translate(${x} ${y})scale(${s})">${[0, 72, 144, 216, 288].map(a => `<path d="${petal}" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="3" fill="${h}"/></g>`;
    return (
      `<path d="M-300 20C-120 6 60 22 200 34S430 30 536 52C430 46 330 54 210 48S-120 26-300 46Z" fill="#33050d"/><path d="M180 36C230 20 262 14 292 2M360 40C392 24 420 20 448 8M90 24C70 10 60 2 52-10" fill="none" stroke="#33050d" stroke-width="5" stroke-linecap="round"/><path d="M-300 24C-120 10 60 27 200 38S420 36 500 46" fill="none" stroke="#8a2027" stroke-width="3" opacity=".8"/>` +
      [
        [292, 2, 1],
        [448, 8, 0.9],
        [52, -10, 0.95],
        [532, 50, 0.8],
        [118, 26, 0.7],
      ]
        .map(
          ([x, y, s], i) =>
            fl(x - 9, y + 6, s * 0.9, '#ff8d82', '#8f1a20') +
            fl(x, y, s * 1.2, i % 2 ? '#ffb9ae' : '#fff3e4', i % 2 ? '#c22a2c' : '#ffc65c'),
        )
        .join('') +
      `<path d="M300 44L300 92" stroke="#ffc65c" stroke-width="3"/>`
    );
  })();
  const outside = (b = noise(56)) => $('#outside path').setAttribute('d', Scene.script(b, 12, 20, 5));
  outside();
  $('.coins').insertAdjacentHTML(
    'beforeend',
    [
      ['5.2', '5.20', 'sounds like “I love you”'],
      ['8.88', '8.88', 'sounds like “fortune”'],
      ['18.88', '18.88', 'sounds like “sure fortune”'],
    ]
      .map(
        ([v, n, t], i) =>
          `<label class="coin"><input type="radio" name="offer" value="${v}" ${i ? '' : 'checked'}><svg viewBox="0 0 64 64" aria-hidden="true"><path class="metal" fill-rule="evenodd" d="M32 2a30 30 0 1 0 0 60a30 30 0 1 0 0-60ZM24 24h16v16h-16z"/><circle class="cut" cx="32" cy="32" r="25.500"/><path class="cut" d="M21 21h22v22h-22z"/><path class="cut" d="${Scene.script([i, 3, 7, 1], 1, 9, 0)}" transform="translate(27.500 10)"/><path class="cut" d="${Scene.script([i + 1, 5, 2, 9], 1, 9, 0)}" transform="translate(27.500 45.500)"/></svg><b>${n}</b>${t}</label>`,
      )
      .join(''),
  );

  const day = at => new Date(at * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    practice = [];
  async function drawTree(mine = []) {
    // ribbons carry marks made from their real locked bytes
    const n = await total(),
      L = await ribbons(Math.max(0, n - Scene.spots.length), n);
    $('#ribbons').replaceChildren(
      ...L.map(r => {
        const g = Scene.ribbon(r.number - 1, bytes(r.locked.slice(0, 80)), mine.includes(r.number));
        g.insertAdjacentHTML('afterbegin', `<title>Ribbon ${r.number}, tied on ${day(r.at)}. Locked.</title>`);
        return g;
      }),
    );
    bloom(n);
    $('#count').textContent =
      n === 1 ? 'One wish on the tree. Each new one makes it bloom.' : `${n} wishes on the tree. Each new one makes it bloom.`;
    return n;
  }
  function drawPractice() {
    const n = 14;
    $('#ribbons').replaceChildren(
      ...Array.from({ length: n + practice.length }, (_, i) => {
        const g = Scene.ribbon(i, practice[i - n]?.b || Scene_example(i), i >= n);
        g.insertAdjacentHTML('afterbegin', `<title>${i < n ? 'An example ribbon' : 'Your practice ribbon'}. Locked.</title>`);
        return g;
      }),
    );
    bloom(practice.length * 6);
    $('#count').textContent = 'A practice tree with example ribbons.';
    return n + practice.length;
  }
  const Scene_example = i => Uint8Array.from({ length: 24 }, (_, k) => (i * 131 + k * 71 + i * k * 17) % 251);
  async function flyTo(n) {
    // your ribbon leaves the tag and finds its branch
    const g = $(`#ribbons [data-n="${n}"]`);
    if (!g) return;
    const to = g.getBoundingClientRect(),
      from = $('#wish').getBoundingClientRect();
    if (calm || to.bottom < 0) return;
    g.style.opacity = 0;
    document.body.insertAdjacentHTML(
      'beforeend',
      '<svg class="flying" viewBox="0 0 30 74"><path d="M4 2C0 22 8 46 4 72L15 60 26 72C30 46 22 22 26 2Z" fill="#ffc65c"/><path d="M2 0h26v7H2z" fill="#a35f0c"/></svg>',
    );
    const s = document.body.lastElementChild,
      a = [from.x + from.width / 2, from.y],
      b = [to.x, to.y],
      m = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 170];
    await s
      .animate(
        Array.from({ length: 25 }, (_, i) => {
          const t = i / 24,
            u = 1 - t;
          return {
            transform: `translate(${u * u * a[0] + 2 * u * t * m[0] + t * t * b[0]}px,${u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]}px) rotate(${Math.sin(t * 9) * 26 * u}deg) scale(${1.5 - t * 0.7})`,
          };
        }),
        { duration: 1500, easing: 'cubic-bezier(.4,0,.3,1)' },
      )
      .finished.catch(() => {});
    s.remove();
    g.style.opacity = '';
    g.classList.add('new');
  }

  // --- the page
  const STEPS = [
    ['connect', 'Connect your wallet', ''],
    ['pay', 'Pay the offering', ''],
    ['wait', 'Wait while it crosses over to ZEC', 'doze'],
    ['lock', 'Lock your wish inside', 'hide'],
    ['tie', 'Tie the ribbon', 'peek'],
  ].filter(([key]) => NET !== 'test' || !/pay|wait/.test(key));
  const step = (key, note) => {
    const i = key === 'done' ? STEPS.length : STEPS.findIndex(s => s[0] === key);
    $('#steps').hidden = false;
    mood(key === 'done' ? 'hush' : STEPS[i][2]);
    $('#steps').replaceChildren(
      ...STEPS.map(([, text], k) => {
        const li = Object.assign(document.createElement('li'), { textContent: text, className: k < i ? 'done' : k === i ? 'now' : '' });
        if (k === i && note) li.append(Object.assign(document.createElement('small'), { textContent: note }));
        return li;
      }),
    );
  };
  const waiting = secs => {
    const t0 = Date.now(),
      tick = () => {
        const left = Math.max(0, secs - (Date.now() - t0) / 1000),
          s = left > 0 ? `${(left / 60) | 0}:${String(left % 60 | 0).padStart(2, '0')}` : 'any moment now';
        const el = $('#steps .now small');
        if (el) el.textContent = left > 0 ? `About ${s} to go. Nothing to do but look at the moon.` : 'Any moment now.';
        document.title = left > 0 ? `${s} left, Unsaid` : 'Almost there, Unsaid';
      };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      document.title = 'Unsaid';
    };
  };
  const room = () => {
    const left = MAX - utf.encode($('#wish').value).length;
    $('#room').textContent =
      left < 0 ? 'That’s too long to lock. Shorten it a little.' : left < 90 ? `Room for about ${left} more letters.` : '';
    return left;
  };
  let quiet;
  const busy = on => {
    $('#form').classList.toggle('busy', on);
    $('#go').disabled = on;
    $('#wish').readOnly = on;
  };
  $('#wish').oninput = () => {
    room();
    outside();
    if (!$('#go').disabled) {
      mood('hide');
      $('#steps').hidden = true;
      clearTimeout(quiet);
      quiet = setTimeout(() => mood('peek'), 1600);
    }
  }; // it covers its eyes while you write, and peeks when you stop
  $('#wish').onfocus = () => {
    if (!$('#go').disabled) mood('hide');
  };
  $('#wish').onblur = () => {
    clearTimeout(quiet);
    if (!$('#go').disabled && !$('#form').matches('.tied')) mood('');
  }; // hiding the box also blurs it, and that must not end the celebration
  const celebrate = async n => {
    // the ribbon flies, the tag turns over, and the seal comes down
    await flyTo(n);
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Write another wish' });
    b.onclick = () => {
      $('#form').classList.remove('tied');
      $('.seal').classList.remove('on');
      $('#done').textContent = '';
      $('#wish').focus();
    };
    $('#done').replaceChildren(
      Object.assign(document.createElement('span'), {
        className: 'big',
        textContent: LIVE ? `Ribbon ${n} is yours` : 'Your practice ribbon is up',
      }),
      'It’s the gold one. Now don’t tell anyone.',
      b,
    );
    $('#form').classList.add('tied');
    $('.seal').classList.add('on');
  };

  // What's already done for this wish, so trying again never pays twice, even after a reload. Only the payment is kept, never the wish
  let job = {};
  const SAVED = 'unsaid-' + NET,
    keep = j => {
      job = j;
      $('#form').classList.toggle('paid', !!j.hash);
      try {
        j.hash ? localStorage.setItem(SAVED, JSON.stringify({ at: j.at, q: j.q, hash: j.hash })) : localStorage.removeItem(SAVED);
      } catch {}
    };
  async function practise(wish) {
    // the whole thing without a wallet, so anyone can see how it feels
    for (const [key, ms, note] of [
      ['connect', 900],
      ['pay', 1100],
      ['wait', 2600, 'About 5 minutes in real life.'],
      ['lock', 1200],
      ['tie', 900],
    ]) {
      step(key, note);
      if (key === 'connect') $('#lantern').classList.add('lit');
      await nap(calm ? 200 : ms);
    }
    practice.push({ wish, b: noise(24) });
    step('done');
    $('#wish').value = '';
    await celebrate(drawPractice());
  }
  $('#form').onsubmit = async e => {
    e.preventDefault();
    $('#problem').textContent = $('#done').textContent = '';
    const wish = $('#wish').value.trim(),
      offer = +new FormData(e.target).get('offer');
    if (!wish || room() < 0) return;
    busy(true);
    let at,
      stop = () => {};
    try {
      if (!LIVE) await practise(wish);
      else {
        step((at = 'connect'));
        const { shielded, from } = await connect(true);
        if (N.swaps) {
          step((at = 'pay'));
          if (!job.hash) {
            const q = await quote(from, shielded, offer);
            keep({ at: Date.now(), q, hash: await sign(from, N.usdt, q.data) });
          }
          if (!job.paid) {
            await paid(job);
            job.paid = true;
          }
          step((at = 'wait'), ' ');
          if (!job.here) {
            stop = waiting((job.q.timeEstimate || 120) + 200); // NEAR's part, then the ZEC needs about three blocks before it can be spent
            await arrive(job.q);
            stop();
            job.here = true;
          }
        } else {
          await ready(from);
          if (job.wish !== wish && !(+(await zec('zcash_getBalance')).spendable > 0.0002))
            throw new Error(
              'This wallet needs a little test ZEC. It’s free, from the link above, and takes a couple of minutes to arrive.',
            );
        }
        step((at = 'lock'));
        if (job.wish !== wish) {
          const locked = await lock(wish);
          outside(bytes(locked.slice(0, 112)));
          await seal(shielded, wish, N.swaps ? job.q.amountOutFormatted : 0.0001);
          Object.assign(job, { wish, locked });
        }
        step((at = 'tie'));
        await hang(from, job.locked);
        const mine = job.locked;
        keep({});
        step('done');
        $('#wish').value = '';
        if (N.swaps) $('#note').textContent = '';
        const n = await until('', () => onTree(mine), 20000, 1500).catch(total);
        await drawTree([n]);
        await celebrate(n); // the public node can be a moment behind
      }
    } catch (x) {
      stop();
      mood('oops');
      if (x.undone && /pay|wait/.test(at)) keep({});
      $('#problem').textContent =
        (x.message || String(x)).replace(/[^.!?]$/, '$&.') + (job.hash ? ' Press the button to carry on. You won’t pay again.' : '');
    }
    busy(false);
  };
  $('#read').onclick = async () => {
    $('#problem').textContent = '';
    $('#read').disabled = true;
    try {
      let L;
      if (LIVE) {
        await connect();
        L = await read();
        await drawTree(L.map(w => w.number));
      } else L = practice.map(p => ({ wish: p.wish })).reverse();
      $('#mine').replaceChildren(
        ...L.map(w => {
          const a = document.createElement('article'),
            p = document.createElement('div'),
            s = document.createElement('small');
          p.textContent = w.wish;
          s.textContent = w.number
            ? `Ribbon ${w.number}, tied on ${day(w.at)}`
            : 'Practice ribbon. It disappears when you close this page.';
          a.append(p, s);
          return a;
        }),
      );
      if (!L.length)
        $('#mine').textContent = LIVE
          ? 'No wishes from this wallet yet. Tie one, and it will be waiting here.'
          : 'Nothing here yet. Tie a practice wish first.';
    } catch (x) {
      mood('oops');
      $('#problem').textContent = x.message || String(x);
    }
    $('#read').disabled = false;
  };
  window.unsaid = { quote, arrive, lock, seal, hang, read, drawTree };

  // --- what this network needs you to know
  const link = (to, text) => `<a href="${to}"${to.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`,
    NOIR = link('https://zknoir.com', 'NoirWallet');
  for (const a of document.querySelectorAll('.net a')) if (a.search === '?net=' + NET) a.setAttribute('aria-current', 'page');
  if (NET === 'test') {
    $('#note').innerHTML =
      `Testnet: play money only, and no offering. Turn on Testnet Mode in ${NOIR}, then get a little free ${link('https://zcash-faucet.vercel.app', 'test ZEC')} and ${link('https://www.bnbchain.org/en/testnet-faucet', 'test BNB')}.`;
    $('.tag .fine').textContent = 'Anyone can see that your wallet tied a ribbon, and when. Never what you wished for.';
  }
  if (!LIVE) {
    $('#note').textContent = 'Practice tree: no wallet, no money, and nothing is saved.';
    drawPractice();
  } else {
    $('#where').innerHTML =
      `The tree lives on ${N.name}, where nobody can change it. ${link(`${N.scan}/address/${TREE}`, 'See it on BscScan')}.`;
    setTimeout(() => {
      if (window.noirwallet) $('#lantern').classList.add('lit');
      else if (NET === 'main')
        $('#note').innerHTML = `You’ll need ${NOIR} in Chrome on a computer. No wallet? ${link('?net=practice', 'Try a practice wish')}.`;
    }, 900); // wallets arrive a moment after the page
    try {
      const j = JSON.parse(localStorage.getItem(SAVED));
      if (j && Date.now() - j.at < 864e5) {
        keep(j);
        $('#note').textContent = 'You’ve already paid for a wish. Write it here and tie it. You won’t pay again.';
      }
    } catch {}
    drawTree().catch(x => {
      bloom(0);
      $('#count').textContent = x.message === unplanted ? unplanted : 'Can’t reach BNB Chain right now, so the ribbons are missing.';
    });
  }
})();
