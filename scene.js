// The tree, grown from numbers instead of drawn by hand. Same seed, same tree. Every wish adds blossom.
const Scene = (() => {
  const { f, bez, smooth, stroke } = Cats;
  const W = 1600,
    H = 1000,
    SKY = -90,
    GROUND = 884,
    HOLE = { x: 1131, y: 716 };
  const C = {
    bark: '#33050d',
    barkIn: '#1d0207',
    rim: '#8a2027',
    line: '#64121b',
    paper: '#fff3e4',
    blush: '#ffb9ae',
    petal: '#ff8d82',
    deep: '#c22a2c',
    gilt: '#ffc65c',
    jade: '#7cc498',
  };
  const rng = s => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  // one limb: a spine, a width along it, and both edges a little uneven, the way wood is
  function limb(p, w0, w1, R, n = 12) {
    const spine = [],
      wide = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        b = bez(p, t);
      spine.push([b[0] + (R() - 0.5) * w0 * 0.1 * (t > 0 && t < 1), b[1] + (R() - 0.5) * w0 * 0.08 * (t > 0 && t < 1)]);
      wide.push(lerp(w0, w1, t ** 0.75) * (1 + (R() - 0.5) * 0.16));
    }
    const norm = spine.map((_, i) => {
      const a = spine[Math.max(0, i - 1)],
        b = spine[Math.min(n, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const at = (i, k) => [spine[i][0] + norm[i][0] * wide[i] * k, spine[i][1] + norm[i][1] * wide[i] * k],
      side = k => spine.map((_, i) => at(i, k)),
      lit = norm[n >> 1][0] * 0.55 + norm[n >> 1][1] * -0.83 > 0 ? 1 : -1;
    return {
      spine,
      wide,
      norm,
      at,
      side,
      lit,
      d: smooth(
        [
          ...side(0.5),
          [spine[n][0] + (spine[n][0] - spine[n - 1][0]) * 0.3, spine[n][1] + (spine[n][1] - spine[n - 1][1]) * 0.3],
          ...side(-0.5).reverse(),
        ],
        true,
      ),
      rim: smooth(
        [
          ...spine.map((_, i) => at(i, 0.46 * lit)),
          ...spine.map((_, i) => at(i, (0.46 - 0.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, (i / n - 0.06) / 0.8)))) * lit)).reverse(),
        ],
        true,
      ),
      angle: i => Math.atan2(norm[i][0] * -1, norm[i][1]),
    };
  }
  function growTree(seed = 88) {
    const R = rng(seed),
      wood = [],
      tips = [],
      perches = [];
    const trunk = limb(
        [
          [1140, 890],
          [1068, 790],
          [1196, 664],
          [1118, 508],
        ],
        190,
        104,
        R,
        16,
      ),
      roots = [
        [[1120, 880], [1040, 884], [980, 892], [872, 922], 74, 5],
        [[1160, 884], [1250, 886], [1318, 898], [1418, 924], 70, 5],
        [[1105, 896], [1060, 926], [1022, 936], [952, 962], 46, 4],
        [[1168, 898], [1212, 928], [1262, 942], [1330, 962], 42, 4],
      ].map(a => limb(a.slice(0, 4), a[4], a[5], R));
    const main = [
      [[1136, 566], [1016, 476], [922, 462], [778, 366], 78, 9],
      [[1118, 552], [1064, 420], [990, 352], [946, 186], 62, 8],
      [[1112, 540], [1104, 392], [1160, 262], [1106, 88], 50, 6],
      [[1112, 548], [1170, 400], [1262, 330], [1330, 150], 64, 8],
      [[1108, 580], [1256, 520], [1350, 506], [1500, 392], 74, 9],
    ].map(a => limb(a.slice(0, 4), a[4], a[5], R, 14));
    const shoot = (from, i, dir, len, w, depth) => {
      const [x, y] = from.spine[i],
        a = from.angle(i) + dir,
        bend = (R() - 0.5) * 0.9,
        up = -0.34 - R() * 0.3,
        p = [
          [x, y],
          [x + Math.cos(a) * len * 0.35, y + Math.sin(a) * len * 0.35],
          [x + Math.cos(a + bend * 0.5) * len * 0.7, y + Math.sin(a + bend * 0.5) * len * 0.7 + up * len * 0.22],
          [x + Math.cos(a + bend) * len, y + Math.sin(a + bend) * len + up * len * 0.5],
        ],
        b = limb(p, w, Math.max(1.4, w * 0.16), R, 8);
      wood.push({ b, depth });
      const e = b.spine[8];
      tips.push([e[0], e[1], depth]);
      if (depth < 3)
        for (const j of [3, 5, 7])
          if (R() < (depth === 1 ? 0.92 : 0.62))
            shoot(b, j, (R() < 0.5 ? -1 : 1) * (0.45 + R() * 0.6), len * (0.42 + R() * 0.24), b.wide[j] * 0.72, depth + 1);
      if (depth < 3) for (const j of [2, 4, 6]) if (e[1] > 150) perches.push([b.spine[j][0], b.spine[j][1] + b.wide[j] * 0.45, b.wide[j]]);
    };
    main.forEach((m, k) => {
      wood.push({ b: m, depth: 0 });
      for (let i = 4; i <= 14; i += 2) {
        const s = (i / 2 + k) % 2 ? 1 : -1;
        shoot(m, i, s * (0.5 + R() * 0.5), lerp(210, 104, i / 14) * (0.82 + R() * 0.4), m.wide[i] * 0.56, 1);
      }
      for (const i of [6, 8, 10, 12]) perches.push([m.spine[i][0], m.spine[i][1] + m.wide[i] * 0.42, m.wide[i]]);
    });
    return {
      trunk,
      roots,
      wood,
      tips,
      perches: perches.filter(
        p =>
          p[1] > 230 &&
          p[1] < 600 &&
          Math.abs(p[0] - HOLE.x) > 92 &&
          p[0] > 690 &&
          p[0] < 1550 &&
          Math.hypot(p[0] - 1478, p[1] - 470) > 104,
      ),
      R,
    };
  }

  // the unreadable script: strokes borrowed from real characters, combined into ones that don't exist
  const K = [
    [
      [1, 2, 9, 2],
      [1.4, 2, 1.6, 8.6],
      [8.8, 2, 8.4, 8.6],
      [1.6, 8, 8.4, 8],
    ],
    [
      [0.4, 4.6, 9.6, 4.2],
      [5, 0.4, 5, 9.8],
    ],
    [
      [1.6, 1.6, 8.4, 1.4],
      [2.2, 5, 7.8, 4.8],
      [0.6, 9, 9.4, 8.8],
    ],
    [
      [0.6, 3.4, 9.4, 3],
      [5, 0.2, 5, 9.8],
      [4.6, 3.6, 0.8, 8.6],
      [5.4, 3.6, 9.4, 8.4],
    ],
    [
      [5.2, 0.4, 1, 9.4],
      [4.4, 3.6, 9.4, 9.4],
    ],
    [
      [2, 1, 3.8, 2.8],
      [1, 4.4, 2.8, 6],
      [1, 9.6, 3.8, 7],
      [5.4, 3, 9.6, 2.6],
      [7.4, 0.6, 7.2, 9.4],
    ],
    [
      [5, 0.2, 5.4, 1.8],
      [0.8, 3, 9.4, 2.8],
      [0.8, 3, 0.2, 5.4],
      [9.4, 2.8, 8.4, 5],
    ],
    [
      [0.4, 3, 9.6, 2.8],
      [3, 0.6, 3.2, 5.2],
      [7, 0.6, 6.8, 5.2],
    ],
    [
      [1.6, 0.8, 1.2, 9.6],
      [1.6, 0.8, 8.6, 0.8],
      [8.6, 0.8, 8.4, 9.2],
      [1.6, 3.6, 8.4, 3.6],
      [1.4, 6.4, 8.4, 6.4],
    ],
    [
      [5, 0.2, 5, 1.8],
      [1, 2.8, 9, 2.6],
      [3, 4.2, 3.8, 7.6],
      [7.2, 4, 6.2, 7.6],
      [0.4, 9.2, 9.6, 9],
    ],
    [
      [1.2, 5.2, 0.6, 8.4],
      [3.4, 3.8, 4.2, 8.8],
      [4.2, 8.8, 8.2, 8.6],
      [5, 2, 5.8, 4.2],
      [8.2, 3, 9.4, 5.6],
    ],
    [
      [1, 1.4, 9, 1.2],
      [5, 1.4, 5, 8.8],
      [0.4, 9, 9.6, 8.8],
    ],
    [
      [2.4, 0.6, 1.4, 4],
      [1.8, 2.4, 9, 2.2],
      [5.4, 0.4, 5.4, 9.6],
      [0.6, 6, 9.6, 5.8],
    ],
    [
      [1, 1, 8.8, 0.8],
      [8.8, 0.8, 2, 9.4],
      [2, 4.4, 8.6, 9.4],
    ],
  ];
  const LAY = [
    [
      [0, 0.5, 4.2, 9],
      [4.8, 0, 5.2, 5],
      [4.8, 5.2, 5.2, 4.8],
    ],
    [
      [1, 0, 8, 3.6],
      [0, 4, 4.8, 6],
      [5.2, 4, 4.8, 6],
    ],
    [
      [0, 0, 4.4, 5],
      [0, 5.4, 4.4, 4.6],
      [5, 0.4, 5, 9.2],
    ],
    [
      [0.6, 0, 8.8, 3.2],
      [1.4, 3.5, 7.2, 3],
      [0, 6.8, 10, 3.2],
    ],
  ];
  const glyph = (b, x, y, s) => {
    let d = '';
    const L = LAY[b[0] % LAY.length];
    L.forEach(([bx, by, bw, bh], i) => {
      for (const [x1, y1, x2, y2] of K[b[i + 1] % K.length])
        d += `M${f(x + ((bx + (x1 * bw) / 10) * s) / 10)} ${f(y + ((by + (y1 * bh) / 10) * s) / 10)}L${f(x + ((bx + (x2 * bw) / 10) * s) / 10)} ${f(y + ((by + (y2 * bh) / 10) * s) / 10)}`;
    });
    return d;
  };
  const script = (bytes, n, s, gap, down) => {
    let d = '';
    for (let i = 0; i < n; i++) d += glyph(bytes.slice(i * 4, i * 4 + 4), down ? 0 : i * (s + gap), down ? i * (s + gap) : 0, s);
    return d;
  };

  // tonight's moon, from the date
  const phase = (when = Date.now()) => ((((when - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1) + 1) % 1;
  function moonPath(p, x, y, r) {
    const k = Math.cos(2 * Math.PI * p),
      a = f(Math.abs(k) * r),
      s = p < 0.5 ? 1 : 0,
      t = p < 0.5 ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
    return `M${x} ${y - r}A${r} ${r} 0 0 ${s} ${x} ${y + r}A${a} ${r} 0 0 ${t} ${x} ${y - r}Z`;
  }

  const ridge = (y, amp, s, R) => {
    const o = [R() * 9, R() * 9, R() * 9],
      p = [];
    for (let x = -40; x <= W + 40; x += 80)
      p.push([x, y + Math.sin(x * s + o[0]) * amp + Math.sin(x * s * 2.3 + o[1]) * amp * 0.42 + Math.sin(x * s * 5.1 + o[2]) * amp * 0.14]);
    return smooth(p) + `V${H}H-40Z`;
  };
  const T = growTree(),
    PETAL = [
      [0, 0],
      [-7, -3],
      [-8, -11],
      [-3, -14],
      [-1.5, -12.5],
      [1.5, -12.5],
      [3, -14],
      [8, -11],
      [7, -3],
      [0, 0],
    ];

  function still(svg, when) {
    const R = rng(7),
      p = phase(when),
      M = [712, 104, 86],
      leaves = [...T.tips].sort(() => R() - 0.5);
    const TONE = { 1: [C.paper, C.gilt], 2: [C.blush, C.deep], 3: [C.petal, '#8f1a20'], 4: [C.deep, '#7d131b'], 5: ['#a51d22', '#6d0f17'] };
    const spray = ([x, y], n, r, tones, s) =>
      Array.from({ length: n }, () => {
        const a = R() * 6.28,
          q = Math.sqrt(R()) * r;
        return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8, s * (0.7 + R() * 0.6), tones[(R() * tones.length) | 0], R() * 1.26];
      });
    // one shape per colour instead of one per petal: the same picture for a tenth of the work
    const paint = fl =>
      [5, 4, 3, 2, 1]
        .map(tone => {
          const L = fl.filter(b => b[3] === tone);
          if (!L.length) return '';
          let petals = '',
            hearts = '',
            threads = '';
          for (const [x, y, s, , rot] of L) {
            const h = s * (tone === 1 ? 3 : 2.1);
            hearts += `M${f(x - h)} ${f(y)}a${f(h)} ${f(h)} 0 1 0 ${f(2 * h)} 0a${f(h)} ${f(h)} 0 1 0 ${f(-2 * h)} 0Z`;
            for (let k = 0; k < 5; k++) {
              const a = rot + k * 1.2566,
                c = Math.cos(a) * s,
                n = Math.sin(a) * s,
                P = PETAL.map(([u, v]) => `${f(x + u * c - v * n)} ${f(y + u * n + v * c)}`);
              petals += `M${P[0]}C${P.slice(1).join(' ')}Z`;
              if (tone === 1) {
                const q = a + 0.63,
                  r = 7 * s;
                threads += `M${f(x)} ${f(y)}L${f(x + Math.sin(q) * r)} ${f(y - Math.cos(q) * r)}`;
              }
            }
          }
          return `<path d="${petals}" fill="${TONE[tone][0]}"/>${threads ? `<path d="${threads}" stroke="${C.gilt}" stroke-width="1.200"/>` : ''}<path d="${hearts}" fill="${TONE[tone][1]}"/>`;
        })
        .join('');
    const bark = Array.from({ length: 11 }, (_, k) => {
      const o = lerp(-0.4, 0.4, k / 10) + (R() - 0.5) * 0.04,
        a = (R() * 4) | 0,
        b = 16 - ((R() * 4) | 0);
      return `<path d="${smooth(T.trunk.spine.slice(a, b).map((_, i) => T.trunk.at(i + a, o + Math.sin(i * 0.9 + k) * 0.025)))}" stroke-width="${f(1.6 + R() * 2.2)}" stroke-dasharray="${(40 + R() * 90) | 0} ${(8 + R() * 26) | 0}"/>`;
    }).join('');
    const grass = Array.from({ length: 26 }, () => {
      const x = R() * W,
        y = GROUND + 16 + Math.sin(x * 0.005) * 8,
        n = (4 + R() * 4) | 0;
      return Array.from({ length: n }, (_, k) => {
        const a = (k / (n - 1) - 0.5) * 1.5 + (R() - 0.5) * 0.3,
          h = 12 + R() * 17,
          tx = x + Math.sin(a) * h,
          ty = y - Math.cos(a) * h,
          bx = x + (k - n / 2) * 2.4;
        return `M${f(bx - 1.8)} ${f(y)}Q${f(bx + Math.sin(a) * h * 0.2)} ${f(y - h * 0.6)} ${f(tx)} ${f(ty)}Q${f(bx + Math.sin(a) * h * 0.2 + 2.6)} ${f(y - h * 0.5)} ${f(bx + 1.8)} ${f(y)}Z`;
      }).join('');
    }).join('');
    svg.innerHTML = `<defs><radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="1120" cy="630" r="1180"><stop offset="0" stop-color="#ff9560"/><stop offset=".22" stop-color="#ee5438"/><stop offset=".5" stop-color="#bf2023"/><stop offset=".78" stop-color="#8a0f19"/><stop offset="1" stop-color="#560812"/></radialGradient>
      <linearGradient id="mist" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff7a52" stop-opacity=".34"/><stop offset="1" stop-color="#ff7a52" stop-opacity="0"/></linearGradient><radialGradient id="halo"><stop offset=".45" stop-color="#ffd9b8" stop-opacity=".5"/><stop offset="1" stop-color="#ffd9b8" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="-400" y="-500" width="${W + 800}" height="${H + 500}" fill="url(#glow)"/>
      ${Array.from({ length: 46 }, () => `<circle cx="${(R() * W) | 0}" cy="${(SKY + R() * 470) | 0}" r="${f(0.7 + R() * 1.4)}" fill="#ffe3cc" opacity="${f(0.25 + R() * 0.55)}"/>`).join('')}
      <g id="moon"><circle cx="${M[0]}" cy="${M[1]}" r="${M[2] * 2.1}" fill="url(#halo)" opacity="${f(0.25 + (0.75 * (1 - Math.cos(2 * Math.PI * p))) / 2)}"/><circle cx="${M[0]}" cy="${M[1]}" r="${M[2]}" fill="#ffe6cf" opacity=".16"/><path d="${moonPath(p, ...M)}" fill="#ffe9d3"/><g fill="#f6c9ab" opacity=".55" clip-path="url(#lit)"><circle cx="${M[0] - 28}" cy="${M[1] - 24}" r="17"/><circle cx="${M[0] - 46}" cy="${M[1] + 16}" r="11"/><circle cx="${M[0] - 10}" cy="${M[1] + 32}" r="13"/><circle cx="${M[0] + 31}" cy="${M[1] - 6}" r="20"/><circle cx="${M[0] + 20}" cy="${M[1] - 44}" r="8"/></g><clipPath id="lit"><path d="${moonPath(p, ...M)}"/></clipPath></g>
      <path d="${ridge(650, 46, 0.0042, R)}" fill="#cf3029"/><path d="${ridge(700, 20, 0.003, R)}" fill="url(#mist)"/><path d="${ridge(748, 40, 0.0052, R)}" fill="#a01a20"/><path d="${ridge(790, 16, 0.004, R)}" fill="url(#mist)" opacity=".7"/><path d="${ridge(828, 26, 0.0066, R)}" fill="#6d0f18"/>
      <g id="back">${paint(leaves.filter(t => t[2] > 1).flatMap(t => spray(t, 4, 34, [4, 5, 4], 1.5)))}</g>
      <path d="M-20 ${GROUND + 16}C240 ${GROUND - 14} 620 ${GROUND + 20} 900 ${GROUND + 6}S1390 ${GROUND - 8} 1620 ${GROUND + 14}V${H}H-20Z" fill="#28040a"/><path d="${grass}" fill="#28040a"/>
      <g fill="${C.bark}">${T.roots.map(r => `<path d="${r.d}"/>`).join('')}${T.wood.map(w => `<path d="${w.b.d}"/>`).join('')}<path d="${T.trunk.d}"/></g>
      <g fill="${C.rim}">${T.wood
        .filter(w => w.depth < 2)
        .map(w => `<path d="${w.b.rim}" opacity="${w.depth ? 0.55 : 0.75}"/>`)
        .join('')}${T.roots
        .slice(0, 2)
        .map(r => `<path d="${r.rim}" opacity=".5"/>`)
        .join('')}<path d="${T.trunk.rim}" opacity=".8"/></g><g fill="none" stroke="${C.line}" stroke-linecap="round">${bark}</g>
      <g id="front">${leaves.map((t, i) => `<g class="c" style="--i:${i}">${paint(spray(t, t[2] > 2 ? 3 : 5, t[2] > 2 ? 17 : 27, [1, 1, 2, 2, 3], t[2] > 2 ? 0.92 : 1.12))}</g>`).join('')}</g>`;
    return [...svg.querySelectorAll('#front .c')];
  }

  // everything that moves lives in its own light layer, so the tree above is only painted once
  function life(svg) {
    const taper = t => Math.sin(Math.PI * t) ** 0.7,
      lines = (list, w, c) => `<path d="${list.map(p => stroke(p, w, taper)).join('')}" fill="${c}"/>`,
      flip = l => l.map(p => p.map(([x, y]) => [-x, y]));
    const base = smooth(
      [
        [-58, -384],
        [-68, -340],
        [-96, -298],
        [-128, -250],
        [-147, -190],
        [-153, -126],
        [-149, -66],
        [-166, -20],
        [-206, 10],
        [-131, 20],
        [0, 24],
        [131, 20],
        [204, 10],
        [167, -20],
        [151, -66],
        [155, -126],
        [147, -190],
        [124, -250],
        [88, -298],
        [58, -340],
        [44, -384],
      ],
      true,
    );
    const door = 'M0-296C60-298 106-242 110-160 113-100 110-40 105 0 60 9-60 9-105 0-111-40-114-100-110-160-105-242-58-294 0-296Z',
      lip = 'M0-308C67-310 117-249 122-162 125-100 122-38 116 6 70 16-70 16-116 6-123-38-126-100-122-162-117-249-65-306 0-308Z',
      star = 'M0-8C1-2 2-1 8 0 2 1 1 2 0 8-1 2-2 1-8 0-2-1-1-2 0-8Z';
    svg.innerHTML = `<defs>${Cats.defs}<radialGradient id="in" cx="50%" cy="40%" r="66%"><stop offset="0" stop-color="#ffd488"/><stop offset=".36" stop-color="#ff9f4d"/><stop offset=".74" stop-color="#cf472d"/><stop offset="1" stop-color="#7a1519"/></radialGradient><radialGradient id="warm" cx="50%" cy="38%" r="58%"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#ffc766" stop-opacity=".7"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient><radialGradient id="lamp"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a45" stop-opacity="0"/></radialGradient><linearGradient id="silk" x1="0" x2="1"><stop offset="0" stop-color="#ffb52e"/><stop offset=".5" stop-color="#ffd98a"/><stop offset="1" stop-color="#f0a21f"/></linearGradient></defs>
      <g id="ribbons"></g>
      <g id="lantern" transform="translate(1478 462)"><title>It lights up when your wallet is here</title><path d="M0-56V0" stroke="${C.bark}" stroke-width="3"/><g class="swing"><circle class="halo" cy="40" r="120" fill="url(#lamp)"/><path d="M-14 2h28l4 8h-36zM-14 80h28l4-8h-36z" fill="#2a040a"/><path class="paper" d="M-18 10C-52 22-52 60-18 72H18C52 60 52 22 18 10Z"/><path d="M-9 10C-24 26-24 56-9 72M9 10C24 26 24 56 9 72M0 10V72" fill="none" stroke="#7a0f17" stroke-width="2" opacity=".7"/><path d="M0 80v14M-5 94v24M0 94v30M5 94v24" stroke="${C.gilt}" stroke-width="2.400" stroke-linecap="round"/></g></g>
      <g id="lucky" transform="translate(${HOLE.x} 902)"><title>It can listen. It can’t repeat.</title><path d="${base}" fill="${C.bark}"/>${lines(
        [
          [
            [-74, -338],
            [-106, -290],
            [-130, -232],
            [-138, -164],
          ],
          [
            [-60, -344],
            [-90, -304],
            [-112, -270],
          ],
          [
            [-140, -142],
            [-143, -92],
            [-137, -40],
          ],
          [
            [-130, -70],
            [-134, -28],
            [-158, 4],
          ],
          [
            [-44, -340],
            [-14, -348],
            [16, -344],
          ],
          [
            [-62, -318],
            [-24, -330],
            [18, -328],
            [48, -314],
          ],
          [
            [60, -326],
            [96, -282],
            [120, -230],
            [131, -172],
          ],
          [
            [136, -150],
            [140, -96],
            [134, -44],
          ],
          [
            [128, -60],
            [134, -22],
            [156, 6],
          ],
          [
            [-30, -372],
            [-34, -356],
            [-30, -342],
          ],
          [
            [14, -376],
            [18, -360],
            [14, -346],
          ],
        ],
        5,
        C.line,
      )}${lines(
        [
          [
            [106, -276],
            [134, -222],
            [148, -160],
            [150, -96],
            [144, -50],
          ],
        ],
        7,
        C.rim,
      )}
        <path d="${lip}" fill="#6d141b"/>${lines(
          [
            [
              [-118, -60],
              [-119, -150],
              [-100, -226],
              [-62, -284],
              [-8, -303],
            ],
            [
              [118, -190],
              [120, -120],
              [116, -50],
              [110, 4],
            ],
          ],
          6,
          '#c9483a',
        )}<path d="${door}" fill="url(#in)"/><path class="warm" d="${door}" fill="url(#warm)"/>
        <g class="sparks">${[
          [-80, -226, 1],
          [84, -214, 0.8],
          [-92, -112, 0.7],
          [60, -262, 0.6],
          [-48, -268, 0.55],
        ]
          .map(
            ([x, y, k], i) =>
              `<g transform="translate(${x} ${y})scale(${k})"><path d="${star}" fill="#fff6dc" style="--w:${-i * 0.7}s"/></g>`,
          )
          .join('')}</g>
        <g transform="translate(-9 -181)scale(.76)">${Cats.cat()}${Cats.hearts()}</g></g>
      <g id="cat" transform="translate(1342 830)scale(.62)"><title>Not a guard cat</title><ellipse cx="84" cy="112" rx="170" ry="12" fill="#160205" opacity=".55"/>${Cats.kitten()}</g>
      <g id="petals">${Array.from({ length: 9 }, (_, i) => `<g class="fall" style="--x:${700 + ((i * 97) % 780)}px;--t:${13 + ((i * 5) % 9)}s;--w:${-i * 3.1}s"><path d="M0 0C-6-3-7-9-2-12 0-11 1-11 3-12 7-9 6-3 0 0Z" fill="${i % 3 ? C.blush : C.paper}"/></g>`).join('')}</g>`;
  }

  // where ribbons are tied: spread out, never on top of each other
  const spots = (() => {
    const R = rng(31),
      out = [],
      pool = [...T.perches].sort(() => R() - 0.5);
    for (const gap of [58, 40, 28, 18])
      for (const p of pool)
        if (out.length < 72 && !out.includes(p) && out.every(q => Math.hypot(q[0] - p[0], (q[1] - p[1]) * 0.6) > gap)) out.push(p);
    return out;
  })();
  function ribbon(i, bytes, mine) {
    const R = rng(i * 77 + 5),
      [x, y] = spots[i % spots.length],
      n = 3 + ((R() * 3) | 0),
      s = mine ? 15 : 12,
      L = n * (s + 4) + 20,
      w = s * 0.78,
      b = (R() - 0.5) * 10,
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'tie' + (mine ? ' mine' : ''));
    g.setAttribute('transform', `translate(${f(x)} ${f(y)})`);
    g.setAttribute('tabindex', '0');
    g.style.cssText = `--d:${f(5 + R() * 4)}s;--w:${f(-R() * 8)}s;--a:${f(1.5 + R() * 2.5)}deg`;
    g.dataset.n = i + 1;
    g.innerHTML = `<g class="sway"><path d="M0-7V9" stroke="${mine ? '#f0a21f' : '#e9b7a4'}" stroke-width="3"/><path class="cloth" d="M${-w} 8C${f(-w - b)} ${f(L * 0.34)} ${f(-w + b)} ${f(L * 0.66)} ${-w} ${L}L0 ${L - w * 0.9}L${w} ${L}C${f(w + b)} ${f(L * 0.66)} ${f(w - b)} ${f(L * 0.34)} ${w} 8Z"/><path d="M${-w - 2} 5h${2 * w + 4}v5h${-2 * w - 4}z" class="hem"/>${bytes ? `<path class="ink" transform="translate(${-s / 2} 16)" d="${script(bytes, n, s, 4, true)}"/>` : ''}</g>`;
    return g;
  }
  return { W, H, SKY, HOLE, spots, still, life, ribbon, script, phase };
})();
