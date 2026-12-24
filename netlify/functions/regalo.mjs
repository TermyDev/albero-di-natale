// Conserva i regali già cifrati dal browser di chi li crea: qui non arriva mai la chiave, che resta nel link dopo il #.
import { getStore } from '@netlify/blobs';

const GIORNI = 60, PARTI = 8, MASSIMO = 3_100_000;
const base = { 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
const dice = (status, extra = {}) => new Response(null, { status, headers: { ...base, ...extra } });
const eta = giorno => (Date.now() - Date.parse(`${giorno.slice(0, 4)}-${giorno.slice(4, 6)}-${giorno.slice(6)}T00:00:00Z`)) / 864e5;

export default async req => {
  if (req.method === 'OPTIONS') return dice(204, { 'access-control-allow-methods': 'GET, PUT', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
  const m = new URL(req.url).pathname.match(/^\/api\/regalo\/((\d{8})-[\w-]{16,32})\/(\d)$/);
  if (!m || +m[3] >= PARTI) return dice(400);
  const giorni = eta(m[2]), chiave = `${m[1]}/${m[3]}`, store = getStore({ name: 'regali', consistency: 'strong' });
  if (!(giorni > -1.1 && giorni < GIORNI)) return dice(404);
  if (req.method === 'PUT') {
    if (giorni > 2.1) return dice(400);                                    // si crea solo oggi, non nel passato
    if (+(req.headers.get('content-length') || 0) > MASSIMO) return dice(413);
    const dati = await req.arrayBuffer();
    if (!dati.byteLength || dati.byteLength > MASSIMO) return dice(413);
    const { modified } = await store.set(chiave, dati, { onlyIfNew: true });  // un regalo creato non si può sovrascrivere
    return dice(modified === false ? 409 : 201);
  }
  if (req.method !== 'GET') return dice(405);
  const dati = await store.get(chiave, { type: 'arrayBuffer' });
  if (!dati) return dice(404);
  return new Response(dati, { headers: { ...base, 'content-type': 'application/octet-stream', 'cache-control': 'private, max-age=3600' } });
};

// al massimo 90 richieste al minuto dallo stesso indirizzo
export const config = { path: '/api/regalo/*', rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
