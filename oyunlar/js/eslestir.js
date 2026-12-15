/* Eşleştir · ortadaki nesneyi doğru kutuya koy. Otizmli öğrenciler için hatasız öğrenme:
   1 Renk (kırmızı / mavi) → 2 Şekil (iki şekil) → 3 Aynı resim (aynısını bul) → 4 Üç kutu (kırmızı / sarı / mavi).
   Yanlış kutuda ceza yok: doğru kutu yumuşakça parlar, yönerge söylenir; nesne yerinde bekler. */
(function () {
  const O = OYUN, Z = OZEL, W = O.W, H = O.H;
  const KIRMIZI = Z.kontrast() ? '#d42a1f' : '#e3877a';
  const RENK = {
    kirmizi: { ad: 'Kırmızı', c: KIRMIZI },
    mavi: { ad: 'Mavi', c: Z.R.mavi },
    sari: { ad: 'Sarı', c: Z.R.sari },
  };
  /* nesneler: ad, renk ailesi, çizim */
  const NESNE = {
    elma: { ad: 'Elma', renk: 'kirmizi' }, cilek: { ad: 'Çilek', renk: 'kirmizi' }, kalp: { ad: 'Kalp', renk: 'kirmizi' },
    balik: { ad: 'Balık', renk: 'mavi' }, damla: { ad: 'Su damlası', renk: 'mavi' }, top: { ad: 'Top', renk: 'mavi' },
    muz: { ad: 'Muz', renk: 'sari' }, yildiz: { ad: 'Yıldız', renk: 'sari' }, gunes: { ad: 'Güneş', renk: 'sari' },
  };
  const SEKIL = { daire: 'Daire', kare: 'Kare', ucgen: 'Üçgen' };
  const SEVIYELER = [
    { ad: 'Renk', tip: 'renk', not: 'Kırmızı nesneler kırmızı kutuya, mavi nesneler mavi kutuya. ← sol kutu, → sağ kutu.' },
    { ad: 'Şekil', tip: 'sekil', not: 'Şekli kutusuna koy: renkler karışık, yalnızca şekle bak. ← ya da →.' },
    { ad: 'Aynı resim', tip: 'resim', not: 'Ortadaki resmin aynısını iki karttan seç: ← sol kart, → sağ kart.' },
    { ad: 'Üç kutu', tip: 'uc', not: 'Kırmızı, sarı ve mavi kutu. ← sol, ↑ orta, → sağ kutu.' },
  ];
  const OK2 = ['left', 'right'], OK3 = ['left', 'up', 'right'];
  let S = null;
  const rastgele = (a) => a[Math.floor(Math.random() * a.length)];
  const karistir = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const PALET = () => [Z.R.mavi, Z.R.yesil, Z.R.sari, Z.R.turuncu, Z.R.pembe, Z.R.mor];

  /* kutu yerleri: altta yan yana (2 ya da 3 kutu) */
  function kutular() {
    const n = S.kutu.length, w = n === 3 ? 230 : 270, h = S.sv.tip === 'resim' ? 220 : 196, ara = n === 3 ? 60 : 80;
    const x0 = W / 2 - (n * w + (n - 1) * ara) / 2, y = H - h - 36;
    return S.kutu.map((k, i) => ({ ...k, a: n === 3 ? OK3[i] : OK2[i], x: x0 + i * (w + ara), y, w, h }));
  }

  function kur(sv, s) {
    S = s; S.nesne = null; S.anim = 0;
    if (sv.tip === 'renk') S.kutu = karistir(['kirmizi', 'mavi']).map((r) => ({ id: r }));
    else if (sv.tip === 'uc') S.kutu = ['kirmizi', 'sari', 'mavi'].map((r) => ({ id: r }));
    else if (sv.tip === 'sekil') S.kutu = karistir(Object.keys(SEKIL)).slice(0, 2).map((r) => ({ id: r }));
    else S.kutu = [];
    yeniTur();
  }

  function yeniTur() {
    const sv = S.sv, onceki = S.nesne;
    S.secilen = null; S.ipucu = false; S.yanlis = false; S.tt = 0; S.tamamT = 0; S.anim = 0;
    if (sv.tip === 'renk' || sv.tip === 'uc') {
      const aile = S.kutu.map((k) => k.id);
      const havuz = Object.keys(NESNE).filter((n) => aile.includes(NESNE[n].renk) && n !== (onceki && onceki.id));
      const id = rastgele(havuz);
      S.nesne = { id, hedef: NESNE[id].renk };
      S.yonerge = `${NESNE[id].ad}. Doğru kutuya koy.`;
      S.ipucuSoz = `${RENK[S.nesne.hedef].ad} kutu bu.`;
    } else if (sv.tip === 'sekil') {
      const hedef = rastgele(S.kutu.map((k) => k.id));
      S.nesne = { id: hedef, hedef, renk: rastgele(PALET()), boy: 0.75 + Math.random() * 0.35, don: hedef === 'ucgen' ? 0 : (Math.random() - 0.5) * 0.3 };
      S.yonerge = `Bir ${SEKIL[hedef].toLowerCase()}. Doğru kutuya koy.`;
      S.ipucuSoz = `${SEKIL[hedef]} kutusu bu.`;
    } else {
      const id = rastgele(Object.keys(NESNE).filter((n) => n !== (onceki && onceki.id)));
      const diger = rastgele(Object.keys(NESNE).filter((n) => n !== id));
      S.nesne = { id, hedef: id };
      S.kutu = karistir([id, diger]).map((r) => ({ id: r }));
      S.yonerge = 'Aynısını bul.';
      S.ipucuSoz = 'Aynısı bu.';
    }
    Z.soyle(S.yonerge);
  }

  function guncelle(dt, t, basilar) {
    S.tt += dt;
    if (S.tamamT > 0) {
      S.tamamT -= dt; S.anim = Math.min(1, S.anim + dt / 0.9);
      if (S.tamamT <= 0 && !S.tamam()) yeniTur();
      return;
    }
    if (S.tamam()) return;
    if (Z.ayar.ipucu > 0 && !S.ipucu && S.tt > Z.ayar.ipucu) { S.ipucu = true; Z.soyle(S.ipucuSoz); }
    for (const x of basilar) {
      const k = kutular().find((c) => c.a === x.a);
      if (!k) continue;
      if (k.id === S.nesne.hedef) {
        S.secilen = k.a; Z.ses.iyi();
        const ad = S.sv.tip === 'sekil' ? SEKIL[k.id] : S.sv.tip === 'resim' ? NESNE[k.id].ad : RENK[k.id].ad;
        Z.soyle(`Evet! ${ad}.`);
        S.tamamT = 1.9; S.turBitti({ bagimsiz: !S.yanlis && !S.ipucu });
        return;
      }
      S.yanlis = true; S.ipucu = true; Z.ses.yumusak(); Z.soyle(S.ipucuSoz);
    }
  }

  /* ── çizimler ── */
  function nesneCiz(K, id, x, y, s = 1, t = 0) {
    const ctx = O.ctx, w = Z.cw();
    const sekil = (d, c) => K.shape(d, { fill: c, w, trace: false, hatch: false });
    const R = RENK;
    K.at(x, y, s, () => {
      if (id === 'elma') {
        K.shape(PT.el(0, 6, 46, 42), { fill: R.kirmizi.c, w, trace: false, hatch: false });
        ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(4, -46, 12, -52); ctx.stroke();
        sekil('M6 -40 C 18 -56 40 -54 44 -44 C 32 -36 16 -34 6 -40 Z', Z.R.yesil);
        K.oval(-18, -8, 7, 12, 'rgba(255,255,255,.45)', -0.4);
      } else if (id === 'cilek') {
        sekil('M0 50 C -40 24 -48 -18 -24 -30 C -12 -36 0 -28 0 -28 C 0 -28 12 -36 24 -30 C 48 -18 40 24 0 50 Z', R.kirmizi.c);
        for (const [dx, dy] of [[-18, -10], [0, -4], [18, -10], [-10, 12], [10, 12], [0, 28], [-22, 6], [22, 6]]) K.oval(dx, dy, 2.2, 3.4, '#fff3c8');
        sekil('M0 -28 C -14 -32 -24 -40 -26 -48 C -14 -44 -6 -42 0 -36 C 6 -42 14 -44 26 -48 C 24 -40 14 -32 0 -28 Z', Z.R.yesil);
      } else if (id === 'kalp') {
        sekil('M0 44 C -56 6 -50 -40 -22 -42 C -10 -43 -2 -34 0 -26 C 2 -34 10 -43 22 -42 C 50 -40 56 6 0 44 Z', R.kirmizi.c);
      } else if (id === 'balik') {
        sekil('M-34 0 L -62 -24 L -58 0 L -62 24 Z', R.mavi.c);
        K.shape(PT.el(0, 0, 44, 28), { fill: R.mavi.c, w, trace: false, hatch: false });
        K.dot(22, -6, 5, Z.R.cizgi); K.dot(23.5, -7.5, 1.6, '#fff');
        ctx.strokeStyle = 'rgba(59,53,47,.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-4, 0, 16, -1, 1); ctx.stroke();
      } else if (id === 'damla') {
        sekil('M0 -50 C -14 -26 -38 -2 -38 18 C -38 40 -20 50 0 50 C 20 50 38 40 38 18 C 38 -2 14 -26 0 -50 Z', R.mavi.c);
        K.oval(-14, 18, 6, 12, 'rgba(255,255,255,.55)', 0.3);
      } else if (id === 'top') {
        K.circle(0, 0, 44, { fill: R.mavi.c, w, trace: false, hatch: false });
        ctx.strokeStyle = '#fffdf8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-44, 0, 40, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(44, 0, 40, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
        ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.stroke();
      } else if (id === 'muz') {
        sekil('M-46 -20 C -40 30 20 50 50 14 C 54 8 50 2 44 6 C 20 30 -20 20 -34 -24 C -36 -32 -46 -30 -46 -20 Z', R.sari.c);
        sekil('M-46 -20 L -52 -30 L -42 -34 L -36 -26 Z', Z.R.kahve);
      } else if (id === 'yildiz') {
        Z.yildiz(0, 2, 48, R.sari.c);
      } else if (id === 'gunes') {
        ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = w; ctx.lineCap = 'round';
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.15 * Z.hiz(); ctx.beginPath(); ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); ctx.stroke(); }
        K.circle(0, 0, 32, { fill: R.sari.c, w, trace: false, hatch: false });
        K.face(0, -2, { s: 1.4, state: 'happy', gap: 7, brows: false, blush: false });
      }
    });
  }
  function sekilCiz(id, x, y, r, renk, don = 0, o = {}) {
    const ctx = O.ctx;
    ctx.save(); ctx.translate(x, y); ctx.rotate(don); ctx.beginPath();
    if (id === 'daire') ctx.arc(0, 0, r, 0, 7);
    else if (id === 'kare') ctx.rect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
    else { ctx.moveTo(0, -r * 1.05); ctx.lineTo(r * 1.05, r * 0.8); ctx.lineTo(-r * 1.05, r * 0.8); ctx.closePath(); }
    if (renk) { ctx.fillStyle = renk; ctx.fill(); }
    ctx.lineWidth = o.kalin || Z.cw(); ctx.strokeStyle = Z.R.cizgi; if (o.kesik) ctx.setLineDash([8, 7]); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  /* sepet: renkli (renk seviyeleri) ya da hasır ve önünde şekil (şekil seviyesi) */
  function sepet(K, k, sec) {
    const ctx = O.ctx, x = k.x, y = k.y + 40, w = k.w, h = k.h - 40;
    const renkli = S.sv.tip === 'renk' || S.sv.tip === 'uc', c = renkli ? RENK[k.id].c : '#e5cfa6';
    // kulp
    ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = Z.cw() + 4; ctx.beginPath(); ctx.ellipse(x + w / 2, y + 6, w * 0.34, 46, 0, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = renkli ? c : '#d1b17c'; ctx.lineWidth = Z.cw() + 0.5; ctx.stroke();
    // gövde (yamuk)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 22, y + h); ctx.lineTo(x + 22, y + h); ctx.closePath();
    ctx.fillStyle = sec ? PT.mix(renkli ? c : '#e5cfa6', '#ffffff', 0.25) : c; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(59,53,47,.18)'; ctx.lineWidth = 2;
    for (let yy = y + 18; yy < y + h; yy += 18) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 22, y + h); ctx.lineTo(x + 22, y + h); ctx.closePath();
    ctx.lineWidth = Z.cw(); ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    // ağız
    ctx.fillStyle = 'rgba(59,53,47,.25)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, 12, 0, 0, 7); ctx.fill(); ctx.stroke();
    if (renkli) { ctx.fillStyle = 'rgba(255,253,248,.88)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + w / 2 - 66, y + h / 2 - 18, 132, 40, 12) : ctx.rect(x + w / 2 - 66, y + h / 2 - 18, 132, 40); ctx.fill(); Z.yazi(RENK[k.id].ad, x + w / 2, y + h / 2 + 2, { boy: 32 }); }
    else { sekilCiz(k.id, x + w / 2, y + h / 2 - 8, 30, '#fffdf8', 0); Z.yazi(SEKIL[k.id], x + w / 2, y + h - 18, { boy: 24 }); }
  }

  function ciz(K, t, s) {
    if (!s) { nesneCiz(K, 'elma', W / 2 - 120, H / 2, 1.3, t); nesneCiz(K, 'top', W / 2 + 120, H / 2, 1.3, t); return; }
    const ctx = O.ctx, tip = S.sv.tip, ks = kutular();
    const hedefK = ks.find((k) => k.id === S.nesne.hedef);
    // kutular / kartlar
    for (const k of ks) {
      const sec = S.secilen === k.a;
      if (S.ipucu && k === hedefK && !S.secilen) Z.hale(k.x, k.y + (tip === 'resim' ? 0 : 30), k.w, k.h - (tip === 'resim' ? 0 : 30), t);
      ctx.save(); if (S.secilen && !sec) ctx.globalAlpha = 0.4;
      if (tip === 'resim') { Z.kart(k.x, k.y, k.w, k.h, { zemin: sec ? '#fbf0c8' : undefined }); nesneCiz(K, k.id, k.x + k.w / 2, k.y + k.h / 2, 1.25, t); }
      else sepet(K, k, sec);
      ctx.restore();
      // ped simgesi: sol kutunun solunda, sağ kutunun sağında, orta kutunun altında
      const dis = tip === 'resim' ? 4 : 24;
      const px = k.a === 'left' ? k.x - dis : k.a === 'right' ? k.x + k.w + dis : k.x + k.w / 2;
      const py = k.a === 'up' ? k.y + k.h + 2 : k.y + k.h / 2 + (tip === 'resim' ? 0 : 20);
      Z.ped(k.a, px, py, { s: 0.72, bas: O.basili(k.a) });
    }
    // ortadaki nesne: doğru seçimde yavaşça kutunun içine kayar ve küçülür
    const bx = W / 2, by = tip === 'resim' ? 190 : 196;
    const sk = S.secilen ? ks.find((k) => k.a === S.secilen) : null;
    const p = sk ? 0.5 - 0.5 * Math.cos(Math.PI * S.anim) : 0;
    const hx = sk ? sk.x + sk.w / 2 : bx, hy = sk ? (tip === 'resim' ? sk.y + sk.h / 2 : sk.y + 70) : by;
    const nx = bx + (hx - bx) * p, ny = by + (hy - by) * p - Math.sin(Math.PI * p) * 60;
    const ns = (tip === 'resim' ? 1.25 : 1.35) * (1 - (tip === 'resim' ? 0 : 0.45) * p);
    if (tip === 'resim') { if (!sk || S.anim < 1) { ctx.save(); ctx.globalAlpha = 1 - 0.8 * p; Z.kart(nx - 120, ny - 100, 240, 200, { zemin: '#fbf3dc' }); ctx.restore(); } }
    if (!(tip === 'resim' && sk && S.anim >= 1)) {
      if (tip === 'sekil') sekilCiz(S.nesne.id, nx, ny, 62 * S.nesne.boy * ns / 1.35, S.nesne.renk, S.nesne.don);
      else nesneCiz(K, S.nesne.id, nx, ny, ns, t);
    }
    if (!S.secilen && tip !== 'resim') Z.yazi(tip === 'sekil' ? 'Hangi kutu?' : NESNE[S.nesne.id].ad, W / 2, 296, { boy: 34 });
  }

  Z.oyun({
    ad: 'eslestir', baslik: 'Eşleştir',
    aciklama: 'Ortadaki nesneye bak, doğru kutuya koy. Renge, şekle ya da resme göre.',
    seviyeler: SEVIYELER,
    tuslar: (sv) => (sv.tip === 'uc' ? OK3 : OK2),
    izinli: (sv) => (sv.tip === 'uc' ? OK3 : OK2),
    kur, guncelle, ciz,
    bitis: (S) => { const n = S.sv.tip === 'resim' ? 'resmi' : 'nesneyi'; return `<p>${S.bagimsiz} ${n} kendi başına, ${S.ipuclu} ${n} ipucuyla ${S.sv.tip === 'resim' ? 'buldu' : 'yerleştirdi'}.</p>`; },
  });
})();
