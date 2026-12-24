// node bot/collega.mjs: collega il bot Telegram al sito. Il codice del bot va solo a Telegram e Cloudflare.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const finestra = (...a) => { const r = spawnSync('kdialog', ['--title', 'Collega bot', ...a], { encoding: 'utf8' }); return { ok: r.status === 0, testo: (r.stdout ?? '').trim() }; };
const chiama = async (m, q = '') => (await fetch(`https://api.telegram.org/bot${TOKEN}/${m}${q}`)).json();
const tg = async (m, q) => {
  const r = await chiama(m, q);
  if (!r.ok) { console.error('Telegram ha risposto:', r.description); process.exit(1); }
  return r.result;
};
let TOKEN, bot, avviso = '';
while (!bot) {
  const f = finestra('--password', avviso + 'Incolla qui il codice NUOVO di @BotFather (Ctrl+V) e premi OK.\nVedrai solo dei puntini.');
  if (!f.ok) { console.log('Annullato.'); process.exit(1); }
  TOKEN = f.testo;
  if (/^\d+:[\w-]+$/.test(TOKEN)) bot = (await chiama('getMe')).result;
  avviso = 'Questo codice non va: copialo tutto, numeri e due punti compresi.\n\n';
}
console.log(`Trovato @${bot.username}.`);
finestra('--msgbox', `Codice giusto! Ora su Telegram apri @${bot.username}, premi AVVIA (o scrivigli "ciao") e poi premi OK qui.`);
console.log('Aspetto un tuo messaggio al bot…');
let chat, da = 0;
while (!chat) for (const u of await tg('getUpdates', `?timeout=25&offset=${da}`)) {
  da = u.update_id + 1; const c = u.message?.chat;
  if (c?.type !== 'private') continue;
  if (finestra('--yesno', `Al bot ha scritto: ${c.first_name.replace(/[<>&]/g, '')}${c.username ? ' (@' + c.username + ')' : ''}.\nSei tu?`).ok) { chat = c.id; break; }
}

console.log('\nOra Cloudflare: la prima volta si apre il browser per entrare o creare l’account gratuito.');
const cartella = mkdtempSync(join(tmpdir(), 'bot-')), segreti = join(cartella, 's.json');
let esito;
try {
  writeFileSync(segreti, JSON.stringify({ TOKEN, CHAT_ID: String(chat) }), { mode: 0o600 });
  esito = spawnSync('npx', ['--yes', 'wrangler@4', 'deploy', '--secrets-file', segreti], { cwd: import.meta.dirname, stdio: 'inherit' });
} finally { rmSync(cartella, { recursive: true, force: true }); }
if (esito.status) { console.error('\nCloudflare non ha finito. Dillo a Claude.'); process.exit(1); }
await tg('sendMessage', `?chat_id=${chat}&text=${encodeURIComponent('✅ Collegato! Qui arriveranno i messaggi dal sito.')}`);
console.log('\nFatto. Torna da Claude e scrivi "fatto".');
