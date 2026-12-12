// Builds the site from data/ and src/:
//   index.html               homepage (app + pre-rendered directory, FAQ and JSON-LD)
//   markets/<slug>/index.html one static page per market
//   sitemap.xml
// Run: node build.js   (no dependencies)
const fs = require('fs'), path = require('path');
const p = f => path.join(__dirname, f);
const read = f => fs.readFileSync(p(f), 'utf8');
const SITE = JSON.parse(read('data/site.json'));      // { url, updated, seasonYear }
const markets = JSON.parse(read('data/markets.json'));
const geo = JSON.parse(read('data/geo.json'));
const note = fs.existsSync(p('data/note.txt')) ? read('data/note.txt').trim() : '';
const BASE = SITE.url.replace(/\/$/, '');

/* ---------- helpers ---------- */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const STATES = [['DC', 'Washington, DC'], ['MD', 'Maryland'], ['VA', 'Virginia']];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const t12 = t => { let [h, mi] = t.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + (mi ? ':' + String(mi).padStart(2, '0') : '') + ap; };
const span = s => t12(s.start) + '–' + t12(s.end);
const mdl = s => { const [a, b] = s.split('-').map(Number); return MONL[a - 1].slice(0, 3) + ' ' + b; };
const yearRoundSession = s => s.from === '01-01' && s.to === '12-31';
const season = s => yearRoundSession(s) ? 'Year-round' : mdl(s.from) + '–' + mdl(s.to);
const dayOrder = (a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.from.localeCompare(b.from);
const schedText = m => [...m.sessions].sort(dayOrder).map(s => s.day + ' ' + span(s) + (yearRoundSession(s) ? '' : ' (' + season(s) + ')')).join('; ');
const dayNames = m => [...new Set([...m.sessions].sort(dayOrder).map(s => DAYL[DAYS.indexOf(s.day)]))];
const listJoin = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const fmtDate = iso => { const [y, mo, d] = iso.split('-').map(Number); return MONL[mo - 1] + ' ' + d + ', ' + y; };
const json = x => JSON.stringify(x).replace(/</g, '\\u003c');
const ld = x => '<script type="application/ld+json">' + json(x) + '</script>';
const parseAddr = a => { const m = a.match(/^(.*),\s*([^,]+),\s*(DC|MD|VA)\s+(\d{5})$/); return m ? { '@type': 'PostalAddress', streetAddress: m[1], addressLocality: m[2], addressRegion: m[3], postalCode: m[4], addressCountry: 'US' } : a; };
const miles = (a, b) => { const R = 3958.8, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dg = r(b.lng - a.lng); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const trim = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, '') + '…';

markets.forEach(m => { m.slug = slugify(m.name); m.page = BASE + '/markets/' + m.slug + '/'; });
const N = markets.length, YR = markets.filter(m => m.yearRound);
const byName = (a, b) => a.name.localeCompare(b.name);

/* ---------- structured data ---------- */
const hoursSpec = m => m.sessions.map(s => Object.assign({ '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/' + DAYL[DAYS.indexOf(s.day)], opens: s.start, closes: s.end },
  yearRoundSession(s) ? {} : { validFrom: SITE.seasonYear + '-' + s.from, validThrough: SITE.seasonYear + '-' + s.to }));
const marketLD = m => Object.assign({
  '@type': 'LocalBusiness', '@id': m.page + '#market', name: m.name, description: 'Farmers market in ' + m.area + '. ' + schedText(m) + '.',
  url: m.page, address: parseAddr(m.address), geo: { '@type': 'GeoCoordinates', latitude: m.lat, longitude: m.lng },
  openingHoursSpecification: hoursSpec(m), image: BASE + '/og.png'
}, m.url ? { sameAs: [m.url] } : {}, m.snap ? { paymentAccepted: 'SNAP/EBT' } : {});

/* ---------- FAQ (answers computed from the data) ---------- */
const weekdayCount = DAYS.map(d => markets.filter(m => m.sessions.some(s => s.day === d)).length);
const busiest = weekdayCount.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]);
const seasonal = markets.filter(m => !m.yearRound);
const monthMode = arr => { const c = {}; arr.forEach(x => c[x] = (c[x] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => MONL[e[0] - 1]).sort((a, b) => MONL.indexOf(a) - MONL.indexOf(b)); };
const opens = monthMode(seasonal.map(m => Math.min(...m.sessions.map(s => +s.from.slice(0, 2)))));
const closes = monthMode(seasonal.map(m => Math.max(...m.sessions.map(s => +s.to.slice(0, 2)))));
const snap = markets.filter(m => m.snap === true).sort(byName);
const weekday = markets.filter(m => m.sessions.some(s => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(s.day))).sort(byName);
const link = m => '<a href="' + esc(m.page) + '">' + esc(m.name) + '</a>';
const FAQ = [
  ['Which farmers markets in the DC area are open year-round?',
    YR.length + ' of the ' + N + ' markets in DC, Maryland and Northern Virginia run all year.',
    STATES.map(([st, label]) => { const g = YR.filter(m => m.state === st).sort(byName); return g.length ? label + ': ' + listJoin(g.map(m => m.name)) + '.' : ''; }).join(' '),
    STATES.map(([st, label]) => { const g = YR.filter(m => m.state === st).sort(byName); return g.length ? '<p><b>' + esc(label) + ':</b> ' + g.map(link).join(', ') + '.</p>' : ''; }).join('')],
  ['What day has the most farmers markets in the DMV?',
    DAYL[busiest[0][1]] + ' has the most: ' + busiest[0][0] + ' of the ' + N + ' markets meet on ' + DAYL[busiest[0][1]] + 's at some point in the year, followed by ' + DAYL[busiest[1][1]] + ' with ' + busiest[1][0] + '.',
    'Weekdays have far fewer markets: ' + listJoin(busiest.slice(2).sort((a, b) => a[1] - b[1]).map(([n, i]) => DAYL[i] + ' ' + n)) + '.', ''],
  ['When is farmers market season in DC, Maryland and Virginia?',
    'Most seasonal markets open in ' + listJoin(opens) + ' and close in ' + listJoin(closes) + '.',
    YR.length + ' markets stay open all winter, and ' + YR.filter(m => m.sessions.some(s => s.from === '01-01' && s.to !== '12-31')).length + ' of them keep shorter or different hours from January to March.', ''],
  ['Which DMV farmers markets accept SNAP?',
    snap.length + ' markets in this directory confirm they accept SNAP/EBT.',
    'They are ' + listJoin(snap.map(m => m.name)) + '. Others may also accept SNAP, so check with the market.',
    '<p>' + snap.map(link).join(', ') + '. Others may also accept SNAP, so check with the market.</p>'],
  ['Are there farmers markets open on weekdays?',
    'Yes. ' + weekday.length + ' markets meet on a weekday, in the morning or in the afternoon and evening depending on the market.',
    listJoin(weekday.map(m => m.name + ' (' + dayNames(m).filter(d => !['Saturday', 'Sunday'].includes(d)).join(', ') + ')')) + '.',
    '<p>' + weekday.map(m => link(m) + ' (' + esc(dayNames(m).filter(d => !['Saturday', 'Sunday'].includes(d)).join(', ')) + ')').join(', ') + '.</p>'],
  ['How up to date are these market hours?',
    'Schedules are for the ' + SITE.seasonYear + ' season and were last updated ' + fmtDate(SITE.updated) + '.',
    'They come from each market\'s or operator\'s website, county listings and the DC Health farmers market guide, and every market page links to its source. Holiday closures and weather cancellations aren\'t included, so check the market\'s own site before you go.', ''],
];
const faqHTML = FAQ.map(([q, a, more, moreHTML]) => '<div class="qa"><h3>' + esc(q) + '</h3><p>' + esc(a) + '</p>' + (moreHTML || (more ? '<p>' + esc(more) + '</p>' : '')) + '</div>').join('');
const faqLD = { '@type': 'FAQPage', '@id': BASE + '/#faq', mainEntity: FAQ.map(([q, a, more]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: (a + ' ' + more).trim() } })) };

