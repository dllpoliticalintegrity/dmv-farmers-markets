// Renders og.png (1200x630), the link-preview image, from data/markets.json and data/geo.json.
// Run: node scripts/og-image.js   (uses Playwright if installed, otherwise Google Chrome in headless mode)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const M = JSON.parse(fs.readFileSync(path.join(root, 'data/markets.json')));
const G = JSON.parse(fs.readFileSync(path.join(root, 'data/geo.json')));

const W = 600, H = 630;
const lats = M.map(m => m.lat), lngs = M.map(m => m.lng);
const pad = 0.06;
let [s, n, w, e] = [Math.min(...lats) - pad, Math.max(...lats) + pad, Math.min(...lngs) - pad, Math.max(...lngs) + pad];
const kx = Math.cos(((s + n) / 2) * Math.PI / 180);
const k = Math.min(W / ((e - w) * kx), H / (n - s));
const cx = (w + e) / 2, cy = (s + n) / 2;
const P = ([lng, lat]) => [W / 2 + (lng - cx) * kx * k, H / 2 - (lat - cy) * k].map(v => v.toFixed(1));
const ring = r => 'M' + r.map(p => P(p).join(',')).join('L');
const d = g => g.type === 'Polygon' ? g.coordinates.map(r => ring(r) + 'Z').join('')
  : g.type === 'MultiPolygon' ? g.coordinates.map(p => p.map(r => ring(r) + 'Z').join('')).join('')
  : g.type === 'LineString' ? ring(g.coordinates)
  : g.type === 'MultiLineString' ? g.coordinates.map(ring).join('') : '';

const cty = G.cty.features.map(f => `<path d="${d(f.geometry)}" fill="${f.properties.st === 'DC' ? '#e2e7d0' : '#eef0e2'}" stroke="#c9cdb4" stroke-width="1"/>`).join('');
const riv = G.riv.features.map(f => `<path d="${d(f.geometry)}" fill="none" stroke="#c4d6d4" stroke-width="5"/>`).join('');
const rd = G.rd.features.map(f => `<path d="${d(f.geometry)}" fill="none" stroke="#d8c9a6" stroke-linecap="round" stroke-width="${f.properties.type === 'Beltway' ? 4 : 2.5}"/>`).join('');
const pts = [...M].sort((a, b) => a.yearRound - b.yearRound).map(m => {
  const [x, y] = P([m.lng, m.lat]);
  return m.yearRound ? `<circle cx="${x}" cy="${y}" r="9" fill="#8f4223" stroke="#fbfaf3" stroke-width="2.5"/>`
    : `<circle cx="${x}" cy="${y}" r="7.5" fill="#fbfaf3" stroke="#58644a" stroke-width="2.5"/>`;
}).join('');
const [dx, dy] = P([-77.0, 38.905]);
const states = new Set(M.map(m => m.state)).size;
const yr = M.filter(m => m.yearRound).length;
const host = JSON.parse(fs.readFileSync(path.join(root, 'data/site.json'))).url.replace(/^https?:\/\//, '');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Libre+Caslon+Text:ital,wght@0,700;1,400&family=Karla:wght@500;700&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;display:flex;font-family:Karla,sans-serif;overflow:hidden}
.l{width:600px;background:#8f4223;color:#f5f3e8;padding:56px 56px 50px;display:flex;flex-direction:column;justify-content:space-between;border-right:10px solid #d9a441}
.k{font:700 17px/1.3 Karla,sans-serif;letter-spacing:.14em;text-transform:uppercase}
.dbl{height:7px;border-top:3px solid #f5f3e8;border-bottom:1.5px solid #f5f3e8;margin:16px 0 26px}
h1{font:700 80px/1 "Libre Caslon Text",Georgia,serif;margin:0;letter-spacing:-.015em}
p{font:italic 400 27px/1.4 "Libre Caslon Text",Georgia,serif;margin:20px 0 0}
.u{font-size:22px;font-weight:700;letter-spacing:.04em}
.r{width:600px;background:#c4d6d4;position:relative}
.lbl{position:absolute;font:700 18px Karla,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#2e3a25;transform:translate(-50%,-50%)}
.key{position:absolute;right:18px;bottom:16px;background:rgba(251,250,243,.94);border:1px solid #d3d7c1;border-radius:6px;padding:10px 14px;font:500 18px Karla,sans-serif;color:#2e3a25;display:grid;gap:6px}
.key i{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px;vertical-align:-1px}
</style></head><body>
<div class="l"><div><div class="k">${M.length} markets · ${yr} year-round · DC, MD &amp; VA</div><div class="dbl"></div><h1>DMV farmers markets</h1><p>A field guide to market days, hours and seasons across DC, Maryland and Virginia.</p></div>
<div class="u">${host}</div></div>
<div class="r"><svg width="${W - 10}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${cty}${riv}${rd}${pts}</svg>
<div class="lbl" style="left:${+dx + 80}px;top:${+dy + 4}px">Washington</div>
<div class="key"><span><i style="background:#8f4223"></i>Year-round</span><span><i style="background:#fbfaf3;border:2.5px solid #58644a"></i>Seasonal</span></div></div>
</body></html>`;

const out = path.join(root, 'og.png');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* fall back to Chrome below */ }
if (chromium) (async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out });
  await b.close();
  console.log('wrote og.png', states, 'states,', M.length, 'markets');
})();
else {
  const os = require('os'), { execFileSync } = require('child_process');
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-')), page = path.join(tmp, 'og.html');
  fs.writeFileSync(page, html);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630',
    '--virtual-time-budget=8000', '--user-data-dir=' + path.join(tmp, 'profile'), '--screenshot=' + out, 'file://' + page], { stdio: 'ignore' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('wrote og.png with Chrome', states, 'states,', M.length, 'markets');
}
