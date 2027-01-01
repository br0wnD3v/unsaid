// The two cats, drawn from scratch. The keeper wears a plum-blossom mark (the old meihua makeup) and a coral hanfu. Origin is the middle of the head.
const Cats = (() => {
  const f = n => Math.round(n * 10) / 10,
    INK = '#7b2a2b',
    DEEP = '#4b1518',
    SOFT = '#cf8b78',
    FUR = '#fff5e8',
    APR = '#f9b87d',
    WINE = '#6d1230',
    GOLD = '#ffcf7a',
    CORAL = '#ee5d4c';
  const bez = (p, t) => {
    const u = 1 - t,
      k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map(i => k.reduce((s, w, j) => s + w * p[j][i], 0));
  };
  const smooth = (p, closed) => {
    const n = p.length,
      g = i => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    return d + (closed ? 'Z' : '');
  };
  // a pen line: follows the points, with a width that changes along the way
  const stroke = (p, w, shape) => {
    const q = [];
    for (let i = 0; i < p.length - 1; i++)
      for (let k = 0; k < 4; k++) {
        const [a, b, c, e] = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]];
        q.push(
          bez([b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6], c], k / 4),
        );
      }
    q.push(p[p.length - 1]);
    const n = q.length - 1,
      side = s =>
        q.map(([x, y], i) => {
          const a = q[Math.max(0, i - 1)],
            b = q[Math.min(n, i + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            r = ((s * w) / 2) * shape(i / n);
          return [x - ((b[1] - a[1]) / l) * r, y + ((b[0] - a[0]) / l) * r];
        });
    return smooth([...side(1), ...side(-1).reverse()], true);
  };
  const pen = t => 0.22 + 0.78 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.75;
  const L = (p, w = 3.2, c = INK) => `<path d="${stroke(p, w, pen)}" fill="${c}"/>`,
    P = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`,
    flip = p => p.map(([x, y]) => [-x, y]),
    both = (p, w, c) => L(p, w, c) + L(flip(p), w, c);
  const petal = 'M0 0C-.3-.14-.56-.5-.44-.82-.34-1.04-.12-1.04 0-.96 .12-1.04 .34-1.04 .44-.82 .56-.5 .3-.14 0 0Z';
  const bloom = (x, y, r, fill, turn = 0, line = INK, heart = GOLD) =>
    `<g transform="translate(${x} ${y})rotate(${turn})scale(${r})">${[0, 72, 144, 216, 288].map(a => `<path d="${petal}" transform="rotate(${a})" fill="${fill}" stroke="${line}" stroke-width="${f((1.7 / r) * 10) / 10}" stroke-linejoin="round"/>`).join('')}${[0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a + 36})"><path d="M0 0V-.4" stroke="${heart}" stroke-width=".06"/><circle cy="-.44" r=".075" fill="${heart}"/></g>`).join('')}<circle r=".15" fill="${heart}"/></g>`;
  const stitch = (x, y, r, c = GOLD, o = 1, turn = 0) =>
    `<g transform="translate(${x} ${y})rotate(${turn})scale(${r})" fill="${c}" opacity="${o}">${[0, 72, 144, 216, 288].map(a => `<circle cy="-.58" r=".4" transform="rotate(${a})"/>`).join('')}<circle r=".2" fill="${CORAL}"/></g>`;

  const head =
    'M0-86C36 -86 66 -79 84 -59C98 -43 105 -18 106 5C107 13 112 20 117 25C121 29 119 34 114 34C111 34 109 34 107 34C109 42 111 48 113 54C114 59 110 61 106 60C102 59 99 58 96 57C87 78 62 91 35 94C23 95.5 11 96 0 96C-11 96 -23 95.5 -35 94C-62 91 -87 78 -96 57C-99 58 -102 59 -106 60C-110 61 -114 59 -113 54C-111 48 -109 42 -107 34C-109 34 -111 34 -114 34C-119 34 -121 29 -117 25C-112 20 -107 13 -106 5C-105 -18 -98 -43 -84 -59C-66 -79 -36 -86 0 -86Z';
  const ear = 'M-100-26C-111-62-114-100-103-126-100-133-92-135-85-130-62-114-41-97-25-79L-34-46-88-14Z',
    inner = 'M-91-38C-100-68-101-96-94-115-74-102-56-88-44-74-62-66-79-55-91-38Z',
    wisps = 'M-96-30C-94-50-89-65-80-78-79-69-77-62-74-57-69-67-64-74-58-79-59-68-55-59-48-54L-62-34Z';
  const fluffy = (d, tip) =>
    `<path d="${d}" fill="url(#fur)"/><clipPath id="${tip[0]}"><path d="${d}"/></clipPath><path clip-path="url(#${tip[0]})" d="${tip[1]}" fill="${APR}"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="2.800" stroke-linejoin="round"/>`;
  const defs = `<radialGradient id="fur" cx=".5" cy=".36" r=".74"><stop offset="0" stop-color="#fffdf9"/><stop offset=".58" stop-color="#fff2e2"/><stop offset="1" stop-color="#f8cfb2"/></radialGradient><linearGradient id="iris" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3a100f"/><stop offset=".4" stop-color="#7a3014"/><stop offset=".76" stop-color="#e48b2c"/><stop offset="1" stop-color="#ffd070"/></linearGradient><radialGradient id="rosy"><stop offset="0" stop-color="#ff7f70" stop-opacity=".8"/><stop offset=".55" stop-color="#ff8f80" stop-opacity=".45"/><stop offset="1" stop-color="#ff9f90" stop-opacity="0"/></radialGradient><linearGradient id="robe" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4705b"/><stop offset="1" stop-color="#d63a38"/></linearGradient><linearGradient id="sleeve" x1="0" x2="0" y1="0" y2="1"><stop offset=".05" stop-color="#ee5d4c"/><stop offset=".55" stop-color="#ff937c"/><stop offset="1" stop-color="#ffe6d3"/></linearGradient><radialGradient id="petal" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"><stop offset="0" stop-color="#c92a2c"/><stop offset=".5" stop-color="#f2604f"/><stop offset="1" stop-color="#ffa593"/></radialGradient><radialGradient id="pale" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"><stop offset="0" stop-color="#ff9a8c"/><stop offset=".6" stop-color="#ffd0c4"/><stop offset="1" stop-color="#fff0ea"/></radialGradient><linearGradient id="gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#f2a93c"/></linearGradient><linearGradient id="under" x1="0" x2="0" y1="0" y2="1"><stop offset=".25" stop-color="#f3a986" stop-opacity="0"/><stop offset=".85" stop-color="#f3a986" stop-opacity=".62"/></linearGradient><linearGradient id="earin" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fbc0b1"/><stop offset="1" stop-color="#e97f76"/></linearGradient><clipPath id="skull"><path d="${head}"/></clipPath><clipPath id="trunk"><path d="M-46 86C-60 92-62 120-50 150H50C62 120 60 92 46 86Z"/></clipPath><linearGradient id="skirt" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3e3"/><stop offset="1" stop-color="#ffd3bd"/></linearGradient>`;
  const eye = (x, m) =>
    `<g transform="translate(${x} 18)"><g class="open"><ellipse rx="21" ry="22.500" fill="#fff"/><ellipse rx="20" ry="22.500" fill="url(#iris)"/><ellipse cy="-1" rx="9" ry="12.500" fill="#260a0b" opacity=".85"/><path d="M-14 9C-9 21.500 9 21.500 14 9 7 15.500-7 15.500-14 9Z" fill="#ffeab4" opacity=".85"/><circle cx="-7" cy="-9" r="7" fill="#fff"/><circle cx="8" cy="7.500" r="3.400" fill="#fff" opacity=".95"/><circle cx="9" cy="-10" r="1.800" fill="#fff" opacity=".8"/>${L(
      [
        [-22.5 * m, -5],
        [-15 * m, -18],
        [0, -25.5],
        [15 * m, -20],
        [23.5 * m, -6],
      ],
      5.8,
      DEEP,
    )}${L(
      [
        [19 * m, -14],
        [25 * m, -12],
        [29 * m, -13.5],
      ],
      3,
      DEEP,
    )}</g><g class="shut">${L(
      [
        [-20, 4],
        [-10, 13],
        [4, 14.5],
        [19, 5],
      ],
      4.8,
      DEEP,
    )}${L(
      [
        [16 * m, 8],
        [22 * m, 11],
        [25 * m, 11],
      ],
      2.8,
      DEEP,
    )}</g><g class="glad">${L(
      [
        [-20, 10],
        [-10, -5],
        [5, -7],
        [20, 9],
      ],
      5.2,
      DEEP,
    )}</g></g>`;
  const pads = (x, y, a) =>
    `<g transform="translate(${x} ${y})rotate(${a})">${P('M-9 5C-9-2-4-5 0-5S9-2 9 5C9 10 4 10 0 9-4 10-9 10-9 5Z', '#f58f84')}<ellipse cx="-10" cy="-7" rx="3.400" ry="4.300" fill="#f58f84" transform="rotate(-24 -10 -7)"/><ellipse cx="0" cy="-11.500" rx="3.500" ry="4.600" fill="#f58f84"/><ellipse cx="10" cy="-7" rx="3.400" ry="4.300" fill="#f58f84" transform="rotate(24 10 -7)"/></g>`;

  function body() {
    const slv =
        'M-40 90C-66 94-84 106-95 128-108 154-117 180-121 202-122 210-117 215-108 215H-64C-57 215-53 211-52 204-47 176-38 150-26 124Z',
      flipS = d => `<g transform="scale(-1 1)">${d}</g>`;
    const sleeve =
      P(slv, 'url(#sleeve)') +
      stitch(-90, 180, 11, '#fff6ea', 0.95, 10) +
      stitch(-68, 164, 6.5, GOLD, 1, 40) +
      stitch(-95, 149, 5.5, '#fff6ea', 0.9, 0) +
      P('M-121 202C-122 210-117 215-108 215H-64C-57 215-53 211-52 204L-51 198H-120Z', WINE) +
      L(
        [
          [-119, 197],
          [-86, 198],
          [-51, 197],
        ],
        2.6,
        GOLD,
      ) +
      L(
        [
          [-42, 91],
          [-68, 96],
          [-86, 110],
          [-96, 130],
          [-110, 164],
          [-120, 200],
        ],
        3,
      ) +
      L(
        [
          [-120, 198],
          [-121, 208],
          [-112, 215],
          [-88, 215],
          [-66, 215],
          [-54, 211],
          [-51, 200],
        ],
        2.9,
      ) +
      L(
        [
          [-78, 116],
          [-84, 136],
          [-86, 156],
        ],
        2.2,
        '#b93a35',
      );
    const lining =
      P('M-26 122C-38 150-47 176-52 204L-44 206C-40 178-32 152-20 128Z', WINE) +
      L(
        [
          [-26, 122],
          [-38, 150],
          [-47, 178],
          [-52, 206],
        ],
        3,
      );
    return `<g class="feet">${[-1, 1]
      .map(
        m =>
          `<g transform="translate(${m * 24} 225)">${P('M-19 2C-19-10-10-14 0-14S19-10 19 2C19 9 10 11 0 11S-19 9-19 2Z', CORAL)}${stitch(0, 3, 5.5)}${L(
            [
              [-19, 0],
              [-18, 9],
              [0, 11.5],
              [18, 9],
              [19, 0],
            ],
            2.7,
          )}</g>`,
      )
      .join('')}</g>
      ${P('M-44 146L-62 212C-34 222 34 222 62 212L44 146Z', 'url(#skirt)')}${stitch(-35, 194, 8, '#f58270', 0.9)}${stitch(4, 186, 6.5, GOLD, 1, 20)}${stitch(34, 195, 9, '#f58270', 0.9, 30)}${L(
        [
          [-20, 168],
          [-25, 190],
          [-28, 214],
        ],
        2,
        SOFT,
      )}${L(
        [
          [14, 168],
          [17, 192],
          [18, 216],
        ],
        2,
        SOFT,
      )}${L(
        [
          [-62, 212],
          [-32, 220],
          [0, 221],
          [32, 220],
          [62, 212],
        ],
        2.9,
      )}
      ${P('M-46 86C-60 92-62 120-50 150H50C62 120 60 92 46 86Z', 'url(#robe)')}${both(
        [
          [47, 88],
          [57, 104],
          [57, 124],
          [50, 148],
        ],
        2.8,
      )}${both(
        [
          [48, 160],
          [55, 186],
          [62, 212],
        ],
        2.8,
      )}${P('M-49 144C-20 151 20 151 49 144L51 164C22 171-22 171-51 164Z', WINE)}${L(
        [
          [-50, 154],
          [0, 160],
          [50, 154],
        ],
        4.6,
        GOLD,
      )}${L(
        [
          [-49, 144],
          [0, 150],
          [49, 144],
        ],
        2.6,
      )}${L(
        [
          [-51, 164],
          [0, 169.5],
          [51, 164],
        ],
        2.6,
      )}
      <g clip-path="url(#trunk)"><g class="rear">${stitch(0, 120, 15, GOLD, 0.95)}</g><g class="front">${P('M-34 84L10 128 2 138-46 92Z', '#fff8ee')}${P('M-40 84L4 130-6 140-54 94Z', WINE)}${P('M34 84L-16 122-8 134 46 92Z', '#fff8ee')}${P('M40 84L-22 132-12 146 58 94Z', WINE)}${L(
        [
          [38, 87],
          [10, 109],
          [-20, 131],
        ],
        2.6,
        GOLD,
      )}${L(
        [
          [-38, 89],
          [-20, 106],
          [-10, 114],
        ],
        2.4,
        GOLD,
      )}</g>${P('M-64 78H64V92C34 116-34 116-64 92Z', '#8f1c28', 'opacity=".3"')}</g>
      <g class="armL">${sleeve}<g class="front">${lining}</g></g>${flipS(`<g>${sleeve}<g class="front">${lining}</g></g>`)}
      <g class="front hold"><g transform="translate(1 141)rotate(-5)"><path d="M-27-17H27V18H-27Z" fill="#fffaf0" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/>${L(
        [
          [-26, -16],
          [-12, -3],
          [0, 5],
        ],
        2.4,
        SOFT,
      )}${L(
        [
          [26, -16],
          [12, -3],
          [0, 5],
        ],
        2.4,
        SOFT,
      )}<circle cy="4" r="8" fill="#d8322c" stroke="${INK}" stroke-width="2"/>${stitch(0, 4, 4.6)}</g>${[-1, 1]
        .map(
          m =>
            `<g class="paw${m}" transform="translate(${m * 30} 143)">${P('M-15-1C-15-12-8-16 0-16S15-12 15-1 8 14 0 14-15 10-15-1Z', 'url(#fur)')}${L(
              [
                [-15, 2],
                [-14, -10],
                [0, -16.5],
                [14, -10],
                [15, 2],
                [8, 13],
                [0, 14.5],
                [-8, 13],
                [-15, 2],
              ],
              3,
            )}${L(
              [
                [-5, 6],
                [-5, 13],
              ],
              2.2,
            )}${L(
              [
                [5, 6],
                [5, 13],
              ],
              2.2,
            )}</g>`,
        )
        .join('')}</g>
      <g class="rear sash">${P('M-3 156C-12 178-24 196-34 211L-17 216C-8 199 0 180 4 158Z', 'url(#gold)')}${P('M3 156C12 178 24 196 34 211L17 216C8 199 0 180-4 158Z', 'url(#gold)')}${both(
        [
          [3, 158],
          [14, 182],
          [34, 211],
        ],
        2.8,
      )}${both(
        [
          [34, 211],
          [25, 214],
          [17, 216],
        ],
        2.6,
      )}${both(
        [
          [17, 216],
          [8, 198],
          [1, 178],
        ],
        2.6,
      )}${[1, -1]
        .map(
          m =>
            `<g transform="scale(${m} 1)">${P('M0 152C14 128 46 122 52 140 54 160 24 170 0 156Z', 'url(#gold)')}${L(
              [
                [2, 151],
                [18, 133],
                [40, 128],
                [52, 141],
                [44, 158],
                [22, 163],
                [2, 157],
              ],
              2.7,
            )}${L(
              [
                [6, 153],
                [20, 146],
                [34, 146],
              ],
              2.4,
              '#c9782a',
            )}</g>`,
        )
        .join('')}${P('M-8 145C-8 141 8 141 8 145L9 163C9 167-9 167-9 163Z', '#ffc35a')}${L(
        [
          [-8, 146],
          [-9.5, 156],
          [-8, 166],
          [0, 167],
          [8, 166],
          [9.5, 156],
          [8, 146],
          [0, 142.5],
          [-8, 146],
        ],
        2.8,
      )}</g>`;
  }
  const armUp =
    () => `<g class="armUp">${P('M-44 92C-70 92-88 78-98 58L-124 66C-132 92-140 120-146 146-122 158-92 160-66 146Z', 'url(#sleeve)')}${stitch(-112, 124, 10, '#fff6ea', 0.95)}${stitch(-92, 104, 6, GOLD)}${P('M-146 146C-122 157-92 158-66 146L-69 137C-92 148-120 146-143 136Z', WINE)}${L(
      [
        [-46, 92],
        [-72, 90],
        [-90, 74],
        [-99, 57],
      ],
      2.9,
    )}${L(
      [
        [-124, 65],
        [-133, 94],
        [-141, 124],
        [-147, 146],
      ],
      2.9,
    )}${L(
      [
        [-146, 145],
        [-121, 154.5],
        [-93, 155.5],
        [-66, 145],
      ],
      2.9,
    )}${P('M-127 66C-120 74-104 70-95 58L-99 51-125 57Z', WINE)}
      <g class="wag">${P('M-126 62C-134 44-136 26-126 16-116 8-100 10-94 22-90 34-94 48-97 58-106 66-118 68-126 62Z', 'url(#fur)')}${L(
        [
          [-126, 62],
          [-134, 42],
          [-133, 24],
          [-122, 13],
          [-106, 12],
          [-94, 24],
          [-92, 40],
          [-97, 58],
        ],
        2.9,
      )}${pads(-113, 36, -6)}</g></g>`;

  const pinArt = () =>
    `<g class="pin"><g class="spin"><g class="dangle"><path d="M108-44V-22" stroke="${GOLD}" stroke-width="2.400"/><circle cx="108" cy="-30" r="4.400" fill="url(#gold)" stroke="${INK}" stroke-width="1.800"/><circle cx="108" cy="-20" r="3.600" fill="#fff" stroke="${INK}" stroke-width="1.600"/>${P('M102-15H114L117 16C112 19 104 19 99 16Z', CORAL)}${L(
      [
        [102, -15],
        [100, 2],
        [99, 16],
      ],
      2,
    )}${L(
      [
        [114, -15],
        [116, 2],
        [117, 16],
      ],
      2,
    )}${L(
      [
        [99, 16],
        [108, 19],
        [117, 16],
      ],
      2,
    )}${L(
      [
        [106, -8],
        [105, 12],
      ],
      1.8,
      '#b32a2a',
    )}${L(
      [
        [111, -8],
        [112, 12],
      ],
      1.8,
      '#b32a2a',
    )}<path d="M101-16H115V-11H101Z" fill="url(#gold)" stroke="${INK}" stroke-width="1.600"/></g>${P('M66-52C52-50 42-58 40-70 54-70 64-64 66-52Z', '#f6b552', `stroke="${INK}" stroke-width="2"`)}${P('M100-104C98-120 106-130 118-132 120-118 112-106 100-104Z', '#f6b552', `stroke="${INK}" stroke-width="2"`)}${bloom(106, -56, 19, 'url(#pale)', 20)}${bloom(76, -84, 31, 'url(#petal)', -8, INK, '#ffe9b8')}<circle cx="50" cy="-106" r="6.500" fill="#ff9a8c" stroke="${INK}" stroke-width="2"/></g></g>`;
  const patchL = 'M-114 2C-100-2-90-10-85-22-80-34-68-38-60-47-50-58-44-62-36-72-32-78-28-84-24-94L-124-110Z';
  const oneEar = (c, side, turned) =>
    `<g class="ear ${side}"${side === 'r' ? ' transform="scale(-1 1)"' : ''}><g class="flap">${P(ear, c)}<path class="turned" d="${ear}" fill="${turned}"/><g class="in">${P(inner, 'url(#earin)')}${P(wisps, FUR)}</g>${L(
      [
        [-100, -28],
        [-111, -64],
        [-112, -100],
        [-103, -126],
      ],
      3,
    )}${L(
      [
        [-104, -124],
        [-95, -134],
        [-84, -129],
      ],
      2.8,
    )}${L(
      [
        [-85, -130],
        [-62, -114],
        [-43, -97],
        [-28, -81],
      ],
      3,
    )}</g></g>`;
  const headArt = ({
    l = APR,
    r = FUR,
    right = '',
    mark = true,
    pin = true,
  } = {}) => `<g class="nod">${oneEar(l, 'l', r)}${oneEar(r, 'r', l)}${P(head, 'url(#fur)')}<g clip-path="url(#skull)"><g class="coat">${P(patchL, l)}${right && `<g transform="scale(-1 1)">${P(patchL, right)}</g>`}</g><g class="nape"><g transform="scale(-1 1)">${P(patchL, l)}</g>${P('M-118 10C-96 4-84 18-78 34-72 52-84 66-98 74L-130 80Z', l)}${L(
    [
      [-18, 46],
      [-12, 56],
      [-6, 46],
    ],
    2.6,
    SOFT,
  )}${L(
    [
      [8, 38],
      [14, 49],
      [20, 38],
    ],
    2.6,
    SOFT,
  )}${L(
    [
      [-2, 64],
      [4, 74],
      [10, 64],
    ],
    2.6,
    SOFT,
  )}</g>${P('M-120 30H120V110H-120Z', 'url(#under)')}
        <g class="front face"><g class="blush"><ellipse cx="-76" cy="49" rx="29" ry="20" fill="url(#rosy)"/><ellipse cx="76" cy="49" rx="29" ry="20" fill="url(#rosy)"/></g>${[
          69, 77, 85,
        ]
          .map(x =>
            both(
              [
                [x, 46],
                [x - 4, 53],
              ],
              2.2,
              '#ea6a5c',
            ),
          )
          .join('')}${both(
          [
            [43, -19],
            [50, -22.5],
            [57, -20],
          ],
          4,
          '#eeb493',
        )}
          <g class="look">${eye(-50, -1)}${eye(50, 1)}</g>${P('M-5.500 34C-5.500 30.500 5.500 30.500 5.500 34 4.500 38 1.500 39.500 0 39.500S-4.500 38-5.500 34Z', '#e7695f')}<g class="lips">${both(
            [
              [0, 41],
              [2, 47],
              [7, 49],
              [12, 45],
            ],
            2.7,
          )}</g><g class="yay"><path d="M-11 44C-4 48 4 48 11 44 11 56 6 61 0 61S-11 56-11 44Z" fill="#b23a38" stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/><path d="M-6 56C-3 52 3 52 6 56 4 60-4 60-6 56Z" fill="#ff9d90"/></g><ellipse class="oh" cy="49" rx="5.500" ry="6.500" fill="#b23a38" stroke="${INK}" stroke-width="2.400"/>
          ${mark ? `<g transform="translate(0 -40)" fill="#e5382e">${[0, 72, 144, 216, 288].map(a => `<circle cy="-6.800" r="4.900" transform="rotate(${a})"/>`).join('')}<circle r="3" fill="${GOLD}"/><circle cx="-18" cy="3" r="2.300"/><circle cx="18" cy="3" r="2.300"/></g>` : ''}</g></g>
      <g class="whisk">${both(
        [
          [84, 34],
          [108, 27],
          [134, 27],
        ],
        2.2,
        '#b9695a',
      )}${both(
        [
          [84, 45],
          [110, 47],
          [132, 56],
        ],
        2.2,
        '#b9695a',
      )}</g>
      ${both(
        [
          [97, -40],
          [104, -18],
          [106, 6],
        ],
        3,
      )}${both(
        [
          [106, 5],
          [110, 17],
          [117.5, 26],
          [118, 32],
          [113, 34.5],
          [106, 33.5],
        ],
        2.7,
      )}${both(
        [
          [106.5, 33],
          [110, 45],
          [113.5, 55],
          [110, 60.5],
          [103, 59.5],
          [95, 56.5],
        ],
        2.7,
      )}${L(
        [
          [-96, 57],
          [-78, 80],
          [-42, 93],
          [0, 96],
          [42, 93],
          [78, 80],
          [96, 57],
        ],
        3,
      )}${L(
        [
          [-26, -84],
          [0, -86],
          [26, -84],
        ],
        2.4,
      )}
      ${P('M-5-83C-13-92-13-103-4-109 0-102 3-96 4-90 7-96 12-100 18-101 17-93 13-87 7-83Z', FUR)}${L(
        [
          [-5, -83],
          [-12, -92],
          [-11, -102],
          [-4, -109],
        ],
        2.4,
      )}${L(
        [
          [-4, -109],
          [1, -101],
          [4, -90],
        ],
        2.4,
      )}${L(
        [
          [4, -90],
          [10, -98],
          [18, -101],
        ],
        2.4,
      )}${L(
        [
          [18, -101],
          [15, -91],
          [7, -83],
        ],
        2.4,
      )}${pin ? pinArt() : ''}<path class="sweat" d="M-96-66C-87-53-82-46-84-39-87-32-98-31-102-37-105-44-101-53-96-66Z" fill="#d5eeff" stroke="${INK}" stroke-width="2"/></g>`;
  const bubble = (x, y, r) =>
    `<g class="bubble" transform="translate(${x} ${y})"><g class="blow"><circle cx="${r * 0.8}" cy="${-r * 0.6}" r="${r}" fill="#dff3ff" opacity=".62" stroke="#fff" stroke-width="2"/><path d="M${r * 0.3}${-r * 0.9}q${r * 0.1}${-r * 0.35} ${r * 0.45}${-r * 0.4}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></g>`;
  // the keeper
  const cat =
    () => `<g class="cat"><ellipse cx="0" cy="236" rx="96" ry="9" fill="#5c0f18" opacity=".45"/><g class="breath"><g class="tail back"><g class="wave">${fluffy('M50 200C92 218 138 208 158 178 174 152 172 118 152 101 142 93 128 93 122 102 128 106 130 112 128 118 121 115 114 117 110 122 118 131 119 145 109 155 97 167 76 172 50 172Z', ['t1', 'M90 140L112 136 122 149 134 138 146 151 158 140 186 146V80H90Z'])}</g></g><g class="torso">${body()}</g>
      <g class="tail fore"><g class="wave">${fluffy('M-6 184C12 210 56 220 92 206 126 191 142 156 132 124 126 107 108 101 98 110 103 115 104 121 101 127 94 123 87 125 83 130 91 140 90 154 78 162 60 173 32 172 12 164Z', ['t2', 'M60 150L84 144 94 157 106 146 118 158 130 148 160 152V80H60Z'])}</g></g>${headArt()}${bubble(6, 37, 11)}${armUp()}</g></g>`;
  // the kitten who was supposed to be helping
  const kitten = () => {
    const cocoa = '#9a6454',
      back = 'M-22 74C-44 8 8-52 90-56 172-58 224-6 224 50 224 86 200 99 160 99H20C-6 99-16 92-22 74Z';
    return `<g class="kit"><g class="rise">${P(back, 'url(#fur)')}<clipPath id="loaf"><path d="${back}"/></clipPath><g clip-path="url(#loaf)">${P('M70-70C78-30 104-14 134-20 160-26 168-50 166-72Z', APR)}${P('M236-4C206-12 180 2 178 28 178 50 204 60 240 50Z', cocoa)}${P('M-30 60H240V110H-30Z', 'url(#under)', 'transform="translate(0 4)"')}</g>${L(
      [
        [-10, 20],
        [14, -22],
        [50, -48],
        [92, -57],
        [142, -54],
        [188, -32],
        [216, 4],
        [225, 46],
        [220, 78],
      ],
      3.6,
    )}${L(
      [
        [152, 22],
        [132, 44],
        [130, 72],
        [146, 92],
      ],
      2.8,
    )}${L(
      [
        [28, 99],
        [60, 100.5],
        [96, 100],
      ],
      2.8,
    )}${bloom(112, -58, 17, 'url(#petal)', 12, INK, '#ffe9b8')}</g>
      <g class="flick">${fluffy('M224 50C240 84 218 114 172 119 132 123 98 121 86 109 82 101 90 95 100 97 97 90 105 84 113 88 132 95 160 94 178 86 194 77 202 64 201 48Z', ['t3', 'M70 130V78H124L134 90 124 100 136 110 126 126Z'])}</g>
      <g class="doze" transform="translate(6 30)rotate(-5)scale(.76)">${headArt({ l: cocoa, r: APR, right: APR, mark: false, pin: false })}${bubble(6, 37, 12)}</g>${[
        [-46, 99],
        [4, 103],
      ]
        .map(
          ([x, y]) =>
            `<g transform="translate(${x} ${y})">${P('M-17 2C-17-9-9-12 0-12S17-9 17 2C17 9 9 11 0 11S-17 9-17 2Z', 'url(#fur)')}${L(
              [
                [-17, 2],
                [-14, -8],
                [0, -12],
                [14, -8],
                [17, 2],
                [9, 10],
                [0, 11],
                [-9, 10],
                [-17, 2],
              ],
              2.8,
            )}${L(
              [
                [-5, 4],
                [-5, 10],
              ],
              2,
            )}${L(
              [
                [5, 4],
                [5, 10],
              ],
              2,
            )}</g>`,
        )
        .join('')}</g>`;
  };
  const heart = 'M0 5C-9-2-10-9-5-11-2-12 0-9 0-7 0-9 2-12 5-11 10-9 9-2 0 5Z',
    hearts = () =>
      `<g class="hearts" fill="#ff6f61" stroke="#fff" stroke-width="1.200">${[
        [-62, -150, 1.7],
        [10, -168, 2.1],
        [70, -148, 1.5],
      ]
        .map(([x, y, s]) => `<g transform="translate(${x} ${y})scale(${s})"><path d="${heart}"/></g>`)
        .join('')}</g>`;
  return { hearts, f, bez, smooth, stroke, pen, bloom, defs, cat, kitten, headArt };
})();
if (typeof module !== 'undefined') module.exports = Cats;