/* ---------- homepage directory ---------- */
const dirHTML = STATES.map(([st, label]) => {
  const g = markets.filter(m => m.state === st).sort(byName);
  return '<h3>' + esc(label) + ' <span>' + g.length + ' markets</span></h3><ul class="dir">' + g.map(m =>
    '<li><a href="' + esc(m.page) + '">' + esc(m.name) + '</a><span>' + esc(m.area) + '</span><span>' + esc(schedText(m)) + '</span>' +
    (m.yearRound || m.snap ? '<span class="tg">' + [m.yearRound ? 'Year-round' : '', m.snap ? 'SNAP' : ''].filter(Boolean).join(' · ') + '</span>' : '') + '</li>').join('') + '</ul>';
}).join('');

const websiteLD = { '@type': 'WebSite', '@id': BASE + '/#website', url: BASE + '/', name: 'DMV farmers markets', inLanguage: 'en-US',
  description: 'Map and calendar of ' + N + ' farmers markets in Washington DC, suburban Maryland and Northern Virginia.' };
const listLD = { '@type': 'ItemList', '@id': BASE + '/#markets', name: 'Farmers markets in DC, Maryland and Northern Virginia', numberOfItems: N,
  itemListElement: [...markets].sort(byName).map((m, i) => ({ '@type': 'ListItem', position: i + 1, url: m.page, name: m.name })) };
