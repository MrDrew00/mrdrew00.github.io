'use strict';
try {
  const T = THREE, canvas = $('#scena'), hero = $('.hero');
  const render = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scena = new T.Scene();
  const D0 = 14, FOV = 35, tan = Math.tan(FOV * Math.PI / 360), cam = new T.PerspectiveCamera(FOV, 1, .03, 60);
  const ROSSO = new T.Color('#d40f1d'), ORO = new T.Color('#ffc531');

  /* Sfondo: un liquido denso che si apre sotto il puntatore e fa un'onda al tocco */
  const u = { t: { value: 0 }, res: { value: new T.Vector2(1, 1) }, m: { value: new T.Vector2() }, v: { value: new T.Vector2() }, c: { value: new T.Vector2() }, onda: { value: 9 }, corpo: { value: new T.Vector2() }, oro: { value: 0 } };
  const liquido = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `
      uniform float t,onda,oro; uniform vec2 res,m,v,c,corpo;
      float campo(vec2 p){
        vec2 d=p-m; float k=exp(-dot(d,d)*5.);
        p+=d*k*.55-v*k*1.6;
        vec2 e=p-c; float r=length(e);
        p+=e/(r+.01)*.16*sin((r-onda*1.5)*11.)*exp(-pow((r-onda*1.5)*3.2,2.))*exp(-onda*1.1);
        vec2 q=p*1.15+vec2(t*.05,-t*.035);
        for(float i=1.;i<5.;i++){ q.x+=.62/i*sin(i*1.55*q.y+t*.21+i*1.3); q.y+=.58/i*cos(i*1.35*q.x-t*.17+i*2.1); }
        return .5+.5*sin(q.x*1.7+q.y*1.35);
      }
      void main(){
        vec2 p=(gl_FragCoord.xy*2.-res)/min(res.x,res.y);
        const float e=.012;
        float h=campo(p);
        vec3 n=normalize(vec3(h-campo(p+vec2(e,0)),h-campo(p+vec2(0,e)),e*1.7));
        vec3 l=normalize(vec3(-.45,.7,.62));
        float dif=max(dot(n,l),0.), lucido=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),26.);
        vec3 buio=vec3(.025,.008,.012), fondo=mix(vec3(.30,.0,.02),vec3(.32,.16,.0),oro), vivo=mix(vec3(.86,.05,.10),vec3(1.,.70,.12),oro);
        float s=smoothstep(.34,.98,h);
        vec3 col=mix(buio,fondo,smoothstep(.12,.7,h)); col=mix(col,vivo,s*s);
        col*=.5+.62*dif; col+=lucido*mix(vec3(.55,.10,.13),vec3(1.,.55,.5),s)*.5;
        vec2 a=(p-corpo)*vec2(1.25,.8); col+=mix(vec3(.62,.03,.07),vec3(.6,.36,.03),oro)*exp(-dot(a,a)*2.4);
        vec2 z=gl_FragCoord.xy/res; col*=mix(.42,1.,smoothstep(.0,.62,z.x*.8+z.y*.55));
        gl_FragColor=vec4(col,1.);
      }`,
  }));
  liquido.frustumCulled = false; liquido.renderOrder = -1; scena.add(liquido);

  // Ambiente + luce frontale = 1: di fronte i colori sono quelli esatti del file della skin.
  scena.add(new T.AmbientLight('#ffffff', Math.PI * .62));
  const luce = (col, i, x, y, z) => { const l = new T.DirectionalLight(col, i); l.position.set(x, y, z); scena.add(l); };
  luce('#ffffff', Math.PI * .5, -2.5, 4.5, 9); luce('#ff2b3c', 3, 7, 3, -5); luce('#ff2b3c', 3, -7, 2, -5);

  const drew = new T.Group(), testa = new T.Group(); scena.add(drew); drew.add(testa);
  const braccia = [], occhi = [];
  const velo = new T.MeshBasicMaterial({ color: ROSSO, transparent: true, opacity: 0, toneMapped: false });
  let pronto = false;

  /* La skin vera: base con le UV di Minecraft, secondo strato in rilievo pixel per pixel */
  const img = new Image();
  img.onload = () => {
    const c2 = document.createElement('canvas'); c2.width = c2.height = 64;
    const x2 = c2.getContext('2d'); x2.drawImage(img, 0, 0); const dati = x2.getImageData(0, 0, 64, 64).data;
    const trama = c => { const m = new T.CanvasTexture(c); m.magFilter = m.minFilter = T.NearestFilter; m.generateMipmaps = false; m.colorSpace = T.SRGBColorSpace; return m; };
    // Gli occhi stanno su piani propri: sulla testa si coprono col nero accanto, o il bianco spunta ai bordi da vicino.
    const c3 = document.createElement('canvas'); c3.width = c3.height = 64; const x3 = c3.getContext('2d'); x3.drawImage(img, 0, 0);
    for (const x of [9, 13]) x3.drawImage(img, x, 11, 2, 1, x, 12, 2, 1);
    const mappa = trama(c3), mappaOcchi = trama(c2);
    const mBase = new T.MeshLambertMaterial({ map: mappa }), mRilievo = new T.MeshLambertMaterial();
    const uv = (geo, faccia, x, y, w, h) => { const a = geo.attributes.uv, o = faccia * 4, U = v => v / 64, V = v => 1 - v / 64; a.setXY(o, U(x), V(y)); a.setXY(o + 1, U(x + w), V(y)); a.setXY(o + 2, U(x), V(y + h)); a.setXY(o + 3, U(x + w), V(y + h)); };
    // Ordine facce di BoxGeometry: +x, -x, +y, -y, +z, -z
    const facce = (x, y, w, h, d) => [[x + d + w, y + d, d, h], [x, y + d, d, h], [x + d, y, w, d], [x + d + w, y, w, d], [x + d, y + d, w, h], [x + 2 * d + w, y + d, w, h]];
    function parte(g, w, h, d, base, sopra, cx, cy) {
      const geo = new T.BoxGeometry(w, h, d); facce(...base, w, h, d).forEach((f, i) => uv(geo, i, ...f));
      const b = new T.Mesh(geo, mBase); b.position.set(cx, cy, 0); g.add(b);
      const cubi = [], G = w === 8 && h === 8 ? .5 : .25, K = [(w + 2 * G) / w, (h + 2 * G) / h, (d + 2 * G) / d], M = [w / 2, h / 2, d / 2];
      facce(...sopra, w, h, d).forEach(([fx, fy, fw, fh], i) => {
        for (let a = 0; a < fw; a++) for (let r = 0; r < fh; r++) {
          const k = ((fy + r) * 64 + fx + a) * 4; if (dati[k + 3] < 128) continue;
          const s = a + .5, q = r + .5, L = [[w / 2 + G / 2, h / 2 - q, d / 2 - s], [-w / 2 - G / 2, h / 2 - q, s - d / 2], [s - w / 2, h / 2 + G / 2, q - d / 2], [s - w / 2, -h / 2 - G / 2, d / 2 - q], [s - w / 2, h / 2 - q, d / 2 + G / 2], [w / 2 - s, h / 2 - q, -d / 2 - G / 2]][i];
          const asse = i >> 1, S = [...K]; L.forEach((_, n) => { if (n !== asse) L[n] *= K[n]; }); S[asse] = G; L[asse] = Math.sign(L[asse]) * (M[asse] + G / 2);
          cubi.push([L, S, dati[k], dati[k + 1], dati[k + 2]]);
        }
      });
      const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mRilievo, cubi.length), m = new T.Matrix4(), col = new T.Color();
      cubi.forEach(([L, S, R, V, B], i) => { m.makeScale(...S).setPosition(...L); im.setMatrixAt(i, m); im.setColorAt(i, col.setRGB(R / 255, V / 255, B / 255, T.SRGBColorSpace)); });
      im.position.copy(b.position); im.frustumCulled = false; g.add(im);
    }
    parte(testa, 8, 8, 8, [0, 0], [32, 0], 0, 4);
    parte(drew, 8, 12, 4, [16, 16], [16, 32], 0, -6);
    for (const [s, base, sopra] of [[-1, [40, 16], [40, 32]], [1, [32, 48], [48, 48]]]) {
      const b = new T.Group(); b.position.set(s * 5.5, -1.5, 0); drew.add(b); parte(b, 3, 12, 4, base, sopra, 0, -4.5); braccia.push(b);
    }
    parte(drew, 4, 12, 4, [0, 16], [0, 32], -2, -18); parte(drew, 4, 12, 4, [16, 48], [0, 48], 2, -18);
    for (const [s, x] of [[-1, 9], [1, 13]]) {
      const geo = new T.PlaneGeometry(2, 1); uv(geo, 0, x, 12, 2, 1);
      const o = new T.Mesh(geo, new T.MeshBasicMaterial({ map: mappaOcchi, color: new T.Color(1.3, 1.3, 1.3), toneMapped: false })); o.position.set(s * 2, 3.5, 4.02);
      const v = new T.Mesh(geo, velo); v.position.copy(o.position); v.renderOrder = 1; testa.add(o, v); occhi.push(v);
    }
    pronto = true; riparti();
  };
  img.src = SKIN;

  const punta = { x: -.3, y: .2, sx: -.3, sy: .2 }, eyeW = new T.Vector3(), raggio = new T.Raycaster();
  let p = 0, meta = 0, visto = true, raf = 0, prima = 0, t = 0, rabbia = 0, colpi = 0, oro = false, saluto = 2.8, fotogrammi = 0, somma = 0, nitidezza = 1.5;
  const liscia = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const inQuadro = (x, y, dest) => { const a = cam.aspect; return dest.set(x * Math.max(a, 1), y * Math.max(1 / a, 1)); };

  function quadro(ora) {
    const dt = Math.min(.05, (ora - prima) / 1000 || 0); prima = ora; t += calmo ? 0 : dt;
    // Dispositivo lento (sotto i 45 fps in media): meno pixel, stessa scena.
    if (nitidezza > 1 && t > 2) { somma += dt; if (++fotogrammi === 90) { if (somma / 90 > 1 / 45) { nitidezza = 1; misura(); } fotogrammi = somma = 0; } }
    // L'animazione insegue lo scroll invece di saltare a ogni scatto della rotellina.
    p += (meta - p) * (1 - Math.exp(-dt * 9)); if (Math.abs(meta - p) < .0005) p = meta;
    hero.style.setProperty('--p', p); hero.classList.toggle('via-intro', p > .25); hero.classList.toggle('dentro', p > .16 && p < .7);
    const f = 1 - Math.exp(-dt * 6), ox = punta.sx, oy = punta.sy; punta.sx += (punta.x - ox) * f; punta.sy += (punta.y - oy) * f;
    u.t.value = t + 7; u.onda.value += dt; inQuadro(punta.sx, punta.sy, u.m.value);
    u.v.value.lerp(new T.Vector2(punta.sx - ox, punta.sy - oy).multiplyScalar(4), .12);

    if (pronto) {
      const libero = 1 - liscia(0, .42, p), vw = 2 * tan * D0 * cam.aspect;
      drew.rotation.y = -.3 * libero * (cam.aspect < .9 ? .6 : 1);
      testa.rotation.y = libero * (Math.atan2(punta.sx * vw / 2 - drew.position.x, 7) * .8 - drew.rotation.y); testa.rotation.x = libero * -Math.atan2(punta.sy * 3.2 - .6, 8);
      rabbia = Math.max(0, rabbia - dt); testa.rotation.z = rabbia && !calmo ? Math.sin(t * 60) * .035 * Math.min(1, rabbia) : 0;
      const r = Math.sin(t * 1.6) * libero;
      braccia.forEach((b, i) => { b.rotation.set(r * .05 * (i ? 1 : -1), 0, (i ? 1 : -1) * (.04 + r * .012)); });
      if (saluto > 0 && !calmo && p < .02) { saluto -= dt; const e = liscia(0, .5, saluto) * liscia(2.8, 2.2, saluto); braccia[0].rotation.z = -.04 - e * (2.5 + Math.sin(t * 9) * .22); }
      drew.updateMatrixWorld(true); occhi[1].getWorldPosition(eyeW);
      // Verso l'occhio a velocità costante, finché il suo rosso riempie lo schermo.
      const a = liscia(0, .42, p), z = p * p * (1.6 - .6 * p);
      cam.position.set(eyeW.x * a + punta.sx * .3 * libero, eyeW.y * a + punta.sy * .15 * libero, p > 0 ? eyeW.z * a + D0 * Math.pow(.09 / D0, z) : D0);
      const verso = liscia(.06, .3, p); velo.color.copy(oro && verso === 0 && !rabbia ? ORO : ROSSO);
      velo.opacity = Math.max(verso, Math.min(1, rabbia), oro ? 1 : 0);
    }
    render.render(scena, cam);
    if (visto && !calmo) raf = requestAnimationFrame(quadro);
  }
  function riparti() { cancelAnimationFrame(raf); raf = requestAnimationFrame(quadro); }
  function misura() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    render.setPixelRatio(Math.min(devicePixelRatio, nitidezza)); render.setSize(w, h, false); render.getDrawingBufferSize(u.res.value);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const alto = cam.aspect < .9, vw = 2 * tan * D0 * cam.aspect;
    drew.scale.setScalar(alto ? .17 : .27); drew.position.set(alto ? 0 : vw * .27, alto ? 1.35 : -.05, 0);
    inQuadro(drew.position.x / (vw / 2), drew.position.y / (tan * D0), u.corpo.value);
    riparti();
  }
  function scorri() {
    if (calmo) return;
    // Il rosso riempie lo schermo verso p = 0,8: lo zoom si chiude mentre sale la sezione dopo, senza vuoti.
    meta = Math.min(1, Math.max(0, scrollY / (($('#canali').offsetTop - innerHeight) * 1.1)));
  }
  function onda(x, y) { inQuadro(x, y, u.c.value); u.onda.value = 0; if (calmo) riparti(); }
  addEventListener('scroll', scorri, { passive: true }); scorri();
  addEventListener('pointermove', e => { punta.x = e.clientX / innerWidth * 2 - 1; punta.y = 1 - e.clientY / innerHeight * 2; }, { passive: true });
  canvas.addEventListener('click', e => {
    const n = new T.Vector2(e.clientX / canvas.clientWidth * 2 - 1, 1 - e.clientY / canvas.clientHeight * 2);
    onda(n.x, n.y); raggio.setFromCamera(n, cam);
    if (raggio.intersectObject(testa).length && ++colpi % 3 === 0) { rabbia = 2.5; segreto('testa'); }
  });
  new IntersectionObserver(([e]) => { visto = e.isIntersecting; if (visto) riparti(); else cancelAnimationFrame(raf); }).observe(hero);
  window.Scena = { onda: () => onda(0, 0), oro() { oro = true; u.oro.value = 1; if (calmo) riparti(); } };
  new ResizeObserver(misura).observe(canvas);
  mostraSegreti();
} catch (e) {
  console.warn('3D non disponibile, uso il ritratto:', e.message);
  document.documentElement.classList.add('no3d');
}
