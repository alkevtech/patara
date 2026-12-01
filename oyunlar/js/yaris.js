/* Kovan Yarışı: iki arı nektarı çiçeklerden kovana taşır. Kanat çırpmak için iki pede SIRAYLA dokun;
   aynı pede iki kez dokunursan arı tökezler. Üç teslimat yapan kazanır. Tek kişi robot arıya karşı da oynar. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H, ctx = O.ctx;
  const BAS_X = 170, SON_X = 770, HEDEF = 3, ITME = 0.085, SURT = 2.2;
  const MODLAR = [{ ad: 'İki oyuncu', robot: 0 }, { ad: 'Robot arıya karşı · kolay', robot: 3.6, hata: 0.08 }, { ad: 'Robot arıya karşı · zor', robot: 6.2, hata: 0.02 }];
  const OYUNCU = [
    { ad: 'Sarı arı', kol: 'sol kol', y: 250, renk: '#f4c430', A: ['left'], B: ['right'], tA: '← LEFT', tB: '→ RIGHT', turler: ['elma', 'lavanta', 'gelincik'] },
    { ad: 'Turuncu arı', kol: 'sağ kol', y: 470, renk: '#f08c3a', A: ['space', 'click'], B: ['enter', 'rclick'], tA: 'SPACE', tB: 'ENTER', turler: ['aycicegi', 'kabak', 'cilek'] },
  ];
  let mod = 0, d;

  function kur() {
    d = { say: 3.2, bitti: false, kazanan: -1, ari: OYUNCU.map(() => ({ p: 0, v: 0, son: null, hal: 'git', h: 0, teslim: 0, tokez: 0, kanat: 0, cirp: 0, robotT: 0 })), yazilar: [] };
  }
  const yaz = (s, i, renk) => d.yazilar.push({ s, i, t: 0, renk });

  function cirp(i, tus) {
    const a = d.ari[i];
    if (a.hal !== 'git') return;
    if (a.son === tus) { a.tokez = 0.4; a.v *= 0.3; O.ton(160, 0.12, 'square', 0.03); yaz('sırayla!', i, C.SEAL); }
    else { a.v += ITME; a.cirp = 0.12; O.ses.vız(); }
    a.son = tus;
  }

  function guncelle(dt) {
    if (d.say > 0) {
      const once = Math.ceil(d.say); d.say -= dt;
      if (Math.ceil(d.say) !== once) d.say > 0 ? O.ton(520, 0.12, 'triangle', 0.1) : O.ton(1040, 0.3, 'triangle', 0.12);
      return;
    }
    if (d.bitti) return;
    for (const x of O.basilar()) OYUNCU.forEach((P, i) => {
      if (i === 1 && MODLAR[mod].robot) return;
      if (P.A.includes(x.a)) cirp(i, 'A'); else if (P.B.includes(x.a)) cirp(i, 'B');
    });
    // robot arı: düzenli çırpar, arada şaşırır
    const M = MODLAR[mod];
    if (M.robot) { const r = d.ari[1]; r.robotT -= dt; if (r.robotT <= 0 && r.hal === 'git') { r.robotT = (1 / M.robot) * (0.8 + Math.random() * 0.4); cirp(1, Math.random() < M.hata ? r.son || 'A' : r.son === 'A' ? 'B' : 'A'); } }
    d.ari.forEach((a, i) => {
      a.tokez = Math.max(0, a.tokez - dt); a.cirp = Math.max(0, a.cirp - dt);
      a.kanat += dt * (8 + a.v * 160);
      if (a.hal === 'git') {
        a.v *= Math.exp(-SURT * dt); a.p += a.v * dt;
        if (a.p >= 1) { a.p = 1; a.v = 0; a.hal = 'birak'; a.h = 0.7; a.teslim++; O.ses.iyi(); yaz(`${a.teslim}. nektar kovanda!`, i, C.DEEP);
          if (a.teslim >= HEDEF && !d.bitti) { d.bitti = true; d.kazanan = i; O.ses.zafer(); setTimeout(bitir, 1200); } }
      } else if (a.hal === 'birak') { a.h -= dt; if (a.h <= 0) a.hal = 'don'; }
      else if (a.hal === 'don') { a.p -= dt / 1.1; if (a.p <= 0) { a.p = 0; a.hal = 'git'; a.son = null; } }
    });
    d.yazilar.forEach((y) => (y.t += dt)); d.yazilar = d.yazilar.filter((y) => y.t < 1.1);
  }

  function bitir() {
    const K2 = OYUNCU[d.kazanan], robot = MODLAR[mod].robot && d.kazanan === 1;
    O.bitir(`<small>${MODLAR[mod].ad} · yarış bitti</small><h2>${robot ? 'Robot arı kazandı' : `${K2.ad} kazandı!`}</h2>
      <p>${OYUNCU.map((P, i) => `${P.ad} (${MODLAR[mod].robot && i === 1 ? 'robot' : P.kol}): <b>${d.ari[i].teslim}</b> nektar`).join(' · ')}</p>
      ${robot ? '<p>Bir daha dene: iki pede <b>sırayla</b> ve hızlı dokun, aynı pede iki kez dokunma.</p>' : ''}
      <div class="bilgi"><b>Biliyor muydun?</b> Bir işçi arı bütün hayatı boyunca yalnızca yaklaşık 1/12 çay kaşığı bal yapar. Bir kavanoz bal, binlerce arının ortak emeğidir.</div>`);
  }

  function ciz(K, t, durum) {
    if (!d) kur();
    O.kagit('#fbf6e6');
    ctx.fillStyle = '#e9f2d6'; ctx.fillRect(0, 120, W, H - 120);
    O.yaz('Kovan Yarışı', 40, 62, { boy: 36 });
    O.yaz(`${HEDEF} nektarı ilk taşıyan kazanır · iki pede sırayla dokun`, 40, 92, { mono: true, boy: 12.5, renk: 'rgba(23,20,17,.6)' });
    OYUNCU.forEach((P, i) => {
      const a = d.ari[i], y = P.y, robot = i === 1 && MODLAR[mod].robot;
      // uçuş yolu
      ctx.save(); ctx.setLineDash([2, 12]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(23,20,17,.35)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(BAS_X, y); ctx.bezierCurveTo(380, y - 40, 560, y + 40, SON_X, y); ctx.stroke(); ctx.restore();
      // çiçekler ve kovan
      P.turler.forEach((tur, j) => { const x = 50 + j * 40, yy = y - 30 + (j % 2) * 26; O.sap(x, yy + 14, y + 70); O.cicek(tur, x, yy, { s: 0.6 }); });
      O.kovan(860, y + 58, 0.82, { parla: a.hal === 'birak' });
      for (let k = 0; k < HEDEF; k++) O.petek(830 + k * 28, y - 64, 13, k < a.teslim, { renk: P.renk });
      // arı: yol üstünde
      const f = a.p, bx = (1 - f) ** 3 * BAS_X + 3 * (1 - f) ** 2 * f * 380 + 3 * (1 - f) * f * f * 560 + f ** 3 * SON_X;
      const by = (1 - f) ** 3 * y + 3 * (1 - f) ** 2 * f * (y - 40) + 3 * (1 - f) * f * f * (y + 40) + f ** 3 * y + Math.sin(t * 4 + i) * 4;
      K.rot(bx, by, a.tokez ? Math.sin(a.tokez * 40) * 0.3 : 0, () => O.ari(bx, by, { s: 1, yon: a.hal === 'don' ? -1 : 1, renk: P.renk, kanat: a.kanat, durum: a.tokez ? 'surprised' : a.hal === 'birak' ? 'happy' : 'idle', nektar: a.hal === 'git' && a.p > 0.02, ph: i }));
      // oyuncu etiketi ve sıradaki ped
      O.yaz(`${P.ad}`, 40, y - 74, { boy: 24 });
      O.yaz(robot ? 'robot' : P.kol, 40 + (P.ad.length * 10.5) + 12, y - 74, { mono: true, boy: 11, renk: 'rgba(23,20,17,.55)' });
      if (!robot) {
        const sira = a.son === 'A' ? 'B' : 'A';
        [['A', P.tA], ['B', P.tB]].forEach(([k, l], j) => {
          const on = a.hal === 'git' && (a.son === null || k === sira);
          ctx.save(); ctx.globalAlpha = on ? 1 : 0.35; O.etiket(l, 330 + j * 110, y - 74, { zemin: on ? P.renk : C.SHEET, boy: 12 }); ctx.restore();
        });
        O.yaz('sırayla', 500, y - 69, { boy: 18, renk: 'rgba(23,20,17,.45)' });
      }
    });
    d.yazilar.forEach((y) => O.yaz(y.s, 470, OYUNCU[y.i].y + 70 - y.t * 26, { boy: 24, hiza: 'center', renk: y.renk, kontur: 5 }));
    if (durum === 'oyna' && d.say > 0) O.yaz(d.say > 0.2 ? String(Math.ceil(d.say)) : 'Uç!', W / 2, 370, { boy: 120, hiza: 'center', taban: 'middle', kontur: 9 });
  }

  O.veri = () => d; // test için
  O.baslat({
    tuslar: ['left', 'right', 'space', 'enter', 'click', 'rclick'],
    listeTus: ['down'],
    tekrarYazi: 'SPACE: yeni yarış · ↓ DOWN: oyun listesi',
    menuTus: (a) => { if (a === 'left' || a === 'right') { mod = (mod + (a === 'right' ? 1 : MODLAR.length - 1)) % MODLAR.length; d = null; O.ses.tik(); return true; } return false; },
    menu: () => `<small>BIOBUZZ · 2 oyuncu ya da robota karşı</small><h2>Kovan Yarışı</h2>
      <p>İki arı nektarı çiçeklerden kovana taşıyor. Kanat çırpmak için iki pede <b>sırayla</b> dokun; aynı pede iki kez dokunursan arı tökezler. <b>${HEDEF}</b> nektarı ilk taşıyan kazanır.</p>
      ${O.tusHTML([[['← LEFT', '→ RIGHT'], 'Sarı arı: Patara\'nın sol kolu'], [['SPACE', 'ENTER'], 'Turuncu arı: sağ kol (sol tık ve sağ tık da olur)']])}
      <p>Her oyuncu iki meyveye dokunur. Patara'da iki GND pedi var: her oyuncu bir GND kablosu tutsun.</p>
      <div class="secenek">${MODLAR.map((m, i) => `<span class="${i === mod ? 'on' : ''}">${m.ad}</span>`).join('')}</div>
      <p>← → ile mod seç.</p>
      <p class="basla">Başlamak için SPACE ya da ENTER</p>`,
    kur, guncelle, ciz,
  });
})();
