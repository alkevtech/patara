/* Kumsal Koşusu · yavru Patara, Patara kumsalında ay ışığını izleyip denize koşar.
   SPACE (ya da ↑) zıpla: kısa bir dokunuş yeter, basılı tutarsan zıplamaya devam eder, yere inmeden hemen önce
   basarsan da sayılır. ↓ eğil: yüksekten uçan martının altından geçersin; havadayken hızlı inersin.
   Engeller: kum kaleleri, kova-kürek, kütük, yengeç, alçak ve yüksek uçan martılar. Plastik çöpleri topla.
   Her engel türü ilk kez gelince oyun yavaşlar ve hangi pede dokunacağını gösterir.
   İki zorluk: Kolay (5 can, yavaş, engellerin üstünde ipucu) ve Normal (3 can, hızlı). */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H;
  const YER = 478;                 // ayakların bastığı kum çizgisi
  const PS = 0.42;                 // Patara'nın ölçeği (kart çizimi ~270 px)
  const PX = 150;                  // Patara'nın ekrandaki x'i (ayak ortası)
  const M = 50;                    // 50 px = 1 m
  const YERCEKIMI = 2700, ZIPLA = -930, TAMPON = 0.16;
  const AYAR = {
    kolay: { ad: 'Kolay', can: 5, hiz0: 270, hizMax: 540, ivme: 5.5, martiM: 220, martiEk: 40, ipucu: true },
    normal: { ad: 'Normal', can: 3, hiz0: 330, hizMax: 700, ivme: 8, martiM: 140, martiEk: 70, ipucu: false },
  };
  let mod = 'kolay';

  const BILGI = [
    "Patara, Türkiye'nin en uzun kumsallarından biri (yaklaşık 18 km). Deniz kaplumbağaları buraya yuva yapar; kumsal koruma altındadır.",
    'Caretta caretta yavruları yumurtadan gece çıkar ve denizin üstündeki ay ışığını izleyerek suya koşar.',
    'Kumsaldaki yapay ışıklar yavruların yolunu şaşırtır. Bu yüzden yuva kumsallarında geceleri ışık kısıtlanır.',
    'Bir dişi deniz kaplumbağası bir yuvaya yaklaşık 100 yumurta bırakır. Yumurtalar yaklaşık iki ayda açılır.',
    'Kumun sıcaklığı yavruların dişi mi erkek mi olacağını belirler: sıcak kumdan daha çok dişi yavru çıkar.',
    'Denizdeki plastik poşetler denizanasına benzer. Kaplumbağalar onları yiyecek sanıp yutabilir.',
    'Kumdan kaleler ve çukurlar yavruların denize ulaşmasını zorlaştırır. Kumsaldan ayrılırken kaleni yık, çukurunu doldur.',
    'Kumsaldaki kafesler kaplumbağa yuvalarını korur: yumurtaları ezilmekten ve hayvanlardan saklar. Kafese dokunma, uzaktan izle.',
    'Patara pedlerine iletken her şeyi bağlayabilirsin: muz, elma, kaşık, hatta kurşun kalemle çizilmiş bir çizgi.',
  ];
  const ENGEL = {   // w, h: çarpışma kutusu (px); ders: ilk karşılaşmada gösterilen ipucu
    kale1: { w: 36, h: 40, ders: 'zipla' }, kale2: { w: 52, h: 62, ders: 'zipla' }, kova: { w: 34, h: 40, ders: 'zipla' },
    kutuk: { w: 70, h: 24, ders: 'zipla' }, yengec: { w: 46, h: 30, ders: 'zipla' },
    marti: { w: 60, h: 26 },
  };
  const DERS = {
    zipla: { tus: 'SPACE', yazi: 'SPACE: zıpla!' },
    alcak: { tus: 'SPACE', yazi: 'Alçak martı: SPACE ile üstünden zıpla!' },
    egil: { tus: '↓', yazi: 'Yüksek martı: ↓ ile eğil, altından geç!' },
    cop: { tus: 'SPACE', yazi: 'Çöpe doğru zıpla, topla!' },
  };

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
      kale1: O.onbellek(48, 66, (K) => kale(K, 24, 66, 0.8)),
      kale2: O.onbellek(72, 92, (K) => kale(K, 36, 92, 1.2)),
      kova: O.onbellek(60, 64, (K) => kova(K, 26, 62)),
      kutuk: O.onbellek(96, 40, (K) => kutuk(K, 48, 36)),
      yengec: [0, 1].map((i) => O.onbellek(68, 48, (K) => yengec(K, 34, 44, i))),
      marti: [0, 1, 2].map((i) => O.onbellek(88, 56, (K) => marti(K, 44, 30, i))),
      sise: O.onbellek(32, 56, (K) => sise(K, 16, 52)),
      poset: O.onbellek(46, 46, (K) => poset(K, 23, 42)),
      dag: O.onbellek(W * 2, 110, (K) => daglar(K)),
      bulut: [0, 1, 2].map((i) => O.onbellek(190, 70, (K) => bulut(K, 95, 40, i))),
      kafes: O.onbellek(86, 78, (K) => kafes(K, 43, 74)),
      kabuk: O.onbellek(28, 22, (K) => kabuk(K, 14, 18)),
      yildiz: O.onbellek(30, 30, (K) => denizYildizi(K, 15, 15)),
      yosun: O.onbellek(50, 22, (K) => yosun(K, 25, 18)),
      ot: O.onbellek(70, 60, (K) => ot(K, 35, 58)),
      ay: O.onbellek(120, 120, (K) => ay(K, 60, 60)),
    };
  }
  /* engeller */
  function kale(K, x, y, s) {
    K.at(x, y, s, () => {
      K.shape('M-26 0 C -26 -4 -24 -6 -22 -6 L 22 -6 C 24 -6 26 -4 26 0 Z', { fill: '#c9a25e', w: 1.6, trace: false, hatch: false });
      K.shape('M-23 -4 L -21 -30 L 21 -30 L 23 -4 Z', { lit: '#e7c680', w: 2.2 });
      K.shape('M-12 -30 L -11 -50 L 11 -50 L 12 -30 Z', { lit: '#ecd08f', w: 2.2 });
      for (const [bx, by, bw] of [[-21, -30, 7], [-4, -30, 8], [14, -30, 7], [-11, -50, 6], [5, -50, 6]]) K.shape(`M${bx} ${by} L ${bx} ${by - 6} L ${bx + bw} ${by - 6} L ${bx + bw} ${by} Z`, { lit: '#ecd08f', w: 1.8, hatch: false, trace: false });
      K.shape('M-6 -4 C -6 -15 6 -15 6 -4 Z', { fill: '#6e5228', w: 1.6, trace: false });
      K.shape('M-17 -20 L -13 -20 L -13 -14 L -17 -14 Z', { fill: '#7a5c2e', w: 1, trace: false, hatch: false });
      K.shape('M13 -20 L 17 -20 L 17 -14 L 13 -14 Z', { fill: '#7a5c2e', w: 1, trace: false, hatch: false });
      K.shape('M-2 -42 L 2 -42 L 2 -37 L -2 -37 Z', { fill: '#7a5c2e', w: 1, trace: false, hatch: false });
      for (let i = 0; i < 9; i++) K.dot(-18 + (i * 37) % 36, -8 - (i * 13) % 20, 0.9, 'rgba(110,80,30,.5)');
      K.line('M0 -56 L 0 -70', { w: 1.6, trace: false }); K.shape('M0 -70 L 11 -66 L 0 -62 Z', { fill: C.RED, w: 1.2, trace: false });
      K.line('M-23 -12 Q -10 -9 0 -12 Q 10 -15 23 -12', { w: 1, alpha: 0.35, trace: false });
    });
  }
  function kova(K, x, y) {
    K.at(x, y, 1, () => {
      K.ellipse(0, 0, 18, 4, { fill: 'rgba(110,80,40,.25)', w: 0, hatch: false });
      K.shape('M-14 0 L -17 -32 L 17 -32 L 14 0 Z', { lit: '#e8573f', w: 2.2 });
      K.ellipse(0, -32, 17, 5, { fill: '#b8402c', w: 2, hatch: false, trace: false });
      K.line('M-17 -30 C -14 -52 14 -52 17 -30', { w: 2, color: '#444', trace: false });
      K.shape('M-14 -18 L 14 -18 L 13 -12 L -13 -12 Z', { fill: '#f6d36a', w: 1.2, trace: false, hatch: false });
      // kürek
      K.rot(20, -10, 0.45, () => { K.shape('M18 -50 L 22 -50 L 22 -14 L 18 -14 Z', { lit: '#3f7fd0', w: 1.6, trace: false }); K.shape('M13 -14 L 27 -14 L 25 4 C 22 8 18 8 15 4 Z', { lit: '#5b9bd5', w: 1.8, trace: false }); });
    });
  }
  function kutuk(K, x, y) {
    K.at(x, y, 1, () => {
      K.shape('M-40 -2 C -42 -14 -36 -22 -26 -22 L 28 -24 C 38 -24 44 -16 42 -6 C 40 2 34 2 28 0 L -30 2 C -36 2 -40 0 -40 -2 Z', { lit: '#9c7a52', w: 2.4 });
      K.ellipse(36, -12, 7, 11, { fill: '#c9a878', w: 2, trace: false, hatch: false });
      K.line('M36 -18 Q 33 -12 36 -6 M36 -15 Q 35 -12 36 -9', { w: 1, alpha: 0.6, trace: false });
      K.line('M-30 -14 L 20 -16 M-26 -7 L 10 -8 M-14 -19 L 26 -20', { w: 1.2, alpha: 0.4, trace: false });
      K.line('M-20 -22 L -24 -32 L -30 -34', { w: 2, color: '#7a5a38', trace: false });
      K.shape('M-14 2 C -10 -2 -4 -2 0 2 Z', { fill: '#6f8a3a', w: 1, trace: false, hatch: false });
    });
  }
  function yengec(K, x, y, faz) {
    K.at(x, y, 1, () => {
      const b = faz ? 3 : -3;
      K.ellipse(2, 2, 22, 4, { fill: 'rgba(110,80,40,.22)', w: 0, hatch: false });
      [-1, 1].forEach((sg) => { for (let i = 0; i < 3; i++) K.line(`M${sg * 10} -8 L ${sg * (20 + i * 4)} ${-2 + (i % 2 ? b : -b)} L ${sg * (24 + i * 4)} 2`, { w: 2, trace: false }); });
      K.ellipse(0, -12, 18, 11, { lit: '#d9583a', w: 2.4, speck: { n: 8, r: 1.4, color: 'rgba(255,220,200,.5)' } });
      K.line('M-12 -8 Q 0 -4 12 -8', { w: 1.2, alpha: 0.4, trace: false });
      [-1, 1].forEach((sg) => {
        K.line(`M${sg * 12} -18 Q ${sg * 22} ${-26 - b} ${sg * 22} -32`, { w: 2.2, trace: false });
        K.shape(`M${sg * 18} -30 C ${sg * 16} -40 ${sg * 30} -44 ${sg * 32} -34 L ${sg * 25} -34 L ${sg * 30} -30 C ${sg * 26} -26 ${sg * 20} -26 ${sg * 18} -30 Z`, { lit: '#e06a48', w: 2, trace: false });
      });
      K.line('M-5 -21 L -6 -30 M5 -21 L 6 -30', { w: 1.6, trace: false });
      K.circle(-6, -31, 3.4, { fill: '#fffaf0', w: 1.4, trace: false }); K.circle(6, -31, 3.4, { fill: '#fffaf0', w: 1.4, trace: false });
      K.dot(-5.4, -31, 1.6); K.dot(6.6, -31, 1.6);
      K.line('M-4 -14 Q 0 -11 4 -14', { w: 1.4, trace: false });
    });
  }
  function marti(K, x, y, faz) {
    K.at(x, y, 1, () => {
      const k = [-18, -2, 10][faz];
      K.shape(`M-6 -2 C -18 ${k - 6} -30 ${k - 2} -40 ${k + 4} C -26 ${k + 2} -16 4 -4 6 Z`, { lit: '#e9ecef', w: 2, inside: () => { O.ctx.fillStyle = '#4a525c'; O.ctx.fillRect(-44, k - 8, 10, 16); } });
      K.shape('M-22 2 C -14 -8 12 -8 22 -2 C 26 0 30 0 34 2 C 28 6 22 8 14 8 C 2 12 -14 10 -22 2 Z', { lit: '#f4f6f8', w: 2.2 });
      K.shape('M34 2 L 43 3 L 34 6 Z', { fill: '#f0b43a', w: 1.4, trace: false });
      K.dot(40, 4.5, 1, C.RED);
      K.circle(27, -0.5, 2.2, { fill: '#fffaf0', w: 1.2, trace: false }); K.dot(27.6, -0.5, 1.2);
      K.shape(`M6 -2 C 14 ${k - 8} 26 ${k - 6} 34 ${k} C 22 ${k} 14 2 6 4 Z`, { lit: '#dfe3e7', w: 2, inside: () => { O.ctx.fillStyle = '#4a525c'; O.ctx.fillRect(28, k - 10, 10, 14); } });
      K.shape('M-22 2 L -32 -3 L -30 7 Z', { fill: '#5b6470', w: 1.4, trace: false });
      K.line('M6 8 L 4 14 M12 8 L 12 14', { w: 1.6, color: '#d99a3a', trace: false });
    });
  }
  function sise(K, x, y) {
    K.at(x, y, 1, () => {
      K.shape('M-8 0 L -8 -30 C -8 -36 -4 -38 -4 -42 L 4 -42 C 4 -38 8 -36 8 -30 L 8 0 Z', { fill: 'rgba(160,210,230,.85)', w: 2 });
      K.shape('M-5 -42 L 5 -42 L 5 -48 L -5 -48 Z', { fill: '#3f7fd0', w: 1.6, trace: false });
      K.shape('M-8 -24 L 8 -24 L 8 -14 L -8 -14 Z', { fill: '#e8573f', w: 1.4, trace: false, hatch: false });
      K.line('M-4 -34 L -4 -4', { w: 2, color: 'rgba(255,255,255,.75)', trace: false });
    });
  }
  function poset(K, x, y) {
    K.at(x, y, 1, () => {
      K.shape('M-14 0 C -18 -14 -16 -26 -12 -30 L -10 -36 L -4 -36 L -4 -30 L 4 -30 L 4 -36 L 10 -36 L 12 -30 C 16 -26 18 -14 14 0 C 6 4 -6 4 -14 0 Z', { fill: 'rgba(245,245,250,.92)', w: 2 });
      K.line('M-6 -22 C -2 -16 2 -16 6 -22', { w: 1.2, alpha: 0.5, trace: false });
      K.line('M-9 -10 L -6 -4 M8 -12 L 6 -5', { w: 1, alpha: 0.35, trace: false });
    });
  }
  /* manzara */
  function daglar(K) {
    // koyun karşı kıyısındaki dağlar (iki sıra) ve burunda antik deniz feneri
    const arka = 'M0 110 L 0 64 C 60 40 110 30 170 46 C 240 18 300 14 360 40 C 420 26 470 34 520 52 C 600 20 680 24 740 48 C 800 36 880 40 960 64 C 1020 40 1070 30 1130 46 C 1200 18 1260 14 1320 40 C 1380 26 1430 34 1480 52 C 1560 20 1640 24 1700 48 C 1760 36 1840 40 1920 64 L 1920 110 Z';
    K.shape(arka, { fill: '#5d5a86', w: 1.6, trace: false, hatch: false, color: 'rgba(23,20,17,.5)' });
    const on = 'M0 110 L 0 84 C 80 70 140 62 220 74 C 300 60 360 58 430 76 C 520 66 600 64 680 80 C 760 70 860 72 960 84 C 1040 70 1100 62 1180 74 C 1260 60 1320 58 1390 76 C 1480 66 1560 64 1640 80 C 1720 70 1820 72 1920 84 L 1920 110 Z';
    K.shape(on, { fill: '#46456d', w: 1.6, trace: false, hatch: false, color: 'rgba(23,20,17,.55)' });
    for (const fx of [300, 1260]) {
      K.shape(`M${fx - 9} 78 L ${fx - 6} 46 L ${fx + 6} 46 L ${fx + 9} 78 Z`, { fill: '#8f88a8', w: 1.4, trace: false, hatch: false });
      K.shape(`M${fx - 8} 46 L ${fx + 8} 46 L ${fx + 6} 40 L ${fx - 6} 40 Z`, { fill: '#a39cbb', w: 1.2, trace: false, hatch: false });
      K.dot(fx, 43, 2.4, '#ffe9a8');
    }
  }
  function bulut(K, x, y, i) {
    K.at(x, y, [1, 0.8, 1.15][i], () => K.shape('M-80 14 C -86 -2 -64 -12 -48 -4 C -44 -24 -10 -28 2 -12 C 14 -30 52 -24 54 -4 C 74 -10 90 4 80 16 Z', { fill: 'rgba(214,200,226,.55)', w: 1.6, color: 'rgba(255,255,255,.35)', trace: false, hatch: false }));
  }
  function ay(K, x, y) {
    const ctx = O.ctx;
    ctx.save(); ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 30; K.dot(x, y, 44, '#fff4cf'); ctx.restore();
    K.circle(x, y, 44, { lit: '#fff4cf', w: 2.2, trace: false, hatch: false });
    for (const [dx, dy, r] of [[-14, -10, 8], [12, 8, 11], [-6, 18, 5], [18, -16, 5], [-22, 8, 4]]) K.circle(x + dx, y + dy, r, { fill: 'rgba(220,206,160,.55)', w: 1, color: 'rgba(160,140,90,.45)', trace: false, hatch: false });
  }
  function kafes(K, x, y) {
    // kaplumbağa yuvasını koruyan kafes ve tabela
    K.at(x, y, 1, () => {
      K.ellipse(0, 0, 34, 6, { fill: 'rgba(110,80,40,.25)', w: 0, hatch: false });
      K.shape('M-30 0 L -30 -30 L 30 -30 L 30 0 Z', { fill: 'rgba(200,200,200,.12)', w: 2, color: '#6d7480', trace: false });
      O.ctx.strokeStyle = 'rgba(109,116,128,.75)'; O.ctx.lineWidth = 1.2;
      for (let i = -24; i <= 24; i += 8) { O.ctx.beginPath(); O.ctx.moveTo(i, 0); O.ctx.lineTo(i, -30); O.ctx.stroke(); }
      for (let j = -6; j >= -26; j -= 8) { O.ctx.beginPath(); O.ctx.moveTo(-30, j); O.ctx.lineTo(30, j); O.ctx.stroke(); }
      K.line('M20 -30 L 20 -62', { w: 2.4, color: '#7a5a38', trace: false });
      K.shape('M4 -72 L 38 -72 L 38 -56 L 4 -56 Z', { fill: '#fffaf0', w: 1.8, trace: false, hatch: false });
      O.ctx.fillStyle = C.INK; O.ctx.font = '600 6.5px "JetBrains Mono", monospace'; O.ctx.textAlign = 'center'; O.ctx.fillText('YUVA', 21, -62);
      K.at(21, -59.5, 0.32, () => K.shape('M-10 0 C -10 -8 10 -8 10 0 C 10 4 -10 4 -10 0 Z', { fill: C.G, w: 2, trace: false, hatch: false }));
    });
  }
  function kabuk(K, x, y) {
    K.at(x, y, 1, () => {
      K.shape('M-10 0 C -12 -10 -4 -16 0 -16 C 4 -16 12 -10 10 0 Z', { lit: '#f3d9c4', w: 1.6, trace: false });
      K.line('M0 0 L 0 -15 M-5 0 L -7 -12 M5 0 L 7 -12', { w: 1, alpha: 0.5, trace: false });
    });
  }
  function denizYildizi(K, x, y) {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 4.5 : 11; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)} `; }
    K.shape(d + 'Z', { lit: '#e98a4a', w: 1.6, trace: false, speck: { n: 6, r: 0.9, color: 'rgba(255,240,200,.7)' } });
  }
  function yosun(K, x, y) { K.line(`M${x - 20} ${y} C ${x - 10} ${y - 8} ${x} ${y + 2} ${x + 8} ${y - 6} C ${x + 14} ${y - 10} ${x + 18} ${y - 2} ${x + 22} ${y - 4}`, { w: 2.4, color: '#4e6b3a', trace: false }); }
  function ot(K, x, y) {
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3, l = 30 + (i % 3) * 12; K.line(`M${x + (i - 3) * 3} ${y} Q ${x + Math.sin(a) * l * 0.4} ${y - l * 0.6} ${x + Math.sin(a) * l} ${y - l}`, { w: 2, color: '#6f8a3a', trace: false }); }
  }

  /* ── oyun durumu ── */
  let S;
  function kur() {
    hazirla();
    const A = AYAR[mod];
    S = { A, y: 0, vy: 0, havada: false, egik: false, hiz: A.hiz0, yol: 0, engeller: [], cop: [], sonraki: 560, copSonraki: 700,
      can: A.can, dokunulmaz: 0, topladi: 0, mesaj: null, esik: 100, bitti: false, anim: 0, tampon: 0, sars: 0, parca: [],
      ogretildi: new Set(), ders: null, sonYer: 9999, ogretmen: 0, bilgi: Math.floor(Math.random() * BILGI.length),
      sus: [...Array(14)].map((_, i) => ({ x: i * 160 + Math.random() * 80, tip: ['kabuk', 'yildiz', 'yosun', 'kabuk', 'yosun'][i % 5], y: 500 + Math.random() * 80 })),
      kafes: 700, izler: [] };
  }
  const rekor = () => O.rekor(`kumsal-${mod}`).eski;

  /* engel üretici: yol arttıkça çeşit ve sıklık artar; yüksek martının önü ve ardı hep boş kalır */
  function engelUret() {
    const m = S.yol / M, r = Math.random(), A = S.A;
    // eğilip kalkmaya ve zıplamaya yetecek boşluk; martı kumdan hızlı uçtuğu için önündekine yaklaşır, o da eklenir
    const guvenli = S.hiz * 0.75 + 170 + S.A.martiEk * (W / S.hiz) * 1.2;
    let tip;
    if (m > A.martiM && r < 0.22) tip = 'marti';
    else if (m > 60 && r < 0.42) tip = 'yengec';
    else if (m > 90 && r < 0.55) tip = 'kutuk';
    else if (m > 30 && r < 0.72) tip = 'kale2';
    else tip = Math.random() < 0.5 ? 'kale1' : 'kova';
    const e = { tip, ...ENGEL[tip], x: W + 70, taban: YER };
    if (tip === 'marti') {
      e.yuksek = m > A.martiM + 40 && Math.random() < 0.55 && S.sonBosluk >= guvenli;   // yüksek martıdan önce boşluk şart
      e.taban = YER - (e.yuksek ? 72 : 22);
      e.ders = e.yuksek ? 'egil' : 'alcak';
    }
    if (tip === 'yengec') e.kay = (Math.random() < 0.5 ? -1 : 1) * 30;
    S.engeller.push(e);
    const enAz = S.hiz * 0.62 + 130;
    let bosluk = enAz + Math.random() * (260 + S.hiz * 0.4);
    if (e.yuksek) bosluk = Math.max(bosluk, guvenli);
    else if (mod === 'normal' && m > 220 && Math.random() < 0.16 && (tip === 'kale1' || tip === 'kova')) bosluk = Math.max(64, enAz * 0.3); // yakın ikili: tek uzun zıplama
    S.sonraki = bosluk; S.sonBosluk = bosluk;
  }

  function zipla() { S.vy = ZIPLA; S.havada = true; S.tampon = 0; O.ton(520, 0.12, 'triangle', 0.07, 0, 1.6); }
  function parcacik(x, y, n, renk, guc = 1) {
    for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(); S.parca.push({ x, y, vx: Math.cos(a) * 160 * guc * Math.random(), vy: Math.sin(a) * 220 * guc * Math.random(), t: 0.6, renk, r: 2 + Math.random() * 2.5 }); }
  }

  function guncelle(dtGercek) {
    if (S.bitti) return;
    // ilk karşılaşma dersi: oyun yavaşlar, ipucu çıkar; oyuncu doğru pede dokununca ya da engel geçince devam eder
    const dt = dtGercek * (S.ders ? 0.45 : 1);
    S.anim += dt;
    const zipTus = O.bas('space', 'up'), tutuyor = O.basili('space') || O.basili('up');
    if (zipTus) { if (!S.havada) zipla(); else S.tampon = TAMPON; }
    const egil = O.basili('down');
    S.egik = egil && !S.havada;
    S.tampon = Math.max(0, S.tampon - dt);
    // fizik
    if (S.havada) {
      S.vy += (YERCEKIMI + (egil ? 2600 : 0)) * dt;
      S.y += S.vy * dt;
      if (S.y >= 0) {
        S.y = 0; S.vy = 0; S.havada = false; parcacik(PX, YER, 7, 'rgba(200,165,100,.9)');
        if (S.tampon > 0 || tutuyor) zipla();             // erken basış ya da basılı tutma: hemen yeniden zıpla
      }
    } else if (tutuyor) zipla();
    S.hiz = Math.min(S.A.hizMax, S.hiz + S.A.ivme * dt);
    const dx = S.hiz * dt;
    S.yol += dx;
    S.dokunulmaz = Math.max(0, S.dokunulmaz - dt);
    S.sars = Math.max(0, S.sars - dtGercek);
    // engeller, çöp, süsler
    S.sonraki -= dx;
    if (S.sonraki <= 0) engelUret();
    S.copSonraki -= dx;
    if (S.copSonraki <= 0) {
      S.cop.push({ x: W + 40, y: YER - 70 - Math.random() * 100, tip: Math.random() < 0.5 ? 'sise' : 'poset', faz: Math.random() * 6 });
      S.copSonraki = 380 + Math.random() * 620;
    }
    for (const e of S.engeller) { e.x -= dx + (e.kay ? e.kay * dt : 0); if (e.tip === 'marti') e.x -= S.A.martiEk * dt; }
    S.engeller = S.engeller.filter((e) => e.x > -120);
    for (const c of S.cop) c.x -= dx;
    for (const s of S.sus) { s.x -= dx; if (s.x < -40) { s.x += 14 * 160; s.y = 500 + Math.random() * 80; } }
    S.kafes -= dx; if (S.kafes < -100) S.kafes = 1400 + Math.random() * 1600;
    for (const p of S.parca) { p.x += (p.vx - S.hiz * 0.3) * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.t -= dt; }
    S.parca = S.parca.filter((p) => p.t > 0);
    if (!S.havada && Math.floor(S.anim * S.hiz / 34) !== S.izAdim) { S.izAdim = Math.floor(S.anim * S.hiz / 34); S.izler.push({ x: PX - 14, y: YER + 8 + (S.izAdim % 2) * 5 }); }
    for (const z of S.izler) z.x -= dx;
    S.izler = S.izler.filter((z) => z.x > -10);
    // ilk karşılaşmada ders: engelin üstünde hangi pede dokunacağı yazar, oyun yavaşlar
    if (!S.ders) {
      for (const e of S.engeller) {
        const d = e.x - PX;
        if (!S.ogretildi.has(e.ders) && d < 300 && d > 60) { S.ogretildi.add(e.ders); S.ders = { ...DERS[e.ders], e }; break; }
      }
    } else if ((S.ders.e && S.ders.e.x < PX - 50) || (S.ders.c && S.ders.c.x < PX - 50)) S.ders = null;
    // çarpışma: Patara'nın gövdesi (şapka ve kolların ucu hariç)
    const p = govde();
    for (const e of S.engeller) {
      if (e.vurdu) continue;
      const k = { x0: e.x - e.w / 2 + 4, x1: e.x + e.w / 2 - 4, y0: e.taban - e.h + 4, y1: e.taban - 2 };
      if (p.x0 < k.x1 && p.x1 > k.x0 && p.y0 < k.y1 && p.y1 > k.y0) {
        e.vurdu = true;
        if (S.dokunulmaz > 0) continue;
        S.can -= 1; S.dokunulmaz = 1.4; S.sars = 0.3; O.ses.kotu(); parcacik(PX + 20, YER - 40, 10, 'rgba(255,250,240,.95)', 1.3);
        S.mesaj = { yazi: e.tip === 'marti' ? (e.yuksek ? 'Yüksek martı: ↓ ile eğil' : 'Alçak martı: SPACE ile zıpla') : 'SPACE ile üstünden zıpla', t: 1.6 };
        if (S.can <= 0) { bitir(); return; }
      }
    }
    S.cop = S.cop.filter((c) => {
      if (c.x < -60) return false;
      const y = c.y + Math.sin(S.anim * 3 + c.faz) * 6;
      if (!S.ogretildi.has('cop') && !S.ders && c.x - PX < 260 && c.x - PX > 80) { S.ogretildi.add('cop'); S.ders = { ...DERS.cop, c }; }
      if (Math.abs(c.x - PX) < 42 && y > p.y0 - 24 && y < p.y1 + 10) {
        S.topladi += 1; O.ses.iyi(); parcacik(c.x, y, 12, '#ffd84a', 1.1);
        S.mesaj = { yazi: `Çöp toplandı! +10 · kumsal daha temiz`, t: 1.1 };
        if (S.ders && S.ders.c === c) S.ders = null;
        return false;
      }
      return true;
    });
    // her 100 m'de bir kutlama
    if (S.yol / M >= S.esik) {
      S.mesaj = { yazi: `${S.esik} m! Deniz yaklaşıyor`, t: 1.6, iyi: true }; S.esik += 100; O.ses.zafer();
      for (let i = 0; i < 4; i++) parcacik(200 + i * 180, 160, 10, ['#f4c430', '#e58aa6', '#6aa84f', '#5b9bd5'][i], 1.5);
    }
    if (S.mesaj) { S.mesaj.t -= dtGercek; if (S.mesaj.t <= 0) S.mesaj = null; }
  }
  function govde() {
    const yuk = S.egik ? 46 : 76, en = 62;
    return { x0: PX - en / 2, x1: PX + en / 2, y0: YER + S.y - 8 - yuk, y1: YER + S.y - 6 };
  }
  function puan() { return Math.floor(S.yol / M) + S.topladi * 10; }
  function bitir() {
    S.bitti = true;
    const p = puan(), r = O.rekor(`kumsal-${mod}`, p);
    O.ses.kotu();
    setTimeout(() => O.ses.tik(), 250);
    O.bitir(`<small>oyun bitti · ${S.A.ad}</small><h2>${Math.floor(S.yol / M)} m koştun</h2>
      <p>Toplanan çöp: <b>${S.topladi}</b> · Puan: <b>${p}</b>${r.yeni ? ' · <b>yeni rekor!</b>' : ` · rekor: ${r.eski}`}</p>
      <p class="bilgi">${BILGI[S.bilgi]}</p>`);
  }

  /* ── çizim ── */
  function ciz(K, t, durum) {
    const ctx = O.ctx;
    if (!S) kur();
    const yol = S.yol;
    if (S.sars > 0) ctx.translate((Math.random() - 0.5) * 10 * S.sars / 0.3, (Math.random() - 0.5) * 8 * S.sars / 0.3);
    // gökyüzü: alacakaranlık, yıldızlar, bulutlar, ay
    const g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, '#24305a'); g.addColorStop(0.55, '#6f6595'); g.addColorStop(1, '#eeb48a');
    ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, 312);
    for (let i = 0; i < 46; i++) { const x = (i * 131) % W, y = (i * 53) % 160; ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i)); K.dot(x, y + 8, i % 3 ? 1 : 1.7, '#fff8e0'); }
    ctx.globalAlpha = 1;
    O.koy(SP.ay, 790, 128, {});
    SP.bulut.forEach((b, i) => { const x = ((((i * 380 + 60) - t * (6 + i * 3) - yol * 0.02) % 1300) + 1300) % 1300 - 170; O.koy(b, x, 70 + i * 46, {}); });
    // karşı kıyı: dağlar ve antik fener
    const dOff = -((yol * 0.04) % W);
    O.koy(SP.dag, dOff, 300, { ax: 0, ay: 1 }); O.koy(SP.dag, dOff + W * 2, 300, { ax: 0, ay: 1 });
    // deniz: ay ışığı yolu ve dalgalar
    const dg = ctx.createLinearGradient(0, 296, 0, 420);
    dg.addColorStop(0, '#3a6894'); dg.addColorStop(1, '#5c93b8');
    ctx.fillStyle = dg; ctx.fillRect(-10, 296, W + 20, 130);
    ctx.fillStyle = 'rgba(255,244,200,.55)';
    for (let i = 0; i < 11; i++) { const y = 302 + i * 9, w = 26 + i * 12 + Math.sin(t * 2 + i) * 8; ctx.fillRect(790 - w / 2 + Math.sin(t + i) * 4, y, w, 3); }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
    for (let r = 0; r < 4; r++) { ctx.beginPath(); for (let x = -10; x <= W + 10; x += 12) { const y = 312 + r * 22 + Math.sin(x * 0.03 + t * 2 + r - yol * 0.004 * (r + 1)) * 3; x > -10 ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    K.line('M-10 297 L 970 297', { w: 2, trace: false });
    // kıyı: ıslak kum ve gelip giden köpük
    const kiyi = 398 + Math.sin(t * 0.9) * 7;
    ctx.fillStyle = '#c7ad7a'; ctx.fillRect(-10, kiyi, W + 20, 430 - kiyi);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(-10, kiyi - 6);
    for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, kiyi + Math.sin(x * 0.05 + t * 1.6 - yol * 0.01) * 3 + Math.sin(x * 0.13 - yol * 0.02) * 2);
    ctx.lineTo(W + 10, kiyi - 6); ctx.closePath(); ctx.fill();
    // kuru kum
    const kg = ctx.createLinearGradient(0, 418, 0, H);
    kg.addColorStop(0, '#e9cf98'); kg.addColorStop(1, '#f2dcae');
    ctx.fillStyle = kg; ctx.fillRect(-10, 418, W + 20, H - 410);
    K.line('M-10 420 C 200 416 400 424 600 419 C 760 415 880 421 970 418', { w: 2, trace: false });
    ctx.fillStyle = 'rgba(120,90,40,.25)';
    for (let i = 0; i < 80; i++) { const x = (((i * 89 - yol) % (W + 20)) + W + 20) % (W + 20) - 10, y = 428 + ((i * 37) % 166); ctx.fillRect(x, y, 3, 2); }
    // kafesli yuva (arka plan)
    O.koy(SP.kafes, S.kafes, 452, { ax: 0.5, ay: 1 });
    // ayak izleri
    ctx.fillStyle = 'rgba(120,90,40,.3)';
    for (const z of S.izler) { ctx.beginPath(); ctx.ellipse(z.x, z.y, 4, 2, 0, 0, 7); ctx.fill(); }
    // çöp
    for (const c of S.cop) {
      const y = c.y + Math.sin(t * 3 + c.faz) * 6;
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(c.x, y - 14, 26, 0, 7); ctx.fill(); ctx.restore();
      O.koy(SP[c.tip], c.x, y, { ax: 0.5, ay: 0.6 });
    }
    // engeller
    for (const e of S.engeller) {
      if (e.tip === 'yengec') O.koy(SP.yengec[Math.floor(t * 8) % 2], e.x, e.taban + 4, { ax: 0.5, ay: 0.92 });
      else if (e.tip === 'marti') {
        ctx.fillStyle = 'rgba(60,40,20,.14)'; ctx.beginPath(); ctx.ellipse(e.x, YER + 4, 26, 4, 0, 0, 7); ctx.fill();
        O.koy(SP.marti[[0, 1, 2, 1][Math.floor(t * 10) % 4]], e.x, e.taban - 4, { ax: 0.5, ay: 0.6 });
      } else O.koy(SP[e.tip], e.x, e.taban + 4, { ax: 0.5, ay: 1 });
      if ((S.A.ipucu || (S.ders && S.ders.e === e)) && e.x > PX + 20 && !e.vurdu) {
        const tus = e.yuksek ? '↓' : 'SPACE', yy = e.tip === 'marti' ? e.taban - 54 : e.taban - e.h - 30;
        O.etiket(tus, e.x, yy, { boy: 13, zemin: e.yuksek ? '#cfe0f5' : '#fff1c2' });
      }
    }
    // Patara
    const blink = S.dokunulmaz > 0 && Math.floor(t * 12) % 2 === 0;
    if (!blink) {
      const ayak = YER + S.y + 4, sk = S.havada ? 1 - Math.min(0.5, -S.y / 400) : 1;
      ctx.fillStyle = 'rgba(60,40,20,.16)'; ctx.beginPath(); ctx.ellipse(PX + 6, YER + 6, 40 * sk, 6 * sk, 0, 0, 7); ctx.fill();
      if (durum === 'bitti') O.koy(SP.uzgun, PX, ayak, { ax: 0.5, ay: 0.97 });
      else if (durum === 'menu') O.koy(SP.mutlu, PX, ayak, { ax: 0.5, ay: 0.97 });
      else if (S.havada) O.koy(SP.zipla, PX, ayak, { ax: 0.5, ay: 0.97, sx: S.vy < 0 ? 0.94 : 1.04, sy: S.vy < 0 ? 1.06 : 0.97 });
      else if (S.egik) O.koy(SP.egil, PX, ayak, { ax: 0.5, ay: 0.97, sx: 1.12, sy: 0.6 });
      else O.koy(SP.yuru[Math.floor(S.anim * S.hiz / 34) % 8], PX, ayak, { ax: 0.5, ay: 0.97 });
    }
    // parçacıklar
    for (const p of S.parca) { ctx.globalAlpha = Math.min(1, p.t * 2); K.dot(p.x, p.y, p.r, p.renk); }
    ctx.globalAlpha = 1;
    // ön plan: kabuklar, deniz yıldızları, yosun; ara sıra önden geçen otlar
    for (const s of S.sus) O.koy(SP[s.tip], s.x, s.y, {});
    const otX = ((((900 - yol * 1.25) % 2200) + 2200) % 2200) - 100;
    O.koy(SP.ot, otX, H + 4, { ax: 0.5, ay: 1, s: 1.2 });
    // üst bilgi
    if (durum !== 'menu') {
      O.yaz(`${Math.floor(S.yol / M)} m`, 24, 46, { boy: 40, renk: '#fffaf0', kontur: 5, konturRenk: C.INK });
      O.yaz(`çöp ${S.topladi}`, 24, 78, { boy: 24, renk: '#fffaf0', kontur: 4, konturRenk: C.INK });
      for (let i = 0; i < S.A.can; i++) kalp(K, W - 40 - i * 36, 36, i < S.can);
      O.yaz(`${S.A.ad} · rekor ${rekor()}`, W - 22, 80, { boy: 20, hiza: 'right', renk: '#fffaf0', kontur: 4, konturRenk: C.INK });
    }
    if (S.ders) {
      // engel zıplama (ya da eğilme) mesafesine gelince "ŞİMDİ!"
      const hedef = S.ders.e || S.ders.c, d = hedef.x - PX - (hedef.w || 20) / 2;
      const simdi = S.ders.tus === '↓' ? d < 190 : d < S.hiz * 0.2 + 30;   // bu anda zıplarsa engelin iki yanında eşit pay kalır
      O.etiket(S.ders.yazi, W / 2, 150, { boy: 19, zemin: '#f4c430' });
      if (simdi) O.yaz(S.ders.tus === '↓' ? 'ŞİMDİ ↓ basılı tut!' : 'ŞİMDİ!', W / 2, 200, { boy: 40, hiza: 'center', renk: Math.floor(t * 8) % 2 ? '#f4c430' : '#fffaf0', kontur: 6, konturRenk: C.INK });
      else O.yaz('ağır çekim · hazır ol', W / 2, 192, { boy: 20, hiza: 'center', renk: '#fffaf0', kontur: 4, konturRenk: C.INK });
    } else if (S.mesaj) O.etiket(S.mesaj.yazi, W / 2, 150, { boy: 16, zemin: S.mesaj.iyi ? '#f4c430' : C.SHEET });
  }
  function kalp(K, x, y, dolu) {
    K.shape(`M${x} ${y + 10} C ${x - 16} ${y - 2} ${x - 12} ${y - 14} ${x} ${y - 6} C ${x + 12} ${y - 14} ${x + 16} ${y - 2} ${x} ${y + 10} Z`, { fill: dolu ? '#e0413a' : 'rgba(255,250,240,.4)', w: 2.2, trace: false });
  }

  window.__durum = () => S;   // otomatik testler için (oyunu etkilemez)
  O.baslat({
    ad: 'kumsal',
    tuslar: ['space', 'up', 'down'],
    menuTus: (a) => {
      if (a === 'left' || a === 'right') { mod = mod === 'kolay' ? 'normal' : 'kolay'; S = null; O.ses.tik(); return true; }
      return false;
    },
    menu: () => `<small>Patara'yı öğren · 1 ped ile başla</small><h2>Kumsal Koşusu</h2>
      <p>Yavru Patara yumurtadan çıktı! Ay ışığını izleyip denize koşuyor. Kum kalelerinin, kütüklerin, yengeçlerin ve martıların üstünden zıpla; plastik çöpleri topla.</p>
      <div class="secenek">${Object.entries(AYAR).map(([k, a]) => `<span class="${k === mod ? 'on' : ''}">${a.ad} · ${a.can} can</span>`).join('')}</div>
      ${O.tusHTML([[['SPACE'], 'zıpla: kısa bir dokunuş yeter, basılı tutarsan zıplamaya devam eder'], [['↑'], 'o da zıplar'], [['↓'], 'eğil: yüksekten uçan martının altından geç']])}
      <p class="bilgi">Patara'nın sağ kolundaki <b>SPACE</b> pedine bir muz, sol kolundaki <b>↓ DOWN</b> pedine bir elma bağla. Siyah GND kablosunu eline al ve meyvelere dokunarak oyna. Her engel ilk geldiğinde oyun yavaşlar ve ne yapacağını gösterir.</p>
      <p class="basla">← → zorluk seç · SPACE ile başla</p>`,
    kur,
    guncelle,
    ciz,
  });
})();
