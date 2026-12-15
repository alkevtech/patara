/* Adım Adım · günlük rutinleri sırala (görsel program). Otizmli öğrenciler için:
   üstte rutinin adımları kart kart görünür (görsel program); yapılan adım ✓ alır, sıradaki yer vurgulanır.
   1 İzle (seçim yok: sıradaki adım gelir, herhangi bir pede dokununca yerine konur) → 2 İki kart (← →) → 3 Üç kart (← ↑ →).
   Her rutin bir jeton: el yıkama, diş fırçalama, okula hazırlık, uyku (en çok 4 rutin, öğretmenin tur ayarına göre).
   Yanlış seçimde ceza yok: doğru kart yumuşakça parlar, "Önce …" denir; o rutin "ipuçlu" sayılır. */
(function () {
  const O = OYUN, Z = OZEL, W = O.W, H = O.H, C = PT.C;
  const RUTINLER = [
    { id: 'el', ad: 'El yıkama', bitti: 'Ellerin tertemiz!', adimlar: [
      { id: 'musluk', ad: 'Musluğu aç' }, { id: 'islat', ad: 'Ellerini ıslat' }, { id: 'sabun', ad: 'Sabunla' },
      { id: 'durula', ad: 'Durula' }, { id: 'kurula', ad: 'Kurula' }] },
    { id: 'dis', ad: 'Diş fırçalama', bitti: 'Dişlerin pırıl pırıl!', adimlar: [
      { id: 'macun', ad: 'Macunu sür' }, { id: 'fircala', ad: 'Fırçala' }, { id: 'calkala', ad: 'Ağzını çalkala' },
      { id: 'firca_yika', ad: 'Fırçayı yıka' }] },
    { id: 'okul', ad: 'Okula hazırlık', bitti: 'Okula hazırsın!', adimlar: [
      { id: 'giyin', ad: 'Giyin' }, { id: 'kahvalti', ad: 'Kahvaltı yap' }, { id: 'canta', ad: 'Çantanı al' },
      { id: 'ayakkabi', ad: 'Ayakkabını giy' }] },
    { id: 'uyku', ad: 'Uyku', bitti: 'İyi geceler!', adimlar: [
      { id: 'pijama', ad: 'Pijamanı giy' }, { id: 'fircala', ad: 'Dişlerini fırçala' }, { id: 'masal', ad: 'Masal dinle' },
      { id: 'isik', ad: 'Işığı kapat' }] },
  ];
  const SEVIYELER = [
    { ad: 'İzle', n: 1, not: 'Sıradaki adım ortaya gelir ve söylenir. Herhangi bir pede dokununca üstteki programda yerine konur. Yanlış yok.', yonerge: 'Adım adım yapalım. Dokun.' },
    { ad: 'İki kart', n: 2, not: 'Sıradaki adımı iki karttan seç: ← sol kart, → sağ kart. Üstteki program yapılanları gösterir.' },
    { ad: 'Üç kart', n: 3, not: 'Sıradaki adımı üç karttan seç: ← sol, ↑ orta, → sağ kart.' },
  ];
  const PEDLER3 = ['left', 'up', 'right'];
  let S = null;
  window.__adim = () => S;   // testler için

  const karistir = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const kucuk = (s) => s.toLocaleLowerCase('tr-TR');

  /* ── akış ── */
  function kur(sv, s) {
    S = s;
    S.toplam = Math.min(Z.ayar.tur, RUTINLER.length);       // her rutin bir jeton
    S.ri = -1; S.rutinIpucu = false; S.kutlaT = 0; S.ucus = null;
    yeniRutin();
  }
  function yeniRutin() {
    S.ri += 1; S.rutin = RUTINLER[S.ri % RUTINLER.length];
    S.adim = 0; S.rutinIpucu = false;
    yeniAdim(true);
  }
  function yeniAdim(ilk) {
    const r = S.rutin, dogru = r.adimlar[S.adim];
    S.tt = 0; S.ipucu = false; S.yanlis = false; S.secilen = null;
    if (S.sv.n === 1) {
      S.secenek = [{ adim: dogru, a: 'space' }];
      Z.soyle(ilk ? `${r.ad}. ${dogru.ad}.` : `${dogru.ad}.`);
      S.yonerge = `${dogru.ad}.`;
      return;
    }
    // çeldiriciler: önce henüz yapılmamış adımlar, yetmezse yapılmış olanlar
    const kalan = r.adimlar.slice(S.adim + 1), yapilan = r.adimlar.slice(0, S.adim);
    const celdirici = [...karistir(kalan), ...karistir(yapilan)].slice(0, S.sv.n - 1);
    const pedler = S.sv.n === 2 ? ['left', 'right'] : PEDLER3;
    S.secenek = karistir([dogru, ...celdirici]).map((adim, i) => ({ adim, a: pedler[i] }));
    S.yonerge = ilk ? `${r.ad}. İlk ne yapalım?` : 'Sonra ne yapalım?';
    Z.soyle(S.yonerge);
  }

  /* kart yerleri */
  function kartlar() {
    const n = S.secenek.length;
    if (n === 1) { const w = 300, h = 270; return [{ ...S.secenek[0], x: W / 2 - w / 2, y: 218, w, h }]; }
    if (n === 2) { const w = 270, h = 290, y = 226; return S.secenek.map((k, i) => ({ ...k, x: W / 2 + (i ? 40 : -40 - w), y, w, h })); }
    const w = 228, h = 268, y = 240, ara = 46;
    return S.secenek.map((k, i) => ({ ...k, x: W / 2 - w * 1.5 - ara + i * (w + ara), y, w, h }));
  }
  /* üstteki görsel programın yerleri */
  function yuva(i) {
    const n = S.rutin.adimlar.length, w = 124, h = 110, ara = 16;
    return { x: W / 2 - (n * w + (n - 1) * ara) / 2 + i * (w + ara), y: 72, w, h };
  }

  function dogruSecildi(k) {
    S.secilen = k.a; Z.ses.iyi();
    if (S.sv.n > 1) Z.soyle(`Evet, ${kucuk(k.adim.ad)}.`);
    if (S.yanlis || S.ipucu) S.rutinIpucu = true;
    const y = yuva(S.adim);
    S.ucus = { adim: k.adim, x0: k.x, y0: k.y, w0: k.w, h0: k.h, x1: y.x, y1: y.y, w1: y.w, h1: y.h, k: 0 };
  }

  function guncelle(dt, t, basilar) {
    S.tt += dt;
    if (S.kutlaT > 0) {                                    // rutin bitti: kısa ve sakin kutlama
      S.kutlaT -= dt;
      if (S.kutlaT <= 0) {
        S.turBitti({ bagimsiz: !S.rutinIpucu });
        if (!S.tamam()) yeniRutin();
      }
      return;
    }
    if (S.ucus) {                                          // seçilen kart programdaki yerine süzülür
      S.ucus.k += dt * 1.4 * Z.hiz();
      if (S.ucus.k >= 1.25) {
        S.ucus = null; S.adim += 1;
        if (S.adim >= S.rutin.adimlar.length) { S.kutlaT = 2.6; Z.soyle(`${S.rutin.ad} bitti. ${S.rutin.bitti}`); }
        else yeniAdim(false);
      }
      return;
    }
    if (S.tamam()) return;
    if (S.sv.n > 1 && Z.ayar.ipucu > 0 && !S.ipucu && S.tt > Z.ayar.ipucu) { S.ipucu = true; Z.soyle(S.yonerge); }
    for (const x of basilar) {
      const ks = kartlar();
      if (S.sv.n === 1) { dogruSecildi(ks[0]); return; }  // İzle: herhangi bir ped
      const k = ks.find((c) => c.a === x.a);
      if (!k) continue;
      if (k.adim === S.rutin.adimlar[S.adim]) { dogruSecildi(k); return; }
      S.yanlis = true; S.ipucu = true; Z.ses.yumusak();
      Z.soyle(`Önce ${kucuk(S.rutin.adimlar[S.adim].ad)}.`);
    }
  }

  /* ── çizim ── */
  const yumusa = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  function adimKarti(K, adim, x, y, w, h, o = {}) {
    Z.kart(x, y, w, h, { zemin: o.zemin, kalin: o.kalin, golge: o.golge });
    const s = Math.min(w, h) / 300, kucukKart = h < 150;     // programdaki küçük kartlarda simge küçük, yazıya yer kalsın
    ikon(K, adim.id, x + w / 2, y + h * (kucukKart ? 0.4 : 0.43), s * (kucukKart ? 1.2 : 1.55));
    Z.yazi(adim.ad, x + w / 2, y + h - Math.max(18, h * 0.11), { boy: Math.max(16, h * 0.105) });
  }
  function tik(x, y, r) {
    const ctx = O.ctx;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = Z.R.yesil; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.45, y + r * 0.02); ctx.lineTo(x - r * 0.1, y + r * 0.38); ctx.lineTo(x + r * 0.5, y - r * 0.35); ctx.stroke();
  }
  function program(K, t) {
    const ctx = O.ctx, r = S.rutin;
    Z.yazi(r.ad, 34, 38, { boy: 34, hiza: 'left' });
    r.adimlar.forEach((adim, i) => {
      const y = yuva(i);
      if (i < S.adim) { adimKarti(K, adim, y.x, y.y, y.w, y.h, { kalin: 2, golge: false }); tik(y.x + y.w - 6, y.y + 6, 13); }
      else if (i === S.adim && S.kutlaT <= 0) {
        if (!S.ucus) Z.hale(y.x, y.y, y.w, y.h, t, 14);
        Z.kart(y.x, y.y, y.w, y.h, { zemin: '#fbf3dc', kalin: 2, golge: false });
        if (!S.ucus) Z.yazi('?', y.x + y.w / 2, y.y + y.h / 2, { boy: 48, duz: true, renk: 'rgba(59,53,47,.55)' });
      } else {
        ctx.save(); ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.strokeStyle = Z.R.soluk;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(y.x, y.y, y.w, y.h, 16) : ctx.rect(y.x, y.y, y.w, y.h); ctx.stroke(); ctx.restore();
        Z.yazi(String(i + 1), y.x + y.w / 2, y.y + y.h / 2, { boy: 30, duz: true, renk: 'rgba(59,53,47,.3)' });
      }
    });
  }

  function ciz(K, t, s) {
    const ctx = O.ctx;
    if (!s) {   // menü arkası: el yıkama programı önizlemesi
      const r = RUTINLER[0];
      r.adimlar.forEach((a, i) => adimKarti(K, a, W / 2 - 340 + i * 140, H / 2 - 60, 124, 120, { kalin: 2 }));
      return;
    }
    program(K, t);
    if (S.kutlaT > 0) { kutlama(K, t); return; }
    if (S.tamam()) return;
    const ucan = S.ucus && S.ucus.adim;
    for (const k of kartlar()) {
      if (ucan && k.adim === ucan) continue;
      const dogru = k.adim === S.rutin.adimlar[S.adim];
      if (S.ipucu && dogru && !S.ucus) Z.hale(k.x, k.y, k.w, k.h, t);
      ctx.save(); if (S.ucus) ctx.globalAlpha = Math.max(0.15, 1 - S.ucus.k * 1.5);
      adimKarti(K, k.adim, k.x, k.y, k.w, k.h);
      ctx.restore();
      if (S.ucus) continue;
      if (S.sv.n === 1) {
        Z.ped('space', W / 2 - 110, 540, { s: 0.8, bas: O.basili('space') });
        Z.yazi('ya da herhangi bir ped', W / 2 - 50, 542, { boy: 24, hiza: 'left' });
      } else {
        const px = k.a === 'left' ? k.x - 2 : k.a === 'right' ? k.x + k.w + 2 : k.x + k.w / 2;
        const py = k.a === 'up' ? k.y + 2 : k.y + k.h / 2;
        Z.ped(k.a, px, py, { s: 0.72, bas: O.basili(k.a) });
      }
    }
    if (S.ucus) {
      const u = S.ucus, k = yumusa(u.k), l = (a, b) => a + (b - a) * k;
      adimKarti(K, u.adim, l(u.x0, u.x1), l(u.y0, u.y1), l(u.w0, u.w1), l(u.h0, u.h1), { zemin: '#fbf0c8' });
    }
  }

  function kutlama(K, t) {
    const ctx = O.ctx;
    K.t = t * 0.55 * Z.hiz();                               // Patara sakin sevinsin: yavaş zıplama
    K.at(W / 2 - 350, 262, 1.0, () => PT.chars.patara.draw(K, { state: 'happy' }));
    K.t = t;
    kutlaIkon(K, S.rutin.id, W / 2 + 150, 330, 1.25, t);
    Z.yazi(S.rutin.bitti, W / 2 + 150, 506, { boy: 52 });
  }

  /* ── simgeler: merkez (x, y), yaklaşık 150 × 150 birim ── */
  function ikon(K, id, x, y, s) {
    const ctx = O.ctx, R = Z.R, w = Z.cw();
    const ten = Z.kontrast() ? '#e3a36f' : '#f0c49a', su = Z.kontrast() ? '#1f6fd0' : '#8cc3e6', metal = Z.kontrast() ? '#a9b2bc' : '#cdd4dc', beyaz = '#ffffff';
    const sekil = (d, renk, o = {}) => K.shape(d, { fill: renk, w: o.w ?? w, trace: false, hatch: false });
    const elips = (cx, cy, rx, ry, renk) => sekil(PT.el(cx, cy, rx, ry), renk);
    const cizgi = (pts, renk = R.cizgi, k = 2.4) => { ctx.strokeStyle = renk; ctx.lineWidth = k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.stroke(); };
    const el = (ex, ey, a, ayna) => K.rot(ex, ey, a, () => {
      K.rot(ex + (ayna ? -15 : 15), ey + 12, ayna ? 0.5 : -0.5, () => elips(ex + (ayna ? -19 : 19), ey + 4, 7.5, 15, ten));   // başparmak avucun arkasında
      sekil(`M${ex - 17} ${ey + 34} L ${ex - 17} ${ey - 8} C ${ex - 17} ${ey - 36} ${ex + 17} ${ey - 36} ${ex + 17} ${ey - 8} L ${ex + 17} ${ey + 34} Z`, ten);
      cizgi([[ex - 6, ey - 26], [ex - 6, ey - 12]], R.cizgi, 1.8); cizgi([[ex + 5, ey - 26], [ex + 5, ey - 12]], R.cizgi, 1.8);
    });
    const eller = (dy = 22) => { el(-22, dy, 0.22, false); el(22, dy, -0.22, true); };
    const akis = (x0, y0, y1) => { ctx.save(); ctx.globalAlpha = 0.9; [-6, 0, 6].forEach((dx) => cizgi([[x0 + dx, y0], [x0 + dx * 1.4, y1]], su, 4.5)); ctx.restore(); };
    const kopuk = (cx, cy, r) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = su; ctx.stroke(); };
    const musluk = (mx, my, k = 1) => K.at(mx, my, k, () => {
      sekil('M-70 -48 L -58 -48 L -58 18 L -70 18 Z', metal);
      sekil('M-58 -30 L 26 -30 C 46 -30 54 -18 54 0 L 54 16 L 34 16 L 34 4 C 34 -6 30 -10 22 -10 L -58 -10 Z', metal);
      sekil('M-6 -30 L 6 -30 L 6 -44 L -6 -44 Z', metal);
      sekil('M-28 -52 L 28 -52 L 28 -42 L -28 -42 Z', Z.kontrast() ? '#2f6fb3' : '#9cc0de');
    });
    const firca = (bx, by, a, k = 1) => K.rot(bx, by, a, () => K.at(bx, by, k, () => {
      sekil('M-66 -6 L 22 -6 L 22 6 L -66 6 Z', R.mavi);
      sekil('M22 -8 L 62 -8 L 62 6 L 22 6 Z', beyaz);
      sekil('M26 -26 L 58 -26 L 58 -8 L 26 -8 Z', beyaz);
      for (let i = 0; i < 5; i++) cizgi([[31 + i * 6, -24], [31 + i * 6, -10]], R.cizgi, 1.4);
    }));
    const dis = (dx, dy, k = 1) => K.at(dx, dy, k, () => sekil('M-40 -36 C -40 -60 -12 -60 0 -48 C 12 -60 40 -60 40 -36 C 40 -8 34 12 28 40 C 24 54 14 54 10 40 L 5 18 C 3 12 -3 12 -5 18 L -10 40 C -14 54 -24 54 -28 40 C -34 12 -40 -8 -40 -36 Z', beyaz));
    const parilti = (px, py, r) => { ctx.fillStyle = R.sari; ctx.strokeStyle = R.cizgi; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); };
    const gomlek = (renk, uzun) => sekil(uzun
      ? 'M-36 -44 L -16 -52 C -10 -42 10 -42 16 -52 L 36 -44 L 66 30 L 48 36 L 34 -6 L 34 52 L -34 52 L -34 -6 L -48 36 L -66 30 Z'
      : 'M-48 -42 L -18 -54 C -12 -42 12 -42 18 -54 L 48 -42 L 66 -12 L 44 -2 L 36 -14 L 36 52 L -36 52 L -36 -14 L -44 -2 L -66 -12 Z', renk);
    K.at(x, y, s, () => {
      switch (id) {
        case 'musluk':
          musluk(-6, 0);
          ctx.strokeStyle = R.cizgi; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(-6, -54, 34, Math.PI * 1.15, Math.PI * 1.8); ctx.stroke();
          { const a = Math.PI * 1.8, ax = -6 + Math.cos(a) * 34, ay = -54 + Math.sin(a) * 34; cizgi([[ax - 10, ay - 4], [ax, ay], [ax - 2, ay + 10]], R.cizgi, 3); }
          sekil('M38 24 C 32 34 34 42 38 42 C 42 42 44 34 38 24 Z', su, { w: 1.8 });
          break;
        case 'islat': akis(0, -74, 0); eller(); for (const [a, b] of [[-46, 52], [44, 48], [-34, 64]]) sekil(`M${a} ${b - 8} C ${a - 5} ${b} ${a - 3} ${b + 5} ${a} ${b + 5} C ${a + 3} ${b + 5} ${a + 5} ${b} ${a} ${b - 8} Z`, su, { w: 1.4 }); break;
        case 'sabun':
          eller(18);
          for (const [a, b, r] of [[-40, -30, 10], [-22, -46, 7], [4, -40, 12], [30, -50, 8], [44, -26, 10], [-50, 2, 7], [50, 6, 6], [0, -64, 6]]) kopuk(a, b, r);
          K.rot(46, 60, -0.15, () => sekil('M22 48 L 70 48 C 76 48 78 52 78 58 L 78 66 C 78 72 76 74 70 74 L 22 74 C 16 74 14 70 14 66 L 14 58 C 14 52 16 48 22 48 Z', R.pembe));
          break;
        case 'durula': akis(0, -74, 0); eller(); kopuk(-30, 50, 6); kopuk(34, 58, 5); kopuk(-14, 66, 4); break;
        case 'kurula':
          cizgi([[-62, -56], [62, -56]], R.cizgi, 5);
          sekil('M-44 -56 L 44 -56 L 44 34 L -44 34 Z', R.mavi);
          sekil('M-44 10 L 44 10 L 44 20 L -44 20 Z', beyaz, { w: 1.6 });
          el(-26, 44, 0.3, false); el(26, 44, -0.3, true);
          break;
        case 'macun':
          firca(-4, 34, 0, 1);
          sekil('M28 10 C 32 2 40 4 44 8 C 48 2 56 4 58 10 C 56 16 30 16 28 10 Z', beyaz, { w: 1.8 });
          cizgi([[32, 10], [54, 10]], R.mavi, 2);
          K.rot(20, -36, -0.5, () => { sekil('M-40 -48 L 30 -52 L 40 -36 L 40 -26 L 30 -12 L -40 -16 Z', R.yesil); sekil('M40 -38 L 54 -38 L 54 -24 L 40 -24 Z', beyaz); });
          break;
        case 'fircala':
          dis(-18, 6, 1.05);
          firca(18, -8, -0.55, 0.95);
          ctx.save(); ctx.globalAlpha = 0.6; cizgi([[58, -52], [70, -60]], R.cizgi, 2.4); cizgi([[62, -38], [76, -42]], R.cizgi, 2.4); ctx.restore();
          parilti(-56, -46, 10);
          break;
        case 'calkala':
          sekil('M-50 30 L 50 30 C 46 60 30 70 0 70 C -30 70 -46 60 -50 30 Z', beyaz);
          sekil('M-30 -50 L 30 -50 L 24 22 L -24 22 Z', 'rgba(225,240,250,.9)');
          sekil('M-27 -14 L 27 -14 L 24 22 L -24 22 Z', su, { w: 1.6 });
          for (const [a, b] of [[-46, -46], [44, -40], [-54, -20], [52, -14]]) sekil(`M${a} ${b - 8} C ${a - 5} ${b} ${a - 3} ${b + 5} ${a} ${b + 5} C ${a + 3} ${b + 5} ${a + 5} ${b} ${a} ${b - 8} Z`, su, { w: 1.4 });
          break;
        case 'firca_yika':
          musluk(-18, -26, 0.75);
          akis(14, -14, 40);
          firca(4, 44, -0.25, 0.8);
          break;
        case 'giyin':
          gomlek(R.turuncu, false);
          cizgi([[-14, -40], [0, -28], [14, -40]], R.cizgi, 2);
          break;
        case 'kahvalti':
          elips(-10, 30, 62, 22, beyaz);
          sekil('M-50 20 C -54 -10 -40 -20 -24 -12 C -8 -20 4 -4 -6 14 C -20 26 -44 30 -50 20 Z', '#fff8ec');
          elips(-26, 6, 11, 10, R.sari);
          sekil('M8 -2 C 4 -26 34 -30 38 -10 L 36 22 L 10 24 Z', '#e8c18a');
          sekil('M46 -26 L 74 -26 L 70 18 L 50 18 Z', R.pembe);
          ctx.strokeStyle = R.cizgi; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(76, -6, 9, -Math.PI / 2, Math.PI / 2); ctx.stroke();
          break;
        case 'canta':
          ctx.strokeStyle = R.cizgi; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -46, 16, Math.PI, 0); ctx.stroke();
          sekil('M-46 -26 C -46 -48 46 -48 46 -26 L 46 56 C 46 62 42 66 36 66 L -36 66 C -42 66 -46 62 -46 56 Z', R.mavi);
          sekil('M-30 14 L 30 14 L 30 50 C 30 54 28 56 24 56 L -24 56 C -28 56 -30 54 -30 50 Z', Z.kontrast() ? '#88b4e0' : '#a9c6de');
          cizgi([[-20, 24], [20, 24]], R.cizgi, 2.4);
          break;
        case 'ayakkabi':
          sekil('M-66 10 C -66 -10 -56 -22 -40 -22 L -10 -22 C 0 -6 20 2 46 6 C 64 9 70 18 70 30 L -66 30 Z', R.pembe);
          sekil('M-70 28 L 74 28 L 74 42 C 74 46 72 48 68 48 L -64 48 C -68 48 -70 46 -70 42 Z', beyaz);
          for (let i = 0; i < 3; i++) cizgi([[-20 + i * 12, -16 + i * 4], [-6 + i * 12, -6 + i * 4]], beyaz, 3.2);
          break;
        case 'pijama':
          gomlek(R.mor, true);
          for (const [a, b] of [[-18, -18], [14, 0], [-10, 26], [20, 34]]) { ctx.fillStyle = beyaz; ctx.beginPath(); ctx.arc(a, b, 4, 0, 7); ctx.fill(); }
          ctx.fillStyle = R.sari; ctx.beginPath(); ctx.arc(12, -26, 9, 0, 7); ctx.fill(); ctx.fillStyle = R.mor; ctx.beginPath(); ctx.arc(16, -29, 8, 0, 7); ctx.fill();
          break;
        case 'masal':
          sekil('M0 -20 C -20 -34 -50 -34 -66 -24 L -66 44 C -50 34 -20 34 0 46 Z', beyaz);
          sekil('M0 -20 C 20 -34 50 -34 66 -24 L 66 44 C 50 34 20 34 0 46 Z', beyaz);
          for (let i = 0; i < 3; i++) { cizgi([[-54, -8 + i * 14], [-12, -2 + i * 14]], 'rgba(59,53,47,.35)', 2); cizgi([[12, -2 + i * 14], [54, -8 + i * 14]], 'rgba(59,53,47,.35)', 2); }
          parilti(-30, -54, 9); parilti(4, -64, 11); parilti(36, -52, 8);
          break;
        case 'isik':
          sekil('M-34 -48 L 34 -48 L 50 6 L -50 6 Z', '#e6dfd2');
          sekil('M-6 6 L 6 6 L 6 50 L -6 50 Z', R.kahve);
          sekil('M-34 50 L 34 50 L 34 62 L -34 62 Z', R.kahve);
          ctx.fillStyle = Z.kontrast() ? '#f2c200' : '#efd181'; ctx.beginPath(); ctx.arc(54, -50, 16, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = R.cizgi; ctx.stroke();
          ctx.fillStyle = Z.R.kart; ctx.beginPath(); ctx.arc(61, -55, 13, 0, 7); ctx.fill();
          Z.yazi('z', 34, -24, { boy: 22, duz: true }); Z.yazi('z', 46, -6, { boy: 16, duz: true });
          break;
      }
    });
  }
  function kutlaIkon(K, id, x, y, s, t) {
    const ctx = O.ctx, d = t * 0.5 * Z.hiz();
    const yildizlar = (n, r) => { for (let i = 0; i < n; i++) { const a = d + (i / n) * Math.PI * 2; Z.yildiz(x + Math.cos(a) * r * s, y + Math.sin(a) * r * 0.8 * s, 11 * s, Z.R.sari, a); } };
    if (id === 'el') ikon(K, 'durula', x, y, s);
    else if (id === 'dis') ikon(K, 'fircala', x, y, s);
    else if (id === 'okul') ikon(K, 'canta', x, y, s);
    else ikon(K, 'masal', x, y, s);
    yildizlar(6, 104);
    ctx.globalAlpha = 1;
  }

  Z.oyun({
    turYazi: () => `${Math.min(Z.ayar.tur, 4)} rutin`,
    ad: 'adim-adim', baslik: 'Adım Adım',
    aciklama: 'El yıkama, diş fırçalama, okula hazırlık ve uyku: her şeyi adım adım yaparız. Üstteki program sırayı gösterir; her biten rutin bir jeton.',
    seviyeler: SEVIYELER,
    tuslar: (sv) => (sv.n === 1 ? ['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick'] : sv.n === 2 ? ['left', 'right'] : PEDLER3),
    izinli: (sv) => (sv.n === 1 ? undefined : sv.n === 2 ? ['left', 'right'] : PEDLER3),
    kur, guncelle, ciz,
    bitis: (S) => `<p>${S.tur} rutini bitirdi: ${S.bagimsiz} tanesini kendi başına, ${S.ipuclu} tanesini ipucuyla.</p>`,
  });
})();
