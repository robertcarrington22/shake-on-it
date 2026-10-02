// Stacked "Shake On It" wordmarks, outlined to paths (no font needed to display them).
//   NODE_PATH=<folder with @resvg/resvg-js and opentype.js> node build.js
// Writes <variant>.svg (transparent, tight), <variant>-<colorway>.png (1080 square), and board.png.
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');
const { Resvg } = require('@resvg/resvg-js');

const O = '#FF4F17', INK = '#0E0D0B', W = '#FFFFFF', G = '#F3F2EF';
const ttf = fs.readFileSync(path.join(__dirname, '../../mobile/node_modules/@expo-google-fonts/schibsted-grotesk/900Black/SchibstedGrotesk_900Black.ttf'));
const FONT = opentype.parse(ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength));
const HANDSHAKE = fs.readFileSync(path.join(__dirname, '../../mobile/assets/brand/make-icons.js'), 'utf8').match(/'(M254[^']+)'/)[1];
const f = (n) => Math.round(n * 100) / 100;

// One line of type as an outlined path, tight to its ink. Tracking in em.
function word(text, size, track = -0.045) {
  let x = 0, d = '';
  const glyphs = FONT.stringToGlyphs(text);
  // a word space with no period before it reads too tight at this weight; open it up
  const gap = (i) => (text[i] === ' ' && text[i - 1] !== '.' ? size * 0.14 : 0);
  glyphs.forEach((g, i) => {
    d += g.getPath(x, 0, size).toPathData(2);
    x += (g.advanceWidth / FONT.unitsPerEm) * size + track * size + gap(i);
    if (i < glyphs.length - 1) x += (FONT.getKerningValue(g, glyphs[i + 1]) / FONT.unitsPerEm) * size;
  });
  const p = new opentype.Path(); // bbox of what was drawn
  glyphs.reduce((xx, g, i) => { const gp = g.getPath(xx, 0, size); p.extend(gp); return xx + (g.advanceWidth / FONT.unitsPerEm) * size + track * size + gap(i) + (i < glyphs.length - 1 ? (FONT.getKerningValue(g, glyphs[i + 1]) / FONT.unitsPerEm) * size : 0); }, 0);
  const b = p.getBoundingBox();
  return { d, x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2, w: b.x2 - b.x1, h: b.y2 - b.y1 };
}
const place = (wd, x, y, s = 1) => `<path transform="translate(${f(x)} ${f(y)}) scale(${f(s)}) translate(${f(-wd.x1)} ${f(-wd.y1)})" d="${wd.d}"/>`;

// A. Justified block: every line the same width, so ON and IT grow tall.
function justified(lines = ['SHAKE', 'ON', 'IT'], width = 1000, gapK = 0.045) {
  let y = 0, body = '';
  for (const t of lines) {
    const wd = word(t, 200, t.length <= 2 ? -0.02 : -0.045);
    const s = width / wd.w;
    body += place(wd, 0, y, s);
    y += wd.h * s + width * gapK;
  }
  return { body, w: width, h: y - width * gapK };
}
// B. Left-aligned stack, one size, tight leading. Optional handshake mark beside the last line.
function stacked(lines, size = 300, leading = 0.86, mark = false) {
  let body = '', w = 0, y = 0, last;
  const capH = word('H', size).h;
  lines.forEach((t, i) => {
    const wd = word(t, size);
    // align on baselines (y2 of a cap-only word sits on the baseline; descender-free text)
    body += `<path transform="translate(0 ${f(y + capH)}) translate(${f(-wd.x1)} 0)" d="${wd.d}"/>`;
    w = Math.max(w, wd.w);
    last = { x: wd.w, y };
    y += size * leading;
  });
  const h = y - size * leading + capH;
  if (mark) {
    const mw = capH * (256 / 176);
    const mx = last.x + size * 0.14;
    body += `<g transform="translate(${f(mx)} ${f(last.y)}) scale(${f(capH / 176)}) translate(0 -48)"><path d="${HANDSHAKE}"/></g>`;
    w = Math.max(w, mx + mw);
  }
  return { body, w, h };
}

