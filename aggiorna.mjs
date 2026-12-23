// node aggiorna.mjs: legge i video pubblici del canale e riscrive video.js (e scarica le copertine nuove).
// Online lo lancia GitHub ogni mezz'ora: vedi .github/workflows/sito.yml
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const CANALE = 'PaQSbyskzcx5udJ6WN_nsA';
const NOMI = ['Minecraft', 'Nether', 'End', 'DrewCraft', 'Manhunt', 'OneBlock', 'Grinch', 'Natale', 'Mr_Drew0'];

const testo = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
export function pulisci(t) {
  t = t.replace(/\|?\s*DrewCraft\s*(Ep\.?|Episodio)\s*\d+/i, '').replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/[-|]\s*Minecraft ITA\s*$/i, '').replace(/\s+/g, ' ').replace(/^[\s|–—-]+|[\s|–—-]+$/g, '');
  // Le parole TUTTE MAIUSCOLE diventano minuscole, tranne i nomi propri.
  t = t.replace(/[\p{L}\p{N}]{2,}|(?<!\p{L})\p{Lu}(?![\p{L}'’])|\p{Lu}(?=['’])/gu, p => p === p.toUpperCase() ? p.toLowerCase() : p);
  for (const n of NOMI) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${n}(?![\\p{L}\\p{N}])`, 'giu'), n);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function leggiFeed(xml) {
  return xml.split('<entry>').slice(1).map(e => {
    const originale = testo(e.match(/<media:title>([^<]*)/)[1]), ep = originale.match(/DrewCraft\D*(\d+)/i);
    const v = { id: e.match(/<yt:videoId>([\w-]{11})</)[1], titolo: pulisci(originale) || originale, data: e.match(/<published>([^<]*)/)[1] };
    if (/youtube\.com\/shorts\//.test(e)) v.corto = true; else if (ep) v.ep = +ep[1];
    return v;
  });
}
export function unisci(vecchi, canale, altri = []) {
  const visti = new Set(canale.map(v => v.id)), limite = canale.map(v => v.data).sort()[0];
  // Un video recente sparito dal feed è stato cancellato o reso privato.
  const m = new Map(vecchi.filter(v => visti.has(v.id) || v.data < limite).map(v => [v.id, v]));
  for (const v of [...altri, ...canale]) m.set(v.id, { ...v, ...m.get(v.id), data: v.data });
  return [...m.values()].sort((a, b) => b.data.localeCompare(a.data));
}
export const leggiVideo = f => new Function(readFileSync(f, 'utf8') + ';return VIDEO')();

if (import.meta.main) {
  process.chdir(import.meta.dirname);
  const prendi = async q => { const r = await fetch('https://www.youtube.com/feeds/videos.xml?' + q); if (!r.ok) throw new Error(`YouTube ha risposto ${r.status}`); return leggiFeed(await r.text()); };
  const canale = await prendi('channel_id=UC' + CANALE);
  if (!canale.length) throw new Error('Feed vuoto: lascio video.js com’è');
  const altri = (await Promise.allSettled([prendi('playlist_id=UULF' + CANALE), prendi('playlist_id=UUSH' + CANALE)])).flatMap(r => r.value ?? []);
  const lista = unisci(leggiVideo('video.js'), canale, altri);
  for (const v of lista) {
    if (v.img && existsSync(v.img)) continue;
    for (const nome of v.corto ? ['oardefault', 'hqdefault'] : ['maxresdefault', 'hqdefault']) {
      const r = await fetch(`https://i.ytimg.com/vi/${v.id}/${nome}.jpg`); if (!r.ok) continue;
      v.img = `img/${v.corto ? 's_' : ''}${v.id}.jpg`; writeFileSync(v.img, Buffer.from(await r.arrayBuffer())); break;
    }
  }
  writeFileSync('video.js', '// Scritto da aggiorna.mjs. I titoli si possono correggere a mano: non vengono sovrascritti.\nconst VIDEO = [\n' + lista.map(v => '  ' + JSON.stringify(v)).join(',\n') + '\n];\n');
  console.log(`${lista.length} video, l'ultimo è: ${lista[0].titolo}`);
}
