# Magic Christmas Tree / 拾光圣诞树

A gesture-controlled particle Christmas tree, made as a small free gift for Christmas.
纯公益、零存储的手势粒子圣诞树 —— 一个送给所有人的圣诞小礼物。

**Live:** https://nzaitest.github.io/magic-christmas-tree/

- Gestures: **fist** → gather the tree · **open palm** → scatter into stars · **pinch** → open photos / next photo · **two fingers (V)** → previous photo.
  While a photo is open, **open palm or fist exits** the viewer, so gestures can never leave you stuck. Clicking the photo advances, clicking the backdrop, the ✕ button, "Back to tree" or `Esc` exits.
- Add photos or a video: they play from local Blob URLs **on your own device**. Nothing is uploaded, no server storage, no accounts, no payments, no donations.
- Camera frames are used only in the browser for on-device hand tracking (MediaPipe). Never recorded.
- 4 themes (Classic Gold / Winter Frost / Candy Wonderland / Pine & Amber), Chinese + English UI, 4 royalty-free Christmas tracks.
- Scene: warm golden 3D Moravian / Bethlehem star topper (8 faceted rays around a solid five-pointed core, bulbs at the ray tips), aurora haze, moon, distant pine silhouettes, snow, bokeh and shooting stars — all theme-aware.
- Keyboard: `T` gather · `S` scatter · `Space` toggle · `P` open photos · `←` / `→` browse photos · `1`–`4` themes · `M` music · `H` or `Esc` clean view.
- Clean view hides all chrome but never traps you: a faint **Exit clean view** button stays in the top-right, `Esc` / `H` / double-click exit, and moving the pointer or tapping briefly reveals the full controls again.
- No build step: plain HTML + CSS + ES modules + Three.js from CDN.

## Music credits / 音乐授权

All tracks are **public domain** or **free for commercial use with no attribution required**. They are hosted inside this repo (no third-party audio calls) and transcoded to 96 kbps MP3 to keep the site small.

| Track | Author / source | License |
| --- | --- | --- |
| Carol of the Bells | Michel Rondeau · [Orange Free Sounds](https://www.orangefreesounds.com/carol-of-the-bells-song/) | Public Domain |
| We Wish You a Merry Christmas | United States Marine Band · [Chosic](https://www.chosic.com/download-audio/25729/) | Public domain / free to use without attribution |
| Jingle Bells | Mystery Mammal · [Chosic](https://www.chosic.com/download-audio/29595/) | Free for commercial use without attribution |
| No Room at the Inn | TRG Banks · [Chosic](https://www.chosic.com/download-audio/24314/) | Free for commercial use without attribution |

The site itself uses Three.js and MediaPipe Tasks Vision from CDN (MIT / Apache-2.0 respectively).

## Visit statistics / 访客统计

Anonymous, cookie-free page-view counting via **Cloudflare Web Analytics**: no cookies, no fingerprinting, no personal data, no IP storage. Photos, videos and camera frames are never touched — only that a page was viewed (path / referrer / country / device class).

**Disabled by default.** `analytics.js` injects the beacon only when `SITE_TOKEN` is set, so with no token there is no analytics request at all; the only external assets remain the Three.js / MediaPipe CDN libraries the scene already needs.

To enable:

1. Cloudflare dashboard → **Web Analytics** → **Add a site**, hostname `nzaitest.github.io` (no `https://`, no path).
2. **Manage site** → copy the `token` from the JS snippet.
3. Paste it into `SITE_TOKEN` in `analytics.js`, then push to `main`. Data appears in the dashboard after a 5–15 minute ingestion delay.

Verify in DevTools → Network filtered by `cloudflareinsights`: you should see `beacon.min.js` and the `/cdn-cgi/rum` report, with no CSP/CORS errors. The `data-cf-beacon` token must match the dashboard exactly and the hostname must match the visited URL.

Note: GitHub's own repo **Traffic** view does **not** count GitHub Pages traffic — it reported 0 views despite real visits, which is why a beacon is needed.

## Deploy

Push to `main` — the GitHub Actions workflow publishes the static files to GitHub Pages.
