// Riceve il modulo Contattami e lo inoltra su Telegram. TOKEN e CHAT_ID sono segreti di Cloudflare, mai scritti qui.
const SITI = ['https://mrdrew00.github.io', 'https://mrdrew0.it', 'https://www.mrdrew0.it'];
export default {
  async fetch(req, env) {
    const origine = req.headers.get('Origin');
    const rispondi = (status, success) => Response.json({ success }, { status, headers: { 'Access-Control-Allow-Origin': SITI.includes(origine) ? origine : SITI[0], Vary: 'Origin' } });
    if (req.method !== 'POST') return rispondi(405, false);
    if (!SITI.includes(origine)) return rispondi(403, false);
    if (!(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') ?? '' })).success) return rispondi(429, false);
    let d; try { d = await req.formData(); } catch { return rispondi(400, false); }
    if (d.get('botcheck')) return rispondi(200, true); // casella invisibile: la spunta solo un robot
    const email = String(d.get('email') ?? '').trim(), testo = String(d.get('message') ?? '').trim();
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || testo.length < 5 || testo.length > 3500) return rispondi(400, false);
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: env.CHAT_ID, text: `📩 Nuovo messaggio dal sito\nDa: ${email}\n\n${testo}`, link_preview_options: { is_disabled: true } }),
      });
      return rispondi(r.ok ? 200 : 502, r.ok);
    } catch { return rispondi(502, false); }
  },
};
