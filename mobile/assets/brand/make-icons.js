// Generates every app icon from one handshake mark.
//   node make-icons.js            (needs @resvg/resvg-js; run from a folder where it's installed, or npm i it here)
// Outputs into ../ (mobile/assets): icon.png, splash-icon.png, favicon.png, android-icon-*.png, and brand/logo*.svg.
const fs = require('fs');
const path = require('path');
const { Resvg } = require(process.env.RESVG_PATH || '@resvg/resvg-js');

const ORANGE = '#FF4F17';
const WHITE = '#FFFFFF';
const INK = '#0E0D0B';

/**
 * The mark: Phosphor Icons "handshake" (fill weight), MIT license, https://phosphoricons.com.
 * Drawn on a 256 grid; its artwork spans x 0–256, y 48–224 (center 128,136).
 */
const HANDSHAKE =
  'M254.3,107.91,228.78,56.85a16,16,0,0,0-21.47-7.15L182.44,62.13,130.05,48.27a8.14,8.14,0,0,0-4.1,0L73.56,62.13,48.69,49.7a16,16,0,0,0-21.47,7.15L1.7,107.9a16,16,0,0,0,7.15,21.47l27,13.51,55.49,39.63a8.06,8.06,0,0,0,2.71,1.25l64,16a8,8,0,0,0,7.6-2.1l40-40,15.08-15.08,26.42-13.21a16,16,0,0,0,7.15-21.46Zm-54.89,33.37L165,113.72a8,8,0,0,0-10.68.61C136.51,132.27,116.66,130,104,122L147.24,80h31.81l27.21,54.41Zm-41.87,41.86L99.42,168.61l-49.2-35.14,28-56L128,64.28l9.8,2.59-45,43.68-.08.09a16,16,0,0,0,2.72,24.81c20.56,13.13,45.37,11,64.91-5L188,152.66Zm-25.72,34.8a8,8,0,0,1-7.75,6.06,8.13,8.13,0,0,1-1.95-.24L80.41,213.33a7.89,7.89,0,0,1-2.71-1.25L51.35,193.26a8,8,0,0,1,9.3-13l25.11,17.94L126,208.24A8,8,0,0,1,131.82,217.94Z';

// Center the mark on the 1024 canvas; `width` is the mark's width as a fraction of the canvas.
const placed = (width, color = WHITE) =>
  `<g transform="translate(512 512) scale(${(1024 * width) / 256}) translate(-128 -136)"><path d="${HANDSHAKE}" fill="${color}"/></g>`;

const svg = (body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}${body}</svg>`;

const files = {
  // iOS / store icon: black handshake, blown up, on full-bleed white (Robert, Oct 2; iOS rounds the corners itself)
  'icon.png': [svg(placed(0.84, INK), WHITE), 1024],
  // Android adaptive icon: art must sit inside the center safe zone (~66%)
  'android-icon-foreground.png': [svg(placed(0.5, INK)), 1024],
  'android-icon-background.png': [svg('', WHITE), 1024],
  // Android 13 themed icon: one flat color, the OS tints it
  'android-icon-monochrome.png': [svg(placed(0.5)), 1024],
  // Splash: black mark on the white splash background set in app.json (Robert, Oct 5)
  'splash-icon.png': [svg(placed(0.62, INK)), 1024],
  'favicon.png': [svg(placed(0.8, INK), WHITE), 64],
};

const outDir = path.join(__dirname, '..');
for (const [name, [s, size]] of Object.entries(files)) {
  const png = new Resvg(s, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
  fs.writeFileSync(path.join(outDir, name), png);
  console.log('wrote', name, size + 'px');
}
// Source SVGs for the brand folder (and anything else that needs the mark)
fs.writeFileSync(path.join(__dirname, 'logo.svg'), svg(placed(0.84, INK), WHITE));
fs.writeFileSync(path.join(__dirname, 'logo-mark.svg'), svg(placed(0.9, ORANGE)));
fs.writeFileSync(path.join(__dirname, 'logo-white.svg'), svg(placed(0.9)));
console.log('wrote brand/logo.svg, brand/logo-mark.svg, brand/logo-white.svg');
