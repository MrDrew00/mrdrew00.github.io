'use strict';
{
  const tela = $('#tela'), c = tela.getContext('2d'), schermo = $('#schermo'), via = $('#via'), bottone = $('#gioca');
  const H = 160, TERRA = 130, PX = 44, GRAV = 980, SALTO = -330;
  let W = 320, stato = 'fermo', y, vy, vel, dist, prossimo, cose, occhi, tempo = 0, premuto = false, ultimo = 0, resto = 0, raf = 0;
  let record = memoria.leggi('record', 0);
  $('#record').textContent = record;

  function misura() {
    const r = schermo.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2);
    tela.width = Math.round(r.width * k); tela.height = Math.round(r.height * k);
    W = H * r.width / r.height; disegna();
  }
  function azzera() { y = TERRA; vy = 0; vel = 125; dist = 0; prossimo = W + 60; cose = []; occhi = 0; }

  // Lo spazio fra due ostacoli cresce con la velocità: c'è sempre tempo per atterrare e risaltare.
  function crea() {
    const x = W + 20, r = Math.random();
    if (r < .45) cose.push({ t: 'lava', x, w: 24 + Math.random() * vel * .13 });
    else if (r < .85 || dist < 1500) cose.push({ t: 'magma', x, w: 14, h: Math.random() < .35 ? 26 : 14 });
    else cose.push({ t: 'palla', x: x + 40, w: 14, alto: 62 });
    const o = cose.at(-1);
    if (Math.random() < .7) cose.push({ t: 'occhio', x: o.x + o.w / 2 - 5, y: o.t === 'palla' ? TERRA - 16 : TERRA - 58 });
    if (Math.random() < .5) cose.push({ t: 'occhio', x: o.x + vel * .75, y: TERRA - 16 });
    prossimo = vel * (1.15 + Math.random() * .7) + o.w;
  }
  function salta() { if (stato === 'corre' && y >= TERRA) { vy = SALTO; y -= .1; } }

  function passo(dt) {
    tempo += dt; vel = Math.min(290, vel + dt * 3.2);
    const dx = vel * dt; dist += dx; prossimo -= dx;
    if (prossimo <= 0) crea();
    if (!premuto && vy < -140) vy = -140;
    if (y < TERRA || vy < 0) { vy += GRAV * dt; y = Math.min(TERRA, y + vy * dt); if (y === TERRA) vy = 0; }
    for (const o of cose) {
      o.x -= dx * (o.t === 'palla' ? 1.25 : 1);
      const sopra = PX + 9 > o.x + 2 && PX + 2 < o.x + (o.w || 10) - 2;
      if (!sopra) continue;
      if (o.t === 'lava' && y >= TERRA) return fine('La lava scotta');
      if (o.t === 'magma' && y > TERRA - o.h + 3) return fine('Preso dal magma');
      if (o.t === 'palla' && y - 26 < TERRA - o.alto + 12 && y > TERRA - o.alto + 2) return fine('Palla di fuoco in faccia');
      if (o.t === 'occhio' && y - 28 < o.y + 10 && y > o.y) { o.via = true; occhi++; if (occhi === 11) segreto('undici'); }
    }
    cose = cose.filter(o => !o.via && o.x > -80);
    $('#metri').textContent = Math.floor(dist / 16); $('#occhi').textContent = occhi;
  }
  function fine(perche) {
    stato = 'fermo';
    const m = Math.floor(dist / 16), nuovo = m > record;
    if (nuovo) { record = m; memoria.scrivi('record', m); $('#record').textContent = m; }
    $('#esito').textContent = `${perche}. ${m} metri${nuovo ? ', nuovo record!' : '.'}`;
    bottone.textContent = 'Riprova'; via.hidden = false;
    // Attesa breve: chi sta ancora premendo Spazio non deve ripartire per sbaglio.
    bottone.disabled = true; setTimeout(() => { bottone.disabled = false; if (document.activeElement === schermo) bottone.focus({ preventScroll: true }); }, 450);
  }
  function gioca() {
    azzera(); stato = 'corre'; via.hidden = true; premuto = false; ultimo = performance.now(); resto = 0;
    schermo.focus({ preventScroll: true }); cancelAnimationFrame(raf); raf = requestAnimationFrame(ciclo);
  }
  function pausa() {
    if (stato !== 'corre') return;
    stato = 'pausa'; $('#esito').textContent = 'In pausa'; bottone.textContent = 'Continua'; via.hidden = false;
  }

  const R = (col, x, yy, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(yy), w, h); };
  // Il corridore è la skin vera, vista di fronte: [sorgente x, y, larghezza, altezza, destinazione x, y]
  const pelle = new Image(); pelle.onload = () => disegna(); pelle.src = SKIN;
  function drew(x, yy) {
    const corre = stato === 'corre' && yy >= TERRA, f = corre ? Math.floor(tempo * 12) % 2 : 0, g = corre ? (f ? 2 : -2) : 0;
    const p = (sx, sy, w, h, dx, dy) => c.drawImage(pelle, sx, sy, w, h, Math.round(x - 1) + dx, Math.round(yy) - 32 + dy, w, h);
    p(4, 20, 4, 12 - (f ? 3 : 0), 3, 20); p(20, 52, 4, 12 - (corre && !f ? 3 : 0), 7, 20);
    p(44, 20, 3, 12, 0, 8 + g); p(44, 36, 3, 12, 0, 8 + g); p(36, 52, 3, 12, 11, 8 - g); p(52, 52, 3, 12, 11, 8 - g);
    p(20, 20, 8, 12, 3, 8); p(20, 36, 8, 12, 3, 8); p(8, 8, 8, 8, 3, 0); p(40, 8, 8, 8, 3, 0);
    const oro = document.documentElement.classList.contains('oro');
    R(oro ? '#ffc531' : '#fff', Math.round(x) + 3, Math.round(yy) - 28, 2, 1); R(oro ? '#ffc531' : '#fff', Math.round(x) + 7, Math.round(yy) - 28, 2, 1);
  }
  function disegna() {
    const k = tela.height / H; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = false;
    R('#b30b18', 0, 0, W + 1, H);
    const s = (n, passoX, col, base, alt) => { for (let i = Math.floor(dist * n / passoX) - 1; i * passoX - dist * n < W; i++) { const h = base + (Math.abs(i * 7919) % 5) * alt, x = i * passoX - dist * n; R(col, x, TERRA - h, passoX * .62, h); R(col, x + 6, 0, passoX * .4, (Math.abs(i * 3571) % 5) * alt * .7); } };
    s(.12, 58, '#960814', 30, 14); s(.35, 84, '#6f0610', 12, 11);
    R('#0a0405', 0, TERRA, W + 1, H - TERRA);
    for (let i = Math.floor(dist / 16); i * 16 - dist < W; i++) if (i % 3) R('#260609', i * 16 - dist, TERRA + 4 + (Math.abs(i * 31) % 3) * 8, 9, 3);
    for (const o of cose) {
      if (o.t === 'lava') { R('#ff7a3d', o.x, TERRA, Math.round(o.w), H); for (let i = 0; i < o.w - 4; i += 8) R('#ffe3c2', o.x + i, TERRA + (Math.floor(tempo * 5 + i) % 2) * 2, 5, 3); }
      if (o.t === 'magma') { R('#0a0405', o.x, TERRA - o.h, 14, o.h); for (let i = 3; i < o.h; i += 7) { R('#ff7a3d', o.x + 2, TERRA - o.h + i, 6, 2); R('#ffe3c2', o.x + 8, TERRA - o.h + i + 3, 4, 2); } }
      if (o.t === 'palla') { R('#ff7a3d', o.x, TERRA - o.alto, 14, 12); R('#ffe3c2', o.x + 2, TERRA - o.alto + 3, 6, 6); R('#ff7a3d', o.x + 15, TERRA - o.alto + 4, 9, 4); }
      if (o.t === 'occhio') { const b = Math.sin(tempo * 6 + o.x * .02) * 2; R('#fff1ee', o.x, o.y + b + 2, 10, 6); R('#fff1ee', o.x + 2, o.y + b, 6, 10); R('#d40f1d', o.x + 3, o.y + b + 2, 4, 6); R('#0a0405', o.x + 4, o.y + b + 3, 2, 4); }
    }
    drew(PX, y);
  }
  function ciclo(ora) {
    if (stato !== 'corre') return disegna();
    resto += Math.min(.1, (ora - ultimo) / 1000); ultimo = ora;
    while (resto >= 1 / 120 && stato === 'corre') { passo(1 / 120); resto -= 1 / 120; }
    disegna(); raf = requestAnimationFrame(ciclo);
  }

  bottone.addEventListener('click', () => {
    if (stato !== 'pausa') return gioca();
    stato = 'corre'; via.hidden = true; ultimo = performance.now(); schermo.focus({ preventScroll: true }); raf = requestAnimationFrame(ciclo);
  });
  const tasto = e => !e.target.closest?.('form') && ['Space', 'ArrowUp', 'KeyW'].includes(e.code);
  addEventListener('keydown', e => {
    if (stato !== 'corre') return;
    if (e.code === 'Escape') return pausa();
    if (tasto(e)) { e.preventDefault(); if (!e.repeat) { premuto = true; salta(); } }
  });
  addEventListener('keyup', e => { if (tasto(e)) { if (stato === 'corre') e.preventDefault(); premuto = false; } });
  schermo.addEventListener('pointerdown', () => { premuto = true; salta(); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { premuto = false; });
  addEventListener('blur', pausa);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) pausa(); }).observe(schermo);
  azzera(); new ResizeObserver(misura).observe(schermo);
}
