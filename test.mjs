// node test.mjs: controlla i link di iscrizione e che ogni file locale esista.
import { readFileSync as leggi, existsSync } from 'node:fs';
import assert from 'node:assert';
import { leggiFeed, unisci, leggiVideo } from './aggiorna.mjs';
process.chdir(import.meta.dirname);
const html = leggi('index.html', 'utf8');
const canale = [...html.matchAll(/href="(https:\/\/www\.youtube\.com\/@[^"]+)"/g)];
assert(canale.length >= 4);
for (const [, u] of canale) assert.equal(new URL(u).searchParams.get('sub_confirmation'), '1', u);
for (const [, f] of html.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g)) assert(existsSync(f), 'manca ' + f);
for (const [, a] of html.matchAll(/href="#([^"]+)"/g)) assert(html.includes(`id="${a}"`), 'ancora rotta #' + a);
const V = leggiVideo('video.js');
assert(V.some(v => v.ep) && V.some(v => v.corto) && V.some(v => !v.corto));
for (const v of V) assert(/^[\w-]{11}$/.test(v.id) && v.titolo && existsSync(v.img), JSON.stringify(v));

// Un episodio nuovo e uno Short nuovo devono finire da soli nel posto giusto.
const voce = (id, titolo, tipo) => `<entry><yt:videoId>${id}</yt:videoId><link rel="alternate" href="https://www.youtube.com/${tipo}${id}"/><published>2027-01-0${id.at(-1)}T10:00:00+00:00</published><media:title>${titolo}</media:title></entry>`;
const feed = leggiFeed('<feed>' + voce('aaaaaaaaaa1', "HO SCONFITTO IL DRAGO DELL&#39;END | DrewCraft Ep. 7", 'watch?v=') + voce('aaaaaaaaaa2', 'Che LAVA \u{1F631} #shorts', 'shorts/') + '</feed>');
assert.deepEqual([feed[0].titolo, feed[0].ep, feed[1].titolo, feed[1].corto], ["Ho sconfitto il drago dell'End", 7, 'Che lava', true]);
const dopo = unisci(V, feed);
assert.equal(dopo[0].id, 'aaaaaaaaaa2'); assert.equal(dopo.length, V.length + 2);
assert.equal(unisci([{ id: 'x', data: '2027-01-05', titolo: 'cancellato' }], feed).length, 2);
console.log('ok');