const homeLD = ld({ '@context': 'https://schema.org', '@graph': [websiteLD, Object.assign({ '@type': 'WebPage', '@id': BASE + '/#page', url: BASE + '/', name: 'DMV farmers markets map & calendar', isPartOf: { '@id': BASE + '/#website' }, dateModified: SITE.updated }), listLD, faqLD] });

const fill = s => s.replace(/\{\{N\}\}/g, N).replace(/\{\{YR\}\}/g, YR.length).replace(/\{\{UPDATED\}\}/g, fmtDate(SITE.updated)).replace(/\{\{UPDATED_ISO\}\}/g, SITE.updated).replace(/\{\{YEAR\}\}/g, SITE.seasonYear);
const data = 'window.MARKETS=' + json(markets) + ';window.GEO=' + json(geo) + ';window.DATA_NOTE=' + json(note) + ';';
const home = fill(read('src/index.html'))
  .replace('<!--JSONLD-->', () => homeLD).replace('<!--DIRECTORY-->', () => dirHTML).replace('<!--FAQ-->', () => faqHTML).replace('/*DATA*/', () => data);
fs.writeFileSync(p('index.html'), home);

/* ---------- market pages ---------- */
const pageCSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#0f1712);--ink:light-dark(#16231a,#e8efe5);--mut:light-dark(#566659,#9fb0a2);--band:light-dark(#1d4a2c,#12301c);--bink:#f4f8f1;--acc:light-dark(#c8361f,#ff6b4f);--onacc:light-dark(#fff,#16231a);--fo:light-dark(#16231a,#f2b13a);--sq:light-dark(#f2b13a,#e9a92f);--soft:light-dark(#f0f5ec,#17231a);--line:light-dark(#d6dfd2,#2a3b2e);--line2:light-dark(#b3c2ad,#3d5443)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 "Public Sans",system-ui,sans-serif;overflow-x:clip}
h1,h2{font-family:"Zilla Slab",Georgia,serif;line-height:1.1;margin:0}a{color:inherit}:focus-visible{outline:3px solid var(--fo);outline-offset:2px}header,footer{--fo:#f2b13a}a{text-underline-offset:3px}h1,h2{text-wrap:balance}
.band{padding:clamp(24px,4vw,48px) max(5vw,16px)}.wrap{max-width:860px;margin:0 auto}
header{background:var(--band);color:var(--bink)}header nav{font-size:15px;font-weight:600;margin-bottom:18px}header nav a{text-decoration:none;opacity:.9}header nav a:hover{text-decoration:underline}
h1{font-size:clamp(32px,5vw,48px)}.area{margin:8px 0 0;font-size:18px;opacity:.92}
#now{margin-top:18px;display:inline-block;background:var(--sq);color:#16231a;font-weight:700;border-radius:999px;padding:6px 16px}#now:empty{display:none}
h2{font-size:28px;margin:32px 0 12px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)}th{font-size:14px;color:var(--mut)}td{font-variant-numeric:tabular-nums}
.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px}.btn{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid var(--line2);font-weight:600;text-decoration:none}.btn:hover{background:var(--soft)}.btn.p{background:var(--acc);border-color:var(--acc);color:var(--onacc)}.btn.p:hover{background:color-mix(in srgb,var(--acc) 88%,#000)}
dl{display:grid;grid-template-columns:minmax(0,10em) minmax(0,1fr);gap:8px 16px;margin:0}dt{color:var(--mut)}dd{margin:0}
.note{background:var(--soft);border-radius:12px;padding:12px 16px;margin-top:16px}
ul.near{list-style:none;padding:0;margin:0}ul.near li{padding:10px 0;border-bottom:1px solid var(--line)}ul.near span{display:block;font-size:14px;color:var(--mut)}
footer{background:var(--band);color:var(--bink);font-size:15px;margin-top:40px}footer p{margin:0 0 8px;opacity:.92}
@media(max-width:600px){dl{grid-template-columns:minmax(0,1fr)}dt{margin-top:8px}}`;
const statusJS = m => `<script>{const S=${json(m.sessions)},D=${json(DAYS)},DL=${json(DAYL)},ML=${json(MONL)};
const md=d=>(d.getMonth()+1)*100+d.getDate(),pm=s=>{const[a,b]=s.split('-').map(Number);return a*100+b};
const inS=(s,d)=>{const x=md(d),a=pm(s.from),b=pm(s.to);return a<=b?x>=a&&x<=b:x>=a||x<=b};
const t12=t=>{let[h,mi]=t.split(':').map(Number);const ap=h>=12?'pm':'am';h=h%12||12;return h+(mi?':'+String(mi).padStart(2,'0'):'')+ap};
const on=d=>S.filter(s=>s.day===D[d.getDay()]&&inS(s,d));const t=new Date();t.setHours(0,0,0,0);let msg='';
const o=on(t);if(o.length)msg='Open today, '+o.map(s=>t12(s.start)+'–'+t12(s.end)).join(', ');
else for(let i=1;i<370;i++){const d=new Date(t);d.setDate(d.getDate()+i);const x=on(d);if(x.length){msg='Next market: '+(i===1?'tomorrow':DL[d.getDay()]+', '+ML[d.getMonth()]+' '+d.getDate())+', '+t12(x[0].start)+'–'+t12(x[0].end);break}}
document.getElementById('now').textContent=msg}</script>`;
const fontLinks = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@700&family=Public+Sans:wght@400;600;700&display=swap" rel="stylesheet">';

fs.rmSync(p('markets'), { recursive: true, force: true });
for (const m of markets) {
  const near = markets.filter(x => x !== m).map(x => [miles(m, x), x]).sort((a, b) => a[0] - b[0]).slice(0, 5);
  const title = m.name + ': hours and season | DMV farmers markets';
  const desc = trim(m.name + ' in ' + m.area + ': ' + schedText(m) + '. ' + (m.yearRound ? 'Open year-round.' : 'Seasonal market.') + ' Address, hours and nearby markets.', 160);
  const rows = [...m.sessions].sort(dayOrder).map(s => '<tr><td>' + DAYL[DAYS.indexOf(s.day)] + '</td><td>' + esc(span(s)) + '</td><td>' + esc(season(s)) + '</td></tr>').join('');
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'DMV farmers markets', item: BASE + '/' }, { '@type': 'ListItem', position: 2, name: m.name, item: m.page }] };
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(m.page)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="DMV farmers markets">
<meta property="og:url" content="${esc(m.page)}">
<meta property="og:title" content="${esc(m.name)}: hours and season">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${BASE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#1d4a2c">
${fontLinks}
<style>${pageCSS}</style>
${ld({ '@context': 'https://schema.org', '@graph': [Object.assign(marketLD(m), { isPartOf: { '@id': BASE + '/#website' } }), crumbs] })}
</head>
<body>
<header class="band"><div class="wrap">
<nav aria-label="Breadcrumb"><a href="/">DMV farmers markets</a> › ${esc(m.state === 'DC' ? 'Washington, DC' : m.state === 'MD' ? 'Maryland' : 'Virginia')}</nav>
<h1>${esc(m.name)}</h1>
<p class="area">${esc(m.area)}${m.yearRound ? ' · Open year-round' : ''}</p>
<div id="now" aria-live="polite"></div>
</div></header>
<main class="band" style="padding-bottom:0"><div class="wrap">
<h2>When it's open</h2>
<p>${esc(m.name)} meets on ${esc(listJoin(dayNames(m)))}${m.yearRound ? ' all year' : ''}.</p>
<table><thead><tr><th>Day</th><th>Hours</th><th>Season</th></tr></thead><tbody>${rows}</tbody></table>
${m.note ? '<p class="note">' + esc(m.note) + '</p>' : ''}
${m.confidence !== 'high' ? '<p class="note">Hours or season dates are only partly confirmed. Check the market\'s own site before you go.</p>' : ''}
<h2>Where it is</h2>
<p>${esc(m.address)}</p>
<div class="row"><a class="btn p" href="https://www.google.com/maps/dir/?api=1&amp;destination=${m.lat},${m.lng}" rel="noopener">Directions</a><a class="btn" href="/#m-${esc(m.slug)}">See it on the map</a>${m.url ? '<a class="btn" href="' + esc(m.url) + '" rel="noopener">Market website</a>' : ''}</div>
<h2>Details</h2>
<dl>
<dt>Accepts SNAP</dt><dd>${m.snap === true ? 'Yes' : m.snap === false ? 'Not confirmed' : 'Unknown. Ask the market.'}</dd>
${m.operator ? '<dt>Run by</dt><dd>' + esc(m.operator) + '</dd>' : ''}
<dt>County</dt><dd>${esc(m.county)}</dd>
${m.source ? '<dt>Schedule source</dt><dd><a href="' + esc(m.source) + '" rel="noopener">' + esc(m.source.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')) + '</a></dd>' : ''}
<dt>Last updated</dt><dd><time datetime="${SITE.updated}">${fmtDate(SITE.updated)}</time></dd>
</dl>
<h2>Nearby farmers markets</h2>
<ul class="near">${near.map(([d, x]) => '<li><a href="' + esc(x.page) + '">' + esc(x.name) + '</a> · ' + d.toFixed(1) + ' mi<span>' + esc(x.area + ' · ' + schedText(x)) + '</span></li>').join('')}</ul>
<p style="margin-top:24px"><a class="btn" href="/">All ${N} DMV farmers markets</a></p>
</div></main>
<footer class="band"><div class="wrap"><p>DMV farmers markets is an independent map and calendar of ${N} farmers markets in Washington DC, suburban Maryland and Northern Virginia.</p><p>Schedules for the ${SITE.seasonYear} season, last updated ${fmtDate(SITE.updated)}. Holiday closures and weather cancellations aren't shown.</p></div></footer>
${statusJS(m)}
</body>
</html>
`;
  fs.mkdirSync(p('markets/' + m.slug), { recursive: true });
  fs.writeFileSync(p('markets/' + m.slug + '/index.html'), html);
}

/* ---------- sitemap ---------- */
const urls = [BASE + '/', ...[...markets].sort(byName).map(m => m.page)];
fs.writeFileSync(p('sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => '  <url><loc>' + esc(u) + '</loc><lastmod>' + SITE.updated + '</lastmod></url>').join('\n') + '\n</urlset>\n');

console.log('index.html', home.length, 'bytes;', N, 'market pages; sitemap', urls.length, 'URLs');
