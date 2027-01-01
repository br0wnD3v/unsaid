// Unsaid: write a wish, lock it, and tie it to a tree on BNB Chain.
(() => {
  'use strict';
  // Two real networks and a practice tree. A page is one of them from the moment it loads, so they can never mix.
  const NETS = {
    main: {
      chain: '0x38',
      node: 'https://bsc-rpc.publicnode.com',
      scan: 'https://bscscan.com',
      tree: '0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4',
      usdt: '0x55d398326f99059fF775485246999027B3197955',
      zec: 'u1',
      swaps: true,
    },
    test: {
      chain: '0x61',
      node: 'https://bsc-testnet-rpc.publicnode.com',
      scan: 'https://testnet.bscscan.com',
      tree: '0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4',
      zec: 'utest1',
      swaps: false,
    }, // NEAR has no test network, so there's no offering here
    practice: { tree: '' },
  };
  const T = (location.hostname === 'localhost' && window.UNSAID_TEST) || {}; // only the test robot sets this, and only on this computer
  const query = new URLSearchParams(location.search),
    asked = query.get('net'),
    NET = NETS[asked] ? asked : document.documentElement.dataset.net || 'main',
    N = { ...NETS[NET], ...T },
    TREE = N.tree,
    LIVE = NET !== 'practice',
    NEAR = 'https://1click.chaindefuser.com/v0/';
  document.documentElement.dataset.net = NET;
  const $ = s => document.querySelector(s),
    nap = ms => new Promise(r => setTimeout(r, ms)),
    hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

  // --- words: English, 简体 or 繁體. Your choice is remembered; until then it follows your browser
  const match = l => (WORDS[l] ? l : /^zh/i.test(l) ? (/hant|tw|hk|mo/i.test(l) ? 'zh-Hant' : 'zh-Hans') : /^en/i.test(l) ? 'en' : null);
  const chosen = () => {
    try {
      return localStorage.getItem('unsaid-lang');
    } catch {
      return null;
    }
  };
  let lang = [query.get('lang'), chosen(), ...(navigator.languages || [])].filter(Boolean).map(match).find(Boolean) || 'en';
  const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''),
    t = (key, vars) => fill(WORDS[lang][key], vars);
  const oops = (key, vars, undone) => Object.assign(new Error(key), { key, vars, undone });
  const explain = x =>
    x.key
      ? t(x.key, x.vars)
      : x.code === 4001 || /reject|denied|cancell?ed/i.test(x.message)
        ? t('eRejected')
        : t('eUnknown', { why: String(x.message || x).replace(/[.。]?$/, lang === 'en' ? '.' : '。') });
  // Whatever is on screen is kept as a way to say it. Changing the language says it all again, and nothing you typed is lost
  const show = {},
    say = (id, text, html) => {
      show[id] = () => {
        $('#' + id)[html ? 'innerHTML' : 'textContent'] = text ? text() : '';
      };
      show[id]();
    };

  const utf = new TextEncoder(),
    MAX = 510,
    pad = v => BigInt(v).toString(16).padStart(64, '0'),
    bytes = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
  const until = async (what, fn, ms, gap = 4000) => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw oops(what);
      await nap(gap);
    }
  };

  // --- wallets
  const zec = (method, params) => {
    const w = window.noirwallet?.zcash;
    if (!w) throw oops('eNoWallet');
    return w.request(params ? { method, params } : { method });
  }; // params is always a list
  const eth = (method, params = []) => {
    const w = T.ethereum || window.noirwallet?.ethereum || window.ethereum;
    if (!w) throw oops('eNoBnbWallet');
    return w.request({ method, params });
  };
  const sign = (from, to, data) => eth('eth_sendTransaction', [{ from, to, data }]);
  const receipt = hash => eth('eth_getTransactionReceipt', [hash]).catch(() => null);
  const rpc = async calls => {
    // read through a public node, so the tree shows with no wallet, or with one on another network
    if (!calls.length) return [];
    const body = JSON.stringify(calls.map(([method, ...params], id) => ({ jsonrpc: '2.0', id, method, params })));
    const L = await fetch(N.node, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
      .then(r => r.json())
      .catch(() => null);
    return calls.map((_, id) => {
      const r = Array.isArray(L) && L.find(x => x.id === id)?.result;
      if (!r) throw oops('eNode');
      return r;
    });
  };
  const views = list => rpc(list.map(data => ['eth_call', { to: TREE, data }, 'latest']));

  async function connect(both) {
    // the wallet, on the same network as this page
    const { shielded } = await zec('zcash_requestAccounts');
    if (!shielded.startsWith(N.zec)) throw oops(NET === 'test' ? 'eWalletReal' : 'eWalletTest');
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
    if (code === '0x') throw oops('unplanted');
    if (amount && BigInt(have) < amount)
      throw oops('eUsdt', {
        have: (Number(BigInt(have) / 10n ** 16n) / 100).toFixed(2),
        need: (Number(amount / 10n ** 16n) / 100).toFixed(2),
      });
    if (BigInt(bnb) < BigInt(gas) * 700000n) throw oops(NET === 'test' ? 'eBnbTest' : 'eBnb');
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
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok || !j) throw oops('ePrice');
    const q = j.quote;
    if (!/^0x[0-9a-fA-F]{40}$/.test(q.depositAddress)) throw oops('eAddress');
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
      if (r) throw oops('eRefused', {}, true);
      if (Date.now() > end)
        throw (await eth('eth_getTransactionByHash', [hash]).catch(() => 1)) ? oops('eSlow') : oops('eVanished', {}, true);
    }
  }
  async function arrive(q) {
    // wait for the swap, then for the wallet to be able to spend it
    await until(
      'eSwapSlow',
      async () => {
        const s = await swap(q);
        if (s === 'REFUNDED') throw oops('eRefunded', {}, true);
        if (s === 'FAILED') throw oops('eSwapFailed', { address: q.depositAddress }, true);
        return s === 'SUCCESS';
      },
      12e5,
      6000,
    );
    await until(
      'eZecLate',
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
    if (n === '0x') throw oops('unplanted');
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
      'eSlow',
      async () => {
        const r = await receipt(hash);
        if (r && r.status !== '0x1') throw oops('eRefused');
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
    narrow = matchMedia('(width <= 1240px), (aspect-ratio <= 7/5)'),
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
      ['5.2', '5.20'],
      ['8.88', '8.88'],
      ['18.88', '18.88'],
    ]
      .map(
        ([v, n], i) =>
          `<label class="coin"><input type="radio" name="offer" value="${v}" ${i ? '' : 'checked'}><svg viewBox="0 0 64 64" aria-hidden="true"><path class="metal" fill-rule="evenodd" d="M32 2a30 30 0 1 0 0 60a30 30 0 1 0 0-60ZM24 24h16v16h-16z"/><circle class="cut" cx="32" cy="32" r="25.500"/><path class="cut" d="M21 21h22v22h-22z"/><path class="cut" d="${Scene.script([i, 3, 7, 1], 1, 9, 0)}" transform="translate(27.500 10)"/><path class="cut" d="${Scene.script([i + 1, 5, 2, 9], 1, 9, 0)}" transform="translate(27.500 45.500)"/></svg><b>${n}</b><span></span></label>`,
      )
      .join(''),
  );

  const day = at => new Date(at * 1000).toLocaleDateString(t('date'), { day: 'numeric', month: 'long', year: 'numeric' }),
    practice = [];
  const tips = (show.tips = () => {
    for (const g of $('#ribbons').children)
      g.querySelector('title').textContent = g.dataset.at
        ? t('tipRibbon', { n: g.dataset.n, date: day(g.dataset.at) })
        : t(g.matches('.mine') ? 'tipPractice' : 'tipExample');
  });
  async function drawTree(mine = []) {
    // ribbons carry marks made from their real locked bytes
    const n = await total(),
      L = await ribbons(Math.max(0, n - Scene.spots.length), n);
    $('#ribbons').replaceChildren(
      ...L.map(r => {
        const g = Scene.ribbon(r.number - 1, bytes(r.locked.slice(0, 80)), mine.includes(r.number));
        g.dataset.at = r.at;
        g.insertAdjacentHTML('afterbegin', '<title></title>');
        return g;
      }),
    );
    bloom(n);
    tips();
    say('count', () => (n === 1 ? t('count1') : t('count', { n })));
    return n;
  }
  function drawPractice() {
    const n = 14;
    $('#ribbons').replaceChildren(
      ...Array.from({ length: n + practice.length }, (_, i) => {
        const g = Scene.ribbon(i, practice[i - n]?.b || Scene_example(i), i >= n);
        g.insertAdjacentHTML('afterbegin', '<title></title>');
        return g;
      }),
    );
    bloom(practice.length * 6);
    tips();
    say('count', () => t('countPractice'));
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
    ['connect', ''],
    ['pay', ''],
    ['wait', 'doze'],
    ['lock', 'hide'],
    ['tie', 'peek'],
  ].filter(([key]) => NET !== 'test' || !/pay|wait/.test(key));
  const step = (key, note) => {
    const i = key === 'done' ? STEPS.length : STEPS.findIndex(s => s[0] === key);
    $('#steps').hidden = false;
    mood(key === 'done' ? 'hush' : STEPS[i][1]);
    show.steps = () =>
      $('#steps').replaceChildren(
        ...STEPS.map(([id], k) => {
          const li = Object.assign(document.createElement('li'), {
            textContent: WORDS[lang].steps[id],
            className: k < i ? 'done' : k === i ? 'now' : '',
          });
          if (k === i && note) li.append(Object.assign(document.createElement('small'), { textContent: note() }));
          return li;
        }),
      );
    show.steps();
  };
  const waiting = secs => {
    const t0 = Date.now(),
      tick = () => {
        const left = Math.max(0, secs - (Date.now() - t0) / 1000),
          time = `${(left / 60) | 0}:${String(left % 60 | 0).padStart(2, '0')}`;
        const el = $('#steps .now small');
        if (el) el.textContent = left > 0 ? t('timeLeft', { time }) : t('timeSoon');
        document.title = left > 0 ? t('tabLeft', { time }) : t('tabSoon');
      };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      document.title = t('title');
    };
  };
  const room = () => {
    const left = MAX - utf.encode($('#wish').value).length;
    $('#room').textContent = left < 0 ? t('tooLong') : left < 90 ? t('roomLeft', { n: lang === 'en' ? left : Math.floor(left / 3) }) : ''; // a Chinese character takes three of them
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
    show.done = () => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t('another') });
      b.onclick = () => {
        $('#form').classList.remove('tied');
        $('.seal').classList.remove('on');
        say('done');
        $('#wish').focus();
      };
      $('#done').replaceChildren(
        Object.assign(document.createElement('span'), { className: 'big', textContent: LIVE ? t('yours', { n }) : t('practiceUp') }),
        t('gold'),
        b,
      );
    };
    show.done();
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
      ['wait', 2600, () => t('practiceWait')],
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
    const n = drawPractice();
    await celebrate(n);
    return n;
  }
  async function tie(wish, offer) {
    // the whole wish, for the button and for agents. It shows its progress on the page and hands back the ribbon's number
    say('problem');
    say('done');
    $('#form').classList.remove('tied');
    $('.seal').classList.remove('on');
    busy(true);
    let at,
      stop = () => {};
    try {
      if (!LIVE) return await practise(wish);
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
        step((at = 'wait'), () => ' ');
        if (!job.here) {
          stop = waiting((job.q.timeEstimate || 120) + 200); // NEAR's part, then the ZEC needs about three blocks before it can be spent
          await arrive(job.q);
          stop();
          job.here = true;
        }
      } else {
        await ready(from);
        if (job.wish !== wish && !(+(await zec('zcash_getBalance')).spendable > 0.0002)) throw oops('eZecTest');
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
      if (N.swaps) say('note');
      const n = await until('', () => onTree(mine), 20000, 1500).catch(total);
      await drawTree([n]);
      await celebrate(n); // the public node can be a moment behind
      return n;
    } catch (x) {
      stop();
      mood('oops');
      if (x.undone && /pay|wait/.test(at)) keep({});
      const again = !!job.hash;
      say('problem', () => [explain(x), again && t('carryOn')].filter(Boolean).join(lang === 'en' ? ' ' : ''));
      throw x;
    } finally {
      busy(false);
    }
  }
  $('#form').onsubmit = e => {
    e.preventDefault();
    const wish = $('#wish').value.trim();
    if (wish && room() >= 0) tie(wish, +new FormData(e.target).get('offer')).catch(() => {}); // the page has already said what went wrong
  };
  $('#read').onclick = async () => {
    say('problem');
    $('#read').disabled = true;
    try {
      let L;
      if (LIVE) {
        await connect();
        L = await read();
        await drawTree(L.map(w => w.number));
      } else L = practice.map(p => ({ wish: p.wish })).reverse();
      show.mine = () => {
        $('#mine').replaceChildren(
          ...L.map(w => {
            const a = document.createElement('article');
            a.append(
              Object.assign(document.createElement('div'), { textContent: w.wish }),
              Object.assign(document.createElement('small'), {
                textContent: w.number ? t('ribbonOn', { n: w.number, date: day(w.at) }) : t('practiceRibbon'),
              }),
            );
            return a;
          }),
        );
        if (!L.length) $('#mine').textContent = t(LIVE ? 'none' : 'nonePractice');
      };
      show.mine();
    } catch (x) {
      mood('oops');
      say('problem', () => explain(x));
    }
    $('#read').disabled = false;
  };

  // --- for agents: what the buttons do, in one call each. The wallet still asks before anything happens. AGENTS.md explains it
  const agents = {
    async wish(text, usdt = 5.2) {
      const wish = String(text ?? '').trim();
      if (!wish || utf.encode(wish).length > MAX) throw new Error(`A wish is between 1 and ${MAX} bytes long.`);
      if (!(usdt > 0)) throw new Error('The offering is an amount of USDT, such as 5.2.');
      if ($('#go').disabled) throw new Error('Another wish is still being tied. Wait for it to finish.');
      $('#wish').value = wish;
      try {
        return { ribbon: await tie(wish, +usdt) };
      } catch {
        throw new Error($('#problem').textContent);
      }
    },
    async wishes() {
      if (!LIVE) return practice.map((p, i) => ({ number: i + 15, wish: p.wish }));
      await connect();
      return (await read()).map(({ number, at, wish }) => ({ number, at, wish }));
    },
    async tree() {
      const n = LIVE ? await total() : 0;
      return { network: NET, address: TREE, count: n, ribbons: await ribbons(Math.max(0, n - 200), n) };
    },
  };
  window.unsaid = { ...agents, quote, arrive, lock, seal, hang, read, drawTree };
  const cost = {
    main: 'Uses real money: the offering leaves the wallet as USDT and comes back to it as private ZEC.',
    test: 'Play money only.',
    practice: 'Practice only: no wallet, no money, and nothing is saved.',
  }[NET];
  for (const [name, description, properties, required, run] of [
    [
      'tie_a_wish',
      `Lock a secret wish and tie it to the public tree. Nobody else can read it, and it can't be taken down. ${cost}`,
      {
        wish: { type: 'string', description: 'The wish, up to 510 bytes' },
        usdt: { type: 'number', description: 'The offering in USDT, 5.2 if left out. Only used on Mainnet' },
      },
      ['wish'],
      i => agents.wish(i.wish, i.usdt),
    ],
    ['open_my_wishes', 'Open and read the wishes that this wallet tied before.', {}, [], () => agents.wishes()],
    ['look_at_the_tree', 'List the locked ribbons on the tree. Needs no wallet.', {}, [], () => agents.tree()],
  ])
    try {
      (document.modelContext || navigator.modelContext)?.registerTool({
        name,
        description,
        inputSchema: { type: 'object', properties, required },
        execute: async input => ({ content: [{ type: 'text', text: JSON.stringify(await run(input || {})) }] }),
      });
    } catch {} // the browser's own way in for agents (WebMCP), where it has one

  // --- the guide, and what this network needs you to know
  const link = (to, text) => `<a href="${to}"${to.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
  const links = () => ({
    noir: link('https://zknoir.com', 'NoirWallet'),
    getNoir: link('https://zknoir.com', t('getNoir')),
    testZec: link('https://zcash-faucet.vercel.app', t('testZec')),
    testBnb: link('https://www.bnbchain.org/en/testnet-faucet', t('testBnb')),
    practice: link('?net=practice', t('tryPractice')),
  });
  const ICONS = [
    '<path d="M9 9h30a3 3 0 0 1 3 3v20H6V12a3 3 0 0 1 3-3Z" fill="#fff3e4"/><path d="M10 13.500h28V29H10z" fill="#c22a2c"/><path d="M2 32h44l-3.500 7h-37z" fill="#ffb9ae"/><path d="M24 15.500c2.500 0 3.500 2.500 2.300 4 1.900-.6 4 .9 3.300 3.200-.8 2.200-3.400 2.200-4.300.7 0 1.900-2.200 3.300-4 1.900-1.700-1.500-.8-3.900 1-4.200-1.900-.2-3-2.600-1.700-4.200 1.200-1.500 3.400-.8 3.400 1.200" fill="#ffc65c"/>',
    '<path d="M7 15c0-3 2-5 5-5h23c3 0 5 2 5 5v21c0 3-2 5-5 5H12c-3 0-5-2-5-5z" fill="#c22a2c"/><path d="M7 16h33v7H7z" fill="#8f1219"/><path d="M30 22h13v12H30a6 6 0 0 1 0-12z" fill="#ffc65c"/><circle cx="31.500" cy="28" r="2.400" fill="#33050d"/>',
    '<path fill-rule="evenodd" d="M29 6a15 15 0 1 0 0 30 15 15 0 1 0 0-30zm-4 11h8v8h-8z" fill="#ffb9ae"/><path fill-rule="evenodd" d="M19 12a15 15 0 1 0 0 30 15 15 0 1 0 0-30zm-4 11h8v8h-8z" fill="#ffc65c"/><circle cx="19" cy="27" r="11.500" fill="none" stroke="#a35f0c" stroke-width="1.400"/>',
  ];
  show.guide = () => {
    const W = WORDS[lang],
      test = NET === 'test',
      L = links();
    $('#need').innerHTML = W[test ? 'needTest' : 'need']
      .map(
        ([b, p], i) => `<li><svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[i]}</svg><div><b>${b}</b><p>${fill(p, L)}</p></div></li>`,
      )
      .join('');
    $('#how').innerHTML = W[test ? 'howTest' : 'how'].map(([b, p]) => `<li><b>${b}</b><p>${p}</p></li>`).join('');
    $('#seeAll').textContent = t(test ? 'seeAllTest' : 'seeAllText');
    $('#faq').innerHTML = (test ? [W.costTest, ...W.faq.slice(2)] : W.faq)
      .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
      .join('');
  };
  $('#nobody path').setAttribute('d', Scene.script(noise(32), 7, 17, 3));
  for (const a of document.querySelectorAll('.net a')) if (a.search === '?net=' + NET) a.setAttribute('aria-current', 'page');
  $('.lang select').innerHTML = Object.entries(WORDS)
    .map(([code, w]) => `<option value="${code}" lang="${code}">${w.name}</option>`)
    .join('');
  $('.lang select').onchange = e => {
    lang = e.target.value;
    try {
      localStorage.setItem('unsaid-lang', lang);
    } catch {}
    paint();
  };
  function paint() {
    document.documentElement.lang = lang;
    document.title = t('title');
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
    for (const [where, attr, key] of [
      ['#wish', 'placeholder', 'placeholder'],
      ['#outside', 'aria-label', 'marks'],
      ['#nobody', 'aria-label', 'marks'],
      ['#life', 'aria-label', 'scene'],
      ['.net', 'aria-label', 'netLabel'],
      ['.lang select', 'aria-label', 'langLabel'],
    ])
      $(where).setAttribute(attr, t(key));
    for (const [where, key] of [
      ['#lucky title', 'tipCat'],
      ['#cat title', 'tipKitten'],
      ['#lantern title', 'tipLantern'],
    ])
      $(where).textContent = t(key);
    document.querySelectorAll('.coin span').forEach((s, i) => (s.textContent = WORDS[lang].coins[i]));
    $('.lang span').textContent = t('short');
    $('.lang select').value = lang;
    for (const again of Object.values(show)) again();
    room();
  }
  say('agents', () => t('agents', { link: link('AGENTS.md', t('agentsLink')) }), true);
  say('fine', () => t(NET === 'test' ? 'fineTest' : 'fine'));
  if (NET === 'test') say('note', () => t('noteTest', links()), true);
  if (!LIVE) {
    say('note', () => t('notePractice'));
    drawPractice();
  } else {
    say(
      'where',
      () => t('where', { chain: t(NET === 'test' ? 'chainTest' : 'chainMain'), link: link(`${N.scan}/address/${TREE}`, t('seeIt')) }),
      true,
    );
    setTimeout(() => {
      if (window.noirwallet) $('#lantern').classList.add('lit');
      else if (NET === 'main' && !job.hash) say('note', () => t('noWallet', links()), true);
    }, 900); // wallets arrive a moment after the page
    try {
      const j = JSON.parse(localStorage.getItem(SAVED));
      if (j && Date.now() - j.at < 864e5) {
        keep(j);
        say('note', () => t('notePaid'));
      }
    } catch {}
    drawTree().catch(x => {
      bloom(0);
      say('count', () => t(x.key === 'unplanted' ? 'unplanted' : 'offline'));
    });
  }
  paint();
})();
