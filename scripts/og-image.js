// Renders og.png (1200x630), the link-preview image, from data/markets.json and data/geo.json.
// Run: node scripts/og-image.js   (needs Playwright with Chromium installed)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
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

const cty = G.cty.features.map(f => `<path d="${d(f.geometry)}" fill="${f.properties.st === 'DC' ? '#dfe8d2' : '#eaf0e1'}" stroke="#b7c5ae" stroke-width="1"/>`).join('');
const riv = G.riv.features.map(f => `<path d="${d(f.geometry)}" fill="none" stroke="#b9d6e2" stroke-width="5"/>`).join('');
const rd = G.rd.features.map(f => `<path d="${d(f.geometry)}" fill="none" stroke="#cdb592" stroke-linecap="round" stroke-width="${f.properties.type === 'Beltway' ? 4 : 2.5}"/>`).join('');
const pts = [...M].sort((a, b) => a.yearRound - b.yearRound).map(m => {
  const [x, y] = P([m.lng, m.lat]);
  return m.yearRound ? `<circle cx="${x}" cy="${y}" r="9" fill="#d93d25" stroke="#fff" stroke-width="2.5"/>`
    : `<circle cx="${x}" cy="${y}" r="7.5" fill="#fff" stroke="#566659" stroke-width="2.5"/>`;
}).join('');
const [dx, dy] = P([-77.0, 38.905]);
const states = new Set(M.map(m => m.state)).size;
const yr = M.filter(m => m.yearRound).length;

const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@700&family=Public+Sans:wght@400;600&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;display:flex;font-family:"Public Sans",sans-serif;overflow:hidden}
.l{width:600px;background:#1d4a2c;color:#f4f8f1;padding:64px 56px;display:flex;flex-direction:column;justify-content:space-between}
h1{font:700 76px/1 "Zilla Slab",Georgia,serif;margin:0}
p{font-size:28px;line-height:1.35;margin:22px 0 0;opacity:.92}
.st{display:flex;gap:40px}.st b{display:block;font:700 56px/1 "Zilla Slab",serif;color:#f2b13a}.st span{font-size:20px;opacity:.9}
.u{font-size:24px;font-weight:600;color:#f2b13a}
.r{width:600px;background:#b9d6e2;position:relative}
.lbl{position:absolute;font:600 20px "Public Sans",sans-serif;color:#3d4d40;transform:translate(-50%,-50%)}
.key{position:absolute;right:18px;bottom:16px;background:rgba(255,255,255,.92);border-radius:10px;padding:10px 14px;font-size:18px;color:#16231a;display:grid;gap:6px}
.key i{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px;vertical-align:-1px}
</style></head><body>
<div class="l"><div><h1>DMV farmers markets</h1><p>When and where to buy from local farms in DC, Maryland and Northern Virginia.</p></div>
<div><div class="st"><div><b>${M.length}</b><span>markets</span></div><div><b>${yr}</b><span>year-round</span></div></div><div class="u" style="margin-top:28px">dmvfarmersmarkets.com</div></div></div>
<div class="r"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${cty}${riv}${rd}${pts}</svg>
<div class="lbl" style="left:${+dx + 58}px;top:${+dy + 4}px">Washington</div>
<div class="key"><span><i style="background:#d93d25"></i>Year-round</span><span><i style="background:#fff;border:2.5px solid #566659"></i>Seasonal</span></div></div>
</body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(root, 'og.png') });
  await b.close();
  console.log('wrote og.png', states, 'states,', M.length, 'markets');
})();
