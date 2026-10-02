// node posts.js   (RESVG_PATH=<path to @resvg/resvg-js> if it isn't installed here)
// Renders the 9 launch posts (1080x1350) + 4 highlight covers (1080x1920) into ./out.
// Names in the posts are placeholders (Jordan, Sam, Priya, Dev); swap for real friends only with their OK.
const fs = require('fs');
const path = require('path');
const { Resvg } = require(process.env.RESVG_PATH || '@resvg/resvg-js');
const M = require('../logo-options/marks.js');

const O = '#FF4F17', INK = '#0E0D0B', W = '#FFFFFF', G = '#F3F2EF';
const FONTS = path.join(__dirname, '../../mobile/node_modules/@expo-google-fonts');
const fontFiles = [
  `${FONTS}/schibsted-grotesk/900Black/SchibstedGrotesk_900Black.ttf`,
  `${FONTS}/schibsted-grotesk/700Bold/SchibstedGrotesk_700Bold.ttf`,
  `${FONTS}/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf`,
];
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const X = 80, WIDTH = 1080, HEIGHT = 1350;
// Big display lines (Schibsted Black, tight)
const head = (lines, y, size, color, lh = 0.94) =>
  lines.map((l, i) => `<text x="${X}" y="${y + i * size * lh}" font-family="Schibsted Grotesk" font-weight="900" font-size="${size}" letter-spacing="${-size * 0.04}" fill="${color}">${esc(l)}</text>`).join('');
// Ledger label (Plex Mono caps)
const mono = (t, x, y, color, size = 26, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-family="IBM Plex Mono" font-weight="500" font-size="${size}" letter-spacing="${size * 0.1}" text-anchor="${anchor}" fill="${color}">${esc(t)}</text>`;
const body = (t, x, y, color, size = 44, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-family="Schibsted Grotesk" font-weight="700" font-size="${size}" letter-spacing="${-size * 0.02}" text-anchor="${anchor}" fill="${color}">${esc(t)}</text>`;
const rule = (y, color, op = 1) => `<rect x="${X}" y="${y}" width="${WIDTH - 2 * X}" height="3" fill="${color}" opacity="${op}"/>`;
// Ledger row: mono label left, value right, hairline under
const row = (y, label, value, color, size = 44) =>
  mono(label, X, y, color, 24) + body(value, WIDTH - X, y, color, size, 'end') + rule(y + 30, color, 0.35);
const markAt = (bodySvg, x, y, s) => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 1024 1024">${bodySvg}</svg>`;
// Top bar + footer shared by every post
const chrome = (n, kind, color) =>
  mono(kind, X, 110, color) + mono(`${String(n).padStart(2, '0')} / 09`, WIDTH - X, 110, color, 26, 'end') +
  rule(134, color, 0.35) + mono('SHAKE ON IT', X, HEIGHT - 70, color) + mono('FRIENDLY BETS, ON THE RECORD.', WIDTH - X, HEIGHT - 70, color, 26, 'end');
const frame = (bg, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}"><rect width="${WIDTH}" height="${HEIGHT}" fill="${bg}"/>${inner}</svg>`;

// The mark: Phosphor Icons "handshake" (fill), MIT. Path lives in mobile/assets/brand/make-icons.js.
const HANDSHAKE = fs.readFileSync(path.join(__dirname, '../../mobile/assets/brand/make-icons.js'), 'utf8').match(/'(M254[^']+)'/)[1];
const flatOn = (bg) => `<g transform="translate(512 512) scale(${(1024 * 0.86) / 256}) translate(-128 -136)"><path d="${HANDSHAKE}" fill="${bg === G ? O : W}"/></g>`;

