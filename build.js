// Builds the site from data/ and src/:
//   index.html               homepage (app + pre-rendered directory and JSON-LD)
//   markets/<slug>/index.html one static page per market
//   sitemap.xml
// Run: node build.js   (no dependencies)
const fs = require('fs'), path = require('path');
const p = f => path.join(__dirname, f);
const read = f => fs.readFileSync(p(f), 'utf8');
const SITE = JSON.parse(read('data/site.json'));      // { url, updated, seasonYear }
const markets = JSON.parse(read('data/markets.json'));
const geo = JSON.parse(read('data/geo.json'));
const produce = JSON.parse(read('data/produce.json'));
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
const pmdNum = s => { const [a, b] = s.split('-').map(Number); return a * 100 + b; };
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

/* ---------- homepage directory ---------- */
const dirHTML = STATES.map(([st, label]) => {
  const g = markets.filter(m => m.state === st).sort(byName);
  return '<h3>' + esc(label) + ' <span>' + g.length + ' markets</span></h3><ul class="dir">' + g.map(m =>
    '<li><a href="' + esc(m.page) + '">' + esc(m.name) + '</a><span>' + esc(m.area) + '</span><span>' + esc(schedText(m)) + '</span>' +
    (m.yearRound || m.snap || m.indoor ? '<span class="tg">' + [m.yearRound ? 'Year-round' : '', m.snap ? (m.snapMatch ? 'SNAP + match' : 'SNAP') : '', m.indoor ? 'Indoor' : ''].filter(Boolean).join(' · ') + '</span>' : '') + '</li>').join('') + '</ul>';
}).join('');

const websiteLD = { '@type': 'WebSite', '@id': BASE + '/#website', url: BASE + '/', name: 'DMV farmers markets', inLanguage: 'en-US',
  description: 'Map and calendar of ' + N + ' farmers markets in Washington DC, suburban Maryland and Northern Virginia.' };
const listLD = { '@type': 'ItemList', '@id': BASE + '/#markets', name: 'Farmers markets in DC, Maryland and Northern Virginia', numberOfItems: N,
  itemListElement: [...markets].sort(byName).map((m, i) => ({ '@type': 'ListItem', position: i + 1, url: m.page, name: m.name })) };
const homeLD = ld({ '@context': 'https://schema.org', '@graph': [websiteLD, Object.assign({ '@type': 'WebPage', '@id': BASE + '/#page', url: BASE + '/', name: 'DMV farmers markets map & calendar', isPartOf: { '@id': BASE + '/#website' }, dateModified: SITE.updated }), listLD] });

const fill = s => s.replace(/\{\{N\}\}/g, N).replace(/\{\{YR\}\}/g, YR.length).replace(/\{\{UPDATED\}\}/g, fmtDate(SITE.updated)).replace(/\{\{UPDATED_ISO\}\}/g, SITE.updated).replace(/\{\{YEAR\}\}/g, SITE.seasonYear);
const data = 'window.MARKETS=' + json(markets) + ';window.GEO=' + json(geo) + ';window.PRODUCE=' + json(produce) + ';window.DATA_NOTE=' + json(note) + ';';
const home = fill(read('src/index.html'))
  .replace('<!--JSONLD-->', () => homeLD).replace('<!--DIRECTORY-->', () => dirHTML).replace('/*DATA*/', () => data);
fs.writeFileSync(p('index.html'), home);

