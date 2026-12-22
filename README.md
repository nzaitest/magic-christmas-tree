# Magic Christmas Tree / 拾光圣诞树

A gesture-controlled particle Christmas tree, made as a small free gift for Christmas.
纯公益、零存储的手势粒子圣诞树 —— 一个送给所有人的圣诞小礼物。

**Live:** https://nzaitest.github.io/magic-christmas-tree/

- Gestures: **fist** → gather the tree · **open palm** → scatter into stars · **one pointing finger** → open the photo carousel · **two fingers (V)** → next photo while browsing (next theme everywhere else).
  Directional swipes were deliberately removed: any "swipe left" needs a return stroke to the right, and that return stroke was read as "swipe right" (previous photo). Poses are discrete events — point → V fires once, V → point only re-arms — so the return stroke cannot be misread. On a low-fps TV box a whole swipe is only 1–2 frames anyway.
  Pinch was **removed**: on the real TV a pinch and a fist both read ~`0.18` thumb-to-index distance, so no threshold could separate them without breaking one of them. A single extended index finger (`indexReach > 0.85` vs `0.42` for the official closed fist) is a much cleaner signal.
  While photos are open, **open palm or fist exits** the viewer, so gestures can never leave you stuck. Clicking the big photo advances, clicking a small print jumps to it, and the backdrop, ✕ button, "Back to tree" or arrow buttons also work.
  The **photo carousel** shows the selected photo large in a candy-striped gold frame in the middle, with the other photos as small tilted gold prints scattered around the edges. It **auto-advances every 6 seconds** by default (toggle with the "Pause slideshow" button), so on a TV you can just sit back and watch. Previous / next are big on-screen buttons, and tapping a small print jumps straight to it.
  Recognition is deliberately **lightweight**: one MediaPipe `HandLandmarker` model (GPU delegate, CPU fallback) returning 21 landmarks, then palm-relative geometry in `gestures.js` classifies the pose. Distances are normalised to palm size, so a small hand across the room behaves like a close one. Camera is requested at **640×480** — asking for 720p made a low-power TV box decode + infer so slowly that gestures stopped responding. No second classifier pass, no trained gesture model.
  **2 of the last 3 frames** confirm a pose (one flickery frame is tolerated); it fires once, and taking your hand out of frame re-arms it. Tapping any button also re-arms, so "Back to tree" → fist always gathers immediately. Swipes are detected separately from pose smoothing by `SwipeDetector` (palm-centre x travel over ~0.2 screen widths, with reversal / vertical / timeout / cooldown guards).
  **Never silent:** the camera starts first and stays live even if the ~8 MB model fails to download (tap "Enable gestures" to retry). The camera preview shows a **live readout** of the recognised gesture and explicit states for model loading / model failure / no-hand-detected; it stays visible over the photo overlay. `?debug=1` adds `指` (extended fingers), `伸` (index reach), `x` (palm position), the current-frame verdict, vote count and the number of discrete "next" steps for tuning on a real TV.
- **Christmas photo frames**: each photo is composited locally into a holly-and-gold frame (`photoframes.js`): pine-green board, gold bevel, candy-cane corners, holly sprigs with berries, fairy-light bulbs, a hanging ribbon and snowflakes. Frames always face the camera, orbit the tree when gathered and **spread across the screen when the tree scatters** — they no longer vanish with the particles.
- **No upload needed to try it**: 6 built-in sample photos (CC0 / public domain, hosted with the site) are hung on the tree on first load, so "View photos" and one-finger browsing work immediately. Adding your own photos replaces the samples; a refresh brings them back.
- Add photos or a video: they play from local Blob URLs **on your own device**. Nothing is uploaded, no server storage, no accounts, no payments, no donations.
- Camera frames are used only in the browser for on-device hand tracking (MediaPipe). Never recorded.
- 4 themes (Classic Gold / Winter Frost / Candy Wonderland / Pine & Amber), Chinese + English UI, 4 royalty-free Christmas tracks.
- Scene: warm golden 3D Moravian / Bethlehem star topper (8 faceted rays around a solid five-pointed core, bulbs at the ray tips), aurora haze, moon, distant pine silhouettes, snow, bokeh and shooting stars — all theme-aware.
- Keyboard (optional, never required): `T` gather · `S` scatter · `Space` toggle · `P` open photos · `←` / `→` browse photos · `1`–`4` themes · `M` music · `H` or `Esc` clean view.
- Clean view hides all chrome but never traps you: a faint **Exit clean view** button stays in the top-right, `Esc` / `H` / double-click exit, and moving the pointer or tapping briefly reveals the full controls again.
- No build step: plain HTML + CSS + ES modules + Three.js from CDN.

