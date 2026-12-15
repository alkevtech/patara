/* Bas ve Gör · neden–sonuç. Otizmli öğrenciler için ilk basamak: "bir şeye dokununca bir şey olur".
   1 Her ped (herhangi bir pede ya da ekrana dokun → sakin, sevimli bir an) → 2 Işıklı ped (yalnızca yanan pede dokun)
   → 3 Bekle, şimdi (bekleme kartı yeşile dönünce dokun: sırasını beklemeyi öğrenir).
   Yanlış pede ya da erken dokunmak cezasız: hiçbir şey olmaz ya da "bekle" eli hafifçe sallanır. */
(function () {
  const O = OYUN, Z = OZEL, W = O.W, H = O.H;
  const HEPSI = ['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick'];
  const HEDEFLER = ['space', 'enter', 'left', 'right'];
  const DOKUN_SOZ = { space: 'Boşluk tuşuna dokun.', enter: "Enter'a dokun.", left: 'Sol oka dokun.', right: 'Sağ oka dokun.' };
  const ETKILER = ['balon', 'cicek', 'dans', 'kabarcik', 'yildiz', 'kaplumbaga'];
  const SEVIYELER = [
    { ad: 'Her ped', tip: 'her', not: 'Herhangi bir pede (ya da ekrana) dokun: balon uçar, çiçek açar, Patara dans eder. Her dokunuş bir yıldız. Yanlış yok.', yonerge: 'Dokun ve bak.' },
    { ad: 'Işıklı ped', tip: 'isik', not: "Ekranda bir ped büyük gösterilir, Patara'nın kolunda da yanar. Yalnızca o pede dokununca bir şey olur; öteki pedler bir şey yapmaz.", yonerge: (S) => DOKUN_SOZ[S.hedef] },
    { ad: 'Bekle, şimdi', tip: 'bekle', not: 'Önce turuncu "Bekle" kartı gelir. Kart yeşil "Şimdi" olunca bir pede dokun. Erken dokunmak cezasız: el yalnızca "bekle" der.', yonerge: 'Bekle. Kart yeşil olunca dokun.' },
  ];
  let S = null;
  const sure = () => 2.4 / Math.max(0.7, Z.hiz());          // bir etkinin süresi (az harekette daha uzun, daha yavaş)

  /* ── tur akışı ── */
  function yeniTur() {
    S.tt = 0; S.ipucu = false; S.erken = false; S.etki = null;
    if (S.sv.tip === 'isik') { S.hedef = HEDEFLER.filter((a) => a !== S.hedef)[Math.floor(Math.random() * 3)]; if (S.tur > 0) Z.soyle(DOKUN_SOZ[S.hedef]); }
    if (S.sv.tip === 'bekle') { S.evre = 'bekle'; S.bekleSure = 2 + Math.random() * 3; S.dur = 0; if (S.tur > 0) Z.soyle('Bekle.'); }
  }
  function etkiBaslat() {
    const tip = ETKILER[S.etkiSira++ % ETKILER.length];
    S.etki = { tip, t: 0, d: sure() };
    Z.ses.iyi();
    if (tip === 'balon') O.ton(330, 0.8, 'sine', 0.05, 0, 1.6);
    if (tip === 'kabarcik') for (let i = 0; i < 5; i++) O.ton(500 + i * 90, 0.12, 'sine', 0.04, 0.3 + i * 0.25, 1.4);
    if (tip === 'yildiz') O.ton(1318, 0.9, 'sine', 0.035, 0.2, 0.6);
    S.turBitti({ bagimsiz: !S.ipucu && !S.erken });
  }
  function kur(sv, s) {
    S = s; S.etkiSira = 0; S.hedef = null; S.dalga = 0;
    yeniTur();
  }
  function guncelle(dt, t, basilar) {
    S.tt += dt; S.dalga = Math.max(0, S.dalga - dt);
    if (S.etki) {                                      // etki oynarken basışlar beklemez, sayılmaz
      S.etki.t += dt;
      if (S.etki.t >= S.etki.d + 0.3) { S.etki = null; if (!S.tamam()) yeniTur(); }
      return;
    }
    if (S.tamam()) return;
    const tip = S.sv.tip;
    if (tip === 'her') { if (basilar.length) etkiBaslat(); return; }
    if (tip === 'isik') {
      if (Z.ayar.ipucu > 0 && !S.ipucu && S.tt > Z.ayar.ipucu) { S.ipucu = true; Z.soyle(DOKUN_SOZ[S.hedef]); }
      if (basilar.some((x) => x.a === S.hedef)) etkiBaslat();     // başka ped: hiçbir şey olmaz
      return;
    }
    // bekle, şimdi
    if (S.evre === 'bekle') {
      S.dur += dt;
      if (basilar.length) { S.erken = true; S.dalga = 0.9; }       // erken: yalnızca el sallanır, ses yok
      if (S.dur >= S.bekleSure) { S.evre = 'simdi'; S.tt = 0; Z.ses.dokun(5); Z.soyle('Şimdi!'); }
      return;
    }
    if (Z.ayar.ipucu > 0 && !S.ipucu && S.tt > Z.ayar.ipucu) { S.ipucu = true; Z.soyle('Şimdi dokun.'); }
    if (basilar.length) etkiBaslat();
  }

  /* ── çizim yardımcıları ── */
  const ctx = () => O.ctx;
  const kolay = (p) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, p)));
  function patara(K, x, zemin, s, o) { K.at(x - 130 * s, zemin - 262 * s, s, () => PT.chars.patara.draw(K, o)); }

  function balon(K, x, y, r, renk) {
    const c = ctx();
    c.strokeStyle = Z.R.cizgi; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, y + r * 1.2); c.quadraticCurveTo(x - 10, y + r * 2.1, x + 2, y + r * 3); c.stroke();
    K.shape(PT.el(x, y, r, r * 1.2), { fill: renk, w: Z.cw(), trace: false, hatch: false });
    K.shape(`M${x - 6} ${y + r * 1.18} L ${x + 6} ${y + r * 1.18} L ${x} ${y + r * 1.32} Z`, { fill: renk, w: 1.6, trace: false, hatch: false });
    K.oval(x - r * 0.35, y - r * 0.45, r * 0.2, r * 0.32, 'rgba(255,255,255,.6)');
  }
  function cicek(K, x, zemin, p, t) {
    const c = ctx(), boy = 190 * kolay(p / 0.5), acik = kolay((p - 0.4) / 0.4);
    c.strokeStyle = Z.R.cizgi; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, zemin); c.quadraticCurveTo(x + 14, zemin - boy / 2, x, zemin - boy); c.stroke();
    c.strokeStyle = Z.kontrast() ? '#2e8a3a' : '#8fbf7a'; c.lineWidth = 3; c.stroke();
    if (boy > 80) {
      const ys = zemin - boy * 0.45;
      K.at(x + 6, ys, Math.min(1, (boy - 80) / 60), () => K.shape('M0 0 C 10 -14 30 -16 42 -8 C 30 6 10 8 0 0 Z', { fill: Z.R.yesil, w: 2, trace: false, hatch: false }));
    }
    const tx = x, ty = zemin - boy;
    if (acik <= 0) { K.circle(tx, ty, 10, { fill: Z.R.yesil, w: 2, trace: false, hatch: false }); return; }
    const n = 7, don = Math.sin(t * 0.8 * Z.hiz()) * 0.05;
    for (let i = 0; i < n; i++) {
      K.rot(tx, ty, (i / n) * Math.PI * 2 + don, () => K.at(tx, ty, acik, () => K.shape('M0 -8 C -16 -18 -16 -46 0 -54 C 16 -46 16 -18 0 -8 Z', { fill: Z.R.pembe, w: 2.2, trace: false, hatch: false })));
    }
    K.circle(tx, ty, 14 * acik + 4, { fill: Z.R.sari, w: 2.2, trace: false, hatch: false });
    if (acik > 0.9) K.face(tx, ty - 1, { s: 0.7, state: 'happy', gap: 5, brows: false, blush: false });
  }
  function kaplumbaga(K, x, y, s, t) {
    const yuz = Math.sin(t * 4 * Z.hiz());
    K.at(x, y, s, () => {
      for (const [fx, fy, sy] of [[22, -20, -1], [22, 20, 1], [-26, -18, -1], [-26, 18, 1]]) K.rot(fx, fy, sy * (0.4 + 0.3 * yuz) * (fx > 0 ? 1 : -1), () => K.oval(fx + 8, fy + sy * 8, 16, 7, Z.kontrast() ? '#2e8a3a' : '#8fbd78'));
      K.circle(48, 0, 13, { fill: Z.kontrast() ? '#4f9a35' : '#9cc888', w: 2.2, trace: false, hatch: false });
      K.dot(53, -4, 2.4);
      K.shape(PT.el(0, 0, 40, 30), { fill: Z.kontrast() ? '#7a4b22' : '#c9a36e', w: Z.cw(), trace: false, hatch: false });
      const c = ctx(); c.strokeStyle = 'rgba(59,53,47,.45)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-14, -26); c.lineTo(-6, 0); c.lineTo(-14, 26); c.moveTo(14, -26); c.lineTo(6, 0); c.lineTo(14, 26); c.moveTo(-40, 0); c.lineTo(40, 0); c.stroke();
    });
  }

  /* etki: (x, zemin) Patara'nın yeri; alan: { x0, x1 } etkinin oynayacağı yatay aralık */
  function etkiCiz(K, e, t, alan) {
    const c = ctx(), p = e.t / e.d, orta = (alan.x0 + alan.x1) / 2;
    if (e.tip === 'balon') {
      const r = 18 + 30 * kolay(p / 0.35), y = 360 - 520 * kolay((p - 0.35) / 0.65);
      balon(K, alan.x1 - 70 + Math.sin(e.t * 1.4) * 10, y, r, Z.R.mavi);
      balon(K, alan.x1 - 150 + Math.sin(e.t * 1.2 + 1) * 8, y + 70, r * 0.8, Z.R.pembe);
    } else if (e.tip === 'cicek') {
      cicek(K, alan.x0 + 90, H - 40, p * 1.3, t);
      cicek(K, alan.x1 - 90, H - 40, p * 1.3 - 0.15, t);
    } else if (e.tip === 'kabarcik') {
      for (let i = 0; i < 12; i++) {
        const bx = alan.x0 + 40 + ((i * 137) % Math.max(60, alan.x1 - alan.x0 - 80)), by = H + 30 - (e.t * (70 + (i * 29) % 50)) * 2.2 + (i % 4) * 50;
        if (by < -40 || by > H + 40) continue;
        const r = 12 + (i * 7) % 16;
        c.beginPath(); c.arc(bx + Math.sin(e.t * 2 + i) * 10, by, r, 0, 7);
        c.fillStyle = 'rgba(160,200,230,.35)'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = Z.kontrast() ? '#2f6fb3' : 'rgba(110,150,190,.9)'; c.stroke();
        K.oval(bx + Math.sin(e.t * 2 + i) * 10 - r * 0.35, by - r * 0.4, r * 0.18, r * 0.28, 'rgba(255,255,255,.8)');
      }
    } else if (e.tip === 'yildiz') {
      const k = kolay(p), x = alan.x0 + (alan.x1 - alan.x0) * (0.05 + 0.9 * k), y = 170 - 60 * Math.sin(k * Math.PI);
      for (let i = 1; i <= 6; i++) { const kk = Math.max(0, k - i * 0.03); c.globalAlpha = 0.5 - i * 0.07; Z.yildiz(alan.x0 + (alan.x1 - alan.x0) * (0.05 + 0.9 * kk), 170 - 60 * Math.sin(kk * Math.PI), 14 - i, Z.R.sari, 0); }
      c.globalAlpha = 1; Z.yildiz(x, y, 26, Z.R.sari, e.t * 0.6);
    } else if (e.tip === 'kaplumbaga') {
      c.fillStyle = Z.kontrast() ? 'rgba(47,111,179,.25)' : 'rgba(134,171,201,.28)';
      c.beginPath(); c.moveTo(alan.x0, 150);
      for (let x = alan.x0; x <= alan.x1; x += 20) c.lineTo(x, 150 + Math.sin(x * 0.03 + e.t * 1.5) * 6);
      c.lineTo(alan.x1, 270); c.lineTo(alan.x0, 270); c.closePath(); c.fill();
      kaplumbaga(K, alan.x0 + 60 + (alan.x1 - alan.x0 - 120) * kolay(p), 210 + Math.sin(e.t * 1.8) * 8, 1.1, e.t);
    }
  }

  /* Patara'nın kolunda yanan pedin çevresine yavaşça büyüyüp küçülen sakin hale (yanıp sönmez) */
  const KOL = [[32, 97], [38, 112], [48, 125], [61, 135]];
  function pedHale(x, zemin, s, a, t) {
    const sol = ['up', 'left', 'right', 'down'], sag = ['space', 'click', 'rclick', 'enter'];
    let i = sol.indexOf(a), px, py;
    if (i >= 0) [px, py] = KOL[i]; else { i = sag.indexOf(a); [px, py] = KOL[i]; px = 260 - px; }
    const X = x - 130 * s + px * s, Y = zemin - 262 * s + py * s, c = ctx(), k = 0.5 + 0.5 * Math.sin(t * 2.2 * Z.hiz());
    c.save(); c.globalAlpha = 0.6 + 0.3 * k; c.strokeStyle = Z.R.vurgu; c.lineWidth = 7;
    c.beginPath(); c.arc(X, Y, 15 + 4 * k, 0, 7); c.stroke(); c.restore();
  }

  /* bekleme eli: avuç içi (x, y) merkez */
  function el(K, x, y, s, a) {
    const c = ctx(), ten = '#f6dcc0';
    const kapsul = (x0, y0, w, h) => { c.beginPath(); c.roundRect ? c.roundRect(x0, y0, w, h, w / 2) : c.rect(x0, y0, w, h); c.fill(); c.stroke(); };
    K.rot(x, y + 40 * s, a, () => K.at(x, y, s, () => {
      c.fillStyle = ten; c.strokeStyle = Z.R.cizgi; c.lineWidth = Z.cw() / s * 1.2; c.lineJoin = 'round';
      // dört parmak (ortadaki ikisi uzun), başparmak yana, sonra avuç (parmak diplerini örter)
      [[-30, -40, 50], [-15, -54, 64], [0, -56, 66], [15, -46, 56]].forEach(([fx, fy, fh]) => kapsul(fx, fy, 14, fh));
      K.rot(-30, 20, -0.7, () => kapsul(-40, -2, 14, 40));
      c.beginPath(); c.roundRect ? c.roundRect(-32, -6, 62, 62, 16) : c.rect(-32, -6, 62, 62); c.fill(); c.stroke();
      c.fillStyle = ten; c.fillRect(-30, -10, 58, 12);                          // parmak diplerindeki çizgileri sil
      c.strokeStyle = 'rgba(59,53,47,.35)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-18, 26); c.quadraticCurveTo(0, 34, 18, 22); c.stroke();
    }));
  }

  function ciz(K, t, s) {
    const c = ctx();
    if (!s) { patara(K, W / 2, H - 40, 1.25, { state: 'happy' }); return; }
    const tip = S.sv.tip, e = S.bitti ? null : S.etki;
    if (tip === 'her') {
      const alan = { x0: 40, x1: W - 40 };
      if (e) etkiCiz(K, e, t, alan);
      patara(K, W / 2, H - 30, 1.12, { state: e && (e.tip === 'dans' || e.t > e.d * 0.6) ? 'happy' : 'idle', wave: !e });
      if (e && e.tip === 'dans') for (let i = 0; i < 5; i++) Z.yazi(i % 2 ? '♪' : '♫', W / 2 - 220 + i * 110, 150 + Math.sin(e.t * 3 + i) * 16, { boy: 44, duz: true });
      if (!e && !S.tamam()) {
        Z.ped('space', W / 2 - 150, 122, { s: 0.8, bas: O.basili('space') });
        Z.yazi('ya da herhangi bir ped', W / 2 - 92, 124, { boy: 26, hiza: 'left' });
      }
      return;
    }
    // ışıklı ped ve bekle-şimdi: solda Patara, sağda kart
    const kx = 520, ky = 120, kw = 380, kh = 330;
    const alan = { x0: 470, x1: W - 30 };
    if (tip === 'isik') {
      patara(K, 260, H - 30, 1.28, { state: e ? 'happy' : 'idle', pad: e ? null : S.hedef });
      if (!e) pedHale(260, H - 30, 1.28, S.hedef, t);
      c.save(); if (e) c.globalAlpha = 0.3;
      if (S.ipucu && !e) Z.hale(kx, ky, kw, kh, t);
      Z.kart(kx, ky, kw, kh);
      Z.yazi('Buna dokun', kx + kw / 2, ky + 52, { boy: 40 });
      Z.ped(S.hedef, kx + kw / 2, ky + 180, { s: 2, bas: O.basili(S.hedef) });
      Z.yazi(`Patara'nın ${['left', 'right'].includes(S.hedef) ? 'sol' : 'sağ'} kolunda yanıyor`, kx + kw / 2, ky + kh - 40, { boy: 22, renk: 'rgba(59,53,47,.65)' });
      c.restore();
      if (e) etkiCiz(K, e, t, alan);
      return;
    }
    // bekle, şimdi
    const simdi = S.evre === 'simdi' || e;
    patara(K, 260, H - 30, 1.28, { state: e ? 'happy' : simdi ? 'idle' : 'think', wave: simdi && !e });
    c.save(); if (e) c.globalAlpha = 0.3;
    if (S.ipucu && !e && S.evre === 'simdi') Z.hale(kx, ky, kw, kh, t);
    Z.kart(kx, ky, kw, kh, { zemin: simdi ? (Z.kontrast() ? '#bfe5c0' : '#dcebd2') : (Z.kontrast() ? '#ffd9a8' : '#f6e0c6') });
    if (!simdi) {
      const salla = S.dalga > 0 ? Math.sin(S.dalga * 14) * 0.12 * (S.dalga / 0.9) : 0;
      el(K, kx + kw / 2, ky + 150, 1.5, salla);
      Z.yazi('Bekle', kx + kw / 2, ky + kh - 50, { boy: 58 });
      // bekleme ilerlemesi: dolan sakin çubuk (geri sayım değil, ne kadar kaldığını gösterir)
      const k = Math.min(1, S.dur / S.bekleSure), bx = kx + 60, by = ky + kh - 16, bw = kw - 120;
      c.fillStyle = 'rgba(59,53,47,.12)'; c.fillRect(bx, by - 5, bw, 10);
      c.fillStyle = Z.R.turuncu; c.fillRect(bx, by - 5, bw * k, 10);
    } else {
      Z.yazi('Şimdi!', kx + kw / 2, ky + 90, { boy: 70 });
      Z.ped('space', kx + kw / 2, ky + 200, { s: 1.4, bas: O.basili('space') });
      Z.yazi('ya da herhangi bir ped', kx + kw / 2, ky + kh - 40, { boy: 24, renk: 'rgba(59,53,47,.65)' });
    }
    c.restore();
    if (e) etkiCiz(K, e, t, alan);
  }

  Z.oyun({
    ad: 'bas-gor', baslik: 'Bas ve Gör',
    aciklama: 'Patara’nın pedine dokun, ekranda bir şey olsun: balon uçar, çiçek açar, Patara dans eder.',
    seviyeler: SEVIYELER,
    tuslar: (sv) => (sv.tip === 'isik' ? HEDEFLER : HEPSI),
    izinli: (sv) => (sv.tip === 'isik' ? HEPSI : [...HEPSI, 'dokun']),
    kur, guncelle, ciz,
    bitis: (S) => (S.sv.tip === 'her' ? '' : S.ipuclu === 0 ? '<p>Hepsini kendi başına yaptı.</p>'
      : `<p>${S.bagimsiz} turu kendi başına, ${S.ipuclu} turu ${S.sv.tip === 'bekle' ? 'erken dokunarak ya da ' : ''}ipucuyla yaptı.</p>`),
  });
})();
