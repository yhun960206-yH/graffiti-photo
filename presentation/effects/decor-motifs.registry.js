/**
 * 外观层微服务 · 背景插画素材注册表 (Decor Motifs Registry)
 * 新增或修改某种插画只需改动本文件，构建器会自动按页面摇树裁剪（Tree-Shaking），
 * 每一页仅下发实际用到的 1–6 种 SVG，避免下载冗余矢量数据。
 */

const INK = '#2b2a27';

function ivy(fill, line) {
  return [-76, -38, 0, 38, 76].map(r =>
    `<path d="M50 54 C 41 38, 43 17, 50 6 C 57 17, 59 38, 50 54 Z" transform="rotate(${r} 50 54)" fill="${fill}" stroke="${line}" stroke-width="1.6"/>`
  ).join('') + `<path d="M50 54 Q 52 76 46 96" fill="none" stroke="#7a6a48" stroke-width="2.5" stroke-linecap="round"/>`;
}

export const DECOR_MOTIFS = {
  hairpin: {
    move: 'sway', size: [34, 54], w: 4, a: 0.92,
    svg: [
      '<g transform="rotate(-28 50 50)"><path d="M50 20 L50 92" stroke="#d4af37" stroke-width="2.8" stroke-linecap="round"/><path d="M50 24 C 36 16, 26 24, 38 32 C 44 36, 56 36, 62 32 C 74 24, 64 16, 50 24 Z" fill="#f3d266" stroke="#b8860b" stroke-width="2"/><circle cx="50" cy="22" r="4.5" fill="#c93b2b" stroke="#f7e39c" stroke-width="1.4"/><circle cx="38" cy="18" r="2.5" fill="#f7e39c"/><circle cx="62" cy="18" r="2.5" fill="#f7e39c"/><circle cx="50" cy="11" r="2.8" fill="#f7e39c"/><line x1="36" y1="31" x2="36" y2="52" stroke="#e6c35c" stroke-width="1.4"/><circle cx="36" cy="55" r="3" fill="#f5efe2" stroke="#d4af37" stroke-width="1.2"/><line x1="64" y1="31" x2="64" y2="48" stroke="#e6c35c" stroke-width="1.4"/><circle cx="64" cy="51" r="2.8" fill="#c93b2b" stroke="#d4af37" stroke-width="1.2"/></g>',
      '<g transform="rotate(22 50 50)"><path d="M50 18 L50 92" stroke="#d4af37" stroke-width="2.6" stroke-linecap="round"/><path d="M50 10 C 42 18, 42 28, 50 34 C 58 28, 58 18, 50 10 Z" fill="#e6c35c" stroke="#b8860b" stroke-width="1.8"/><path d="M34 24 C 40 20, 46 24, 50 30 C 54 24, 60 20, 66 24 C 60 32, 54 34, 50 34 C 46 34, 40 32, 34 24 Z" fill="#c93b2b" stroke="#d4af37" stroke-width="1.5"/><line x1="38" y1="28" x2="38" y2="48" stroke="#e6c35c" stroke-width="1.3"/><circle cx="38" cy="51" r="2.6" fill="#f5efe2"/></g>',
    ],
  },
  instax: {
    move: 'bob', size: [32, 48], w: 2, a: 0.9,
    svg: `<g transform="rotate(-8 50 50)"><rect x="14" y="18" width="72" height="58" rx="9" fill="#f3efe6" stroke="${INK}" stroke-width="3"/><rect x="22" y="25" width="16" height="10" rx="2" fill="#cfe3ea" stroke="${INK}" stroke-width="2.2"/><circle cx="72" cy="30" r="4.5" fill="#d9534f"/><rect x="46" y="48" width="8" height="26" fill="#e05a47"/><rect x="48.5" y="48" width="3" height="26" fill="#5bc0de"/><circle cx="50" cy="46" r="16" fill="${INK}"/><circle cx="50" cy="46" r="9" fill="#5c6f7e"/><circle cx="46" cy="42" r="2.8" fill="#fff"/><line x1="20" y1="70" x2="80" y2="70" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/></g>`,
  },
  film: {
    move: 'drift', size: [28, 44], w: 4, a: 0.9,
    svg: [
      '<g transform="rotate(-14 50 50)"><rect x="20" y="10" width="60" height="76" rx="3" fill="#f7f4ec" stroke="#b8b2a6" stroke-width="2"/><rect x="26" y="16" width="48" height="48" fill="#2b3033"/><path d="M34 52 q8 -14 16 -4 t16 -8" fill="none" stroke="#f7f4ec" stroke-width="2.2" stroke-linecap="round" opacity=".8"/></g>',
      '<g transform="rotate(12 50 50)"><rect x="20" y="10" width="60" height="76" rx="3" fill="#f7f4ec" stroke="#b8b2a6" stroke-width="2"/><rect x="26" y="16" width="48" height="48" fill="#322d31"/><circle cx="50" cy="38" r="10" fill="none" stroke="#f4dc9a" stroke-width="2" opacity=".75"/></g>',
    ],
  },
  spark: {
    move: 'tumble', size: [16, 26], w: 3, a: 0.88,
    svg: '<path d="M50 8 Q50 50 92 50 Q50 50 50 92 Q50 50 8 50 Q50 50 50 8 Z" fill="#fff8e7" stroke="#e6d296" stroke-width="2" stroke-linejoin="round"/>',
  },
  shard: {
    move: 'tumble', size: [30, 58], w: 4, a: 0.9,
    svg: [
      ['M10 34 L44 6 L86 18 L94 56 L64 92 L22 82 Z', 'M26 46 q11 -13 22 0 t22 0', '<circle cx="38" cy="66" r="5"/><path d="M58 24 l6 8 l8 -6" fill="none" stroke-width="2.5"/>'],
      ['M8 50 L30 12 L70 8 L92 40 L76 84 L34 90 Z', 'M22 58 C 34 40, 50 74, 64 54 S 82 44, 86 50', '<circle cx="40" cy="30" r="9" fill="none" stroke-width="2.5"/><circle cx="40" cy="30" r="3"/>'],
      ['M20 14 L82 22 L90 70 L50 94 L10 62 Z', 'M24 36 l52 6', '<path d="M30 54 q8 -10 16 0 q8 10 16 0 q8 -10 16 0" fill="none" stroke-width="3"/><circle cx="50" cy="76" r="4"/>'],
    ].map(([edge, brush, mark]) =>
      `<path d="${edge}" fill="#f7f4ec" stroke="#2e4a7d" stroke-width="2.4" stroke-linejoin="round"/><path d="${edge}" fill="none" stroke="#d6dbe6" stroke-width="7" stroke-linejoin="round" opacity=".7" transform="translate(50 50) scale(.86) translate(-50 -50)"/><path d="${brush}" fill="none" stroke="#2e4a7d" stroke-width="5" stroke-linecap="round" opacity=".9"/><g fill="#2e4a7d" stroke="#2e4a7d">${mark}</g>`
    ),
  },
  blossom: {
    move: 'fall', size: [16, 28], w: 3, a: 0.9,
    svg: `${[0, 72, 144, 216, 288].map(r => `<ellipse cx="50" cy="27" rx="15" ry="22" transform="rotate(${r} 50 50)" fill="#ecb3bd" stroke="#c9808e" stroke-width="2"/>`).join('')}<circle cx="50" cy="50" r="8" fill="#f4dc9a"/>`,
  },
  bean: {
    move: 'tumble', size: [16, 26], w: 2, a: 0.85,
    svg: '<g transform="rotate(-25 50 50)"><ellipse cx="50" cy="50" rx="28" ry="38" fill="#6b4a33"/><ellipse cx="44" cy="40" rx="10" ry="16" fill="#8a6447" opacity=".7"/><path d="M50 14 C 38 36, 62 64, 50 86" fill="none" stroke="#f2efe7" stroke-width="4" stroke-linecap="round"/></g>',
  },
  beam: {
    move: 'glide', size: [180, 340], w: 2, a: 0.9, soft: true,
    svg: '<defs><linearGradient id="g-beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9c4" stop-opacity="0"/><stop offset=".5" stop-color="#ffe9c4" stop-opacity=".16"/><stop offset="1" stop-color="#ffe9c4" stop-opacity="0"/></linearGradient></defs><polygon points="8,14 58,0 96,84 44,100" fill="url(#g-beam)"/><line x1="33" y1="7" x2="70" y2="92" stroke="#17171a" stroke-width="3" opacity=".7"/>',
  },
  mote: {
    move: 'rise', size: [5, 11], w: 6, a: 0.85,
    svg: '<defs><radialGradient id="g-mote"><stop offset="0" stop-color="#f3d79c"/><stop offset="1" stop-color="#f3d79c" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#g-mote)"/>',
  },
  loupe: {
    move: 'bob', size: [34, 56], w: 2, a: 0.9,
    svg: '<g transform="rotate(-38 50 50)"><rect x="45" y="60" width="10" height="36" rx="5" fill="#7a4f2e"/><rect x="46.5" y="66" width="3" height="24" rx="1.5" fill="#a87650"/><rect x="42" y="54" width="16" height="10" rx="3" fill="#c9a24a"/><circle cx="50" cy="32" r="25" fill="#cfe3ea" fill-opacity=".38" stroke="#c9a24a" stroke-width="6"/><path d="M35 26 a17 17 0 0 1 13 -11" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75"/></g>',
  },
  bowtie: {
    move: 'drift', size: [26, 40], w: 3, a: 0.92,
    svg: '<g stroke="#8f1f27" stroke-width="2.5" stroke-linejoin="round"><path d="M50 50 C 38 34, 16 28, 10 38 C 5 46, 5 56, 10 64 C 16 74, 38 66, 50 50 Z" fill="#c8323a"/><path d="M50 50 C 62 34, 84 28, 90 38 C 95 46, 95 56, 90 64 C 84 74, 62 66, 50 50 Z" fill="#c8323a"/><rect x="41" y="40" width="18" height="20" rx="6" fill="#a8262f"/></g><path d="M20 44 q9 6 18 4 M20 58 q9 -4 18 -2 M80 44 q-9 6 -18 4 M80 58 q-9 -4 -18 -2" fill="none" stroke="#e86a70" stroke-width="2" stroke-linecap="round" opacity=".7"/>',
  },
  specs: {
    move: 'bob', size: [34, 52], w: 1, a: 0.85,
    svg: '<g fill="#cfe3ea" fill-opacity=".22" stroke="#e8e2d6" stroke-width="5"><circle cx="28" cy="54" r="17"/><circle cx="72" cy="54" r="17"/></g><path d="M45 50 q5 -7 10 0 M11 50 L4 44 M89 50 L96 44" fill="none" stroke="#e8e2d6" stroke-width="4.5" stroke-linecap="round"/><path d="M20 46 a10 10 0 0 1 8 -5 M64 46 a10 10 0 0 1 8 -5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>',
  },
  ball: {
    move: 'tumble', size: [24, 38], w: 2, a: 0.9,
    svg: `<defs><clipPath id="dc-ball-clip"><circle cx="50" cy="50" r="43"/></clipPath></defs><circle cx="50" cy="50" r="43" fill="#f2efe7"/><g clip-path="url(#dc-ball-clip)" fill="#2b2a27" stroke="#2b2a27" stroke-width="2.5"><polygon points="50,36 63,46 58,61 42,61 37,46"/>${[-54, 18, 90, 162, 234].map(a => { const r = a * Math.PI / 180; return `<circle cx="${(50 + 46 * Math.cos(r)).toFixed(1)}" cy="${(50 + 46 * Math.sin(r)).toFixed(1)}" r="13"/>`; }).join('')}${[-90, -18, 54, 126, 198].map(a => { const r = a * Math.PI / 180; const c = Math.cos(r); const s = Math.sin(r); return `<line x1="${(50 + 14 * c).toFixed(1)}" y1="${(50 + 14 * s).toFixed(1)}" x2="${(50 + 33 * c).toFixed(1)}" y2="${(50 + 33 * s).toFixed(1)}" fill="none"/>`; }).join('')}</g><circle cx="50" cy="50" r="43" fill="none" stroke="#2b2a27" stroke-width="3"/>`,
  },
  bear: {
    move: 'bob', size: [28, 46], w: 3, a: 0.9,
    svg: '<circle cx="24" cy="30" r="14" fill="#8b5e3c"/><circle cx="76" cy="30" r="14" fill="#8b5e3c"/><circle cx="24" cy="30" r="6.5" fill="#d9ab82"/><circle cx="76" cy="30" r="6.5" fill="#d9ab82"/><circle cx="50" cy="57" r="31" fill="#8b5e3c"/><ellipse cx="50" cy="68" rx="13" ry="10" fill="#d9ab82"/><circle cx="39" cy="53" r="3.2" fill="#2a1d14"/><circle cx="61" cy="53" r="3.2" fill="#2a1d14"/><ellipse cx="50" cy="63" rx="4.5" ry="3.2" fill="#2a1d14"/>',
  },
  curl: {
    move: 'tumble', size: [16, 26], w: 3, a: 0.8,
    svg: '<path d="M50 44 a6 6 0 1 1 -6 6 a12 12 0 1 1 12 12 a18 18 0 1 1 -18 -18 a24 24 0 1 1 24 24" fill="none" stroke="#c4a37a" stroke-width="6" stroke-linecap="round"/>',
  },
  camera: {
    move: 'bob', size: [28, 40], w: 1, a: 0.75,
    svg: `<rect x="26" y="24" width="20" height="14" rx="3" fill="${INK}"/><rect x="12" y="34" width="76" height="46" rx="7" fill="#efe9dd" stroke="${INK}" stroke-width="3.5"/><rect x="12" y="44" width="76" height="8" fill="#8b5e3c"/><circle cx="50" cy="58" r="17" fill="${INK}"/><circle cx="50" cy="58" r="8" fill="#6f8191"/><circle cx="46" cy="54" r="2.5" fill="#fff"/><rect x="70" y="38" width="10" height="4" rx="1" fill="${INK}"/>`,
  },
  camellia: {
    move: 'drift', size: [22, 36], w: 3, a: 0.9,
    svg: `${[0, 72, 144, 216, 288].map(r => `<circle cx="50" cy="28" r="21" transform="rotate(${r} 50 50)" fill="#b8382f" stroke="#8e2a22" stroke-width="2"/>`).join('')}<circle cx="50" cy="50" r="12" fill="#e8c24f"/><circle cx="50" cy="50" r="5" fill="#c99a2a"/>`,
  },
  leaf: {
    move: 'fall', size: [16, 26], w: 2, a: 0.85,
    svg: '<path d="M50 6 C 82 30, 80 70, 50 94 C 20 70, 18 30, 50 6 Z" fill="#3f5f45"/><path d="M50 14 L50 88" stroke="#7f9d78" stroke-width="2.5"/>',
  },
  sun: {
    move: 'breathe', size: [160, 260], w: 0.35, a: 0.8, soft: true,
    svg: '<defs><radialGradient id="g-sun"><stop offset="0" stop-color="#f2b25c" stop-opacity=".5"/><stop offset=".45" stop-color="#f2b25c" stop-opacity=".18"/><stop offset="1" stop-color="#f2b25c" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#g-sun)"/>',
  },
  ivy: { move: 'fall', size: [30, 52], w: 4, a: 0.85, svg: ivy('#5f8a52', '#3f6a3a') },
  'ivy-violet': { move: 'fall', size: [26, 42], w: 1, a: 0.85, svg: ivy('#7d5277', '#5a3556') },
  spot: {
    move: 'breathe', size: [60, 140], w: 2, a: 0.9, soft: true,
    svg: '<defs><radialGradient id="g-spot"><stop offset="0" stop-color="#f5dc8c" stop-opacity=".55"/><stop offset=".6" stop-color="#f5dc8c" stop-opacity=".18"/><stop offset="1" stop-color="#f5dc8c" stop-opacity="0"/></radialGradient></defs><ellipse cx="50" cy="50" rx="50" ry="38" fill="url(#g-spot)"/>',
  },
  steam: {
    move: 'rise', size: [36, 64], w: 3, a: 0.55,
    svg: '<path d="M50 96 C 30 76, 70 60, 50 42 S 68 12, 52 2" fill="none" stroke="#efe2c8" stroke-width="5" stroke-linecap="round"/>',
  },
  monstera: {
    move: 'sway', size: [70, 120], w: 1, a: 0.8,
    svg: '<path d="M50 98 L50 80" stroke="#6f9a7c" stroke-width="4"/><path d="M50 8 C 88 10, 100 52, 72 84 C 62 92, 38 92, 28 84 C 0 52, 12 10, 50 8 Z" fill="#4e7a5c"/><g stroke="#17171a" stroke-width="5" stroke-linecap="round"><path d="M98 40 L70 46"/><path d="M93 64 L64 60"/><path d="M2 40 L30 46"/><path d="M8 64 L36 60"/></g><ellipse cx="38" cy="32" rx="4" ry="7" fill="#17171a"/><ellipse cx="62" cy="32" rx="4" ry="7" fill="#17171a"/><path d="M50 12 L50 86" stroke="#6f9a7c" stroke-width="2.5"/>',
  },
  lamp: {
    move: 'breathe', size: [80, 170], w: 2, a: 0.9, soft: true,
    svg: '<defs><radialGradient id="g-lamp"><stop offset="0" stop-color="#ffb060" stop-opacity=".32"/><stop offset=".55" stop-color="#ffb060" stop-opacity=".12"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#g-lamp)"/>',
  },
  garland: {
    move: 'sway', size: [34, 52], w: 3, a: 0.9,
    svg: '<circle cx="50" cy="50" r="32" fill="none" stroke="#6f9460" stroke-width="4" stroke-dasharray="10 4"/><circle cx="50" cy="18" r="8" fill="#e899a6" stroke="#c46d7c" stroke-width="2"/><circle cx="80" cy="40" r="7" fill="#f7f1e3" stroke="#d4c7ad" stroke-width="2"/><circle cx="70" cy="76" r="8" fill="#e899a6" stroke="#c46d7c" stroke-width="2"/><circle cx="30" cy="76" r="7" fill="#f7f1e3" stroke="#d4c7ad" stroke-width="2"/><circle cx="20" cy="40" r="8" fill="#e899a6" stroke="#c46d7c" stroke-width="2"/><circle cx="50" cy="18" r="3" fill="#f2d279"/><circle cx="70" cy="76" r="3" fill="#f2d279"/><circle cx="20" cy="40" r="3" fill="#f2d279"/>',
  },
  rose: {
    move: 'fall', size: [22, 36], w: 3, a: 0.9,
    svg: '<path d="M36 70 C 22 76, 18 62, 34 58" fill="#5e8252"/><path d="M64 70 C 78 76, 82 62, 66 58" fill="#5e8252"/><circle cx="50" cy="46" r="22" fill="#d95b72" stroke="#a63a4f" stroke-width="2.2"/><path d="M36 42 C 42 28, 62 30, 62 46 C 62 58, 40 60, 38 46 C 37 38, 52 36, 54 45 C 55 50, 46 51, 47 46" fill="none" stroke="#fbd5dc" stroke-width="2.6" stroke-linecap="round"/>',
  },
  cake: {
    move: 'bob', size: [32, 48], w: 2, a: 0.92,
    svg: '<ellipse cx="50" cy="84" rx="38" ry="6" fill="#e2dcd0"/><rect x="20" y="52" width="60" height="30" rx="5" fill="#f9f3e8" stroke="#c7b299" stroke-width="2.4"/><path d="M20 60 q7.5 8 15 0 t15 0 t15 0 t15 0" fill="none" stroke="#e899a6" stroke-width="3.5" stroke-linecap="round"/><rect x="36" y="34" width="6" height="18" rx="2" fill="#f2b8c4"/><rect x="58" y="34" width="6" height="18" rx="2" fill="#f2b8c4"/><path d="M39 22 C 35 28, 36 33, 39 33 C 42 33, 43 28, 39 22 Z" fill="#f7c852"/><path d="M61 22 C 57 28, 58 33, 61 33 C 64 33, 65 28, 61 22 Z" fill="#f7c852"/><circle cx="32" cy="52" r="4.5" fill="#d94b58"/><circle cx="50" cy="52" r="4.5" fill="#d94b58"/><circle cx="68" cy="52" r="4.5" fill="#d94b58"/>',
  },
  tiara: {
    move: 'bob', size: [32, 50], w: 2, a: 0.9,
    svg: '<path d="M14 70 L22 42 L36 58 L50 24 L64 58 L78 42 L86 70 Z" fill="#e6f2f8" fill-opacity=".65" stroke="#9ab8cc" stroke-width="2.6" stroke-linejoin="round"/><path d="M12 70 Q50 78 88 70" fill="none" stroke="#c8d9e6" stroke-width="4" stroke-linecap="round"/><polygon points="50,32 55,44 50,54 45,44" fill="#7fc4e8"/><circle cx="22" cy="39" r="3" fill="#fff"/><circle cx="50" cy="20" r="3.8" fill="#fff"/><circle cx="78" cy="39" r="3" fill="#fff"/>',
  },
  kitty: {
    move: 'bob', size: [30, 48], w: 4, a: 0.9,
    svg: '<path d="M22 48 L18 18 L40 34 Q50 31 60 34 L82 18 L78 48 C 84 62, 76 82, 50 82 C 24 82, 16 62, 22 48 Z" fill="#f7f2e8" stroke="#2b2a27" stroke-width="2.8" stroke-linejoin="round"/><polygon points="23,25 21,41 34,34" fill="#eeb4be"/><polygon points="77,25 79,41 66,34" fill="#eeb4be"/><circle cx="37" cy="54" r="4" fill="#2b2a27"/><circle cx="63" cy="54" r="4" fill="#2b2a27"/><circle cx="35.5" cy="52.5" r="1.3" fill="#fff"/><circle cx="61.5" cy="52.5" r="1.3" fill="#fff"/><ellipse cx="28" cy="61" rx="5" ry="2.8" fill="#f2abb7" opacity=".75"/><ellipse cx="72" cy="61" rx="5" ry="2.8" fill="#f2abb7" opacity=".75"/><polygon points="50,59 47,55 53,55" fill="#e08291"/><path d="M50 59 Q45 65 40 62 M50 59 Q55 65 60 62" fill="none" stroke="#2b2a27" stroke-width="2.2" stroke-linecap="round"/><path d="M10 54 L24 56 M8 62 L23 61 M90 54 L76 56 M92 62 L77 61" stroke="#2b2a27" stroke-width="2" stroke-linecap="round"/>',
  },
  sapphire: {
    move: 'tumble', size: [26, 42], w: 3, a: 0.92,
    svg: '<polygon points="50,8 82,28 82,72 50,92 18,72 18,28" fill="#275dad" stroke="#183b73" stroke-width="2.6" stroke-linejoin="round"/><polygon points="50,20 70,34 70,66 50,80 30,66 30,34" fill="#4986db" stroke="#8ab8f7" stroke-width="1.8" stroke-linejoin="round"/><line x1="50" y1="8" x2="50" y2="20" stroke="#8ab8f7" stroke-width="1.8"/><line x1="82" y1="28" x2="70" y2="34" stroke="#8ab8f7" stroke-width="1.8"/><line x1="82" y1="72" x2="70" y2="66" stroke="#183b73" stroke-width="1.8"/><line x1="50" y1="92" x2="50" y2="80" stroke="#183b73" stroke-width="1.8"/><line x1="18" y1="72" x2="30" y2="66" stroke="#183b73" stroke-width="1.8"/><line x1="18" y1="28" x2="30" y2="34" stroke="#8ab8f7" stroke-width="1.8"/><polygon points="44,28 56,28 48,46 38,40" fill="#c7e0ff" opacity=".75"/>',
  },
  scarf: {
    move: 'sway', size: [34, 52], w: 3, a: 0.9,
    svg: '<path d="M20 34 C 20 20, 80 20, 80 34 C 80 46, 20 46, 20 34 Z" fill="#3a6ea5" stroke="#22466e" stroke-width="2.5"/><path d="M24 38 C 36 46, 64 46, 76 38 C 78 48, 66 54, 50 54 C 34 54, 22 48, 24 38 Z" fill="#4f86c2" stroke="#22466e" stroke-width="2.4"/><path d="M54 48 L64 82 L46 84 L42 50 Z" fill="#3a6ea5" stroke="#22466e" stroke-width="2.4" stroke-linejoin="round"/><path d="M62 46 L76 74 L62 78 L52 48 Z" fill="#5c95d4" stroke="#22466e" stroke-width="2.4" stroke-linejoin="round"/><path d="M47 84 L46 91 M52 84 L52 91 M58 83 L59 90 M66 77 L68 84 M72 75 L75 82" stroke="#22466e" stroke-width="2" stroke-linecap="round"/>',
  },
  hairclip: {
    move: 'drift', size: [26, 42], w: 4, a: 0.92,
    svg: '<g transform="rotate(-16 50 50)"><rect x="14" y="43" width="72" height="13" rx="6.5" fill="#6ec4e8" stroke="#398cb4" stroke-width="2.4" transform="rotate(-24 50 50)"/><rect x="14" y="43" width="72" height="13" rx="6.5" fill="#82d1f2" stroke="#398cb4" stroke-width="2.4" transform="rotate(24 50 50)"/><circle cx="50" cy="50" r="5" fill="#d9f3ff"/></g>',
  },
  polkabow: {
    move: 'sway', size: [30, 46], w: 4, a: 0.92,
    svg: '<g stroke="#141416" stroke-width="2.4" stroke-linejoin="round"><path d="M44 54 L26 88 L36 82 L42 90 L50 56 Z" fill="#252529"/><path d="M56 54 L74 88 L64 82 L58 90 L50 56 Z" fill="#252529"/><path d="M50 48 C 36 26, 12 24, 10 42 C 8 58, 32 66, 50 50 Z" fill="#252529"/><path d="M50 48 C 64 26, 88 24, 90 42 C 92 58, 68 66, 50 50 Z" fill="#252529"/><rect x="42" y="39" width="16" height="18" rx="5" fill="#1b1b1e"/></g><g fill="#f5f2eb"><circle cx="22" cy="38" r="2.8"/><circle cx="34" cy="44" r="2.6"/><circle cx="24" cy="52" r="2.6"/><circle cx="78" cy="38" r="2.8"/><circle cx="66" cy="44" r="2.6"/><circle cx="76" cy="52" r="2.6"/><circle cx="50" cy="48" r="2.5"/><circle cx="34" cy="74" r="2.4"/><circle cx="66" cy="74" r="2.4"/></g>',
  },
  blackbow: {
    move: 'sway', size: [30, 46], w: 4, a: 0.92,
    svg: '<g stroke="#111113" stroke-width="2.4" stroke-linejoin="round"><path d="M44 54 L24 90 L35 83 L42 91 L50 56 Z" fill="#232327"/><path d="M56 54 L76 90 L65 83 L58 91 L50 56 Z" fill="#232327"/><path d="M50 48 C 35 24, 10 24, 10 43 C 10 60, 34 66, 50 50 Z" fill="#2a2a30"/><path d="M50 48 C 65 24, 90 24, 90 43 C 90 60, 66 66, 50 50 Z" fill="#2a2a30"/><path d="M22 42 q12 5 20 4 M78 42 q-12 5 -20 4" fill="none" stroke="#52525c" stroke-width="2.2" stroke-linecap="round"/><rect x="42" y="39" width="16" height="18" rx="5" fill="#1a1a1e"/></g>',
  },
  cup: {
    move: 'bob', size: [30, 46], w: 4, a: 0.92,
    svg: '<ellipse cx="46" cy="82" rx="34" ry="6.5" fill="#e6dfd3" stroke="#8a7968" stroke-width="2.2"/><path d="M70 46 C 86 46, 86 68, 70 68" fill="none" stroke="#f5efe4" stroke-width="5.5" stroke-linecap="round"/><path d="M70 46 C 86 46, 86 68, 70 68" fill="none" stroke="#8a7968" stroke-width="2.4" stroke-linecap="round"/><path d="M22 40 L70 40 L65 72 C 63 80, 29 80, 27 72 Z" fill="#f7f2e8" stroke="#8a7968" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="46" cy="40" rx="24" ry="5.5" fill="#6f4e37" stroke="#8a7968" stroke-width="2.2"/><path d="M38 26 Q34 18 40 12 M50 28 Q46 18 52 10" fill="none" stroke="#dfd5c5" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>',
  },
  bokeh: {
    move: 'breathe', size: [36, 88], w: 4, a: 0.9, soft: true,
    svg: [
      '<defs><radialGradient id="g-bk1"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".42"/><stop offset=".68" stop-color="#ffe7a8" stop-opacity=".22"/><stop offset=".88" stop-color="#fff3cf" stop-opacity=".34"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#g-bk1)"/>',
      '<defs><radialGradient id="g-bk2"><stop offset="0" stop-color="#ffd2a6" stop-opacity=".36"/><stop offset=".72" stop-color="#ffd2a6" stop-opacity=".18"/><stop offset=".9" stop-color="#ffe8cc" stop-opacity=".28"/><stop offset="1" stop-color="#ffd2a6" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="44" fill="url(#g-bk2)"/>',
    ],
  },
};

export function pickMotifs(names = []) {
  const out = {};
  for (const name of names) {
    if (DECOR_MOTIFS[name]) out[name] = DECOR_MOTIFS[name];
  }
  return out;
}
