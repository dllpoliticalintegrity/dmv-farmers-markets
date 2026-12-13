# DMV farmers markets

A map and calendar of 70 farmers markets in Washington DC, suburban Maryland and Northern Virginia.

Pick a day to see which markets are open and when. Filter by state, by name or town, by year-round markets or by SNAP. The page also charts every market's season across the year.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | Built homepage: the map and calendar app, plus a pre-rendered market directory and JSON-LD so crawlers that don't run JavaScript can read everything. |
| `markets/<slug>/index.html` | Built page for each market: hours table, address, directions, schedule source, nearby markets, LocalBusiness and BreadcrumbList JSON-LD. |
| `markets/<slug>/<slug>.ics` | Built calendar file behind the page's "Add to calendar" button: one weekly repeating event per session. Left out once a seasonal market's season has ended. |
| `sitemap.xml` | Built list of the homepage and every market page. |
| `src/index.html` | Homepage template. `build.js` fills `/*DATA*/`, `<!--JSONLD-->`, `<!--DIRECTORY-->` and the `{{N}}`, `{{YR}}`, `{{UPDATED}}` placeholders. |
| `data/markets.json` | Market data: name, location, sessions, season, SNAP, links, confidence. |
| `data/site.json` | Site URL, last-updated date (shown on the site and used in the sitemap) and season year. |
| `data/geo.json` | Fallback map shapes: county boundaries (US Census), highways and the Potomac (Natural Earth). Shown when OpenStreetMap tiles can't load, as inside a claude.ai artifact. |
| `data/produce.json` | Typical harvest months for Maryland and Virginia produce, shown as "In season" next to the calendar. `stored` months mean last harvest from storage. |
| `data/note.txt` | The data-source line shown in the footer. |
| `robots.txt`, `_headers`, `.assetsignore` | Crawl rules and sitemap pointer; `noindex` for `README.md` and `data/`, plus HSTS; files Cloudflare shouldn't serve (Workers static assets only). |
| `favicon.svg`, `apple-touch-icon.png` | Carrot icon. The SVG is also inlined in `src/index.html`; the PNG is the iPhone home-screen icon. |
| `build.js` | Builds `index.html`, the market pages and `sitemap.xml` from `src/` and `data/`. |

## Editing data

Each market has one or more `sessions`:

```json
{"day": "Sat", "start": "08:00", "end": "12:00", "from": "04-01", "to": "12-31"}
```

- `day` is `Sun` through `Sat`.
- Times use the 24-hour clock.
- `from` and `to` are month-day dates, inclusive. A season can run across New Year (`"11-01"` to `"03-31"`).
- A market with different winter hours gets a separate session for each set of hours.

Optional details, shown on the market page, the map popup and the list when set. Leave a field out when it isn't confirmed:

- `snapMatch`: `true`, or a short description such as `"Matches SNAP up to $20"`.
- `indoor`: `true` if the market has an indoor hall, or a short description.
- `parking`: a short description, such as `"Free in the county garage on Monroe St"`.
- `dogs`: `true` (welcome), `false` (not allowed) or a short description.

`confidence` is `high`, `medium` or `low`. The page shows a "check before you go" note on any market that isn't `high`.

After editing, set `updated` in `data/site.json` to today's date, then rebuild:

```sh
node build.js
```

There are no dependencies. The page loads Leaflet and Google Fonts from CDNs.

## Hosting

The site is live at https://dmvfarmersmarkets.com/ on Cloudflare, which serves the repo's files as they are committed. Always commit the rebuilt `index.html`, `markets/` and `sitemap.xml`.

`.github/workflows/pages.yml` also publishes a copy to GitHub Pages on every push to `main`. Its `<link rel="canonical">` points search engines to the main domain.

## Link preview

`og.png` is the 1200×630 image shown when the link is shared. The share tags in `src/index.html` point to it. Regenerate it after changing the market data:

```sh
node scripts/og-image.js
```

The script uses Playwright if it is installed, and otherwise Google Chrome in headless mode (set `CHROME` to point at another Chrome or Chromium).

This needs Playwright with Chromium. Social sites cache previews: to refresh one, use Facebook's Sharing Debugger or LinkedIn's Post Inspector.
