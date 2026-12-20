// ---------------------------------------------------------------------------
// Anonymous visit statistics — Cloudflare Web Analytics
//
// Cookie-free, no fingerprinting, no personal data, no IP storage. It only
// reports that a page was viewed (path / referrer / country / device class).
// Photos, videos and camera frames are NEVER touched by this.
//
// Disabled until a site token is configured below. With no token the site adds
// no analytics/tracking requests at all (the only external assets remain the
// Three.js and MediaPipe CDN libraries already used by the scene).
// ---------------------------------------------------------------------------

// Paste the token from Cloudflare dashboard → Web Analytics → Manage site here.
const SITE_TOKEN = '';

export function initAnalytics() {
  if (!SITE_TOKEN || !/^[a-z0-9-]{16,64}$/i.test(SITE_TOKEN)) return false;
  const s = document.createElement('script');
  s.defer = true;
  s.type = 'module';
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: SITE_TOKEN }));
  document.body.appendChild(s);
  return true;
}
