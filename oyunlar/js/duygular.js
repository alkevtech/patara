/* Duygular · Patara'nın yüzünden duyguları tanı. Otizmli öğrenciler için hatasız öğrenme basamakları:
   1 Tanış (her duyguyu gör ve duy, herhangi bir pede dokun) → 2 Aynısını bul (eşleme) → 3 Hangisi? (adı söylenen
   duyguyu bul, okuma gerekmez) → 4 Dört yüz → 5 Durumlar (olaya göre Patara nasıl hisseder?).
   Yanlış seçimde ceza yok: doğru kart yumuşakça parlar, yönerge yeniden söylenir; tur "ipuçlu" sayılır. */
(function () {
  const O = OYUN, Z = OZEL, W = O.W, H = O.H;
  const D4 = ['mutlu', 'uzgun', 'saskin', 'kizgin'];
  const OK = ['left', 'right'], OK4 = ['up', 'left', 'right', 'down'];
  const SAHNE = [
    { id: 'dondurma', duygu: 'uzgun', metin: "Patara'nın dondurması yere düştü." },
    { id: 'hediye', duygu: 'mutlu', metin: "Patara'ya bir hediye geldi." },
    { id: 'balon', duygu: 'saskin', metin: 'Balon birden patladı. Pat!' },
    { id: 'kule', duygu: 'kizgin', metin: "Biri Patara'nın kulesini yıktı." },
    { id: 'yagmur', duygu: 'uzgun', metin: 'Yağmur yağdı, parka gidemedi.' },
    { id: 'pasta', duygu: 'mutlu', metin: "Bugün Patara'nın doğum günü!" },
    { id: 'kutu', duygu: 'saskin', metin: 'Kutudan bir yay fırladı!' },
    { id: 'oyuncak', duygu: 'kizgin', metin: "Biri sormadan Patara'nın topunu aldı." },
  ];
  const SEVIYELER = [
    { ad: 'Tanış', tip: 'tanis', not: "Patara bir duyguyu gösterir, adını söyler. Herhangi bir pede dokununca sıradaki duyguya geçer. Yanlış yok.", yonerge: 'Patara bir duygu gösteriyor. Dokun.' },
    { ad: 'Aynısını bul', tip: 'esle', not: 'Üstteki yüzün aynısını alttaki iki karttan seç: ← sol kart, → sağ kart. Okuma gerekmez.' },
    { ad: 'Hangisi?', tip: 'bul', not: 'Patara bir duygunun adını söyler (ve yazar); o yüzü iki karttan seç: ← ya da →.' },
    { ad: 'Dört yüz', tip: 'bul4', not: 'Dört duygu dört okta: ↑ ← → ↓. Adı söylenen duyguyu bul.' },
    { ad: 'Durumlar', tip: 'durum', not: 'Bir olay görürsün, Patara ne hisseder? İki seçenekten birini seç: ← ya da →.' },
  ];
  let S = null;

  const rastgele = (a) => a[Math.floor(Math.random() * a.length)];
  const karistir = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  function yeniTur() {
    const tip = S.sv.tip, onceki = S.hedef;
    S.secilen = null; S.yanlis = false; S.ipucu = false; S.bekle = 0; S.tt = 0; S.tamamT = 0;
    if (tip === 'durum') {
      const havuz = SAHNE.filter((x) => x.id !== (S.sahne && S.sahne.id));
      S.sahne = rastgele(havuz); S.hedef = S.sahne.duygu;
      const diger = rastgele(D4.filter((d) => d !== S.hedef));
      S.secenek = karistir([S.hedef, diger]);
      S.yonerge = `${S.sahne.metin} Patara nasıl hissediyor?`;
    } else {
      S.hedef = rastgele(D4.filter((d) => d !== onceki));
      if (tip === 'tanis') { S.secenek = []; S.yonerge = `Patara ${Z.DUYGU_AD[S.hedef].toLowerCase()}.`; }
      else if (tip === 'bul4') { S.secenek = karistir(D4); S.yonerge = `${Z.DUYGU_AD[S.hedef]} Patara'yı bul.`; }
      else { S.secenek = karistir([S.hedef, rastgele(D4.filter((d) => d !== S.hedef))]); S.yonerge = tip === 'esle' ? 'Aynısını bul.' : `${Z.DUYGU_AD[S.hedef]} Patara'yı bul.`; }
    }
    Z.soyle(S.yonerge);
  }

  /* kart yerleri: iki seçenek altta yan yana; dört seçenek artı biçiminde (oklar gibi) */
  function kartlar() {
    const n = S.secenek.length;
    if (n === 2) {
      const w = 270, h = S.sv.tip === 'durum' ? 210 : 236, y = H - h - 34;
      return S.secenek.map((d, i) => ({ d, a: OK[i], x: W / 2 + (i ? 40 : -40 - w), y, w, h }));
    }
    const w = 196, h = 158;
    const yer = { up: [W / 2 - w / 2, 92], left: [W / 2 - w - 140, 232], right: [W / 2 + 140, 232], down: [W / 2 - w / 2, 410] };
    return S.secenek.map((d, i) => ({ d, a: OK4[i], x: yer[OK4[i]][0], y: yer[OK4[i]][1], w, h }));
  }

  function kur(sv, s) {
    S = s; S.hedef = null; S.sahne = null;
    yeniTur();
  }

  function guncelle(dt, t, basilar) {
    S.tt += dt;
    if (S.tamamT > 0) {                       // doğru seçimden sonra kısa bekleme, sonra yeni tur
      S.tamamT -= dt;
      if (S.tamamT <= 0 && !S.tamam()) yeniTur();
      return;
    }
    if (S.tamam()) return;
    if (Z.ayar.ipucu > 0 && !S.ipucu && S.tt > Z.ayar.ipucu && S.sv.tip !== 'tanis') { S.ipucu = true; Z.soyle(S.yonerge); }
    for (const x of basilar) {
      if (S.sv.tip === 'tanis') { Z.ses.iyi(); S.secilen = 'tanis'; S.tamamT = 1.3; S.turBitti({ bagimsiz: true }); return; }
      const k = kartlar().find((c) => c.a === x.a);
      if (!k) continue;                       // başka ped: hiçbir şey olmaz (ceza yok)
      if (k.d === S.hedef) {
        S.secilen = k.a; Z.ses.iyi();
        Z.soyle(`Evet! ${Z.DUYGU_AD[S.hedef]}.`);
        S.tamamT = 1.8; S.turBitti({ bagimsiz: !S.yanlis && !S.ipucu });
        return;
      }
      // yanlış: nötr ses, doğru kart parlar, yönerge yeniden
      S.yanlis = true; S.ipucu = true; S.yanlisA = k.a; S.yanlisT = 0.8; Z.ses.yumusak();
      Z.soyle(S.sv.tip === 'esle' ? 'Aynısı bu.' : `${Z.DUYGU_AD[S.hedef]} bu.`);
    }
    if (S.yanlisT > 0) S.yanlisT -= dt;
  }

  /* ── çizim ── */
  function ciz(K, t, s) {
    if (!s) { Z.bas(K, 'mutlu', W / 2, H / 2, 1.3, t); return; }
    const ctx = O.ctx, tip = S.sv.tip;
    if (tip === 'tanis') {
      const s1 = 1.75 + (S.secilen ? 0.06 * Math.sin(Math.min(1, (1.3 - S.tamamT) * 2) * Math.PI) : 0);
      Z.bas(K, S.hedef, W / 2, 268, s1, t);
      Z.yazi(Z.DUYGU_AD[S.hedef], W / 2, 470, { boy: 64 });
      if (!S.secilen) { Z.ped('space', W / 2 - 110, 546, { s: 0.8, bas: O.basili('space') }); Z.yazi('ya da herhangi bir ped', W / 2 - 50, 548, { boy: 24, hiza: 'left' }); }
      return;
    }
    // üst: yönerge yazısı, hedef yüz ya da olay
    if (tip === 'esle') {
      Z.kart(W / 2 - 110, 76, 220, 200, { zemin: '#fbf3dc' });
      Z.bas(K, S.hedef, W / 2, 176, 0.95, t);
    } else if (tip === 'durum') {
      Z.kart(W / 2 - 300, 74, 600, 236);
      olay(K, S.sahne.id, W / 2 + 90, 190, t);
      K.at(W / 2 - 290, 96, 0.62, () => PT.chars.patara.draw(K, { state: 'think' }));
      Z.yazi(S.sahne.metin, W / 2, 288, { boy: 26 });
    } else if (tip === 'bul') {
      Z.yazi(`${Z.DUYGU_AD[S.hedef]} Patara'yı bul`, W / 2, 150, { boy: 54 });
      Z.yazi('🔊', W / 2, 214, { boy: 30, duz: true });
    } else {
      Z.yazi(Z.DUYGU_AD[S.hedef], W / 2, 330, { boy: 46 });
      Z.yazi('hangisi?', W / 2, 372, { boy: 26, renk: 'rgba(59,53,47,.6)' });
    }
    for (const k of kartlar()) {
      const dogru = k.d === S.hedef, sec = S.secilen === k.a;
      if (S.ipucu && dogru && !S.secilen) Z.hale(k.x, k.y, k.w, k.h, t);
      const soluk = S.secilen && !sec;
      ctx.save(); if (soluk) ctx.globalAlpha = 0.35;
      const b = sec ? 1 + 0.05 * Math.sin(Math.min(1, (1.8 - S.tamamT) * 2) * Math.PI) : 1;
      ctx.translate(k.x + k.w / 2, k.y + k.h / 2); ctx.scale(b, b); ctx.translate(-(k.x + k.w / 2), -(k.y + k.h / 2));
      Z.kart(k.x, k.y, k.w, k.h, { zemin: sec ? '#fbf0c8' : undefined });
      const yuzS = k.h > 200 ? 0.92 : k.h > 180 ? 0.8 : 0.66;
      const yazili = tip !== 'esle';
      Z.bas(K, k.d, k.x + k.w / 2, k.y + (yazili ? k.h * 0.42 : k.h * 0.5), yuzS, t);
      if (yazili) Z.yazi(Z.DUYGU_AD[k.d], k.x + k.w / 2, k.y + k.h - 26, { boy: 30 });
      ctx.restore();
      // kartın pedi: kartın dış kenarında
      // (↑ ve ↓ kartlarında ped kartın solunda: üstte jeton panosu, altta kenar var)
      const px = k.a === 'right' ? k.x + k.w + 2 : k.x - 2;
      const py = k.y + k.h / 2;
      Z.ped(k.a, px, py, { s: 0.72, bas: O.basili(k.a) });
    }
  }

  /* olay resimleri (durumlar): merkez (x, y), yaklaşık 260 × 180 */
  function olay(K, id, x, y, t) {
    const ctx = O.ctx, R = Z.R, w = Z.cw();
    const sekil = (d, renk) => K.shape(d, { fill: renk, w, trace: false, hatch: false });
    K.at(x, y, 1, () => {
      if (id === 'dondurma') {
        K.oval(10, 62, 110, 10, 'rgba(59,53,47,.12)');
        sekil('M-60 40 L -20 40 L -40 -40 Z', R.kahve);                                   // külah (devrik)
        ctx.strokeStyle = R.cizgi; ctx.lineWidth = 1.4; for (let i = -30; i < 0; i += 10) { ctx.beginPath(); ctx.moveTo(-52 - i * 0.2, i + 40); ctx.lineTo(-28 + i * 0.2, i + 40); ctx.stroke(); }
        sekil('M10 58 C -6 58 -10 44 6 38 C 8 24 34 20 42 34 C 60 30 70 48 58 58 Z', R.pembe);  // yere düşen top
        K.dot(20, 46, 3, '#fff'); K.dot(44, 44, 2.5, '#fff');
      } else if (id === 'hediye') {
        sekil('M-56 -10 L 56 -10 L 56 60 L -56 60 Z', R.mavi);
        sekil('M-64 -32 L 64 -32 L 64 -8 L -64 -8 Z', R.mavi);
        sekil('M-10 -32 L 10 -32 L 10 60 L -10 60 Z', R.pembe);
        sekil('M0 -32 C -30 -70 -60 -40 0 -32 Z', R.pembe); sekil('M0 -32 C 30 -70 60 -40 0 -32 Z', R.pembe);
      } else if (id === 'balon') {
        const k = 0.5 + 0.5 * Math.sin(t * 2 * Z.hiz());
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; K.at(Math.cos(a) * (50 + k * 6), Math.sin(a) * (40 + k * 6), 1, () => sekil('M-8 -6 L 10 -2 L 2 8 Z', R.turuncu)); }
        Z.yazi('PAT!', 0, -4, { boy: 46, duz: true });
        ctx.strokeStyle = R.cizgi; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 30); ctx.quadraticCurveTo(-10, 60, 4, 84); ctx.stroke();
      } else if (id === 'kule') {
        const blok = [[-70, 40, 0.3, R.mavi], [-20, 52, -0.2, R.sari], [30, 44, 0.5, R.yesil], [70, 54, -0.1, R.pembe], [0, 10, 0.9, R.turuncu], [-46, 4, -0.6, R.mor]];
        K.oval(0, 68, 120, 9, 'rgba(59,53,47,.12)');
        for (const [bx, by, a, c] of blok) K.rot(bx, by, a, () => sekil(`M${bx - 20} ${by - 16} L ${bx + 20} ${by - 16} L ${bx + 20} ${by + 16} L ${bx - 20} ${by + 16} Z`, c));
      } else if (id === 'yagmur') {
        sekil('M-80 -10 C -100 -10 -100 -46 -72 -46 C -70 -76 -20 -80 -10 -56 C 0 -80 56 -76 56 -46 C 88 -50 96 -10 70 -10 Z', '#c9d3dc');
        ctx.strokeStyle = R.mavi; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) { const dx = -70 + i * 17, dy = ((t * 40 * Z.hiz() + i * 23) % 60); ctx.beginPath(); ctx.moveTo(dx, 4 + dy); ctx.lineTo(dx - 4, 16 + dy); ctx.stroke(); }
      } else if (id === 'pasta') {
        sekil('M-70 10 L 70 10 L 70 64 L -70 64 Z', R.pembe);
        sekil('M-70 10 C -50 26 -30 0 -10 18 C 10 0 30 26 50 8 C 60 2 66 8 70 10 L 70 -6 L -70 -6 Z', '#fff7ea');
        for (const cx of [-36, 0, 36]) { sekil(`M${cx - 5} -6 L ${cx + 5} -6 L ${cx + 5} -40 L ${cx - 5} -40 Z`, R.mavi); K.shape(`M${cx} -44 C ${cx - 7} -52 ${cx - 2} -62 ${cx} -66 C ${cx + 2} -62 ${cx + 7} -52 ${cx} -44 Z`, { fill: R.sari, w: 1.6, trace: false, hatch: false }); }
      } else if (id === 'kutu') {
        sekil('M-50 10 L 50 10 L 50 70 L -50 70 Z', R.mor);
        ctx.strokeStyle = R.cizgi; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i <= 40; i++) { const yy = 10 - i * 1.6, xx = Math.sin(i * 0.9) * 16; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke();
        K.circle(0, -66, 18, { fill: R.sari, w, trace: false, hatch: false }); K.face(0, -68, { s: 1.2, state: 'happy', gap: 6, brows: false, blush: false });
        sekil('M-50 10 L -90 -10 L -86 -20 L -46 0 Z', R.mor);
      } else if (id === 'oyuncak') {
        K.circle(40, 20, 34, { fill: R.turuncu, w, trace: false, hatch: false });
        ctx.strokeStyle = R.cizgi; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(40, 20, 34, -0.6, 0.9); ctx.moveTo(10, 4); ctx.quadraticCurveTo(40, 30, 70, 6); ctx.stroke();
        sekil('M78 4 C 96 -6 118 0 120 16 C 122 30 100 36 80 30 Z', R.kahve);                // alan el
        Z.yazi('→', -40, 20, { boy: 50, duz: true });
      }
    });
  }

  Z.oyun({
    ad: 'duygular', baslik: 'Duygular',
    aciklama: 'Patara mutlu, üzgün, şaşkın ve kızgın olabilir. Yüzüne bak, duyguyu bul.',
    seviyeler: SEVIYELER,
    tuslar: (sv) => (sv.tip === 'tanis' ? ['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick'] : sv.tip === 'bul4' ? OK4 : OK),
    izinli: (sv) => (sv.tip === 'tanis' ? undefined : sv.tip === 'bul4' ? OK4 : OK),
    kur, guncelle, ciz,
    bitis: (S) => `<p>${S.bagimsiz} turu kendi başına, ${S.ipuclu} turu ipucuyla buldu.</p>`,
  });
})();