// Robert's line: "Shake. On. It." stacked, a period after every word.
const variants = {
  'A-block': justified(['SHAKE.', 'ON.', 'IT.']),
  'B-caps': stacked(['SHAKE.', 'ON.', 'IT.'], 300, 0.86),
  'C-title': stacked(['Shake.', 'On.', 'It.'], 300, 0.86),
  'D-lower': stacked(['shake.', 'on.', 'it.'], 300, 0.9),
};
// Margin around each wordmark on the square (D runs big, per Robert)
const PAD = { 'D-lower': 0.06 };
const colorways = { orange: [O, W], white: [W, INK], 'white-orange': [W, O], ink: [INK, W] };

// E. Horizontal lockup: handshake mark, then "shake. on. it." on one line.
function lockup(text = 'shake. on. it.', size = 200) {
  const wd = word(text, size, -0.04);
  const mh = wd.h * 1.1, mw = mh * (256 / 176), gap = size * 0.28;
  const cy = wd.h / 2;
  const body = `<g transform="translate(0 ${f(cy - mh / 2)}) scale(${f(mh / 176)}) translate(0 -48)"><path d="${HANDSHAKE}"/></g>` + place(wd, mw + gap, 0);
  return { body, w: mw + gap + wd.w, h: wd.h };
}
const LOCKUP = lockup();
// F. Vertical lockup: handshake centered above "shake. on. it."
function lockupTop(text = 'shake. on. it.', size = 200) {
  const wd = word(text, size, -0.04);
  const mw = wd.w * 0.42, mh = mw * (176 / 256), gap = size * 0.34;
  const body = `<g transform="translate(${f((wd.w - mw) / 2)} 0) scale(${f(mw / 256)}) translate(0 -48)"><path d="${HANDSHAKE}"/></g>` + place(wd, 0, mh + gap);
  return { body, w: wd.w, h: mh + gap + wd.h };
}
const LOCKUP_TOP = lockupTop();
const wide = (v, bg, fg) => {
  const W2 = 2400, H2 = 800, k = fit(v, 1, 0, 0), s = Math.min((W2 * 0.84) / v.w, (H2 * 0.5) / v.h);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W2} ${H2}"><rect width="${W2}" height="${H2}" fill="${bg}"/><g fill="${fg}" transform="translate(${f((W2 - v.w * s) / 2)} ${f((H2 - v.h * s) / 2)}) scale(${f(s)})">${v.body}</g></svg>`;
};
const fit = (v, box, x0, y0) => { const s = Math.min(box / v.w, box / v.h); return { s, x: x0 + (box - v.w * s) / 2, y: y0 + (box - v.h * s) / 2 }; };
const square = (v, bg, fg, pad = 0.14) => {
  const k = fit(v, 1080 * (1 - 2 * pad), 1080 * pad, 1080 * pad);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="${bg}"/><g fill="${fg}" transform="translate(${f(k.x)} ${f(k.y)}) scale(${f(k.s)})">${v.body}</g></svg>`;
};
const render = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

for (const [name, v] of Object.entries(variants)) {
  fs.writeFileSync(path.join(__dirname, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(v.w)} ${f(v.h)}"><g fill="${INK}">${v.body}</g></svg>`);
  for (const [cw, [bg, fg]] of Object.entries(colorways)) fs.writeFileSync(path.join(__dirname, `${name}-${cw}.png`), render(square(v, bg, fg, PAD[name]), 1080));
}

