// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:fs, node:url.
// Writes the CineShelf app-icon artwork (SVG) into assets/brand/: one design, every variant the
// platforms need. Run via scripts/icons/build-icons.ps1, which also renders and resizes the PNGs.
//
// The design: a clapperboard (striped clapper stick, opened) with a golden play button, standing on a
// shelf, on the app's Sunset gradient. All variants share a 1024 × 1024 canvas.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../assets/brand/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const C = {
  from: '#C2410C', // Sunset accent (src/ui/palette.ts)
  to: '#BE185D', // Sunset accent2
  ink: '#1B1A19',
  paper: '#FFF7ED',
  gold1: '#FDE68A',
  gold2: '#F59E0B',
};

const defs = `
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${C.from}"/>
    <stop offset="1" stop-color="${C.to}"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.28" cy="0.2" r="0.75">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.22"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${C.gold1}"/>
    <stop offset="1" stop-color="${C.gold2}"/>
  </linearGradient>
  <pattern id="stripes" width="128" height="100" patternUnits="userSpaceOnUse" patternTransform="skewX(-28)">
    <rect width="64" height="100" fill="${C.paper}"/>
  </pattern>
  <pattern id="stripesCut" width="128" height="100" patternUnits="userSpaceOnUse" patternTransform="skewX(-28)">
    <rect width="64" height="100" fill="#000"/>
  </pattern>
  <filter id="shadow" x="-25%" y="-25%" width="150%" height="160%">
    <feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#000" flood-opacity="0.28"/>
  </filter>`;

// Shapes, centered on (512, 506).
const STICK = `<rect x="232" y="276" width="560" height="88" rx="20"/>`;
const STICK_T = 'rotate(-15 252 364)'; // opened clapper, hinged on the left
const BAND = `<rect x="232" y="380" width="560" height="88" rx="20"/>`;
const SLATE = `<path d="M244 452 H780 a12 12 0 0 1 12 12 V760 a48 48 0 0 1 -48 48 H280 a48 48 0 0 1 -48 -48 V464 a12 12 0 0 1 12 -12 Z"/>`;
const PLAY = `<path d="M470 560 L470 700 L590 630 Z" stroke-width="30" stroke-linejoin="round"/>`;
const SHELF = `<rect x="200" y="812" width="624" height="26" rx="13"/>`; // the clapperboard rests on it

const color = (s, attrs) => s.replace('/>', ` ${attrs}/>`);

const motif = `
  <g filter="url(#shadow)">
    <g transform="${STICK_T}">${color(STICK, `fill="${C.ink}"`)}${color(STICK, 'fill="url(#stripes)"')}</g>
    ${color(BAND, `fill="${C.ink}"`)}${color(BAND, 'fill="url(#stripes)"')}
    ${color(SLATE, `fill="${C.paper}"`)}
    ${color(PLAY, 'fill="url(#gold)" stroke="url(#gold)"')}
    <circle cx="262" cy="372" r="18" fill="${C.paper}"/>
  </g>
  ${color(SHELF, 'fill="#FFFFFF" fill-opacity="0.62"')}`;

// Single-color version (Android 13+ themed icons): white shapes, stripes and play button cut out.
const monoMotif = `
  <mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="#FFF"/>
    <g transform="${STICK_T}">${color(STICK, 'fill="url(#stripesCut)"')}</g>
    ${color(BAND, 'fill="url(#stripesCut)"')}
    ${color(PLAY, 'fill="#000" stroke="#000"')}
    <circle cx="262" cy="372" r="18" fill="#000"/>
  </mask>
  <g mask="url(#cut)" fill="#FFFFFF">
    <g transform="${STICK_T}">${STICK}</g>${BAND}${SLATE}
  </g>
  ${color(SHELF, 'fill="#FFFFFF"')}`;

const scaled = (s, content) => `<g transform="translate(512 512) scale(${s}) translate(-512 -506)">${content}</g>`;
const background = `<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>`;
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs}</defs>${body}</svg>\n`;

const variants = {
  // iOS / Play Store: full-bleed square, no transparency (the system rounds the corners).
  'icon-full.svg': svg(`${background}${scaled(0.9, motif)}`),
  // Android 7 and older: pre-shaped icons.
  'icon-legacy.svg': svg(`<clipPath id="sq"><rect x="40" y="40" width="944" height="944" rx="200"/></clipPath><g clip-path="url(#sq)">${background}${scaled(0.78, motif)}</g>`),
  'icon-round.svg': svg(`<clipPath id="ci"><circle cx="512" cy="512" r="472"/></clipPath><g clip-path="url(#ci)">${background}${scaled(0.72, motif)}</g>`),
  // Android 8+ adaptive icon layers (108dp canvas; the art stays inside the 66dp safe zone).
  'adaptive-background.svg': svg(background),
  'adaptive-foreground.svg': svg(scaled(0.62, motif)),
  'adaptive-monochrome.svg': svg(scaled(0.62, monoMotif)),
};

for (const [name, content] of Object.entries(variants)) writeFileSync(OUT + name, content);
console.log(`wrote ${Object.keys(variants).length} SVGs to ${OUT}`);
