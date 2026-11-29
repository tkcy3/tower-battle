// tb-turn: hands out short-lived TURN (relay) passwords to the games on tkcy3.github.io.
// The long-term TURN key stays here on Cloudflare (as secrets); the browser only ever gets
// passwords that expire in a day. Cloudflare Realtime TURN: first 1,000 GB / month free.
const ALLOWED = [/^https:\/\/tkcy3\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

function cors(origin) {
  const ok = ALLOWED.some((r) => r.test(origin));
  return {
    ok,
    headers: {
      'Access-Control-Allow-Origin': ok ? origin : 'https://tkcy3.github.io',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    },
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(req, env) {
    const c = cors(req.headers.get('Origin') || '');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c.headers });
    if (!c.ok) return json({ error: 'forbidden' }, 403, c.headers);
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'not configured' }, 500, c.headers);

    const r = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 86400 }),
      },
    );
    if (!r.ok) return json({ error: 'turn', status: r.status }, 502, c.headers);
    const j = await r.json();
    // browsers block port 53, so leave those addresses out (they would only slow the connection down)
    const iceServers = (j.iceServers || [])
      .map((s) => ({ ...s, urls: [].concat(s.urls || []).filter((u) => !/:53(\?|$)/.test(u)) }))
      .filter((s) => s.urls.length);
    return json({ iceServers }, 200, c.headers);
  },
};
