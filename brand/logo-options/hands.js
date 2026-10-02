// Hands-only handshake, drawn in a local space then fitted into 1024.
// Left hand (a): back toward us; its thumb grows out of the top edge and lies over the right hand.
// Right hand (b): back toward us; four fingers wrap over the left hand.
const D = {
  L: 'M178,494 C250,488 300,474 340,456 C384,436 436,420 494,410 L590,396 C632,390 640,440 600,448 L566,454 L566,668 L440,672 C370,676 290,666 178,648 Z',
  thumbTip: 'M494,410 L590,396 C632,390 640,440 600,448 L520,462 Z',
  R: 'M820,450 C760,438 690,424 624,420 C590,418 566,426 556,456 C542,506 544,590 566,636 C580,666 612,678 662,672 C728,660 776,636 820,624 Z',
  fingers: [
    [[600, 486], [444, 462], [430, 502], 58],
    [[600, 546], [428, 524], [414, 564], 60],
    [[600, 604], [440, 586], [428, 624], 58],
    [[604, 652], [490, 640], [478, 670], 48],
  ],
};
const curve = ([s, c, t, w], color, extra = 0) =>
  `<path d="M${s[0]},${s[1]} Q${c[0]},${c[1]} ${t[0]},${t[1]}" stroke="${color}" stroke-width="${w + extra}" stroke-linecap="round" fill="none"/>`;
let n = 0;
module.exports = ({ bg, a, b, g = 10, rot = -12, s = 1.3, cx = 500, cy = 535 } = {}) => {
  const id = 'tc' + n++;
  let o = `<g transform="translate(512 512) rotate(${rot}) scale(${s}) translate(${-cx} ${-cy})">`;
  o += `<path d="${D.L}" fill="${a}" stroke="${a}" stroke-width="12" stroke-linejoin="round"/>`;
  [...D.fingers].reverse().forEach((f) => { o += curve(f, bg, 2 * g) + curve(f, b); });
  o += `<path d="${D.R}" fill="${b}" stroke="${b}" stroke-width="12" stroke-linejoin="round"/>`;
  // thumb tip over the right hand: gap ring only where it crosses the right hand, so the thumb's top edge stays clean
  o += `<clipPath id="${id}"><path d="${D.R}" stroke="#000" stroke-width="12"/></clipPath>`;
  o += `<g clip-path="url(#${id})"><path d="${D.thumbTip}" fill="${bg}" stroke="${bg}" stroke-width="${2 * g}" stroke-linejoin="round"/></g>`;
  o += `<clipPath id="${id}b"><rect x="548" y="300" width="300" height="300"/></clipPath>`;
  o += `<path d="${D.thumbTip}" fill="${a}" clip-path="url(#${id}b)"/>`;
  return o + '</g>';
};
module.exports.D = D;
// Single-weight line version: every part is an outline that hides what's behind it.
module.exports.line = ({ bg, fg, lw = 22, rot = -12, s = 1.3, cx = 500, cy = 535 } = {}) => {
  const id = 'tl' + n++;
  let o = `<g transform="translate(512 512) rotate(${rot}) scale(${s}) translate(${-cx} ${-cy})" stroke-linejoin="round">`;
  o += `<path d="${D.L}" fill="${bg}" stroke="${fg}" stroke-width="${lw}"/>`;
  [...D.fingers].reverse().forEach((f) => { o += curve(f, fg, lw) + curve(f, bg, -lw); });
  o += `<path d="${D.R}" fill="${bg}" stroke="${fg}" stroke-width="${lw}"/>`;
  o += `<clipPath id="${id}"><rect x="548" y="300" width="300" height="300"/></clipPath>`;
  o += `<g clip-path="url(#${id})"><path d="${D.thumbTip}" fill="${bg}" stroke="${fg}" stroke-width="${lw}"/></g>`;
  return o + '</g>';
};