fs.writeFileSync(path.join(__dirname, 'E-lockup.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(LOCKUP.w)} ${f(LOCKUP.h)}"><g fill="${INK}">${LOCKUP.body}</g></svg>`);
for (const [cw, [bg, fg]] of Object.entries(colorways)) fs.writeFileSync(path.join(__dirname, `E-lockup-${cw}.png`), render(wide(LOCKUP, bg, fg), 2400));

fs.writeFileSync(path.join(__dirname, 'F-lockup-top.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(LOCKUP_TOP.w)} ${f(LOCKUP_TOP.h)}"><g fill="${INK}">${LOCKUP_TOP.body}</g></svg>`);
for (const [cw, [bg, fg]] of Object.entries(colorways)) fs.writeFileSync(path.join(__dirname, `F-lockup-top-${cw}.png`), render(square(LOCKUP_TOP, bg, fg, 0.12), 1080));

// Every logo in every colorway, as SVG + PNG (plus a transparent ink SVG without a colorway)
{
  const MARK = { body: `<g transform="translate(0 -48)"><path d="${HANDSHAKE}"/></g>`, w: 256, h: 176 };
  const all = {
    ...Object.fromEntries(Object.entries(variants).map(([n, v]) => [n, [v, (bg, fg) => square(v, bg, fg, PAD[n]), 1080]])),
    'E-lockup': [LOCKUP, (bg, fg) => wide(LOCKUP, bg, fg), 2400],
    'F-lockup-top': [LOCKUP_TOP, (bg, fg) => square(LOCKUP_TOP, bg, fg, 0.12), 1080],
    'G-mark': [MARK, (bg, fg) => square(MARK, bg, fg, 0.17), 1080],
  };
  for (const [name, [v, draw, px]] of Object.entries(all)) {
    fs.writeFileSync(path.join(__dirname, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(v.w)} ${f(v.h)}"><g fill="${INK}">${v.body}</g></svg>`);
    for (const [cw, [bg, fg]] of Object.entries(colorways)) {
      const svgText = draw(bg, fg);
      fs.writeFileSync(path.join(__dirname, `${name}-${cw}.svg`), svgText);
      fs.writeFileSync(path.join(__dirname, `${name}-${cw}.png`), render(svgText, px));
    }
  }
}

// board: each variant in 4 colorways
const T = 300, GAP = 20, names = Object.keys(variants), cws = Object.keys(colorways);
let b = `<svg xmlns="http://www.w3.org/2000/svg" width="${cws.length * (T + GAP) + GAP}" height="${names.length * (T + GAP) + GAP}"><rect width="100%" height="100%" fill="${G}"/>`;
names.forEach((n, r) => cws.forEach((cw, c) => {
  const [bg, fg] = colorways[cw];
  b += `<svg x="${GAP + c * (T + GAP)}" y="${GAP + r * (T + GAP)}" width="${T}" height="${T}" viewBox="0 0 1080 1080">${square(variants[n], bg, fg, PAD[n]).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
  if (bg === W) b += `<rect x="${GAP + c * (T + GAP)}" y="${GAP + r * (T + GAP)}" width="${T}" height="${T}" fill="none" stroke="#D8D6D0"/>`;
}));
fs.writeFileSync(path.join(__dirname, 'board.png'), render(b + '</svg>', cws.length * (T + GAP) + GAP));
console.log('done:', names.join(', '));

// Periods vs no periods, side by side (orange). Robert kept the periods (Oct 2, 2026); this sheet is the record.
{
  const pairs = [
    ['D-lower', stacked(['shake.', 'on.', 'it.'], 300, 0.9), stacked(['shake', 'on', 'it'], 300, 0.9), 'sq'],
    ['F-lockup-top', lockupTop('shake. on. it.'), lockupTop('shake on it'), 'sq'],
    ['E-lockup', lockup('shake. on. it.'), lockup('shake on it'), 'wide'],
  ];
  const tile = (v, kind, bg, fg) => (kind === 'sq' ? square(v, bg, fg, kind === 'sq' && v === v ? 0.08 : 0.12) : wide(v, bg, fg));
  let sheet = '', y = 20;
  const Wd = 1180, Gp = 20;
  for (const [name, withP, noP, kind] of pairs) {
    const [bg, fg] = colorways.orange;
    const a = kind === 'sq' ? square(withP, bg, fg, name === 'D-lower' ? 0.06 : 0.12) : wide(withP, bg, fg);
    const b = kind === 'sq' ? square(noP, bg, fg, name === 'D-lower' ? 0.06 : 0.12) : wide(noP, bg, fg);
    const vb = kind === 'sq' ? '0 0 1080 1080' : '0 0 2400 800';
    const tw = (Wd - Gp) / 2, th = kind === 'sq' ? tw : tw / 3;
    const strip = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    sheet += `<svg x="20" y="${y}" width="${tw}" height="${th}" viewBox="${vb}">${strip(a)}</svg><svg x="${20 + tw + Gp}" y="${y}" width="${tw}" height="${th}" viewBox="${vb}">${strip(b)}</svg>`;
    y += th + Gp;
  }
  const H = y;
  fs.writeFileSync(path.join(__dirname, 'compare-periods.png'), render(`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd + 40}" height="${H}"><rect width="100%" height="100%" fill="${G}"/>${sheet}</svg>`, Wd + 40));
  console.log('compare-periods.png');
}
