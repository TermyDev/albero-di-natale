// Ogni giorno elimina i regali più vecchi di 60 giorni.
import { getStore } from '@netlify/blobs';

export default async () => {
  const store = getStore('regali'), limite = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const { blobs } = await store.list();
  for (const { key } of blobs) if (key.slice(0, 8) < limite) await store.delete(key);
};

export const config = { schedule: '@daily' };
