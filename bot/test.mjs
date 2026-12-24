// node bot/test.mjs: il worker inoltra i messaggi buoni e ferma gli altri. Nessun invio vero.
import assert from 'node:assert';
import w from './worker.js';
let inviati = [], telegramOk = true, libero = true;
globalThis.fetch = async (u, o) => { inviati.push([u, JSON.parse(o.body)]); return new Response('{}', { status: telegramOk ? 200 : 400 }); };
const env = { TOKEN: 'T', CHAT_ID: '7', LIMITE: { limit: async () => ({ success: libero }) } };
const prova = async (campi, origine = 'https://mrdrew0.it', method = 'POST') => {
  const body = new FormData(); for (const k in campi) body.set(k, campi[k]);
  const r = await w.fetch(new Request('https://x.dev', { method, headers: origine ? { Origin: origine } : {}, ...(method === 'POST' && { body }) }), env);
  return [r.status, (await r.json()).success, r.headers.get('Access-Control-Allow-Origin')];
};
const ok = { email: 'a@b.it', message: 'Ciao <b>Drew</b> & co' };
assert.deepEqual(await prova(ok), [200, true, 'https://mrdrew0.it']);
assert.equal(inviati[0][0], 'https://api.telegram.org/botT/sendMessage');
assert.equal(inviati[0][1].chat_id, '7'); assert(inviati[0][1].text.endsWith('Da: a@b.it\n\nCiao <b>Drew</b> & co'));
assert.equal((await prova({ ...ok, message: 'ciao' }))[0], 200);
inviati = [];
assert.deepEqual((await prova({ ...ok, botcheck: 'on' })).slice(0, 2), [200, true]);
for (const c of [{ ...ok, email: 'no' }, { ...ok, message: '   ' }, { ...ok, message: 'x'.repeat(3501) }, {}]) assert.equal((await prova(c))[0], 400);
assert.equal((await prova(ok, 'https://altro.it'))[0], 403); assert.equal((await prova(ok, null))[0], 403); assert.equal((await prova({}, undefined, 'GET'))[0], 405);
libero = false; assert.equal((await prova(ok))[0], 429); libero = true;
assert.equal(inviati.length, 0);
telegramOk = false; assert.deepEqual((await prova(ok)).slice(0, 2), [502, false]);
console.log('bot ok');
