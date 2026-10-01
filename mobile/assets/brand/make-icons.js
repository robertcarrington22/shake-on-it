// Generates every app icon from one handshake mark.
//   node make-icons.js            (needs @resvg/resvg-js; run from a folder where it's installed, or npm i it here)
// Outputs into ../ (mobile/assets): icon.png, splash-icon.png, favicon.png, android-icon-*.png, and brand/logo*.svg.
const fs = require('fs');
const path = require('path');
const { Resvg } = require(process.env.RESVG_PATH || '@resvg/resvg-js');

const ORANGE = '#FF4F17';
const INK = '#0E0D0B';
const WHITE = '#FFFFFF';

/**
 * The mark: two cuffs, two hands meeting in the middle, the right hand's four fingers wrapped
 * over the left, the left thumb resting on top. `gap` is the color that separates overlapping
 * shapes (the background behind the mark); `cuff` is the sleeve color.
 */
function mark({ gap = ORANGE, cuff = INK, hand = WHITE } = {}) {
  return `
  <g transform="rotate(-8 512 540)">
    <rect x="80" y="470" width="150" height="200" rx="26" fill="${cuff}"/>
    <rect x="205" y="490" width="420" height="160" rx="80" fill="${hand}"/>
    <rect x="794" y="410" width="150" height="200" rx="26" fill="${cuff}"/>
    <rect x="400" y="430" width="420" height="160" rx="80" fill="${hand}" stroke="${gap}" stroke-width="24"/>
    <g fill="${hand}" stroke="${gap}" stroke-width="22">
      <rect x="378" y="470" width="78" height="230" rx="39" transform="rotate(14 417 585)"/>
      <rect x="452" y="480" width="78" height="232" rx="39" transform="rotate(14 491 596)"/>
      <rect x="526" y="486" width="78" height="222" rx="39" transform="rotate(14 565 597)"/>
      <rect x="600" y="490" width="78" height="200" rx="39" transform="rotate(14 639 590)"/>
    </g>
    <rect x="470" y="372" width="240" height="88" rx="44" fill="${hand}" stroke="${gap}" stroke-width="22" transform="rotate(-10 590 416)"/>
  </g>`;
}

// Center the mark (its visual center is ~512,540) and scale it around the canvas center.
const placed = (scale, opts) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -540)">${mark(opts)}</g>`;

// One flat color with the separating gaps cut out as real holes (for OS-tinted icons):
// the mark is drawn into a luminance mask (white shows, black gaps hide) over a white fill.
const cutout = (scale) =>
  `<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">` +
  `${placed(scale, { gap: '#000000', cuff: '#FFFFFF', hand: '#FFFFFF' })}</mask></defs>` +
  `<rect width="1024" height="1024" fill="#FFFFFF" mask="url(#m)"/>`;

const svg = (body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}${body}</svg>`;

const files = {
  // iOS / store icon: full-bleed orange (iOS rounds the corners itself)
  'icon.png': [svg(placed(0.96), ORANGE), 1024],
  // Android adaptive icon: art must sit inside the center safe zone (~66%)
  'android-icon-foreground.png': [svg(placed(0.72)), 1024],
  'android-icon-background.png': [svg('', ORANGE), 1024],
  // Android 13 themed icon: one flat color, the OS tints it
  'android-icon-monochrome.png': [svg(cutout(0.72)), 1024],
  // Splash: mark on the orange splash background set in app.json
  'splash-icon.png': [svg(placed(0.9)), 1024],
  'favicon.png': [svg(placed(0.96), ORANGE), 64],
};

const outDir = path.join(__dirname, '..');
for (const [name, [s, size]] of Object.entries(files)) {
  const png = new Resvg(s, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
  fs.writeFileSync(path.join(outDir, name), png);
  console.log('wrote', name, size + 'px');
}
// Source SVGs for the brand folder (and anything else that needs the mark)
fs.writeFileSync(path.join(__dirname, 'logo.svg'), svg(placed(0.96), ORANGE));
fs.writeFileSync(path.join(__dirname, 'logo-mark.svg'), svg(placed(1)));
fs.writeFileSync(path.join(__dirname, 'logo-white.svg'), svg(cutout(1)));
console.log('wrote brand/logo.svg, brand/logo-mark.svg, brand/logo-white.svg');
