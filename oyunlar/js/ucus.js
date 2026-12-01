/* Polen Uçuşu: ↑ ↓ ile uç, polen topla, ilaç bulutundan kaç, çanta dolunca kovana götür. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H, ctx = O.ctx;
  const YER = 560, ARI_X = 210, CANTA = 10;
  const TURLER = ['elma', 'cilek', 'kabak', 'aycicegi', 'lavanta', 'gelincik'];
  const BULUT = PT.el(-26, 6, 26, 20) + ' ' + PT.el(4, -8, 30, 26) + ' ' + PT.el(32, 6, 24, 19);
  const rnd = (a, b) => a + Math.random() * (b - a);
  let d;

  function kur() {
    d = { y: 300, vy: 0, kay: 0, hiz: 150, can: 3, koruma: 0, canta: [], bal: 0, polen: 0, cicekler: [], bulutlar: [], kovan: null, sonraki: 500, bulutSonra: 1700, yazilar: [], parca: [], bitti: false, bonus: 0, vizT: 0 };
    for (let x = 360; x < W + 200; x += rnd(150, 230)) yeniCicek(x);
  }
  const yeniCicek = (x) => d.cicekler.push({ x, y: rnd(200, YER - 70), tur: TURLER[Math.floor(Math.random() * TURLER.length)], alindi: false, s: rnd(0.9, 1.15) });
  const yaz = (s, x, y, renk) => d.yazilar.push({ s, x, y, t: 0, renk });

  function guncelle(dt) {
    if (d.bitti) return;
    // kanat: ↑ yukarı, ↓ aşağı; bırakınca süzülür
    const hedef = (O.basili('up') ? -300 : 0) + (O.basili('down') ? 300 : 0);
    d.vy += (hedef - d.vy) * Math.min(1, dt * 7);
    d.y = Math.max(60, Math.min(YER - 30, d.y + d.vy * dt));
    d.hiz = Math.min(270, 150 + d.kay / 90);
    d.kay += d.hiz * dt;
    if (d.koruma > 0) d.koruma -= dt;
    d.vizT -= dt; if ((O.basili('up') || O.basili('down')) && d.vizT <= 0) { O.ses.vız(); d.vizT = 0.18; }

    // yeni çiçekler ve ilaç bulutları
    while (d.sonraki < d.kay + W + 100) { yeniCicek(d.sonraki); d.sonraki += rnd(150, 240); }
    if (d.kay > d.bulutSonra) { d.bulutlar.push({ x: d.kay + W + 80, y: rnd(110, YER - 130), r: rnd(0.8, 1.15), ph: Math.random() * 6 }); d.bulutSonra += rnd(520, 820) - Math.min(260, d.kay / 60); }
    d.cicekler = d.cicekler.filter((c) => c.x - d.kay > -80);
    d.bulutlar = d.bulutlar.filter((b) => b.x - d.kay > -120);

    const ax = d.kay + ARI_X, ay = d.y;
    // çiçeğe değ: polen al
    for (const c of d.cicekler) {
      if (c.alindi || Math.hypot(c.x - ax, c.y - ay) > 40) continue;
      if (d.canta.length >= CANTA) { if (!c.uyari) { yaz('çanta dolu: kovana!', ARI_X, d.y - 50, C.SEAL); c.uyari = true; } continue; }
      c.alindi = true; d.canta.push(c.tur); d.polen++; O.ses.nota(d.canta.length);
      for (let i = 0; i < 6; i++) d.parca.push({ x: c.x - d.kay, y: c.y, vx: rnd(-60, 20), vy: rnd(-70, 30), t: 0, renk: O.TUR[c.tur].renk });
      if (d.canta.length === CANTA && !d.kovan) { d.kovan = { x: d.kay + W + 160, y: rnd(260, YER - 30) }; yaz('Çanta doldu! Kovanı bul', ARI_X + 40, d.y - 50, C.DEEP); O.ses.iyi(); }
    }
    // ilaç bulutu: bir can gider
    for (const b of d.bulutlar) {
      const by = b.y + Math.sin(d.kay / 120 + b.ph) * 18;
      if (d.koruma <= 0 && Math.hypot(b.x - ax, by - ay) < 50 * b.r) {
        d.can--; d.koruma = 1.6; O.ses.kotu(); yaz('Öhö! İlaç bulutu', ARI_X, d.y - 50, C.SEAL);
        if (d.can <= 0) { d.bitti = true; setTimeout(bitir, 900); }
      }
    }
    // kovan: polenleri bırak
    if (d.kovan) {
      if (Math.hypot(d.kovan.x - ax, d.kovan.y - 50 - ay) < 70) {
        const cesit = new Set(d.canta).size;
        d.bal++; O.ses.zafer();
        if (cesit >= 4) { d.bonus += 5; yaz(`Çeşitlilik bonusu! ${cesit} tür çiçek`, ARI_X + 60, d.y - 60, C.DEEP); }
        else yaz('Bal yapıldı!', ARI_X + 40, d.y - 50, C.DEEP);
        d.canta = []; d.kovan = null;
      } else if (d.kovan.x - d.kay < -120) { d.kovan = { x: d.kay + W + 400, y: rnd(260, YER - 30) }; }
    }
    d.yazilar.forEach((y) => (y.t += dt)); d.yazilar = d.yazilar.filter((y) => y.t < 1.6);
    d.parca.forEach((p) => { p.t += dt; p.x += p.vx * dt - d.hiz * dt * 0.2; p.y += p.vy * dt; p.vy += 120 * dt; }); d.parca = d.parca.filter((p) => p.t < 0.8);
  }

  function puan() { return d.polen + d.bal * 10 + d.bonus; }
  function bitir() {
    O.bitir(`<small>Oyun bitti</small><h2>${puan()} puan</h2>
      <p><b>${d.polen}</b> polen topladın, <b>${d.bal}</b> kez kovana bal götürdün${d.bonus ? `, <b>${d.bonus / 5}</b> kez çeşitlilik bonusu kazandın` : ''}. ${Math.round(d.kay / 40)} metre uçtun.</p>
      <div class="bilgi"><b>Biliyor muydun?</b> Bir bal arısı tek bir uçuşta 50–100 çiçeği ziyaret edebilir. Tarım ilaçları arılara zarar verir; çok çeşit çiçek olan, ilaçsız bahçeler arıları korur.</div>`);
  }

  function ciz(K, t, durum) {
    if (!d) kur();
    O.kagit('#fbf6e6');
    // gökyüzü ve güneş
    const g = ctx.createLinearGradient(0, 0, 0, YER); g.addColorStop(0, '#fdf3d6'); g.addColorStop(1, '#eef5df');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, YER);
    K.circle(820, 90, 38, { lit: '#f8d46a', w: 2.4, hatch: false });
    O.tepeler(d.kay);
    ctx.fillStyle = '#7fb35a'; ctx.fillRect(0, YER, W, H - YER);
    ctx.strokeStyle = C.INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, YER); ctx.lineTo(W, YER); ctx.stroke();
    // çiçekler
    for (const c of d.cicekler) {
      const x = c.x - d.kay; if (x < -60 || x > W + 60) continue;
      O.sap(x, c.y + 20, YER);
      O.cicek(c.tur, x, c.y, { s: c.s, durum: c.alindi ? 'bos' : 'cicek' });
    }
    // kovan (ağaç dalında değil, yerde direk üstünde)
    if (d.kovan) {
      const x = d.kovan.x - d.kay;
      ctx.strokeStyle = C.INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, d.kovan.y + 12); ctx.lineTo(x, YER); ctx.stroke();
      O.kovan(x, d.kovan.y, 0.8, { parla: true });
      if (x > W - 40) O.etiket('kovan →', W - 70, Math.min(YER - 20, d.kovan.y - 40), { zemin: '#f4c430' });
    }
    // ilaç bulutları
    for (const b of d.bulutlar) {
      const x = b.x - d.kay, y = b.y + Math.sin(d.kay / 120 + b.ph) * 18;
      if (x < -120 || x > W + 120) continue;
      K.at(x, y, b.r, () => {
        K.shape(BULUT, { lit: '#9aa585', w: 2.4, hatchK: 0.8 });
        for (let i = 0; i < 4; i++) { const yy = 30 + ((t * 40 + i * 13) % 40); K.oval(-24 + i * 16, yy, 2.6, 4, 'rgba(110,125,90,.8)'); }
        K.face(4, -4, { s: 0.6, state: 'sad', brows: true, stern: true, blush: false });
      });
    }
    // arı
    const yanip = d.koruma > 0 && Math.floor(t * 12) % 2 === 0;
    if (!yanip) O.ari(ARI_X, d.y + (durum === 'oyna' ? 0 : Math.sin(t * 2) * 10), { s: 1.15, durum: d.koruma > 0 ? 'surprised' : d.canta.length >= CANTA ? 'happy' : 'idle', polen: d.canta.slice(-3).map((x) => O.TUR[x].renk), kanat: t * 30 });
    d.parca.forEach((p) => K.dot(p.x, p.y, 3 * (1 - p.t), p.renk));
    d.yazilar.forEach((y) => O.yaz(y.s, y.x, y.y - y.t * 30, { boy: 26, renk: y.renk, kontur: 5, hiza: 'center' }));
    // gösterge: canlar, polen çantası, bal
    for (let i = 0; i < 3; i++) K.at(36 + i * 34, 34, 0.5, () => O.ari(0, 0, { s: 1, kanat: i < d.can ? t * 20 : 0.3, durum: i < d.can ? 'idle' : 'sad', renk: i < d.can ? '#f4c430' : '#cfc6b3' }));
    O.yaz('polen', 160, 40, { boy: 20, renk: 'rgba(23,20,17,.6)' });
    for (let i = 0; i < CANTA; i++) { const tur = d.canta[i]; K.dot(222 + i * 22, 33, 8, tur ? O.TUR[tur].renk : 'rgba(23,20,17,.1)'); if (tur) { ctx.strokeStyle = C.INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(222 + i * 22, 33, 8, 0, 7); ctx.stroke(); } }
    const cesit = new Set(d.canta).size;
    O.yaz(`${cesit} tür`, 450, 40, { boy: 20, renk: cesit >= 4 ? C.DEEP : 'rgba(23,20,17,.5)' });
    for (let i = 0; i < Math.min(d.bal, 8); i++) O.petek(560 + i * 26, 33, 12, true);
    O.yaz(`bal ${d.bal}`, 560 + Math.min(d.bal, 8) * 26 + (d.bal ? 4 : -10), 40, { boy: 22 });
    O.yaz(`${puan()} puan`, W - 24, 40, { boy: 26, hiza: 'right' });
  }

  O.veri = () => d; // test için
  O.baslat({
    tuslar: ['up', 'down'],
    baslaTus: ['up'],
    tekrarYazi: '↑ UP: tekrar oyna · ENTER: oyun listesi',
    menu: () => `<small>BIOBUZZ · 1 oyuncu · 7 yaş ve üstü</small><h2>Polen Uçuşu</h2>
      <p>Arı Vızvız'ı çiçekten çiçeğe uçur. Çiçeklere değerek polen topla; çantan dolunca kovanı bul ve bala çevir. Gri <b>ilaç bulutlarından</b> kaç!</p>
      ${O.tusHTML([[['↑ UP'], 'yukarı uç (dokunduğun sürece)'], [['↓ DOWN'], 'aşağı in']])}
      <p>Patara'da <b>UP</b> pedine bir muz, <b>DOWN</b> pedine bir elma bağla; GND kablosunu eline al.</p>
      <div class="bilgi">4 ya da daha çok <b>farklı tür</b> çiçekten polen getirirsen çeşitlilik bonusu kazanırsın.</div>
      <p class="basla">Başlamak için ↑ UP pedine dokun</p>`,
    kur, guncelle, ciz,
  });
})();
