# DMV farmers markets

A map and calendar of 70 farmers markets in Washington DC, suburban Maryland and Northern Virginia.

Pick a day to see which markets are open and when. Filter by state, by name or town, by year-round markets or by SNAP. The page also charts every market's season across the year.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The built site: one self-contained page you can host anywhere, such as GitHub Pages. |
| `src/index.html` | Page template. The `/*DATA*/` marker is where the data goes. |
| `data/markets.json` | Market data: name, location, sessions, season, SNAP, links, confidence. |
| `data/geo.json` | Fallback map shapes: county boundaries (US Census), highways and the Potomac (Natural Earth). Shown when OpenStreetMap tiles can't load, as inside a claude.ai artifact. |
| `data/note.txt` | The data-source line shown in the footer. |
| `favicon.svg`, `apple-touch-icon.png` | Carrot icon. The SVG is also inlined in `src/index.html`; the PNG is the iPhone home-screen icon. |
| `build.js` | Puts the data into the template and writes `index.html`. |

## Editing data

Each market has one or more `sessions`:

```json
{"day": "Sat", "start": "08:00", "end": "12:00", "from": "04-01", "to": "12-31"}
```

- `day` is `Sun` through `Sat`.
- Times use the 24-hour clock.
- `from` and `to` are month-day dates, inclusive. A season can run across New Year (`"11-01"` to `"03-31"`).
- A market with different winter hours gets a separate session for each set of hours.

`confidence` is `high`, `medium` or `low`. The page shows a "check before you go" note on any market that isn't `high`.

Rebuild after editing:

```sh
node build.js
```

There are no dependencies. The page loads Leaflet and Google Fonts from CDNs.

## Hosting

The site is live at https://dmvfarmersmarkets.com/ on Cloudflare, which serves the repo's files as they are committed. Always commit the rebuilt `index.html`.

`.github/workflows/pages.yml` also publishes a copy to GitHub Pages on every push to `main`. Its `<link rel="canonical">` points search engines to the main domain.

## Link preview

`og.png` is the 1200×630 image shown when the link is shared. The share tags in `src/index.html` point to it. Regenerate it after changing the market data:

```sh
node scripts/og-image.js
```

This needs Playwright with Chromium. Social sites cache previews: to refresh one, use Facebook's Sharing Debugger or LinkedIn's Post Inspector.
