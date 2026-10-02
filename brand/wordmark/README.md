# Shake On It: logo files

Every logo, in one place. Re-render with `node build.js` (needs @resvg/resvg-js and opentype.js on NODE_PATH).
Type: Schibsted Grotesk Black, outlined to paths. Mark: Phosphor Icons "handshake" fill (MIT, see ../NOTICE.md).
Every logo exists as `<name>-<colorway>.png` and `.svg` in each colorway: `orange` (white on orange), `white` (ink on white), `white-orange` (orange on white), `ink` (white on ink).

| Files | What |
|---|---|
| `G-mark-*` | Handshake alone, every colorway (`G-mark-app-icon.png` is the exact app icon) |
| `D-lower-*` | Stacked "shake. / on. / it.", big (Robert's pick for the stacked wordmark) |
| `E-lockup-*` | Horizontal: handshake + "shake. on. it." (2400x800) |
| `F-lockup-top-*` | Handshake on top of "shake. on. it." (1080 square) |
| `A-block-*`, `B-caps-*`, `C-title-*` | Other stacked styles explored |
| `*.svg` (no colorway) | Transparent, ink-colored vector of each |
| `board.png` | Stacked styles side by side |
| `compare-periods.png` | With vs without periods. Decision: **keep the periods** on every version |
