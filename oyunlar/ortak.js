/* Patara Oyunları · BIOBUZZ · ortak motor.
   Patara bilgisayara klavye ve fare olarak bağlanır; pedleri şu tuşları gönderir:
   sol kol ↑ ↓ ← →, sağ kol Space · Enter · sol tık · sağ tık (alt pinler W A S D da okların yerine geçer).
   Oyunlar yalnızca bu girişleri kullanır: muza, elmaya, kaşığa dokunarak oynanabilsin.
   Kullanım: OYUN.baslat({ ad, tuslar, menu(), menuTus(a), kur(), guncelle(dt, t), ciz(K, t), ... }) */
(function () {
  const W = 960, H = 600;
  const O = (window.OYUN = { W, H });
  const C = PT.C;
  const $ = (s) => document.querySelector(s);

  /* ── tuval: 960 × 600 mantıksal, pencereye sığar ── */
  const cv = $('#oyun'), kutu = $('.kutu'), sahne = $('.sahne');
  let ctx = null, K = null;
  /* çizimlerin gideceği tuval (oyun listesi küçük resimler için başka tuvallere çizer) */
  O.tuval = (el) => { ctx = O.ctx = el.getContext('2d'); K = O.K = PT.Ink(ctx); return K; };
  if (cv) O.tuval(cv);
  let dpr = 1;
  function sigdir() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = sahne.getBoundingClientRect(), s = Math.max(0.2, Math.min((r.width - 16) / W, (r.height - 12) / H));
    cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr);
    cv.style.width = `${Math.round(W * s)}px`; cv.style.height = `${Math.round(H * s)}px`;
    kutu.style.width = cv.style.width; kutu.style.height = cv.style.height;
    O.olcek = s * dpr;
  }
  addEventListener('resize', sigdir); sigdir();

  /* ── giriş: Patara'nın pedleri = klavye tuşları ve fare düğmeleri ── */
  const HARITA = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right', ' ': 'space', Spacebar: 'space', Enter: 'enter' };
  const held = {}, gelen = [];
  let kare = [];
  const yak = (a, on) => { const el = document.querySelector(`.pedler [data-a="${a}"]`); if (el) el.classList.toggle('bas', on); };
  const yaziAlani = (e) => e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || yaziAlani(e)) return;
    const a = HARITA[e.key];
    if (!a) { if (e.key === 'Escape') gelen.push({ a: 'esc', t: performance.now() }); return; }
    e.preventDefault();
    if (!e.repeat) gelen.push({ a, t: performance.now() });
    held[a] = true; yak(a, true);
  });
  addEventListener('keyup', (e) => { const a = HARITA[e.key]; if (a) { held[a] = false; yak(a, false); } });
  const fareA = (e) => (e.button === 0 ? 'click' : e.button === 2 ? 'rclick' : null);
  /* Fare (Patara'nın L CLICK / R CLICK pedleri) ile ekrana parmakla dokunmak ayrı tutulur: iPad'de Safari parmak
     dokunuşunu fare tıkı olarak da bildirir. O.dokunTik = true ise (BIOBUZZ oyunları) dokunuş sol tık sayılır;
     OYUN.baslat ile kurulan oyunlarda false: dokunuş yalnızca 'dokun' olur (başlat, devam), ped sayılmaz. */
  O.dokunTik = true;
  addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('a, button')) return; // bağlantılara tıklamak oyunu etkilemesin
    const parmak = e.pointerType === 'touch' || e.pointerType === 'pen';
    const a = parmak ? (O.dokunTik ? 'click' : 'dokun') : fareA(e);
    if (!a) return;
    e.preventDefault(); gelen.push({ a, t: performance.now() });
    held[a] = true; if (a !== 'dokun') yak(a, true);   // 'dokun' da basılı tutulur (Sakin Ol: parmakla basılı tut)
  });
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') { held.dokun = false; held.click = false; yak('click', false); return; }
    const a = fareA(e); if (a) { held[a] = false; yak(a, false); }
  });
  addEventListener('pointercancel', () => { held.click = false; held.dokun = false; yak('click', false); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', () => Object.keys(held).forEach((a) => { held[a] = false; yak(a, false); }));
  /* bu karede basılan tuşlar (tuşun basıldığı an da gelir: ritim oyunu için) */
  /* Phaser sahneleri kendi döngüsünde her karede bir kez çağırır */
  O.kareAl = () => { kare = gelen.splice(0); return kare; };
  O.bas = (...as) => kare.some((x) => as.includes(x.a));
  O.basilar = () => kare;
  O.basili = (a) => !!held[a];

  /* ped şeridi: oyunun kullandığı pedler parlak, ötekiler soluk */
  const PEDLER = [['up', '↑ UP'], ['down', '↓ DOWN'], ['left', '← LEFT'], ['right', '→ RIGHT'], null, ['space', 'SPACE'], ['enter', 'ENTER'], ['click', 'SOL TIK'], ['rclick', 'SAĞ TIK']];
  O.pedSeridi = (kullan) => {
    const el = $('.pedler'); if (!el) return;
    el.innerHTML = '<span class="baslik">Patara pedleri</span>' + PEDLER.map((p) => (p ? `<span class="ped${kullan.includes(p[0]) ? ' kullan' : ''}" data-a="${p[0]}">${p[1]}</span>` : '<span class="ayrac"></span>')).join('');
  };

  /* ── ses: sentezlenmiş, dosya yok ── */
  let ac = null;
  /* iPad / iPhone Safari sesi yalnızca bir dokunuşun ya da tuşun olay işleyicisinde açar: ilk dokunuşta ya da
     tuşta ses bağlamını kur, sürdür ve sessiz bir an çal (Safari'nin kilidi böyle açılır). */
  const sesKilidi = () => {
    if (!O.sesAcik || (ac && ac.state === 'running')) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running') ac.resume();
      const kaynak = ac.createBufferSource(); kaynak.buffer = ac.createBuffer(1, 1, 22050); kaynak.connect(ac.destination); kaynak.start(0);
    } catch (e) { /* ses yok */ }
  };
  ['pointerdown', 'touchend', 'keydown'].forEach((t) => addEventListener(t, sesKilidi, { capture: true, passive: true }));
  O.sesAcik = true;
  const actx = () => {
    if (!O.sesAcik) return null;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  };
  O.ton = (f, d = 0.12, tip = 'sine', g = 0.1, at = 0, kay = 0) => {
    const a = actx(); if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), v = a.createGain();
    o.type = tip; o.frequency.setValueAtTime(f, t);
    if (kay) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * kay), t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(a.destination); o.start(t); o.stop(t + d + 0.03);
  };
  const NOTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]; // pentatonik
  O.ses = {
    tik: () => O.ton(880, 0.05, 'triangle', 0.05),
    pop: () => O.ton(520, 0.09, 'triangle', 0.09, 0, 1.6),
    iyi: () => { O.ton(660, 0.12, 'triangle', 0.09); O.ton(990, 0.16, 'triangle', 0.09, 0.09); },
    kotu: () => O.ton(200, 0.22, 'sawtooth', 0.045, 0, 0.7),
    zafer: () => [523, 659, 784, 1047].forEach((f, i) => O.ton(f, 0.2, 'triangle', 0.08, i * 0.09)),
    vız: () => O.ton(190 + Math.random() * 30, 0.08, 'sawtooth', 0.018, 0, 1.15),
    vurus: () => { O.ton(140, 0.14, 'sine', 0.16, 0, 0.35); },
    zil: () => O.ton(2400, 0.03, 'square', 0.012),
    nota: (i, d = 0.3) => O.ton(NOTA[((i % NOTA.length) + NOTA.length) % NOTA.length], d, 'triangle', 0.11),
  };
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : O.sesAcik && ac.resume(); });

  /* ── panel: menü, seviye sonu, oyun sonu ── */
  const panel = $('#panel');
  const dokunmatik = window.matchMedia && matchMedia('(pointer: coarse)').matches;   // iPad, telefon
  O.panel = (html) => {
    if (html == null) { panel.hidden = true; return; }
    if (dokunmatik && !O.dokunTik && html.includes('class="basla"')) html += '<p class="dokun-not">Ekrana dokunarak da başlayabilirsin.</p>';
    panel.innerHTML = `<div class="kart">${html}</div>`; panel.hidden = false;
  };
  O.tusHTML = (liste) => `<ul class="tuslar">${liste.map(([k, l]) => `<li>${k.map((x) => `<span class="ped">${x}</span>`).join(' ')}<span>${l}</span></li>`).join('')}</ul>`;

  /* ── yazı yardımcıları ── */
  O.yaz = (s, x, y, o = {}) => {
    ctx.font = o.mono ? `500 ${o.boy || 14}px "JetBrains Mono", ui-monospace, monospace` : `${o.boy || 24}px "Caveat Brush", "Comic Sans MS", cursive`;
    ctx.fillStyle = o.renk || C.INK; ctx.textAlign = o.hiza || 'left'; ctx.textBaseline = o.taban || 'alphabetic';
    if (o.kontur) { ctx.lineWidth = o.kontur; ctx.strokeStyle = o.konturRenk || C.SHEET; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
    ctx.fillText(s, x, y);
  };
  O.etiket = (s, x, y, o = {}) => {
    ctx.font = `500 ${o.boy || 13}px "JetBrains Mono", ui-monospace, monospace`;
    const w = ctx.measureText(s).width + 16, h = (o.boy || 13) + 11;
    ctx.fillStyle = o.zemin || C.SHEET; ctx.strokeStyle = C.INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = o.renk || C.INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y + 1);
    return w;
  };
  O.kagit = (zemin = C.SHEET) => {
    ctx.fillStyle = zemin; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(23,20,17,.06)';
    for (let x = 30; x < W; x += 30) for (let y = 30; y < H; y += 30) ctx.fillRect(x - 1, y - 1, 2, 2);
  };

  /* ═════════ ÇİZİMLER: arı, çiçek, kovan, petek ═════════ */
  O.TUR = {
    elma: { ad: 'Elma', meyve: 'elma', yaprak: '#f6d3df', orta: '#f2cf4a', renk: '#e58aa6' },
    cilek: { ad: 'Çilek', meyve: 'çilek', yaprak: '#fffaf0', orta: '#f2cf4a', renk: '#e0413a' },
    kabak: { ad: 'Kabak', meyve: 'kabak', yaprak: '#f2b632', orta: '#d9821e', renk: '#e8862a' },
    aycicegi: { ad: 'Ayçiçeği', meyve: 'çekirdek', yaprak: '#f6c42b', orta: '#5a3a1c', renk: '#f6c42b' },
    lavanta: { ad: 'Lavanta', yaprak: '#9a7fd1', orta: '#7a5fb1', renk: '#9a7fd1' },
    gelincik: { ad: 'Gelincik', yaprak: '#d9412f', orta: '#1d1a17', renk: '#d9412f' },
  };
  const PETAL = 'M0 -6 C -11 -12 -12 -30 0 -36 C 12 -30 11 -12 0 -6 Z';
  const BUD = 'M0 -30 C -12 -24 -13 -6 0 0 C 13 -6 12 -24 0 -30 Z';
  const SEPAL = 'M0 0 C -10 -4 -14 -12 -12 -18 C -6 -12 -2 -10 0 -4 C 2 -10 6 -12 12 -18 C 14 -12 10 -4 0 0 Z';
  const LEAF = 'M0 0 C 8 -10 22 -12 30 -6 C 22 4 8 6 0 0 Z';

  /* sap: (x, yer) → (x, y) baş; başın merkezi (x, y) */
  O.sap = (x, y, yer, o = {}) => {
    const g = Math.min(18, (yer - y) * 0.12);
    ctx.strokeStyle = C.INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, yer); ctx.quadraticCurveTo(x + g, (y + yer) / 2, x, y); ctx.stroke();
    ctx.strokeStyle = o.renk || '#6aa84f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x, yer); ctx.quadraticCurveTo(x + g, (y + yer) / 2, x, y); ctx.stroke();
    if (yer - y > 60) { K.at(x + g * 0.5, (y + yer) / 2 + 14, 1, () => K.shape(LEAF, { lit: '#7cb85a', w: 2 })); K.at(x + g * 0.4, (y + yer) / 2 + 34, 1, () => K.mirror(0, () => K.shape(LEAF, { lit: '#6aa84f', w: 2 }))); }
  };
  /* çiçek başı: durum 'cicek' (açmış, poleni var) · 'tomurcuk' · 'meyve' · 'bos' (poleni alınmış) */
  O.cicek = (tur, x, y, o = {}) => {
    const T = O.TUR[tur], s = o.s || 1, t = K.t || 0, dur = o.durum || 'cicek';
    K.at(x, y, s, () => {
      if (dur === 'tomurcuk') {
        K.at(0, 14, 1, () => { K.shape(BUD, { lit: PT.mix(T.renk, '#9cc46a', 0.35), w: 2.4 }); K.shape(SEPAL, { lit: '#5e9b3f', w: 2 }); });
        return;
      }
      if (dur === 'meyve') { O.meyve(tur, 0, 0, 1); return; }
      if (tur === 'lavanta') {
        for (let i = 0; i < 6; i++) { const yy = 26 - i * 11, sw = Math.sin(t * 2 + i) * 1.2; K.oval(sw - 6, yy, 6.5, 5, T.yaprak); K.oval(sw + 6, yy - 4, 6.5, 5, PT.mix(T.yaprak, '#ffffff', 0.15)); }
        ctx.strokeStyle = C.INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 32); ctx.lineTo(0, -38); ctx.stroke();
        if (dur === 'cicek' && !o.polensiz) for (let i = 0; i < 5; i++) K.dot(Math.sin(i * 2.1 + t) * 9, 20 - i * 12, 2, '#ffd84a');
        return;
      }
      const n = tur === 'aycicegi' ? 12 : tur === 'gelincik' ? 4 : 6, sk = tur === 'aycicegi' ? 1.02 : tur === 'gelincik' ? 1.25 : 0.9;
      for (let i = 0; i < n; i++) K.rot(0, 0, (i / n) * Math.PI * 2 + (o.don || 0), () => K.at(0, 0, sk, () => K.shape(PETAL, { lit: T.yaprak, w: 2, hatchK: 0.5, trace: false })));
      const r = tur === 'aycicegi' ? 15 : 9;
      K.circle(0, 0, r, { lit: T.orta, w: 2.2, hatch: false, speck: tur === 'aycicegi' ? { n: 26, r: 1.4, color: 'rgba(0,0,0,.35)' } : null });
      if (dur === 'cicek' && !o.polensiz) for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 0.6; K.dot(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3), 2.2, '#ffe27a'); }
      if (o.yuz) K.face(0, -1, { s: 0.45, state: o.yuz, gap: 6, brows: false, blush: false });
    });
  };
  /* tozlaşmadan sonra gelen meyve */
  O.meyve = (tur, x, y, s = 1) => K.at(x, y, s, () => {
    if (tur === 'elma') { K.circle(0, 2, 17, { lit: '#d9463a', w: 2.4 }); K.line('M0 -14 Q 2 -22 6 -24', { w: 3, color: '#6b4423', trace: false }); K.at(4, -20, 0.5, () => K.shape(LEAF, { lit: '#6aa84f', w: 2 })); }
    else if (tur === 'cilek') { K.shape('M0 20 C -18 8 -20 -12 -8 -14 C -3 -15 0 -12 0 -12 C 0 -12 3 -15 8 -14 C 20 -12 18 8 0 20 Z', { lit: '#e0413a', w: 2.4, speck: { n: 14, r: 1.3, color: '#ffe27a' } }); K.shape(SEPAL, { lit: '#5e9b3f', w: 1.8 }); }
    else if (tur === 'kabak') { K.ellipse(0, 4, 22, 16, { lit: '#e8862a', w: 2.4 }); K.line('M-8 -10 Q -12 4 -8 18 M8 -10 Q 12 4 8 18', { w: 1.6, alpha: 0.6, trace: false }); K.line('M0 -12 L 2 -20', { w: 4, color: '#5e7a2f', trace: false }); }
    else { K.circle(0, 0, 18, { lit: '#7a5230', w: 2.4, speck: { n: 40, r: 1.6, color: 'rgba(255,240,200,.55)' } }); for (let i = 0; i < 12; i++) K.rot(0, 0, (i / 12) * Math.PI * 2, () => K.at(0, 0, 0.55, () => K.shape(PETAL, { fill: '#f6c42b', w: 1.4, trace: false }))); }
  });

  /* arı: merkez (x, y); o = { s, yon (1 sağa, -1 sola), kanat (çırpma evresi), durum, polen: [renkler], nektar, renk } */
  const KARIN = PT.el(-8, 2, 25, 17), BAS = PT.el(19, -3, 13, 12.5), KANAT1 = PT.el(0, -15, 15, 9), KANAT2 = PT.el(-12, -13, 12, 7.5);
  const IGNE = 'M-32 4 L -40 6 L -32 9 Z';
  O.ari = (x, y, o = {}) => {
    const s = o.s || 1, yon = o.yon || 1, t = K.t || 0, kn = o.kanat ?? t * 28;
    K.at(x, y, s, () => {
      const ciz = () => {
        // arka kanatlar
        const k = 0.35 + 0.65 * Math.abs(Math.sin(kn));
        ctx.save(); ctx.translate(-4, -10); ctx.scale(1, k); ctx.translate(4, 10);
        K.shape(KANAT2, { fill: 'rgba(210,235,250,.7)', w: 1.8, trace: false });
        ctx.restore();
        // bacaklar
        ctx.strokeStyle = C.INK; ctx.lineWidth = 2; ctx.lineCap = 'round';
        [[-14, 14, -18, 24], [-4, 16, -6, 26], [6, 14, 8, 24]].forEach(([a, b, c2, d]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke(); });
        K.shape(IGNE, { fill: C.INK, w: 1.4, trace: false });
        K.shape(KARIN, { lit: o.renk || '#f4c430', w: 2.6, inside: () => { ctx.fillStyle = '#2b2118'; [-22, -10, 2].forEach((bx) => ctx.fillRect(bx, -20, 6.5, 44)); } });
        K.shape(BAS, { lit: o.renk || '#f4c430', w: 2.4, hatchK: 0.6 });
        // anten
        ctx.strokeStyle = C.INK; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(20, -14); ctx.quadraticCurveTo(22, -28, 30, -30); ctx.moveTo(14, -14); ctx.quadraticCurveTo(12, -27, 18, -32); ctx.stroke();
        K.dot(30, -30, 2.6); K.dot(18, -32, 2.6);
        K.face(22, -3, { s: 0.5, gap: 5.5, state: o.durum || 'idle', ph: o.ph || 0, brows: o.durum === 'think' || o.durum === 'surprised', look: 0.6 });
        // polen sepetleri (arka bacakta) ve nektar damlası
        (o.polen || []).slice(0, 3).forEach((col, i) => { K.circle(-16 + i * 7, 22 + (i % 2) * 2, 5, { fill: col, w: 1.6, trace: false }); });
        if (o.nektar) K.shape('M8 22 C 2 30 4 36 8 36 C 12 36 14 30 8 22 Z', { lit: '#f0a72a', w: 1.6, trace: false });
        // ön kanat
        ctx.save(); ctx.translate(0, -8); ctx.scale(1, k); ctx.translate(0, 8);
        K.shape(KANAT1, { fill: 'rgba(225,242,255,.78)', w: 2, trace: false, inside: () => { ctx.strokeStyle = 'rgba(23,20,17,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10, -15); ctx.lineTo(10, -16); ctx.stroke(); } });
        ctx.restore();
      };
      if (yon < 0) K.mirror(0, ciz); else ciz();
    });
  };

  /* hasır kovan: taban ortası (x, y) */
  const KOVAN = 'M-54 0 C -58 -40 -40 -84 0 -88 C 40 -84 58 -40 54 0 Z';
  O.kovan = (x, y, s = 1, o = {}) => K.at(x, y, s, () => {
    K.shape('M-66 0 L 66 0 L 62 12 L -62 12 Z', { lit: '#9c6b3c', w: 2.4 });
    K.shape(KOVAN, { lit: '#d9a441', w: 2.8, inside: () => {
      ctx.strokeStyle = 'rgba(90,60,20,.55)'; ctx.lineWidth = 2;
      for (let yy = -78; yy < 0; yy += 13) { ctx.beginPath(); ctx.moveTo(-60, yy); ctx.quadraticCurveTo(0, yy + 5, 60, yy); ctx.stroke(); }
    } });
    K.ellipse(0, -12, 13, 9, { fill: '#2b2118', w: 2, hatch: false, trace: false });
    if (o.parla) { ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * Math.sin((K.t || 0) * 6); K.oval(0, -40, 70, 56, '#ffe27a'); ctx.restore(); }
  });

  /* altıgen petek gözü */
  O.petek = (x, y, r, dolu, o = {}) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; i ? ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
    ctx.closePath();
    ctx.fillStyle = dolu ? (o.renk || '#f4b82a') : (o.bos || 'rgba(244,196,48,.16)'); ctx.fill();
    ctx.strokeStyle = o.cizgi || C.INK; ctx.lineWidth = o.kalin || 2; ctx.stroke();
  };

  /* tepeler: yatay kaydırmalı, döşenebilir (genişlik 960) */
  const UST1 = 'M0 470 C 120 430 220 440 320 468 C 430 498 520 430 640 432 C 760 434 860 470 960 470';
  const UST2 = 'M0 520 C 140 500 260 512 380 530 C 500 548 620 506 760 508 C 860 510 920 520 960 520';
  O.tepeler = (kay = 0) => {
    [[UST1, 0.35, '#b9d38f'], [UST2, 0.7, '#8fbf63']].forEach(([ust, p, col]) => {
      const off = -((kay * p) % W);
      // dolgu kenarsız, yalnız üst çizgi çizilir: döşemeler arasında dikey çizgi kalmasın
      for (let i = 0; i < 2; i++) K.at(off + i * W - 0.5, 0, 1, () => { K.shape(ust + ' L 961 600 L -1 600 Z', { lit: col, w: 0, hatchK: 0.5 }); K.line(ust, { w: 2.2, trace: false }); });
    });
  };

  /* mürekkep çizimini Phaser dokusuna çevir: ciz(K) w×h kutuya (R kat çözünürlük) çizer */
  O.doku = (sahne, ad, w, h, ciz, R = 2) => {
    const el = document.createElement('canvas'); el.width = Math.ceil(w * R); el.height = Math.ceil(h * R);
    const eski = [ctx, K], K2 = O.tuval(el); O.ctx.setTransform(R, 0, 0, R, 0, 0); K2.t = 0;
    ciz(K2, O.ctx);
    if (eski[0]) { ctx = O.ctx = eski[0]; K = O.K = eski[1]; }
    if (sahne.textures.exists(ad)) sahne.textures.remove(ad);
    sahne.textures.addCanvas(ad, el);
    return ad;
  };

  /* mürekkep çizimini bir kez ekran dışı tuvale çiz (her karede yeniden çizmemek için): { img, w, h } */
  O.onbellek = (w, h, ciz, R = 2) => {
    const el = document.createElement('canvas'); el.width = Math.ceil(w * R); el.height = Math.ceil(h * R);
    const eski = [ctx, K], K2 = O.tuval(el); O.ctx.setTransform(R, 0, 0, R, 0, 0); K2.t = 0;
    ciz(K2, O.ctx);
    if (eski[0]) { ctx = O.ctx = eski[0]; K = O.K = eski[1]; }
    return { img: el, w, h };
  };
  /* önbellekteki çizimi koy: (x, y) çapa noktası, ax/ay çapanın görüntüdeki yeri (0–1), sx/sy ölçek */
  O.koy = (r, x, y, o = {}) => {
    const sx = o.sx ?? o.s ?? 1, sy = o.sy ?? o.s ?? 1, w = r.w * sx, h = r.h * sy;
    if (o.alfa != null) ctx.globalAlpha = o.alfa;
    ctx.drawImage(r.img, x - w * (o.ax ?? 0.5), y - h * (o.ay ?? 0.5), w, h);
    ctx.globalAlpha = 1;
  };
  /* en iyi skor: tarayıcıda saklanır (gizli pencerede ya da kapalıysa sessizce geçer) */
  O.rekor = (ad, yeni) => {
    let eski = 0;
    try { eski = +(localStorage.getItem(`patara-oyun:${ad}`) || 0); } catch (e) { /* depolama yok */ }
    if (yeni != null && yeni > eski) { try { localStorage.setItem(`patara-oyun:${ad}`, String(yeni)); } catch (e) { /* depolama yok */ } return { eski, yeni: true }; }
    return { eski, yeni: false };
  };

  /* ── oyun döngüsü: menu → oyna → bitti ── */
  O.baslat = (G) => {
    O.G = G;
    O.dokunTik = false;          // bu oyunlarda parmak dokunuşu ped (sol tık) değil, yalnızca başlat / devam
    O.pedSeridi(G.tuslar || []);
    let durum = 'menu', son = performance.now(), t0 = performance.now(), kilit = 0;
    O.durum = () => durum;
    const menuGoster = () => { durum = 'menu'; O.panel(G.menu()); };
    O.menuYenile = () => durum === 'menu' && O.panel(G.menu());
    O.oyna = () => { durum = 'oyna'; O.panel(null); G.kur && G.kur(); kilit = performance.now() + 250; };
    O.bitir = (html) => { durum = 'bitti'; O.panel(html + `<p class="basla">${G.tekrarYazi || 'SPACE: tekrar oyna · ENTER: oyun listesi'}</p>`); kilit = performance.now() + 900; };
    O.ara = (html, devam) => { durum = 'ara'; O.panel(html); O._devam = devam; kilit = performance.now() + 700; }; // seviye arası
    menuGoster();
    function dongu(now) {
      const dt = Math.min(0.05, (now - son) / 1000); son = now;
      const t = (now - t0) / 1000;
      kare = gelen.splice(0);
      if (now < kilit) kare = [];
      try {
        if (durum === 'menu') {
          for (const x of kare) { if (G.menuTus && G.menuTus(x.a)) { O.menuYenile(); continue; } if (['space', 'enter', 'click', 'dokun', ...(G.baslaTus || [])].includes(x.a)) { O.ses.pop(); O.oyna(); break; } if (x.a === 'esc') location.href = './'; }
        } else if (durum === 'oyna') {
          if (O.bas('esc')) menuGoster(); else G.guncelle(dt, t);
        } else if (durum === 'ara') {
          if (O.bas('space', 'enter', 'click', 'dokun', ...(G.baslaTus || []))) { durum = 'oyna'; O.panel(null); O.ses.pop(); const f = O._devam; O._devam = null; f && f(); }
        } else if (durum === 'bitti') {
          if (O.bas('space', 'click', 'dokun', ...(G.baslaTus || []))) { O.ses.pop(); O.oyna(); } else if (O.bas(...(G.listeTus || ['enter']), 'esc')) location.href = './';
        }
        ctx.setTransform(O.olcek, 0, 0, O.olcek, 0, 0);
        K.t = t;
        G.ciz(K, t, durum);
      } catch (err) { console.error(err); }
      requestAnimationFrame(dongu);
    }
    requestAnimationFrame(dongu);
  };
})();
