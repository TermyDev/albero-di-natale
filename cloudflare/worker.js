// Versione per Cloudflare Workers: conserva i regali già cifrati dal browser di chi li crea. La chiave resta nel link dopo il #.
// Lo spazio KV REGALI è dichiarato in wrangler.jsonc. Ogni regalo si cancella da solo dopo 60 giorni.
const GIORNI = 60, PARTI = 8, MASSIMO = 3_100_000;
const base = { 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
const dice = (status, extra = {}) => new Response(null, { status, headers: { ...base, ...extra } });
const eta = giorno => (Date.now() - Date.parse(`${giorno.slice(0, 4)}-${giorno.slice(4, 6)}-${giorno.slice(6)}T00:00:00Z`)) / 864e5;

async function regalo(req, env) {
  if (req.method === 'OPTIONS') return dice(204, { 'access-control-allow-methods': 'GET, PUT', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
  const m = new URL(req.url).pathname.match(/^\/api\/regalo\/((\d{8})-[\w-]{16,32})\/(\d)$/);
  if (!m || +m[3] >= PARTI) return dice(400);
  if (!env.REGALI) return dice(503);                                       // spazio KV non ancora collegato
  const giorni = eta(m[2]), chiave = `${m[1]}/${m[3]}`;
  if (!(giorni > -1.1 && giorni < GIORNI)) return dice(404);
  if (req.method === 'PUT') {
    if (giorni > 2.1) return dice(400);                                    // si crea solo oggi, non nel passato
    if (+(req.headers.get('content-length') || 0) > MASSIMO) return dice(413);
    const dati = await req.arrayBuffer();
    if (!dati.byteLength || dati.byteLength > MASSIMO) return dice(413);
    if ((await env.REGALI.list({ prefix: chiave, limit: 1 })).keys.length) return dice(409);  // un regalo creato non si sovrascrive
    await env.REGALI.put(chiave, dati, { expirationTtl: GIORNI * 86400 });
    return dice(201);
  }
  if (req.method !== 'GET') return dice(405);
  const dati = await env.REGALI.get(chiave, 'arrayBuffer');
  if (!dati) return dice(404);
  return new Response(dati, { headers: { ...base, 'content-type': 'application/octet-stream', 'cache-control': 'private, max-age=3600' } });
}

// Le pagine e i file del sito li serve Cloudflare da dist/: qui arriva solo ciò che lì non esiste.
export default {
  fetch: (req, env) => new URL(req.url).pathname.startsWith('/api/regalo/') ? regalo(req, env) : new Response('Pagina non trovata', { status: 404 }),
};
