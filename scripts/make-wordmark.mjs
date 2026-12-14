// Vygeneruje logo „Zvedej“ v jednom řádku (Jost 800, místo tečky nad j červený kotouč jako na ikoně)
// pro přihlašovací obrazovku: modrá verze na světlé pozadí a bílá verze pro tmavý režim.
// Spuštění: node scripts/make-wordmark.mjs   (potřebuje Playwright s Chromiem); pak oříznout průhledné okraje (8 px rezerva)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FONT = readFileSync(join(root, 'scripts/fonts/jost-latin-800-normal.woff2')).toString('base64');
const FONT_EXT = readFileSync(join(root, 'scripts/fonts/jost-latin-ext-800-normal.woff2')).toString('base64');

/** stejné barvy jako ikona aplikace (scripts/make-icons.mjs) */
const RED = '#C0000C';
const BLUE = '#0A3666';

const page = await (await chromium.launch()).newPage({ viewport: { width: 2000, height: 600 }, deviceScaleFactor: 2 });

for (const { out, color } of [
  { out: 'assets/images/wordmark.png', color: BLUE },
  { out: 'assets/images/wordmark-white.png', color: '#FFFFFF' },
]) {
  await page.setContent(`<html><head><style>
    @font-face { font-family: 'Jost'; font-weight: 800; src: url(data:font/woff2;base64,${FONT}) format('woff2'); unicode-range: U+0000-00FF; }
    @font-face { font-family: 'Jost'; font-weight: 800; src: url(data:font/woff2;base64,${FONT_EXT}) format('woff2'); unicode-range: U+0100-024F; }
    body { margin: 0; background: transparent; }
  </style></head><body>
    <svg id="s" xmlns="http://www.w3.org/2000/svg" width="2000" height="600">
      <g id="logo"><text id="t" x="40" y="440" font-family="Jost" font-weight="800" font-size="330" letter-spacing="-6" fill="${color}">Zvedeȷ</text><g id="plate"></g></g>
    </svg></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const box = await page.evaluate((RED) => {
    const t = document.getElementById('t');
    const bb = t.getBBox();
    const last = t.getSubStringLength(t.getNumberOfChars() - 1, 1);
    // kotouč místo tečky nad j – stejné rozměry jako na ikoně (layoutLogo v make-icons.mjs)
    const fs = 330;
    const cx = bb.x + bb.width - last + last * 0.6;
    const cy = 440 - fs * 0.47 - fs * 0.24;
    const s = fs * 0.2 * 1.3;
    document.getElementById('plate').innerHTML = `
      <mask id="m"><rect x="-2000" y="-2000" width="6000" height="6000" fill="white"/>
        <circle cx="${cx}" cy="${cy}" r="${s * 0.45}" fill="none" stroke="black" stroke-width="${s * 0.09}"/>
        <circle cx="${cx}" cy="${cy}" r="${s * 0.15}" fill="black"/></mask>
      <circle cx="${cx}" cy="${cy}" r="${s * 0.66}" fill="${RED}" mask="url(#m)"/>`;
    const b = document.getElementById('logo').getBBox();
    return { x: b.x, y: b.y, width: b.width, height: b.height };
  }, RED);
  await page.waitForTimeout(150);
  const pad = 6;
  const clip = { x: Math.floor(box.x - pad), y: Math.floor(box.y - pad), width: Math.ceil(box.width + pad * 2), height: Math.ceil(box.height + pad * 2) };
  const buf = await page.screenshot({ omitBackground: true, clip });
  writeFileSync(join(root, out), buf);
  console.log('✓', out, clip.width, '×', clip.height, '→ poměr', (clip.width / clip.height).toFixed(4));
}
process.exit(0);
