// Renders the link-preview picture iMessage/WhatsApp show for an invite link (invite-site/og.png).
// The picture is the stacked wordmark, black on white (Robert, Oct 2); the words under it ("You’ve been bet.") come from og:title in index.html.
// Run from the repo root:  RESVG_PATH=<path to @resvg/resvg-js> node invite-site/tools/make-og.js
// (sharp doesn't install on win32-arm64, so this uses resvg, same as mobile/assets/brand/make-icons.js.)
const fs = require('fs');
const path = require('path');
const { Resvg } = require(process.env.RESVG_PATH || '@resvg/resvg-js');

const root = path.join(__dirname, '..', '..');
const fonts = path.join(root, 'mobile', 'node_modules', '@expo-google-fonts');
const fontFiles = [path.join(fonts, 'schibsted-grotesk', '900Black', 'SchibstedGrotesk_900Black.ttf')];

// Square: a vertical stack fills it, and iMessage shows square pictures large.
const S = 1200, PAD = 120, SIZE = 300, LEAD = 272;
const lines = ['Shake.', 'On.', 'It.'];
const top = (S - LEAD * (lines.length - 1)) / 2 + SIZE * 0.36; // optically centered block

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <rect width="${S}" height="${S}" fill="#FFFFFF"/>
  ${lines.map((l, i) => `<text x="${PAD}" y="${top + i * LEAD}" font-family="Schibsted Grotesk" font-weight="900" font-size="${SIZE}" fill="#0E0D0B" letter-spacing="-9">${l}</text>`).join('\n  ')}
</svg>`;

const png = new Resvg(svg, {
  fitTo: { mode: 'width', value: S },
  font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Schibsted Grotesk' },
}).render().asPng();
fs.writeFileSync(path.join(root, 'invite-site', 'og.png'), png);
console.log('wrote invite-site/og.png', png.length, 'bytes');