const posts = [
  // 1 — intro poster
  ['01-intro', frame(O, chrome(1, 'NOW IN BETA', W) + markAt(flatOn(O), 140, 150, 800) +
    head(['Friendly bets,', 'on the record.'], 1010, 132, W))],
  // 2 — how it works
  ['02-how-it-works', frame(G, chrome(2, 'HOW IT WORKS', INK) + head(['Three steps.', 'One shake.'], 330, 132, INK) +
    [['01', 'Pick a friend from your contacts.'], ['02', 'Write the bet. Set the stakes.'], ['03', 'They shake their phone to accept.'], ['04', 'Settle up. It stays on the record.']]
      .map(([n, t], i) => mono(n, X, 620 + i * 140, O, 30) + body(t, X + 90, 622 + i * 140, INK, 46) + rule(660 + i * 140, INK, 0.25)).join(''))],
  // 3 — shake to accept
  ['03-shake-to-accept', frame(O, chrome(3, 'THE HANDSHAKE', W) + head(['No shake,', 'no bet.'], 360, 170, W) +
    row(720, 'BET SENT', '9:41 PM', W, 52) + row(830, 'PHONE SHAKEN', '9:42 PM', W, 52) + row(940, 'STATUS', 'Live. On both tabs.', W, 52) +
    body('Your friend shakes their phone to accept.', X, 1120, W, 40) + body('That’s the deal.', X, 1170, W, 40))],
  // 4 — positioning
  ['04-no-house', frame(INK, chrome(4, 'HOW IT’S DIFFERENT', W) + head(['We never', 'touch the', 'money.'], 340, 150, W) +
    row(860, 'WHO HOLDS IT', 'Nobody. It stays yours.', W) + row(960, 'HOW YOU SETTLE', 'Venmo, cash, or dinner', W) +
    row(1060, 'WHAT WE DO', 'Keep the record', W))],
  // 5 — bet of the week
  ['05-bet-of-the-week', frame(O, chrome(5, 'BET OF THE WEEK / 001', W) + head(['“Miami wins', 'the natty.”'], 360, 140, W) +
    row(720, 'MADE BY', 'Jordan', W) + row(820, 'TAKEN BY', 'Sam', W) + row(920, 'STAKES', 'Loser buys dinner', W) +
    row(1020, 'STATUS', 'Shook on it', W) + mono('SEND US YOURS. WE’LL FEATURE THE BEST ONE.', X, 1140, W, 24))],
  // 6 — sports calendar (Friday)
  ['06-weekend-slate', frame(INK, chrome(6, 'THIS WEEKEND', W) + head(['Bets to make', 'this weekend.'], 330, 132, W) +
    [['SAT', 'Rivalry game', 'Loser wears the jersey'], ['SAT NIGHT', 'Top-10 matchup', 'Loser buys wings'], ['SUN', 'Early slate', '$10, even money'], ['SUN NIGHT', 'Primetime', 'Loser posts the L']]
      .map(([d, g, s], i) => mono(d, X, 590 + i * 140, O, 24) + body(g, X, 640 + i * 140, W, 46) + body(s, WIDTH - X, 640 + i * 140, W, 40, 'end') + rule(670 + i * 140, W, 0.2)).join(''))],
  // 7 — trash talk
  ['07-trash-talk', frame(O, chrome(7, 'TRASH TALK', W) + head(['Talk is cheap.', 'Now it’s on', 'the record.'], 320, 116, W) +
    [['SAM', 'enjoy paying for my steak'], ['JORDAN', 'Miami by 10. Mark it down.'], ['PRIYA', 'watching this one'], ['SAM', 'screenshot taken']]
      .map(([who, t], i) => mono(who, X, 760 + i * 120, INK, 24) + body(t, X + 200, 762 + i * 120, W, 44) + rule(796 + i * 120, W, 0.35)).join(''))],
  // 8 — receipt
  ['08-paid-up-receipt', frame(G, chrome(8, 'RECEIPT', INK) + head(['Paid up.'], 330, 190, O) +
    row(560, 'BET', 'Bills cover vs. the Jets', INK) + row(660, 'STAKES', 'You risk $10 to win $25', INK) + row(760, 'RESULT', 'Bills cover', INK) +
    row(860, 'SETTLED', 'Venmo, 2 hrs after', INK) + row(960, 'FRIENDSHIP', 'Intact', INK) + mono('EVERY BET GETS A RECEIPT.', X, 1110, INK, 24))],
  // 9 — pays-up leaderboard (nobody in the red)
  ['09-pays-up-board', frame(O, chrome(9, 'FRIENDS ONLY LEADERBOARD', W) + head(['Who pays up.'], 330, 140, W) +
    [['1', 'Priya', '100%'], ['2', 'Sam', '100%'], ['3', 'Jordan', '96%'], ['4', 'Dev', '91%']]
      .map(([n, who, v], i) => mono(n, X, 560 + i * 130, W, 30) + body(who, X + 80, 562 + i * 130, W, 60) + body(v, WIDTH - X, 562 + i * 130, W, 60, 'end') + rule(600 + i * 130, W, 0.35)).join('') +
    mono('PAID WHAT THEY OWED, ON TIME.', X, 1120, W, 24) + mono('NOBODY IS EVER SHOWN IN THE RED.', X, 1160, W, 24))],
];

// Highlight covers (story frames; IG shows the center circle)
const cover = (label, bg, fg, mark) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="${bg}"/>` +
  (mark ? markAt(mark, 290, 620, 500) + mono(label, 540, 1180, fg, 56, 'middle') : mono(label, 540, 985, fg, 72, 'middle')) + `</svg>`;
const covers = [
  ['cover-how', cover('HOW', O, W, flatOn(O))],
  ['cover-bets', cover('BETS', INK, W)],
  ['cover-paid', cover('PAID UP', O, W)],
  ['cover-beta', cover('BETA', G, INK)],
];

const render = (svg) => new Resvg(svg, { font: { fontFiles, loadSystemFonts: false } }).render().asPng();
for (const [name, svg] of [...posts, ...covers]) {
  fs.writeFileSync(path.join(OUT, name + '.svg'), svg);
  fs.writeFileSync(path.join(OUT, name + '.png'), render(svg));
}

// grid-preview.png: the profile grid as it will look once all 9 are up (newest top-left)
const order = [9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => posts[n - 1][1]);
const T = 360, GAP = 4;
let grid = `<svg xmlns="http://www.w3.org/2000/svg" width="${3 * T + 2 * GAP}" height="${3 * T * 1.25 + 2 * GAP}"><rect width="100%" height="100%" fill="#fff"/>`;
order.forEach((svg, i) => {
  const x = (i % 3) * (T + GAP), y = Math.floor(i / 3) * (T * 1.25 + GAP);
  grid += `<svg x="${x}" y="${y}" width="${T}" height="${T * 1.25}" viewBox="0 0 1080 1350">${svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
});
fs.writeFileSync(path.join(OUT, 'grid-preview.png'), render(grid + '</svg>'));
console.log('rendered', posts.length, 'posts,', covers.length, 'covers, grid-preview.png');
