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

## Deploying

Every push to `main` runs `.github/workflows/pages.yml`. It rebuilds the page from `data/` and deploys it to GitHub Pages at https://dmvfarmersmarkets.com/. The `CNAME` file sets that domain. DNS is on Cloudflare, with the records set to DNS only (grey cloud). You can also start it by hand from the repo's Actions tab.

Pages must be set to use GitHub Actions once: in the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.

## Data

The schedules are for the 2026 season. They were gathered in December 2026 from:

- market and operator websites
- Fairfax County and Montgomery County listings
- the DC Health 2026 farmers market guide

Holiday closures and weather cancellations aren't included.
