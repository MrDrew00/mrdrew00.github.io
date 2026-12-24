'use strict';
const $ = s => document.querySelector(s);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const memoria = {
  leggi(k, altro) { try { return JSON.parse(localStorage.getItem('drew:' + k)) ?? altro; } catch { return altro; } },
  scrivi(k, v) { try { localStorage.setItem('drew:' + k, JSON.stringify(v)); } catch { /* navigazione privata: si gioca lo stesso */ } },
};

/* Video: ogni scheda è un vero link a YouTube, aperto nel lettore interno quando si può */
function scheda(v, subito) {
  const a = document.createElement('a');
  a.className = 'video';
  a.href = `https://www.youtube.com/watch?v=${v.id}`;
  a.target = '_blank'; a.rel = 'noopener';
  const foto = document.createElement('div'); foto.className = 'foto';
  const img = new Image(1280, 720);
  img.alt = ''; img.loading = subito ? 'eager' : 'lazy';
  img.onerror = () => { img.onerror = null; img.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; };
  img.src = v.img;
  const h = document.createElement('h3'); h.textContent = v.titolo;
  foto.append(img); a.append(foto, h);
  a.addEventListener('click', e => {
    // Da file:// YouTube rifiuta il lettore incorporato: lì si segue il link.
    if (e.ctrlKey || e.metaKey || e.shiftKey || location.protocol === 'file:') return;
    e.preventDefault(); apri(v, a.href);
  });
  return a;
}
const lettore = $('#lettore');
function apri(v, href) {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`;
  f.title = v.titolo; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
  lettore.querySelector('div').replaceChildren(f);
  lettore.querySelector('a').href = href;
  lettore.showModal();
}
lettore.addEventListener('close', () => lettore.querySelector('div').replaceChildren());
lettore.addEventListener('click', e => { if (e.target === lettore) lettore.close(); });

// Gli Shorts restano nell'elenco (corto) ma non si mostrano. VIDEO è in ordine di data, dal più nuovo: lo tiene aggiornato aggiorna.mjs
const lunghi = VIDEO.filter(v => !v.corto), drewcraft = lunghi.filter(v => v.ep).sort((a, b) => a.ep - b.ep);
$('#v-ultimo').append(scheda(lunghi[0]));
$('#v-sfide').append(...lunghi.filter(v => !v.ep && v !== lunghi[0]).slice(0, 6).map(v => scheda(v)));

const episodi = drewcraft.map(v => {
  const b = document.createElement('button'); b.type = 'button';
  const n = document.createElement('b'); n.textContent = v.ep;
  const t = document.createElement('span'); t.textContent = v.titolo;
  b.append(n, t);
  b.addEventListener('click', () => scegli(v, b));
  return b;
});
function scegli(v, b) {
  episodi.forEach(x => x.setAttribute('aria-pressed', x === b));
  $('#v-serie').replaceChildren(scheda({ ...v, titolo: `Episodio ${v.ep}. ${v.titolo}` }, true));
}
$('#episodi').append(...episodi);
scegli(drewcraft.at(-1), episodi.at(-1));
$('#episodi').scrollTop = 1e6;

if (!calmo && matchMedia('(hover:hover)').matches) {
  const box = $('.ultimo'), foto = $('.ultimo .foto');
  box.addEventListener('pointermove', e => {
    foto.style.setProperty('--ry', (e.clientX / innerWidth - .5) * 7 + 'deg');
    foto.style.setProperty('--rx', (.5 - e.clientY / innerHeight) * 5 + 'deg');
  });
}

/* Contattami: il messaggio resta nel modulo finché l'invio non è confermato */
const modulo = $('#modulo'), esito = $('#esito');
modulo.addEventListener('submit', async e => {
  e.preventDefault();
  const b = modulo.querySelector('button'); b.disabled = true; esito.textContent = 'Invio in corso…';
  try {
    const r = await fetch(modulo.action, { method: 'POST', body: new FormData(modulo), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw r.status;
    modulo.reset(); esito.textContent = 'Messaggio inviato, grazie!';
  } catch (err) {
    esito.textContent = err === 429 ? 'Hai mandato troppi messaggi di fila. Aspetta un minuto e riprova: il testo è ancora qui.'
      : err === 400 ? 'Controlla che l’email sia giusta e che il messaggio non sia vuoto.'
      : `Non sono riuscito a inviarlo (${typeof err === 'number' ? 'errore ' + err : 'il servizio non è raggiungibile da questa connessione'}). Il testo è ancora qui: riprova tra poco.`;
  }
  b.disabled = false;
});

/* Segreti */
const trovati = new Set(memoria.leggi('segreti', []));
let timer;
function avviso(t) {
  const a = $('#avviso'); a.textContent = t; a.classList.add('su');
  clearTimeout(timer); timer = setTimeout(() => a.classList.remove('su'), 4200);
}
function mostraSegreti() {
  document.querySelectorAll('#portale li').forEach(li => li.classList.toggle('trovato', trovati.has(li.dataset.s)));
  if (trovati.size < 4) return;
  document.documentElement.classList.add('oro');
  $('.segreti h2').textContent = 'Il portale è aperto';
  $('.segreti p').textContent = 'Li hai trovati tutti. Ora il liquido e i miei occhi sono d’oro, anche nel gioco.';
  window.Scena?.oro();
}
function segreto(nome) {
  if (trovati.has(nome)) return;
  trovati.add(nome); memoria.scrivi('segreti', [...trovati]);
  avviso(trovati.size === 4 ? 'Portale aperto! Modalità oro sbloccata' : `Segreto trovato: ${trovati.size} su 4`);
  mostraSegreti();
}
mostraSegreti();

function botto() {
  document.body.classList.remove('botto'); void document.body.offsetWidth; document.body.classList.add('botto');
  window.Scena?.onda(); segreto('nome');
}
let scritto = '', colpi = [];
addEventListener('keydown', e => {
  if (e.key.length !== 1 || e.target.closest?.('form')) return;
  scritto = (scritto + e.key.toLowerCase()).slice(-4);
  if (scritto === 'drew') botto();
});
$('#nome').addEventListener('click', () => {
  colpi = [...colpi.filter(t => Date.now() - t < 2500), Date.now()];
  if (colpi.length >= 5) { colpi = []; botto(); }
});
$('#sguardo').addEventListener('click', () => { $('.ritratto').classList.toggle('acceso'); segreto('sguardo'); });
