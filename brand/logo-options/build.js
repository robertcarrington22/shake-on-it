// node build.js   (RESVG_PATH=<path to @resvg/resvg-js> if it isn't installed here)
// Writes every direction as SVG + PNG (on white and on orange) and a comparison board.png.
const fs = require('fs');
const path = require('path');
const { Resvg } = require(process.env.RESVG_PATH || '@resvg/resvg-js');
const M = require('./marks.js');

const O = '#FF4F17', INK = '#0E0D0B', W = '#FFFFFF', GROUND = '#F3F2EF';
const FONTS = path.join(__dirname, '../../mobile/node_modules/@expo-google-fonts');
const fontFiles = [
  `${FONTS}/schibsted-grotesk/900Black/SchibstedGrotesk_900Black.ttf`,
  `${FONTS}/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf`,
];
const render = (svg, width) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles, loadSystemFonts: false } }).render().asPng();
const sq = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${bg}"/>${body}</svg>`;
const inner = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

const marks = {
  'A-two-tone': { white: M.twoTone({ bg: W }), orange: M.twoTone({ bg: O }) },
  'B-solid': { white: M.solid({ bg: W }), orange: M.solid({ bg: O }) },
  'C-line': { white: M.line({ bg: W }), orange: M.line({ bg: O }) },
  'D-seal': { white: M.seal({ bg: W }), orange: M.seal({ bg: O }) },
};

const WORD = (x, y, size, color) =>
  `<text x="${x}" y="${y}" font-family="Schibsted Grotesk" font-weight="900" font-size="${size}" letter-spacing="${-size * 0.035}" fill="${color}">Shake On It</text>`;
const TAG = (x, y, size, color) =>
  `<text x="${x}" y="${y}" font-family="IBM Plex Mono" font-weight="500" font-size="${size}" letter-spacing="${size * 0.08}" fill="${color}">FRIENDLY BETS, ON THE RECORD.</text>`;
// E — lockup: two-tone mark + wordmark + ledger tagline (2400x800)
const lockup = (bg, fg, mark) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 800"><rect width="2400" height="800" fill="${bg}"/>` +
  `<svg x="70" y="40" width="720" height="720" viewBox="0 0 1024 1024">${mark}</svg>` +
  WORD(820, 455, 250, fg) + TAG(832, 560, 50, fg) + `</svg>`;
const lockups = { white: lockup(W, INK, marks['A-two-tone'].white), orange: lockup(O, W, marks['A-two-tone'].orange) };

for (const [name, v] of Object.entries(marks)) {
  for (const [bgName, body] of Object.entries(v)) {
    const s = sq(body, bgName === 'white' ? W : O);
    fs.writeFileSync(path.join(__dirname, `${name}-${bgName}.svg`), s);
    fs.writeFileSync(path.join(__dirname, `${name}-${bgName}.png`), render(s, 1024));
  }
}
for (const [bgName, s] of Object.entries(lockups)) {
  fs.writeFileSync(path.join(__dirname, `E-lockup-${bgName}.svg`), s);
  fs.writeFileSync(path.join(__dirname, `E-lockup-${bgName}.png`), render(s, 2400));
}

// board.png: each direction big on white + orange, then 180/60/29 app-icon sizes
const icon = (body, bg, x, y, s, id) =>
  `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.2237}"/></clipPath>` +
  `<g clip-path="url(#${id})"><svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${bg}"/>${body}</svg></g>` +
  (bg === W ? `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.2237}" fill="none" stroke="#D8D6D0" stroke-width="1.5"/>` : '');
const label = (x, y, t, size = 20) =>
  `<text x="${x}" y="${y}" font-family="IBM Plex Mono" font-weight="500" font-size="${size}" letter-spacing="2" fill="${INK}">${t}</text>`;
const titles = { 'A-two-tone': 'A / TWO-TONE', 'B-solid': 'B / SOLID', 'C-line': 'C / LINE', 'D-seal': 'D / SEAL' };
let b = '', y = 130;
for (const [name, v] of Object.entries(marks)) {
  b += label(60, y - 20, titles[name]);
  b += icon(v.white, W, 60, y, 360, name + 'w') + icon(v.orange, O, 450, y, 360, name + 'o');
  let x = 860;
  for (const s of [180, 60, 29]) {
    b += icon(v.white, W, x, y, s, `${name}w${s}`) + icon(v.orange, O, x, y + 190, s, `${name}o${s}`);
    b += label(x, y + 395, s + 'PX', 14);
    x += s + 26;
  }
  y += 470;
}
b += label(60, y - 20, 'E / LOCKUP');
b += `<svg x="60" y="${y}" width="1050" height="350" viewBox="0 0 2400 800">${inner(lockups.white)}</svg>`;
b += `<rect x="60" y="${y}" width="1050" height="350" fill="none" stroke="#D8D6D0" stroke-width="1.5"/>`;
y += 370;
b += `<svg x="60" y="${y}" width="1050" height="350" viewBox="0 0 2400 800">${inner(lockups.orange)}</svg>`;
y += 400;
const board = `<svg xmlns="http://www.w3.org/2000/svg" width="1300" height="${y}"><rect width="1300" height="${y}" fill="${GROUND}"/>` +
  `<text x="60" y="66" font-family="Schibsted Grotesk" font-weight="900" font-size="40" fill="${INK}">Shake On It: hands-only logo directions</text>` + b + `</svg>`;
fs.writeFileSync(path.join(__dirname, 'board.png'), render(board, 1300));
console.log('done');
