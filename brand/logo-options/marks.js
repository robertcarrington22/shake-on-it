// Shake On It: hands-only handshake logo directions (Oct 2, 2026). 1024x1024 art space.
// Geometry lives in hands.js: left hand's thumb lies over the right hand; the right hand's four fingers wrap the left.
const hands = require('./hands.js');
const O = '#FF4F17', INK = '#0E0D0B', W = '#FFFFFF';

module.exports = {
  // A: two-tone. Two people, two colors.
  twoTone: ({ bg }) => (bg === O ? hands({ bg, a: W, b: INK }) : hands({ bg, a: O, b: INK })),
  // B: solid, one color
  solid: ({ bg }) => (bg === O ? hands({ bg, a: W, b: W }) : hands({ bg, a: O, b: O })),
  // C: single-weight line
  line: ({ bg }) => hands.line({ bg, fg: bg === O ? W : O }),
  // D: seal: the handshake on a disc
  seal: ({ bg }) => (bg === O
    ? `<circle cx="512" cy="512" r="430" fill="${INK}"/>` + hands({ bg: INK, a: W, b: O, s: 1.05, g: 12 })
    : `<circle cx="512" cy="512" r="430" fill="${O}"/>` + hands({ bg: O, a: W, b: INK, s: 1.05, g: 12 })),
};
