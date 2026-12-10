/* Ritim Kaplumbağası · notalar şeritlerden düşer, çizgiye geldiğinde doğru pede dokun: melodiyi sen çalarsın.
   Şeritler: ← ↓ ↑ → (pes sesten tize) ve SPACE (davul). Ekrandaki Patara'nın piyanosunda çalınan nota yanar;
   oyun sonunda şarkının notaları yazılır: aynı ezgiyi kartın dokunmatik piyanosunda da çalabilirsin.
   Şarkılar: telifsiz halk ezgileri ve klasikler + bir özgün Patara ezgisi. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H;
  const SERIT = ['left', 'down', 'up', 'right', 'space'];
  const SX = [330, 420, 510, 600, 730];                    // şerit ortaları
  const OK = { left: '←', down: '↓', up: '↑', right: '→', space: 'SPACE' };
  const RENK = { left: '#e58aa6', down: '#5b9bd5', up: '#6aa84f', right: '#e8a33d', space: '#9a7fd1' };
  const CIZGI = 506;                                       // vuruş çizgisi
  const MUKEMMEL = 0.09, IYI = 0.18;                       // saniye: çocuklar için geniş pencere
  const FREK = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const NOTA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SOLFEJ = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
  /* "C4:1" = nota:vuruş · "R:1" = sus · "D" = davul (SPACE) vuruşla birlikte, nota sürmez */
  const midi = (n) => 12 * (+n.slice(-1) + 1) + NOTA[n[0]];
  const SARKILAR = [
    { ad: 'Küçük Yıldız', kaynak: "Fransız halk ezgisi “Ah! vous dirai-je, maman” (18. yüzyıl)", bpm: 92, sure: 2.1, zor: 1,
      ezgi: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
    { ad: 'Neşeye Övgü', kaynak: 'Beethoven, 9. Senfoni (1824)', bpm: 104, sure: 1.9, zor: 1,
      ezgi: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2 D4 D4 E4 C4 D4 E4:0.5 F4:0.5 E4 C4 D4 E4:0.5 F4:0.5 E4 D4 C4 D4 G3:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2' },
    { ad: 'Frère Jacques', kaynak: 'Fransız halk şarkısı (18. yüzyıl)', bpm: 112, sure: 1.7, zor: 2,
      ezgi: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
    { ad: 'Patara Dansı', kaynak: 'Özgün ezgi: Patara için', bpm: 116, sure: 1.5, zor: 3, davul: true,
      ezgi: 'C4 E4 G4 E4 A4 G4 E4 C4 D4 F4 A4 F4 G4:2 R:2 E4 G4 C5 G4 A4 G4 E4 D4 C4 E4 D4 B3 C4:2 R:2 G4 G4 A4 G4 E4:0.5 F4:0.5 G4 E4 C4 D4 D4 E4 F4 E4:2 R:2 C5 B4 A4 G4 F4 E4 D4 B3 C4 E4 G4 E4 C4:2 R:2' },
  ];
  const seritSec = (m) => (m <= 62 ? 0 : m <= 65 ? 1 : m <= 69 ? 2 : 3);   // pes → ←, tiz → →
  function notalar(s, carpan = 1) {
    const spb = 60 / (s.bpm * carpan), liste = [];
    let b = 0;
    for (const tok of s.ezgi.split(/\s+/)) {
      const [n, d] = tok.split(':'), dur = +(d || 1);
      if (n !== 'R') { const m = midi(n); liste.push({ t: b * spb, m, ad: n.slice(0, -1), serit: seritSec(m), sure: dur * spb }); }
      b += dur;
    }
    if (s.davul) for (let k = 0; k < b; k += 2) liste.push({ t: k * spb, davul: true, serit: 4, sure: spb });   // her iki vuruşta bir davul
    liste.sort((a, c) => a.t - c.t);
    return { liste, vurus: b, spb };
  }

  let secili = 0, S = null, yavas = false;                   // yavaş: tempo ×0.8, notalar daha uzun düşer
  let SP = null;
  const yildizHTML = (n) => `<span class="yildiz">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
  function kur() {
    hazirla();
    const s = SARKILAR[secili], n = notalar(s, yavas ? 0.8 : 1);
    const gecikme = 4 * n.spb + 0.6;              // dört vuruşluk sayım
    S = { s, ...n, bas: performance.now() / 1000 + gecikme, puan: 0, seri: 0, enSeri: 0, muk: 0, iyi: 0, kac: 0, yazi: [], tikSon: -99,
      son: null, sonNota: null, sonT: 0, ifade: null, ifadeT: 0, bitti: false, parca: [], dusme: s.sure * (yavas ? 1.15 : 1) };
    O.pedSeridi(s.davul ? SERIT : SERIT.slice(0, 4));
  }
  const zaman = () => performance.now() / 1000 - S.bas;

  function guncelle(dt) {
    if (S.bitti) return;
    const st = zaman();
    // metronom: sayım ve şarkı boyunca hafif tık
    const v = Math.floor(st / S.spb);
    if (v > S.tikSon && st > -4 * S.spb - 0.05) {
      S.tikSon = v;
      if (st < 0) O.ton(v % 4 === 0 ? 1320 : 990, 0.05, 'square', 0.03);
      else if (v < S.vurus) O.ton(v % 4 === 0 ? 180 : 140, 0.06, 'sine', v % 4 === 0 ? 0.08 : 0.04, 0, 0.6);
    }
    S.ifadeT -= dt; if (S.ifadeT <= 0) S.ifade = null;
    S.sonT -= dt;
    S.yazi = S.yazi.filter((y) => (y.t -= dt) > 0);
    for (const p of S.parca) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.t -= dt; }
    S.parca = S.parca.filter((p) => p.t > 0);
    // basışlar: basıldığı anın zamanıyla değerlendirilir (kare gecikmesinden bağımsız)
    for (const x of O.basilar()) {
      const serit = SERIT.indexOf(x.a);
      if (serit < 0) continue;
      const tb = x.t / 1000 - S.bas;
      let en = null;
      for (const n of S.liste) if (!n.bitti && n.serit === serit && Math.abs(n.t - tb) <= IYI && (!en || Math.abs(n.t - tb) < Math.abs(en.t - tb))) en = n;
      S.son = serit; S.sonT = 0.12;
      if (!en) continue;                         // boşa basış: ceza yok
      en.bitti = true;
      const fark = Math.abs(en.t - tb), muk = fark <= MUKEMMEL;
      if (muk) S.muk += 1; else S.iyi += 1;
      S.seri += 1; S.enSeri = Math.max(S.enSeri, S.seri);
      S.puan += (muk ? 100 : 50) * (1 + Math.min(4, Math.floor(S.seri / 8)));
      if (en.davul) O.ses.vurus(); else { O.ton(FREK(en.m), Math.max(0.16, en.sure * 0.9), 'triangle', 0.13); S.sonNota = en; }
      S.yazi.push({ x: SX[serit], yazi: muk ? 'Harika!' : 'İyi', renk: muk ? '#3d8a3a' : '#b8741a', t: 0.5 });
      for (let i = 0; i < (muk ? 14 : 8); i++) { const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 180; S.parca.push({ x: SX[serit], y: CIZGI, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0.5, renk: i % 3 ? RENK[SERIT[serit]] : '#ffe27a' }); }
      if (S.seri > 0 && S.seri % 10 === 0) { S.ifade = 'happy'; S.ifadeT = 1; }
    }
    // kaçan notalar
    for (const n of S.liste) if (!n.bitti && st - n.t > IYI) {
      n.bitti = true; n.kacti = true; S.kac += 1; S.seri = 0;
      S.yazi.push({ x: SX[n.serit], yazi: 'Kaçtı', renk: '#c4432b', t: 0.5 }); S.ifade = 'surprised'; S.ifadeT = 0.4;
    }
    if (st > S.vurus * S.spb + 1.2) bitir();
  }

  function bitir() {
    S.bitti = true;
    const top = S.liste.length, oran = (S.muk + S.iyi * 0.6) / top;
    const y = oran >= 0.9 ? 3 : oran >= 0.7 ? 2 : oran >= 0.45 ? 1 : 0;
    const r = O.rekor(`ritim-${secili}`, S.puan);
    // ilk iki ölçünün notaları: kartın piyanosunda çalmak için
    const ilk = S.liste.filter((n) => !n.davul).slice(0, 14).map((n) => `${n.ad}${n.m >= 72 ? "'" : ''}`);
    const sonraki = y >= 2 && secili + 1 < SARKILAR.length;
    if (sonraki) secili += 1;
    O.G.tekrarYazi = sonraki ? `SPACE: sonraki şarkı (${SARKILAR[secili].ad}) · ENTER: oyun listesi` : 'SPACE: tekrar çal · ENTER: oyun listesi';
    if (y >= 2) O.ses.zafer();
    O.bitir(`<small>${S.s.ad} · bitti</small><h2>%${Math.round(oran * 100)} isabet</h2>${yildizHTML(y)}
      <p>Puan <b>${S.puan}</b>${r.yeni ? ' · <b>yeni rekor!</b>' : ` · rekor ${r.eski}`} · harika <b>${S.muk}</b> · iyi <b>${S.iyi}</b> · kaçan <b>${S.kac}</b> · en uzun seri <b>${S.enSeri}</b></p>
      <p class="bilgi">Kartın piyanosunda da çal: <b>${ilk.join(' ')}</b><br>(${ilk.map((n) => SOLFEJ[n[0]]).join(' ')}) · piyanonun tuşları soldan sağa C D E F G A B C.</p>
      <p style="font-size:13px;color:var(--ink-soft)">${S.s.kaynak}</p>`);
  }

  /* ── çizim ── */
  function hazirla() {
    if (SP) return;
    SP = { nota: {}, yengec: [0, 1].map((i) => O.onbellek(60, 46, (K) => yengec(K, 30, 42, i))), sahne: O.onbellek(W, H, (K) => sahne(K)) };
    for (const a of SERIT) {
      SP.nota[a] = a === 'space'
        ? O.onbellek(100, 34, (K) => K.shape('M8 4 L 92 4 Q 98 4 98 10 L 98 24 Q 98 30 92 30 L 8 30 Q 2 30 2 24 L 2 10 Q 2 4 8 4 Z', { lit: RENK[a], w: 2.4, trace: false, hatch: false, inside: () => { O.ctx.fillStyle = 'rgba(255,255,255,.35)'; O.ctx.fillRect(4, 6, 92, 6); } }))
        : O.onbellek(56, 56, (K) => { K.circle(28, 28, 24, { lit: RENK[a], w: 2.6, trace: false, hatch: false }); K.circle(28, 28, 18, { fill: 'rgba(255,255,255,.22)', w: 0 }); });
    }
  }
  function yengec(K, x, y, faz) {
    K.at(x, y, 0.9, () => {
      const b = faz ? 4 : -2;
      [-1, 1].forEach((sg) => { for (let i = 0; i < 3; i++) K.line(`M${sg * 10} -8 L ${sg * (20 + i * 4)} -2 L ${sg * (24 + i * 4)} 2`, { w: 2, trace: false }); });
      K.ellipse(0, -12, 18, 11, { lit: '#d9583a', w: 2.4 });
      [-1, 1].forEach((sg) => { K.line(`M${sg * 12} -18 Q ${sg * 22} ${-28 - b} ${sg * 20} ${-36 - b}`, { w: 2.2, trace: false }); K.circle(sg * 20, -38 - b, 6, { lit: '#e06a48', w: 2, hatch: false, trace: false }); });
      K.line('M-5 -21 L -6 -30 M5 -21 L 6 -30', { w: 1.6, trace: false });
      K.circle(-6, -31, 3.4, { fill: '#fffaf0', w: 1.4, trace: false }); K.circle(6, -31, 3.4, { fill: '#fffaf0', w: 1.4, trace: false });
      K.dot(-5.4, -31, 1.6); K.dot(6.6, -31, 1.6);
      K.line(faz ? 'M-5 -14 Q 0 -9 5 -14' : 'M-4 -13 Q 0 -11 4 -13', { w: 1.4, trace: false });
    });
  }
  /* kumsal konseri: gece göğü, ay, deniz, sahne tahtası */
  function sahne(K) {
    const ctx = O.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b3561'); g.addColorStop(0.5, '#4f4a7a'); g.addColorStop(0.72, '#7a6a8f'); g.addColorStop(1, '#d8b88a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) K.dot((i * 137) % W, (i * 71) % 300, i % 4 ? 1 : 1.7, 'rgba(255,248,224,.75)');
    ctx.save(); ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 30; K.dot(880, 252, 36, '#fff4cf'); ctx.restore();
    K.circle(880, 252, 36, { lit: '#fff4cf', w: 2, trace: false, hatch: false });
    ctx.fillStyle = '#3e6a94'; ctx.fillRect(0, 300, W, 90);
    ctx.fillStyle = 'rgba(255,244,200,.5)'; for (let i = 0; i < 9; i++) ctx.fillRect(880 - (20 + i * 10) / 2, 306 + i * 9, 20 + i * 10, 3);
    K.line('M0 300 L 960 300', { w: 2, trace: false });
    ctx.fillStyle = '#e2c792'; ctx.fillRect(0, 388, W, H - 388);
    K.line('M0 388 C 200 384 500 392 960 386', { w: 2, trace: false });
    // sahne tahtası
    K.shape('M250 600 L 280 452 L 840 452 L 870 600 Z', { lit: '#a8743c', w: 2.6, inside: () => { ctx.strokeStyle = 'rgba(60,35,15,.35)'; ctx.lineWidth = 1.5; for (let x = 260; x < 880; x += 34) { ctx.beginPath(); ctx.moveTo(x, 452); ctx.lineTo(x + (x - 560) * 0.1, 600); ctx.stroke(); } } });
  }
  function ampuller(t, st, spb) {
    const ctx = O.ctx, vur = st > 0 ? Math.floor(st / spb) : -1;
    ctx.strokeStyle = 'rgba(23,20,17,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 18); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 18 + Math.sin((x / W) * Math.PI * 3) * 14 + 16); ctx.stroke();
    for (let i = 0; i < 24; i++) {
      const x = 20 + i * 40, y = 34 + Math.sin((x / W) * Math.PI * 3) * 14 + Math.sin(t * 2 + i) * 1.5;
      const renk = ['#f4c430', '#e58aa6', '#6aa84f', '#5b9bd5'][i % 4], yan = vur >= 0 && (vur + i) % 4 === 0;
      ctx.save(); ctx.globalAlpha = yan ? 1 : 0.55; if (yan) { ctx.shadowColor = renk; ctx.shadowBlur = 14; }
      ctx.fillStyle = renk; ctx.beginPath(); ctx.ellipse(x, y + 7, 5, 7, 0, 0, 7); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#3a3f45'; ctx.fillRect(x - 3, y - 2, 6, 4);
    }
  }
  function ciz(K, t, durum) {
    const ctx = O.ctx;
    if (!S) kur();
    const st = durum === 'oyna' || durum === 'bitti' ? zaman() : -9, hiz = (CIZGI + 40) / S.dusme;
    const davul = !!S.s.davul, vurusFaz = st > 0 ? (st / S.spb) % 1 : 0, nabiz = 1 + Math.max(0, 0.12 - vurusFaz * 0.3);
    O.koy(SP.sahne, 0, 0, { ax: 0, ay: 0 });
    ampuller(t, st, S.spb);
    // şeritler
    SERIT.forEach((a, i) => {
      if (i === 4 && !davul) return;
      const x = SX[i], w = i === 4 ? 110 : 74;
      ctx.fillStyle = PT.mix(RENK[a], '#2b3561', 0.35); ctx.globalAlpha = 0.42; ctx.fillRect(x - w / 2, 0, w, CIZGI + 40); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,250,240,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.lineTo(x - w / 2, CIZGI + 40); ctx.moveTo(x + w / 2, 0); ctx.lineTo(x + w / 2, CIZGI + 40); ctx.stroke();
    });
    // vuruş çizgisi ve ped yuvaları (ritimle nabız atar)
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(282, CIZGI); ctx.lineTo(davul ? 800 : 648, CIZGI); ctx.stroke();
    SERIT.forEach((a, i) => {
      if (i === 4 && !davul) return;
      const bas = S.son === i && S.sonT > 0, x = SX[i], s = bas ? 1.12 : nabiz;
      ctx.save(); ctx.translate(x, CIZGI); ctx.scale(s, s);
      if (bas) { ctx.shadowColor = RENK[a]; ctx.shadowBlur = 24; }
      ctx.fillStyle = bas ? RENK[a] : '#fffaf0'; ctx.strokeStyle = C.INK; ctx.lineWidth = 3;
      ctx.beginPath(); if (i === 4) { ctx.roundRect ? ctx.roundRect(-54, -21, 108, 42, 10) : ctx.rect(-54, -21, 108, 42); } else ctx.arc(0, 0, 27, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
      O.yaz(OK[a], x, CIZGI + (i === 4 ? 7 : 10), { boy: i === 4 ? 22 : 32, hiza: 'center', renk: C.INK });
    });
    // notalar: üstünde ok (hangi ped), altında nota adı
    for (const n of S.liste) {
      if (n.bitti && !n.kacti) continue;
      const y = CIZGI - (n.t - st) * hiz;
      if (y < -40 || y > H + 40) continue;
      const x = SX[n.serit], a = SERIT[n.serit];
      ctx.globalAlpha = n.kacti ? 0.3 : 1;
      if (n.davul) { O.koy(SP.nota.space, x, y, {}); O.yaz('SPACE', x, y + 6, { boy: 18, hiza: 'center', renk: '#fffaf0', kontur: 3, konturRenk: 'rgba(23,20,17,.6)' }); }
      else {
        if (n.sure > S.spb * 1.2) { ctx.fillStyle = PT.mix(RENK[a], '#fffaf0', 0.3); const L = (n.sure - S.spb * 0.5) * hiz; ctx.fillRect(x - 7, y - L, 14, L); ctx.strokeStyle = 'rgba(23,20,17,.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 7, y - L, 14, L); }
        O.koy(SP.nota[a], x, y, {});
        O.yaz(OK[a], x, y + 9, { boy: 30, hiza: 'center', renk: '#fffaf0', kontur: 4, konturRenk: 'rgba(23,20,17,.65)' });
        O.yaz(n.ad, x + 22, y - 14, { boy: 15, hiza: 'center', renk: C.INK, kontur: 3, konturRenk: '#fffaf0' });
      }
      ctx.globalAlpha = 1;
    }
    for (const p of S.parca) { ctx.globalAlpha = Math.min(1, p.t * 2.5); K.dot(p.x, p.y, 3, p.renk); }
    ctx.globalAlpha = 1;
    for (const y of S.yazi) O.yaz(y.yazi, y.x, CIZGI - 52 - (0.5 - y.t) * 50, { boy: 26, hiza: 'center', renk: y.renk, kontur: 4 });
    // Patara: sahnenin solunda dans eder, piyanosunda son nota yanar
    const ifade = S.ifade || (S.seri >= 8 ? 'happy' : 'idle');
    const piyano = S.sonNota ? Math.min(7, ['C', 'D', 'E', 'F', 'G', 'A', 'B'].indexOf(S.sonNota.ad) + (S.sonNota.m >= 72 ? 7 : 0)) : null;
    const sallan = durum === 'oyna' && st > 0 ? Math.sin((st / S.spb) * Math.PI) * 0.06 : 0;
    K.rot(150, 560, sallan, () => K.at(30, 300, 0.92, () => PT.chars.patara.draw(K, { state: ifade, led: 'note', note: piyano != null && piyano >= 0 ? piyano : null })));
    // yengeç seyirciler: vuruşta zıplar
    for (let i = 0; i < 4; i++) {
      const x = 830 + (i % 2) * 70, y = 470 + Math.floor(i / 2) * 70, zip = st > 0 && (Math.floor(st / S.spb) + i) % 2 === 0 ? Math.max(0, 1 - vurusFaz * 3) * 10 : 0;
      O.koy(SP.yengec[zip > 3 ? 1 : 0], x, y - zip, { ax: 0.5, ay: 0.9 });
    }
    // sayım
    if (durum === 'oyna' && st < 0) {
      const kalan = Math.ceil(-st / S.spb);
      if (kalan <= 4) O.yaz(kalan > 3 ? 'Hazır…' : String(kalan), 520, 250, { boy: 90, hiza: 'center', renk: '#fffaf0', kontur: 6, konturRenk: C.INK });
    }
    // sağ üst: şarkı, puan, seri, ilerleme
    const acik = { renk: '#fffaf0', kontur: 4, konturRenk: C.INK };
    O.yaz(S.s.ad + (yavas ? ' · yavaş' : ''), W - 24, 96, { boy: 28, hiza: 'right', ...acik });
    O.yaz(`${S.puan}`, W - 24, 140, { boy: 42, hiza: 'right', ...acik });
    O.yaz(S.seri >= 8 ? `seri ${S.seri} · ×${1 + Math.min(4, Math.floor(S.seri / 8))}` : `seri ${S.seri}`, W - 24, 168, { boy: 22, hiza: 'right', ...acik, renk: S.seri >= 8 ? '#f4c430' : '#fffaf0' });
    const ilerle = Math.max(0, Math.min(1, st / (S.vurus * S.spb)));
    ctx.fillStyle = 'rgba(255,250,240,.25)'; ctx.fillRect(W - 184, 182, 160, 8); ctx.fillStyle = '#f4c430'; ctx.fillRect(W - 184, 182, 160 * ilerle, 8);
  }

  window.__durum = () => S;   // otomatik testler için (oyunu etkilemez)
  O.baslat({
    ad: 'ritim',
    tuslar: SERIT,
    tekrarYazi: 'SPACE: tekrar çal · ENTER: oyun listesi',
    menuTus: (a) => {
      if (a === 'left') { secili = (secili + SARKILAR.length - 1) % SARKILAR.length; S = null; O.ses.tik(); return true; }
      if (a === 'right') { secili = (secili + 1) % SARKILAR.length; S = null; O.ses.tik(); return true; }
      if (a === 'up' || a === 'down') { yavas = !yavas; S = null; O.ses.tik(); return true; }
      return false;
    },
    menu: () => `<small>Patara'yı öğren · 4–5 ped</small><h2>Ritim Kaplumbağası</h2>
      <p>Notalar şeritlerden düşer; üstündeki ok hangi pede dokunacağını gösterir. Nota çizgideki yuvaya geldiği anda dokun: melodiyi sen çalarsın! Soldan sağa pes sesten tize: <b>← ↓ ↑ →</b>.</p>
      <div class="secenek">${SARKILAR.map((s, i) => `<span class="${i === secili ? 'on' : ''}">${s.ad} ${'♪'.repeat(s.zor)}</span>`).join('')}</div>
      <div class="secenek"><span class="${yavas ? '' : 'on'}">Normal tempo</span><span class="${yavas ? 'on' : ''}">Yavaş tempo</span></div>
      <p class="bilgi">${SARKILAR[secili].davul ? '<b>Patara Dansı</b>nda davul da var: mor şerit <b>SPACE</b>. ' : ''}Sol kolun dört pedine dört meyve bağla. Ekrandaki Patara'nın piyanosunda çaldığın nota yanar: aynı ezgiyi kartın piyanosunda da çalabilirsin.</p>
      <p class="basla">← → şarkı · ↑ ↓ tempo · SPACE ile başla</p>`,
    kur,
    guncelle,
    ciz,
  });
})();