## TV / big-screen, no keyboard / 电视与电脑大屏

The main target is a PC or a TV with a webcam (e.g. a Chromium kiosk on a desk/TV box), where nobody wants to reach for a keyboard.

**One tap: the `TV mode` button** (or open `?tv=1`) does everything at once:

- requests fullscreen, enlarges every button, label, theme swatch, setting and the gesture legend for sofa distance;
- starts the camera + on-device gesture recognition automatically, and enlarges the camera preview so you can aim your hand;
- keeps the screen awake with the Wake Lock API and hides a parked mouse pointer (it returns on any movement);
- shows a live gesture HUD on the camera preview, and gives every button a high-contrast focus ring for remote/tab navigation.

`Esc` or exiting fullscreen also leaves TV mode, so the enlarged UI never traps you.

**No keyboard needed for anything:** every shortcut has a big on-screen equivalent — `View photos`, `Gather / Scatter`, `Clean view` (with a permanent exit button), `◈` next theme, `♪` music, track list and volume, `EN/中文`, `⚙` panel — there is no text input anywhere. In clean view, any gesture or pointer movement reveals the controls again. The only unavoidable pointer action is picking local photo/video files in the browser's file dialog (a browser security rule); photos themselves are never uploaded.

For a self-starting TV box (KDE + Chromium on the PVE host), a kiosk launcher can be:

```bash
chromium --kiosk --noerrdialogs --disable-session-crashed-bubble \
  --use-fake-ui-for-media-stream \
  --autoplay-policy=no-user-gesture-required \
  "https://nzaitest.github.io/magic-christmas-tree/?tv=1"
```

`--use-fake-ui-for-media-stream` auto-grants **this** camera permission — use it only on your own living-room box. Fullscreen may still need one click on the first visit, depending on the browser; gesture recognition, big UI and wake lock work regardless. Locally granted camera permission is remembered by the browser for the HTTPS origin.

## Music credits / 音乐授权

All tracks are **public domain** or **free for commercial use with no attribution required**. They are hosted inside this repo (no third-party audio calls) and transcoded to 96 kbps MP3 to keep the site small.

| Track | Author / source | License |
| --- | --- | --- |
| Carol of the Bells | Michel Rondeau · [Orange Free Sounds](https://www.orangefreesounds.com/carol-of-the-bells-song/) | Public Domain |
| We Wish You a Merry Christmas | United States Marine Band · [Chosic](https://www.chosic.com/download-audio/25729/) | Public domain / free to use without attribution |
| Jingle Bells | Mystery Mammal · [Chosic](https://www.chosic.com/download-audio/29595/) | Free for commercial use without attribution |
| No Room at the Inn | TRG Banks · [Chosic](https://www.chosic.com/download-audio/24314/) | Free for commercial use without attribution |

The site itself uses Three.js and MediaPipe Tasks Vision from CDN (MIT / Apache-2.0 respectively).

## Sample photo credits / 示例照片授权

The 6 sample photos in `assets/demo/` are **CC0 or public domain**, downscaled to ≤760 px and re-encoded at ~78 % JPEG quality (≈592 KB total, hosted with the site — no third-party image requests). They are only a demo: your own photos never leave the device.

| File | Author | License | Source |
| --- | --- | --- | --- |
| `01-christmas-coffee.jpg` | Toa Heftiba (Unsplash) | CC0 | [Commons](<https://commons.wikimedia.org/wiki/File:Cozy_Christmas_coffee_(Unsplash).jpg>) |
| `02-snowy-tree.jpg` | Jennajamal | CC0 | [Commons](<https://commons.wikimedia.org/wiki/File:Snowy_Christmas_Tree.jpg>) |
| `03-christmas-house.jpg` | Stucki66 | CC0 | [Commons](<https://commons.wikimedia.org/wiki/File:Maison_historique_%C3%A0_colombages_avec_d%C3%A9corations_de_No%C3%ABl_%C3%A0_Allschwil,_B%C3%A2le-Campagne,_Suisse.jpg>) |
| `04-winter-sunset-painting.jpg` | Gustaf Fjæstad (1921) | Public domain | [Commons](<https://commons.wikimedia.org/wiki/File:Gustaf_Fj%C3%A6stad_-_Winter_landscape_at_sunset_1921.jpg>) |
| `05-snowy-mountain.jpg` | Steve Redman (MORA) | Public domain | [Commons](<https://commons.wikimedia.org/wiki/File:Sunset_with_snow_(c8cff6cdf36144239d65852f1f511a7a).JPG>) |
| `06-snow-street.jpg` | Ingolfson | Public domain | [Commons](<https://commons.wikimedia.org/wiki/File:Christmas_Tree,_Snow,_Oppenheim.jpg>) |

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
