# 🐍 Snakes & Ladders — Premium PWA

A complete, offline, installable Snakes & Ladders game for iPhone and iPad.
Pure HTML + CSS + JavaScript + SVG. No frameworks, no CDNs, no backend, no tracking.

## Features
- **Modes:** Solo vs 1–3 CPUs, and 2/3/4-player local — any mix of human & computer players.
- Custom names, emoji avatars and token colours.
- **5 hand-styled themes** + a **Random board** that re-generates valid snakes & ladders every match.
- Accurate SVG snakes (eyes, flicking tongues, belly spots) and wooden/golden ladders that connect exact squares.
- Step-by-step token hops, ladder climbs, and sliding **along the actual curved snake body**.
- Animated dice, confetti, winner podium, and fully synthesized sound effects (roll / climb / snake bite / victory).
- **Customisable rules:** roll-a-6-to-start, extra turn on 6, exact finish, keep playing for placings, auto-roll, animation & CPU speed, sound on/off.
- Auto-saves unfinished games (resume from the menu), plus match history & win stats.
- Mobile-first: portrait **and** landscape, safe-area / Dynamic Island aware, big child-friendly buttons, zoom locked, board always fully visible.
- Installable, works 100% offline after first load.

## Files
```
index.html              manifest.webmanifest      sw.js
css/styles.css          icons/ (192, 512, maskable, apple-touch)
js/audio.js  js/board.js  js/game.js  js/app.js
```

## Deploy (upload to your hosting)
1. Upload the **entire folder** (keep the structure above) to any static web host — e.g. your
   cPanel `public_html`, Netlify drop, GitHub Pages, Cloudflare Pages, S3, etc.
2. It **must be served over HTTPS** (or `localhost`) — Safari only enables "Add to Home Screen"
   as a standalone app and registers the service worker on a secure origin. Most hosts give HTTPS automatically.
3. Open `https://your-domain/…/index.html` in **Safari** on your iPhone/iPad.
4. Tap **Share → Add to Home Screen → Add**. Launch it from the home-screen icon — it opens
   full-screen with no Safari bars and works offline.

No build step, no npm, nothing to compile. Just upload and open.

## Test locally
```bash
cd this-folder
python3 -m http.server 8000
```
Then open `http://localhost:8000/index.html`.

## Updating later
Bump `const CACHE = 'snl-v1'` in `sw.js` (e.g. to `snl-v2`) whenever you change files, so devices
fetch the new version instead of the cached one.