/* ---------- calendar files (.ics) ---------- */
// One weekly repeating event per session, for the season year. Seasons that wrap past New Year run into the next year.
// Sessions whose season ended before the last-updated date are left out, so nobody adds past dates.
const ICSDAY = { Sun: 'SU', Mon: 'MO', Tue: 'TU', Wed: 'WE', Thu: 'TH', Fri: 'FR', Sat: 'SA' };
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = line => { const out = []; let s = line; while (Buffer.byteLength(s) > 74) { let n = 74; while (Buffer.byteLength(s.slice(0, n)) > 74) n--; out.push(s.slice(0, n)); s = ' ' + s.slice(n); } out.push(s); return out.join('\r\n'); };
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const VTZ = ['BEGIN:VTIMEZONE', 'TZID:America/New_York', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'TZNAME:EDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'TZNAME:EST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD', 'END:VTIMEZONE'];
function icsEvents(m) {
  const Y = SITE.seasonYear, built = new Date(SITE.updated + 'T00:00:00Z'), stamp = SITE.updated.replace(/-/g, '') + 'T000000Z';
  const ev = [];
  const lastDay = (mo, y) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const firstOnOrAfter = (d, day, ok = () => true) => { const x = new Date(d); for (let k = 0; k < 800; k++) { if (x.getUTCDay() === DAYS.indexOf(day) && ok(x)) return x; x.setUTCDate(x.getUTCDate() + 1); } return null; };
  [...m.sessions].sort(dayOrder).forEach((s, i) => {
    const [fm, fd] = s.from.split('-').map(Number), [tm, td] = s.to.split('-').map(Number);
    const wraps = pmdNum(s.from) > pmdNum(s.to);
    let first, rule;
    if (m.yearRound && fd === 1 && td === lastDay(tm, 2027)) {
      // whole months that repeat every year: e.g. Jan-Mar winter hours, Apr-Dec summer hours
      const months = []; for (let k = fm; ; k = k % 12 + 1) { months.push(k); if (k === tm) break; }
      first = firstOnOrAfter(built, s.day, x => months.includes(x.getUTCMonth() + 1));
      rule = 'RRULE:FREQ=WEEKLY;BYDAY=' + ICSDAY[s.day] + (months.length < 12 ? ';BYMONTH=' + months.join(',') : '');
    } else {
      let y = Y, to = new Date(Date.UTC(wraps ? y + 1 : y, tm - 1, td));
      if (to < built && m.yearRound) { y++; to = new Date(Date.UTC(wraps ? y + 1 : y, tm - 1, td)); }  // year-round markets repeat
      if (to < built) return;                                                                      // seasonal market already over
      const from = new Date(Date.UTC(y, fm - 1, fd));
      first = firstOnOrAfter(from > built ? from : built, s.day);
      if (!first || first > to) return;
      rule = 'RRULE:FREQ=WEEKLY;BYDAY=' + ICSDAY[s.day] + ';UNTIL=' + ymd(new Date(to.getTime() + 864e5)) + 'T045959Z';
    }
    if (!first) return;
    const t = x => x.replace(':', '') + '00';
    ev.push(['BEGIN:VEVENT', 'UID:' + m.slug + '-' + i + '@' + BASE.replace(/^https?:\/\//, ''), 'DTSTAMP:' + stamp,
      'DTSTART;TZID=America/New_York:' + ymd(first) + 'T' + t(s.start), 'DTEND;TZID=America/New_York:' + ymd(first) + 'T' + t(s.end), rule,
      'SUMMARY:' + icsEsc(m.name), 'LOCATION:' + icsEsc(m.address), 'GEO:' + m.lat + ';' + m.lng, 'URL:' + m.page,
      'DESCRIPTION:' + icsEsc(DAYL[DAYS.indexOf(s.day)] + 's ' + span(s) + ' (' + (yearRoundSession(s) ? 'year-round' : season(s)) + '). Holiday closures and weather cancellations aren\'t included' + (m.url ? '; check ' + m.url + ' before you go' : '') + '. ' + m.page),
      'END:VEVENT'].map(fold).join('\r\n'));
  });
  if (!ev.length) return null;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DMV farmers markets//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', fold('X-WR-CALNAME:' + icsEsc(m.name)), 'X-WR-TIMEZONE:America/New_York', ...VTZ, ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

/* ---------- market pages ---------- */
const pageCSS = `:root{color-scheme:light dark;--bg:light-dark(#fbfaf3,#151a12);--ink:light-dark(#2e3a25,#e9ebdd);--mut:light-dark(#58644a,#a9b39a);--band:light-dark(#33402a,#212a1a);--bink:#f5f3e8;--acc:light-dark(#9e4a28,#e3906a);--onacc:light-dark(#fff,#151a12);--hdr:light-dark(#8f4223,#5e2b16);--dat:light-dark(#5f7a4a,#8fa87a);--fo:light-dark(#2e3a25,#d9a441);--sq:#d9a441;--soft:light-dark(#eef0e2,#1d2318);--line:light-dark(#d3d7c1,#323b2a);--line2:light-dark(#8a9476,#5d6b51)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 "Karla",system-ui,sans-serif;overflow-x:clip}
h1,h2{font-family:"Libre Caslon Text",Georgia,serif;line-height:1.1;margin:0}a{color:inherit}:focus-visible{outline:3px solid var(--fo);outline-offset:2px}a{text-underline-offset:3px}h1,h2{text-wrap:balance}
.band{padding:clamp(24px,4vw,48px) max(5vw,16px)}.wrap{max-width:860px;margin:0 auto}
header{--fo:#f5f3e8;background:var(--hdr);color:var(--bink);border-bottom:6px solid var(--sq)}header nav{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600;margin-bottom:14px;padding-bottom:16px;border-bottom:1px solid currentColor;box-shadow:0 3px 0 -2px var(--hdr),0 4px 0 -2px currentColor;color:var(--bink);letter-spacing:.1em;text-transform:uppercase;font-size:12.5px}header nav a{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--bink)}header nav a:hover{text-decoration:underline}
h1{font-size:clamp(36px,5.6vw,60px);line-height:1}.area{margin:8px 0 0;font:italic 400 18px/1.5 "Libre Caslon Text",Georgia,serif;color:var(--bink)}
#now{margin-top:18px;display:inline-block;background:var(--sq);color:#2e3a25;font-weight:700;border-radius:4px;padding:6px 14px}#now:empty{display:none}
h2{font-size:28px;margin:40px 0 14px;padding-bottom:10px;border-bottom:1px solid var(--line)}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)}th{font-size:14px;color:var(--mut)}td{font-variant-numeric:tabular-nums}
.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px}.btn{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:6px;border:1px solid var(--line2);font-weight:600;text-decoration:none}.btn:hover{background:var(--soft)}.btn.p{background:var(--acc);border-color:var(--acc);color:var(--onacc)}.btn.p:hover{background:color-mix(in srgb,var(--acc) 88%,#000)}
dl{display:grid;grid-template-columns:minmax(0,10em) minmax(0,1fr);gap:8px 16px;margin:0}dt{color:var(--mut)}dd{margin:0}
.btn svg{width:18px;height:18px;margin-right:8px}.hint{font-size:14px;color:var(--mut);margin:8px 0 0}
.note{background:var(--soft);border-radius:6px;padding:12px 16px;margin-top:16px}
ul.near{list-style:none;padding:0;margin:0}ul.near li{padding:10px 0;border-bottom:1px solid var(--line)}ul.near span{display:block;font-size:14px;color:var(--mut)}
footer{background:var(--soft);color:var(--mut);font-size:15px;margin-top:40px;border-top:1px solid var(--line)}footer p{margin:0 0 8px;opacity:.92}
@media(max-width:600px){dl{grid-template-columns:minmax(0,1fr)}dt{margin-top:8px}}`;
const statusJS = m => `<script>{const S=${json(m.sessions)},D=${json(DAYS)},DL=${json(DAYL)},ML=${json(MONL)};
const md=d=>(d.getMonth()+1)*100+d.getDate(),pm=s=>{const[a,b]=s.split('-').map(Number);return a*100+b};
const inS=(s,d)=>{const x=md(d),a=pm(s.from),b=pm(s.to);return a<=b?x>=a&&x<=b:x>=a||x<=b};
const t12=t=>{let[h,mi]=t.split(':').map(Number);const ap=h>=12?'pm':'am';h=h%12||12;return h+(mi?':'+String(mi).padStart(2,'0'):'')+ap};
const on=d=>S.filter(s=>s.day===D[d.getDay()]&&inS(s,d));const t=new Date();t.setHours(0,0,0,0);let msg='';
const n=new Date(),nm=n.getHours()*60+n.getMinutes(),mm=x=>{const[h,y]=x.split(':').map(Number);return h*60+y};
const o=on(t).filter(s=>mm(s.end)>nm).sort((a,b)=>a.start.localeCompare(b.start));
if(o.length){const s=o[0];msg=mm(s.start)<=nm?'Open now · until '+t12(s.end):'Open today, '+t12(s.start)+'–'+t12(s.end)}
else for(let i=1;i<370;i++){const d=new Date(t);d.setDate(d.getDate()+i);const x=on(d);if(x.length){msg='Next market: '+(i===1?'tomorrow':DL[d.getDay()]+', '+ML[d.getMonth()]+' '+d.getDate())+', '+t12(x[0].start)+'–'+t12(x[0].end);break}}
document.getElementById('now').textContent=msg}</script>`;
const fontLinks = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Karla:wght@400;600;700&display=swap" rel="stylesheet">';

fs.rmSync(p('markets'), { recursive: true, force: true });
for (const m of markets) {
  const near = markets.filter(x => x !== m).map(x => [miles(m, x), x]).sort((a, b) => a[0] - b[0]).slice(0, 5);
  const title = m.name + ': hours and season | DMV farmers markets';
  const desc = trim(m.name + ' in ' + m.area + ': ' + schedText(m) + '. ' + (m.yearRound ? 'Open year-round.' : 'Seasonal market.') + ' Address, hours and nearby markets.', 160);
  const rows = [...m.sessions].sort(dayOrder).map(s => '<tr><td>' + DAYL[DAYS.indexOf(s.day)] + '</td><td>' + esc(span(s)) + '</td><td>' + esc(season(s)) + '</td></tr>').join('');
  const ics = icsEvents(m);
  const calBtn = ics ? '<a class="btn" href="' + m.slug + '.ics" download><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>Add to calendar</a>' : '';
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
<meta name="theme-color" content="#33402a">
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
${calBtn ? '<div class="row">' + calBtn + '</div><p class="hint">Adds the weekly market days' + (m.yearRound ? '' : ' for the ' + SITE.seasonYear + ' season') + ' to Apple Calendar, Google Calendar or Outlook.</p>' : '<p class="hint">The ' + SITE.seasonYear + ' season has ended. Next season\'s dates will be added once the market confirms them.</p>'}
<h2>Where it is</h2>
<p>${esc(m.address)}</p>
<div class="row"><a class="btn p" href="https://www.google.com/maps/dir/?api=1&amp;destination=${m.lat},${m.lng}" rel="noopener">Directions</a><a class="btn" href="/#m-${esc(m.slug)}">See it on the map</a>${m.url ? '<a class="btn" href="' + esc(m.url) + '" rel="noopener">Market website</a>' : ''}</div>
<h2>Details</h2>
<dl>
<dt>Accepts SNAP</dt><dd>${m.snap === true ? 'Yes' : m.snap === false ? 'Not confirmed' : 'Unknown. Ask the market.'}</dd>
${m.snapMatch ? '<dt>SNAP matching</dt><dd>' + (m.snapMatch === true ? 'Yes' : esc(m.snapMatch)) + '</dd>' : ''}
${m.indoor ? '<dt>Indoors</dt><dd>' + (m.indoor === true ? 'Yes, there\'s an indoor market hall' : esc(m.indoor)) + '</dd>' : ''}
${m.parking ? '<dt>Parking</dt><dd>' + esc(m.parking) + '</dd>' : ''}
${m.dogs != null ? '<dt>Dogs</dt><dd>' + (m.dogs === true ? 'Welcome' : m.dogs === false ? 'Not allowed' : esc(m.dogs)) + '</dd>' : ''}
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
  if (ics) fs.writeFileSync(p('markets/' + m.slug + '/' + m.slug + '.ics'), ics);
}

/* ---------- sitemap ---------- */
const urls = [BASE + '/', ...[...markets].sort(byName).map(m => m.page)];
fs.writeFileSync(p('sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => '  <url><loc>' + esc(u) + '</loc><lastmod>' + SITE.updated + '</lastmod></url>').join('\n') + '\n</urlset>\n');

console.log('index.html', home.length, 'bytes;', N, 'market pages; sitemap', urls.length, 'URLs');
