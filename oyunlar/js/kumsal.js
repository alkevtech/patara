/* Kumsal Koşusu · yavru Patara, Patara kumsalında ay ışığını izleyip denize koşar.
   SPACE (ya da ↑) zıpla (her dokunuş tam boy: meyveye kısa dokunmak yeter); ↓ eğil, havadayken hızlı in.
   Kum kalelerinin ve yengeçlerin üstünden atla, alçaktan uçan martının üstünden zıpla, yüksekten uçanın altından eğil.
   Kumsaldaki plastik çöpleri topla: kumsalı temizlersin. Üç can; hız giderek artar. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H;
  const YER = 478;                 // ayakların bastığı kum çizgisi
  const PS = 0.42;                 // Patara'nın ölçeği (kart çizimi ~270 px)
  const PX = 140;                  // Patara'nın ekrandaki x'i (ayak ortası)
  const M = 50;                    // 50 px = 1 m
  const YERCEKIMI = 2700, ZIPLA = -930;

  const BILGI = [
    "Patara, Türkiye'nin en uzun kumsallarından biri (yaklaşık 18 km). Deniz kaplumbağaları buraya yuva yapar; kumsal koruma altındadır.",
    'Caretta caretta yavruları yumurtadan gece çıkar ve denizin üstündeki ay ışığını izleyerek suya koşar.',
    'Kumsaldaki yapay ışıklar yavruların yolunu şaşırtır. Bu yüzden yuva kumsallarında geceleri ışık kısıtlanır.',
    'Bir dişi deniz kaplumbağası bir yuvaya yaklaşık 100 yumurta bırakır. Yumurtalar yaklaşık iki ayda açılır.',
    'Kumun sıcaklığı yavruların dişi mi erkek mi olacağını belirler: sıcak kumdan daha çok dişi yavru çıkar.',
    'Denizdeki plastik poşetler denizanasına benzer. Kaplumbağalar onları yiyecek sanıp yutabilir.',
    'Kumdan kaleler ve çukurlar yavruların denize ulaşmasını zorlaştırır. Kumsaldan ayrılırken kaleni yık, çukurunu doldur.',
    'Patara pedlerine iletken her şeyi bağlayabilirsin: muz, elma, kaşık, hatta kurşun kalemle çizilmiş bir çizgi.',
  ];

  /* ── çizimler: bir kez ekran dışına çizilir ── */
  let SP = null;
  function hazirla() {
    if (SP) return;
    const P = PT.chars.patara, bw = 280 * PS, bh = 276 * PS;
    const kare = (o) => O.onbellek(bw, bh, (K) => { K.t = o.t ?? 0.4; K.at(8 * PS, 0, PS, () => P.draw(K, o)); });
    SP = {
      yuru: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => kare({ walk: (i / 8) * Math.PI * 2, state: 'idle', look: 0.4, led: 'up' })),
      zipla: kare({ state: 'surprised', led: 'wow', t: 0.2 }),
      egil: kare({ walk: 0, state: 'think', led: 'think', t: 0.3 }),
      uzgun: kare({ state: 'sad', led: 'sad', t: 1.0 }),
      mutlu: kare({ state: 'happy', led: 'heart', t: 0.1 }),
      kale1: O.onbellek(46, 46, (K) => kale(K, 23, 46, 0.8)),
      kale2: O.onbellek(70, 70, (K) => kale(K, 35, 70, 1.2)),
      yengec: [0, 1].map((i) => O.onbellek(64, 44, (K) => yengec(K, 32, 40, i))),
      marti: [0, 1].map((i) => O.onbellek(84, 50, (K) => marti(K, 42, 26, i))),
      sise: O.onbellek(30, 52, (K) => sise(K, 15, 50)),
      poset: O.onbellek(44, 44, (K) => poset(K, 22, 40)),
      tepeler: O.onbellek(W * 2, 140, (K) => tepeler(K)),
    };
  }
  function kale(K, x, y, s) {
    K.at(x, y, s, () => {
      K.shape('M-24 0 L -22 -26 L 22 -26 L 24 0 Z', { lit: '#e7c680', w: 2.2 });
      K.shape('M-12 -26 L -11 -44 L 11 -44 L 12 -26 Z', { lit: '#ecd08f', w: 2.2 });
      for (const [bx, by, bw] of [[-22, -26, 7], [-4, -26, 8], [15, -26, 7], [-11, -44, 6], [5, -44, 6]]) K.shape(`M${bx} ${by} L ${bx} ${by - 5} L ${bx + bw} ${by - 5} L ${bx + bw} ${by} Z`, { lit: '#ecd08f', w: 1.8, hatch: false, trace: false });
      K.shape('M-5 0 C -5 -10 5 -10 5 0 Z', { fill: '#8a6a3a', w: 1.6, trace: false });
      K.line('M0 -49 L 0 -60', { w: 1.6, trace: false }); K.shape('M0 -60 L 9 -57 L 0 -54 Z', { fill: C.RED, w: 1.2, trace: false });
    });
  }
  function yengec(K, x, y, faz) {
    K.at(x, y, 1, () => {
      const b = faz ? 3 : -3;
      [-1, 1].forEach((sg) => { for (let i = 0; i < 3; i++) K.line(`M${sg * 10} -8 L ${sg * (20 + i * 4)} ${-2 + (i % 2 ? b : -b)} L ${sg * (24 + i * 4)} 2`, { w: 2, trace: false }); });
      K.ellipse(0, -12, 17, 11, { lit: '#d9583a', w: 2.4 });
      [-1, 1].forEach((sg) => { K.line(`M${sg * 12} -18 Q ${sg * 22} ${-26 - b} ${sg * 22} -32`, { w: 2.2, trace: false }); K.circle(sg * 24, -34, 6, { lit: '#e06a48', w: 2, hatch: false, trace: false }); });
      K.line('M-5 -21 L -6 -29 M5 -21 L 6 -29', { w: 1.6, trace: false });
      K.circle(-6, -30, 3, { fill: '#fffaf0', w: 1.4, trace: false }); K.circle(6, -30, 3, { fill: '#fffaf0', w: 1.4, trace: false });
      K.dot(-6, -30, 1.4); K.dot(6, -30, 1.4);
    });
  }
  function marti(K, x, y, faz) {
    K.at(x, y, 1, () => {
      const k = faz ? -16 : 8;
      K.shape(`M-6 -2 C -18 ${k - 6} -30 ${k - 2} -38 ${k + 4} C -26 ${k + 2} -16 4 -4 6 Z`, { lit: '#e9ecef', w: 2 });
      K.shape('M-20 2 C -12 -8 12 -8 22 -2 C 26 0 30 0 34 2 C 28 6 22 8 14 8 C 2 12 -14 10 -20 2 Z', { lit: '#f4f6f8', w: 2.2 });
      K.shape('M34 2 L 42 3 L 34 6 Z', { fill: '#f0b43a', w: 1.4, trace: false });
      K.dot(28, 0, 1.6);
      K.shape(`M6 -2 C 14 ${k - 8} 26 ${k - 6} 32 ${k} C 22 ${k} 14 2 6 4 Z`, { lit: '#dfe3e7', w: 2 });
      K.shape('M-20 2 L -30 -2 L -28 6 Z', { fill: '#5b6470', w: 1.4, trace: false });
    });
  }
  function sise(K, x, y) {
    K.at(x, y, 1, () => {
      K.shape('M-8 0 L -8 -30 C -8 -36 -4 -38 -4 -42 L 4 -42 C 4 -38 8 -36 8 -30 L 8 0 Z', { fill: 'rgba(160,210,230,.85)', w: 2 });
      K.shape('M-5 -42 L 5 -42 L 5 -48 L -5 -48 Z', { fill: '#3f7fd0', w: 1.6, trace: false });
      K.shape('M-8 -24 L 8 -24 L 8 -14 L -8 -14 Z', { fill: '#e8573f', w: 1.4, trace: false, hatch: false });
    });
  }
  function poset(K, x, y) {
    K.at(x, y, 1, () => {
      K.shape('M-14 0 C -18 -14 -16 -26 -12 -30 L -10 -36 L -4 -36 L -4 -30 L 4 -30 L 4 -36 L 10 -36 L 12 -30 C 16 -26 18 -14 14 0 C 6 4 -6 4 -14 0 Z', { fill: 'rgba(245,245,250,.9)', w: 2 });
      K.line('M-6 -22 C -2 -16 2 -16 6 -22', { w: 1.2, alpha: 0.5, trace: false });
    });
  }
  function tepeler(K) {
    const d = 'M0 120 C 120 70 240 86 330 104 C 430 124 520 64 660 72 C 800 80 880 112 960 110 C 1080 70 1200 86 1290 104 C 1390 124 1480 64 1620 72 C 1760 80 1840 112 1920 120 L 1920 140 L 0 140 Z';
    K.shape(d, { lit: '#d8b778', w: 0, hatch: false });
    K.line(d.split(' L ')[0], { w: 2.2, trace: false });
    for (let i = 0; i < 26; i++) { const x = 30 + i * 74, y = 104 + Math.sin(i * 1.7) * 14; K.line(`M${x} ${y} l -3 -12 M${x + 5} ${y} l 2 -14 M${x + 10} ${y} l 5 -10`, { w: 1.6, color: '#6f8a3a', trace: false }); }
  }

  /* ── oyun durumu ── */
  let S;
  function kur() {
    hazirla();
    S = { y: 0, vy: 0, havada: false, egik: false, hiz: 330, yol: 0, engeller: [], cop: [], sonraki: 520, copSonraki: 900,
      can: 3, dokunulmaz: 0, topladi: 0, mesaj: null, esik: 100, bitti: false, anim: 0, bilgi: Math.floor(Math.random() * BILGI.length) };
  }
  const rekor = () => O.rekor('kumsal').eski;

  /* engel üretici: yol arttıkça çeşit ve sıklık artar */
  function engelUret() {
    const m = S.yol / M, r = Math.random();
    let e;
    if (m > 140 && r < 0.22) e = { tip: 'marti', yuksek: Math.random() < 0.5, w: 60, h: 26 };
    else if (m > 50 && r < 0.5) e = { tip: 'yengec', w: 46, h: 30, kay: (Math.random() < 0.5 ? -1 : 1) * 30 };
    else if (m > 25 && r < 0.75) e = { tip: 'kale2', w: 52, h: 62 };
    else e = { tip: 'kale1', w: 36, h: 40 };
    e.x = W + 60;
    if (e.tip === 'marti') e.taban = YER - (e.yuksek ? 72 : 22);   // yüksek martı: başa denk gelir, eğil; alçak martı: zıpla
    else e.taban = YER;
    S.engeller.push(e);
    // bir sonraki engele kadar boşluk: hızla birlikte açılır ki zıplama hep yetişsin
    const enAz = S.hiz * 0.62 + 120;
    S.sonraki = enAz + Math.random() * (260 + S.hiz * 0.4);
    if (m > 220 && Math.random() < 0.18) S.sonraki = Math.max(70, enAz * 0.35); // yakın ikili: tek uzun zıplama
  }

  function guncelle(dt) {
    if (S.bitti) return;
    S.anim += dt;
    // giriş
    if (O.bas('space', 'up')) {
      if (!S.havada) { S.vy = ZIPLA; S.havada = true; O.ton(520, 0.12, 'triangle', 0.07, 0, 1.6); }
    }
    const egil = O.basili('down');
    S.egik = egil && !S.havada;
    // fizik
    if (S.havada) {
      S.vy += (YERCEKIMI + (egil ? 2600 : 0)) * dt;
      S.y += S.vy * dt;
      if (S.y >= 0) { S.y = 0; S.vy = 0; S.havada = false; }
    }
    S.hiz = Math.min(760, S.hiz + 9 * dt);
    const dx = S.hiz * dt;
    S.yol += dx;
    S.dokunulmaz = Math.max(0, S.dokunulmaz - dt);
    // engeller ve çöp
    S.sonraki -= dx;
    if (S.sonraki <= 0) engelUret();
    S.copSonraki -= dx;
    if (S.copSonraki <= 0) {
      S.cop.push({ x: W + 40, y: YER - 60 - Math.random() * 110, tip: Math.random() < 0.5 ? 'sise' : 'poset', faz: Math.random() * 6 });
      S.copSonraki = 380 + Math.random() * 620;
    }
    for (const e of S.engeller) { e.x -= dx + (e.kay ? e.kay * dt : 0); if (e.tip === 'marti') e.x -= 70 * dt; }
    S.engeller = S.engeller.filter((e) => e.x > -100);
    for (const c of S.cop) c.x -= dx;
    // çarpışma: Patara'nın gövdesi (şapka ve kolların ucu hariç)
    const p = govde();
    for (const e of S.engeller) {
      if (e.vurdu) continue;
      const k = { x0: e.x - e.w / 2 + 4, x1: e.x + e.w / 2 - 4, y0: e.taban - e.h + 4, y1: e.taban - 2 };
      if (p.x0 < k.x1 && p.x1 > k.x0 && p.y0 < k.y1 && p.y1 > k.y0) {
        e.vurdu = true;
        if (S.dokunulmaz > 0) continue;
        S.can -= 1; S.dokunulmaz = 1.3; O.ses.kotu();
        S.mesaj = { yazi: e.tip === 'marti' ? (e.yuksek ? 'Martı! ↓ ile eğil' : 'Martı! zıpla') : e.tip === 'yengec' ? 'Yengeç! SPACE ile zıpla' : 'Kale! SPACE ile zıpla', t: 1.6 };
        if (S.can <= 0) { bitir(); return; }
      }
    }
    S.cop = S.cop.filter((c) => {
      if (c.x < -60) return false;
      const y = c.y + Math.sin(S.anim * 3 + c.faz) * 6;
      if (Math.abs(c.x - PX) < 40 && y > p.y0 - 18 && y < p.y1 + 10) {
        S.topladi += 1; O.ses.iyi(); S.mesaj = { yazi: 'Çöpü topladın! Kumsal daha temiz', t: 1.1 }; return false;
      }
      return true;
    });
    // her 100 m'de bir kutlama
    if (S.yol / M >= S.esik) { S.mesaj = { yazi: `${S.esik} m! Deniz yaklaşıyor`, t: 1.6, iyi: true }; S.esik += 100; O.ses.zafer(); }
    if (S.mesaj) { S.mesaj.t -= dt; if (S.mesaj.t <= 0) S.mesaj = null; }
  }
  function govde() {
    const yuk = S.egik ? 46 : 76, en = 64;
    return { x0: PX - en / 2, x1: PX + en / 2, y0: YER + S.y - 8 - yuk, y1: YER + S.y - 6 };
  }
  function puan() { return Math.floor(S.yol / M) + S.topladi * 10; }
  function bitir() {
    S.bitti = true;
    const p = puan(), r = O.rekor('kumsal', p);
    O.ses.kotu();
    setTimeout(() => O.ses.tik(), 250);
    O.bitir(`<small>oyun bitti</small><h2>${Math.floor(S.yol / M)} m koştun</h2>
      <p>Toplanan çöp: <b>${S.topladi}</b> · Puan: <b>${p}</b>${r.yeni ? ' · <b>yeni rekor!</b>' : ` · rekor: ${r.eski}`}</p>
      <p class="bilgi">${BILGI[S.bilgi]}</p>`);
  }

  /* ── çizim ── */
  function ciz(K, t, durum) {
    const ctx = O.ctx;
    if (!S) kur();
    // gökyüzü: alacakaranlık, ay doğuyor
    const g = ctx.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, '#2d3a63'); g.addColorStop(0.55, '#7a6c9a'); g.addColorStop(1, '#f0b98a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 330);
    for (let i = 0; i < 40; i++) { const x = (i * 131) % W, y = (i * 53) % 170; ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.7 + i)); K.dot(x, y + 8, i % 3 ? 1 : 1.6, '#fff8e0'); }
    ctx.globalAlpha = 1;
    ctx.save(); ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 40; K.dot(780, 140, 46, '#fff4cf'); ctx.restore();
    K.circle(780, 140, 46, { fill: '#fff4cf', w: 2.2, trace: false, hatch: false });
    // deniz: ufukta, ay ışığı yolu
    const dg = ctx.createLinearGradient(0, 300, 0, 430);
    dg.addColorStop(0, '#3e6f9a'); dg.addColorStop(1, '#5c93b8');
    ctx.fillStyle = dg; ctx.fillRect(0, 300, W, 130);
    ctx.fillStyle = 'rgba(255,244,200,.55)';
    for (let i = 0; i < 9; i++) { const y = 306 + i * 9, w = 30 + i * 12 + Math.sin(t * 2 + i) * 8; ctx.fillRect(780 - w / 2, y, w, 3); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    const yol = S ? S.yol : 0;
    for (let r = 0; r < 3; r++) { ctx.beginPath(); for (let x = 0; x <= W; x += 12) { const y = 318 + r * 22 + Math.sin(x * 0.03 + t * 2 + r) * 3; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    K.line('M0 300 L 960 300', { w: 2, trace: false });
    // kum tepeleri (yavaş kayar)
    const off = -((yol * 0.3) % W);
    O.koy(SP.tepeler, off, 372, { ax: 0, ay: 0.5 });
    O.koy(SP.tepeler, off + W * 2, 372, { ax: 0, ay: 0.5 });
    // ön kum
    ctx.fillStyle = '#ecd29a'; ctx.fillRect(0, 410, W, H - 410);
    K.line('M0 410 L 960 410', { w: 2, trace: false });
    ctx.fillStyle = 'rgba(120,90,40,.28)';
    for (let i = 0; i < 70; i++) { const x = (((i * 89 - yol) % W) + W) % W, y = 420 + ((i * 37) % 170); ctx.fillRect(x, y, 3, 2); }
    // yuvadan çıkan yavruların izleri
    ctx.strokeStyle = 'rgba(120,90,40,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const x = (((i * 83 - yol) % W) + W) % W; ctx.beginPath(); ctx.moveTo(x, YER + 18); ctx.lineTo(x + 6, YER + 14); ctx.stroke(); }

    // çöp
    for (const c of S.cop) O.koy(SP[c.tip], c.x, c.y + Math.sin(t * 3 + c.faz) * 6, { ax: 0.5, ay: 0.6 });
    // engeller
    for (const e of S.engeller) {
      if (e.tip === 'yengec') O.koy(SP.yengec[Math.floor(t * 8) % 2], e.x, e.taban + 2, { ax: 0.5, ay: 0.92 });
      else if (e.tip === 'marti') O.koy(SP.marti[Math.floor(t * 6) % 2], e.x, e.taban - 4, { ax: 0.5, ay: 0.6 });
      else O.koy(SP[e.tip], e.x, e.taban + 2, { ax: 0.5, ay: 1 });
    }
    // Patara
    const blink = S.dokunulmaz > 0 && Math.floor(t * 12) % 2 === 0;
    if (!blink) {
      const ayak = YER + S.y + 4;
      if (durum === 'bitti') O.koy(SP.uzgun, PX, ayak, { ax: 0.5, ay: 0.97 });
      else if (durum === 'menu') O.koy(SP.mutlu, PX, ayak, { ax: 0.5, ay: 0.97 });
      else if (S.havada) O.koy(SP.zipla, PX, ayak, { ax: 0.5, ay: 0.97 });
      else if (S.egik) O.koy(SP.egil, PX, ayak, { ax: 0.5, ay: 0.97, sx: 1.12, sy: 0.6 });
      else O.koy(SP.yuru[Math.floor(S.anim * S.hiz / 34) % 8], PX, ayak, { ax: 0.5, ay: 0.97 });
    }
    // üst bilgi
    if (durum !== 'menu') {
      O.yaz(`${Math.floor(S.yol / M)} m`, 24, 46, { boy: 40, renk: '#fffaf0', kontur: 5, konturRenk: C.INK });
      O.yaz(`çöp ${S.topladi}`, 24, 78, { boy: 24, renk: '#fffaf0', kontur: 4, konturRenk: C.INK });
      for (let i = 0; i < 3; i++) kalp(K, W - 40 - i * 38, 36, i < S.can);
      O.yaz(`rekor ${rekor()}`, W - 22, 80, { boy: 20, hiza: 'right', renk: '#fffaf0', kontur: 4, konturRenk: C.INK });
    }
    if (S.mesaj) O.etiket(S.mesaj.yazi, W / 2, 120, { boy: 16, zemin: S.mesaj.iyi ? '#f4c430' : C.SHEET });
  }
  function kalp(K, x, y, dolu) {
    K.shape(`M${x} ${y + 10} C ${x - 16} ${y - 2} ${x - 12} ${y - 14} ${x} ${y - 6} C ${x + 12} ${y - 14} ${x + 16} ${y - 2} ${x} ${y + 10} Z`, { fill: dolu ? '#e0413a' : 'rgba(255,250,240,.4)', w: 2.2, trace: false });
  }

  O.baslat({
    ad: 'kumsal',
    tuslar: ['space', 'up', 'down'],
    menu: () => `<small>Patara'yı öğren · 1 ped ile başla</small><h2>Kumsal Koşusu</h2>
      <p>Yavru Patara yumurtadan çıktı! Ay ışığını izleyip denize koşuyor. Yolundaki kum kalelerinin, yengeçlerin ve martıların üstünden zıpla; plastik çöpleri topla.</p>
      ${O.tusHTML([[['SPACE'], 'zıpla (kısa bir dokunuş yeter)'], [['↑'], 'o da zıplar'], [['↓'], 'eğil: yüksekten uçan martının altından geç']])}
      <p class="bilgi">Patara'nın sağ kolundaki <b>SPACE</b> pedine bir muz, sol kolundaki <b>↓ DOWN</b> pedine bir elma bağla. Siyah GND kablosunu eline al ve meyvelere dokunarak oyna.</p>
      <p class="basla">SPACE ile başla</p>`,
    kur,
    guncelle,
    ciz,
  });
})();
