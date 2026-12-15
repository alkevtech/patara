/* Sıra Bende · iki oyunculu sıra alma. Sol kol (↑ ↓ ← →) birinci oyuncunun, sağ kol (SPACE · ENTER · tıklar)
   ikinci oyuncunun. Sırası gelen dokununca ortak işe bir parça ekler: kule, bahçe ya da gizli resim.
   Sırası gelmeyen dokunursa ceza yok: kendi tarafında sakin bir "bekle" eli belirir. Bir tur (jeton) = ikisi de
   sırasını aldı; o turda kimse sırasız dokunmadıysa tur "bağımsız" sayılır. Oyunculardan biri öğretmen olabilir. */
(function () {
  const O = OYUN, Z = OZEL, W = O.W, H = O.H;
  const SOL = ['up', 'down', 'left', 'right'], SAG = ['space', 'enter', 'click', 'rclick'];
  const SEVIYELER = [
    { ad: 'Kule', tip: 'kule', not: 'Sırayla birer blok koyup birlikte kule yapın. Sol kol birinci oyuncunun, sağ kol ikincinin. İkinci oyuncu öğretmen de olabilir.',
      yonerge: () => `Birlikte kule yapıyoruz. Sıra ${ek(ad(0))}.` },
    { ad: 'Bahçe', tip: 'bahce', not: 'Sırayla birer çiçek ekip bahçeyi doldurun. Boş çukurlar kaç çiçek kaldığını gösterir. İkinci oyuncu öğretmen de olabilir.',
      yonerge: () => `Birlikte bahçe ekiyoruz. Sıra ${ek(ad(0))}.` },
    { ad: 'Resim', tip: 'resim', not: 'Sırayla birer parça açın; en sonda gizli resim ortaya çıkar. İkinci oyuncu öğretmen de olabilir.',
      yonerge: () => `Gizli resmi birlikte açıyoruz. Sıra ${ek(ad(0))}.` },
  ];
  let S = null, RESIM = null;

  const ad = (i) => (i ? Z.ayar.oyuncu2 : Z.ayar.oyuncu1) || (i ? 'Turuncu' : 'Mavi');
  const renk = (i) => (i ? Z.R.turuncu : Z.R.mavi);
  /* Türkçe bulunma eki: Mavi'de, Turuncu'da, Ahmet'te */
  function ek(s) {
    const k = s.toLocaleLowerCase('tr-TR');
    const sesli = [...k].reverse().find((c) => 'aıoueiöü'.includes(c)) || 'e';
    const sert = 'fstkçşhp'.includes(k.slice(-1));
    return `${s}'${sert ? 't' : 'd'}${'aıou'.includes(sesli) ? 'a' : 'e'}`;
  }
  const karistir = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  /* oyuncu kartları: solda birinci, sağda ikinci oyuncu */
  const KART = [{ x: 22, y: 146, w: 196, h: 318 }, { x: W - 218, y: 146, w: 196, h: 318 }];
  /* ortak alan: iki kartın arası */
  const ORTA = { x0: 250, x1: W - 250, ust: 136, yer: 556 };

  function kur(sv, s) {
    S = s;
    S.parca = [];          // { p: oyuncu, t: yaş }
    S.n = Math.max(2, S.toplam * 2);
    S.sira = 0; S.gecis = 0; S.erken = false; S.tt = 0; S.ipucu = false;
    S.bekle = [0, 0]; S.sonSoz = -10;
    if (sv.tip === 'resim') {
      const pw = 420, ph = 404;
      let cols = Math.max(2, Math.round(Math.sqrt((S.n * pw) / ph)));
      let rows = Math.ceil(S.n / cols);
      S.izgara = { cols, rows, pw, ph, x: W / 2 - pw / 2, y: 140, sira: karistir([...Array(cols * rows).keys()]) };
      S.acik = new Map();    // hücre → { p, t }
    }
  }

  function parcaEkle(p) {
    S.parca.push({ p, t: 0 });
    if (S.sv.tip === 'resim') {
      const g = S.izgara, hucre = g.cols * g.rows, i = S.parca.length - 1;
      const a = Math.floor((i * hucre) / S.n), b = Math.floor(((i + 1) * hucre) / S.n);
      for (let k = a; k < b; k++) S.acik.set(g.sira[k], { p, t: -(k - a) * 0.18 });
    }
  }

  function guncelle(dt, t, basilar) {
    for (const x of S.parca) x.t += dt;
    if (S.acik) for (const v of S.acik.values()) v.t += dt;
    S.bekle = S.bekle.map((b) => Math.max(0, b - dt));
    if (S.gecis > 0) {                         // parça yerine otururken bekle; dokunuşlar sayılmaz
      S.gecis -= dt;
      if (S.gecis <= 0 && !S.tamam()) { S.sira = S.parca.length % 2; S.tt = 0; S.ipucu = false; Z.soyle(`Sıra ${ek(ad(S.sira))}.`); }
      return;
    }
    if (S.tamam()) return;
    S.tt += dt;
    if (Z.ayar.ipucu > 0 && !S.ipucu && S.tt > Z.ayar.ipucu) { S.ipucu = true; Z.soyle(`Sıra ${ek(ad(S.sira))}. ${S.sira ? 'Sağ' : 'Sol'} kola dokun.`); }
    for (const x of basilar) {
      const p = SOL.includes(x.a) ? 0 : SAG.includes(x.a) ? 1 : -1;
      if (p < 0) continue;
      if (p === S.sira) {
        parcaEkle(p);
        Z.ses.dokun(S.parca.length + (p ? 2 : 0));
        S.gecis = 0.9;
        if (p === 1) { S.turBitti({ bagimsiz: !S.erken }); S.erken = false; }
        return;
      }
      // sırası gelmeyen: sakin "bekle" eli, ses ya da ceza yok
      S.erken = true; S.bekle[p] = 1.2;
      if (S.t - S.sonSoz > 2.5) { S.sonSoz = S.t; Z.soyle(`Bekle. Sıra ${ek(ad(S.sira))}.`); }
    }
  }

  /* ── çizim ── */
  const kolay = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

  function oyuncuKarti(K, i, t) {
    const ctx = O.ctx, k = KART[i], aktif = S && !S.tamam() && S.gecis <= 0 && S.sira === i;
    if (aktif) Z.hale(k.x, k.y, k.w, k.h, t);
    ctx.save(); if (S && !aktif) ctx.globalAlpha = 0.45;
    Z.kart(k.x, k.y, k.w, k.h, { zemin: aktif ? PT.mix(renk(i), '#ffffff', 0.72) : undefined });
    ctx.fillStyle = renk(i); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(k.x + 12, k.y + 12, k.w - 24, 46, 12) : ctx.rect(k.x + 12, k.y + 12, k.w - 24, 46); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    Z.yazi(ad(i), k.x + k.w / 2, k.y + 36, { boy: ad(i).length > 9 ? 26 : 34 });
    // yüz: sırası gelince gülümser
    K.at(k.x + k.w / 2, k.y + 128, 1, () => {
      K.shape(PT.el(0, 0, 50, 46), { fill: renk(i), w: Z.cw(), trace: false, hatch: false });
      K.face(0, -4, { s: 2.2, gap: 7, er: 3.8, skin: renk(i), state: aktif ? 'happy' : 'idle', look: i ? -0.6 : 0.6, blush: false, ph: i * 2 });
    });
    Z.ped(i ? 'space' : 'left', k.x + k.w / 2, k.y + 214, { s: 0.85, bas: (i ? SAG : SOL).some((a) => O.basili(a)) });
    Z.yazi(i ? 'sağ kol' : 'sol kol', k.x + k.w / 2, k.y + 264, { boy: 20, renk: 'rgba(59,53,47,.7)' });
    Z.yazi(aktif ? 'Sıra sende!' : 'bekle', k.x + k.w / 2, k.y + k.h - 22, { boy: aktif ? 30 : 24 });
    ctx.restore();
    if (S && S.bekle[i] > 0) bekleEli(k.x + k.w / 2, k.y + k.h + 52, Math.min(1, S.bekle[i] * 3));
  }

  /* sakin "bekle" işareti: açık avuç */
  function bekleEli(x, y, a) {
    const ctx = O.ctx;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
    Z.kart(-74, -38, 148, 76, { golge: false, r: 16 });
    ctx.translate(-36, 2);
    ctx.fillStyle = '#f3d9b8'; ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = 2;
    const yr = (x0, y0, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w, h, r) : ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke(); };
    [[-13, -26, 22], [-6, -30, 26], [1, -29, 25], [8, -24, 20]].forEach(([fx, fy, fh]) => yr(fx, fy, 6.5, fh, 3.2));
    ctx.save(); ctx.translate(-14, 2); ctx.rotate(-0.7); yr(-3, -12, 6.5, 16, 3.2); ctx.restore();
    yr(-14, -6, 29, 24, 8);
    ctx.restore();
    Z.yazi('Bekle', x + 18, y + 2, { boy: 28 });
  }

  /* üst ortada: kimin sırası (oyuncunun renginde, onun tarafını gösteren okla) */
  function siraYazisi(t) {
    const ctx = O.ctx;
    if (S.tamam()) { Z.yazi('Birlikte bitirdiniz!', W / 2, 98, { boy: 40 }); return; }
    const i = S.gecis > 0 ? S.parca.length % 2 : S.sira, w = 330, x = W / 2 - w / 2, y = 74;
    ctx.save(); if (S.gecis > 0) ctx.globalAlpha = 0.5;
    Z.kart(x, y, w, 50, { zemin: PT.mix(renk(i), '#ffffff', 0.45), r: 25 });
    Z.yazi(`Sıra ${ek(ad(i))}`, W / 2, y + 26, { boy: 34 });
    const ox = i ? x + w + 34 : x - 34, yon = i ? 1 : -1, oy = y + 25, k = 3 * Math.sin(t * 2 * Z.hiz());
    ctx.fillStyle = renk(i); ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = Z.cw();
    ctx.beginPath(); ctx.moveTo(ox + yon * (22 + k), oy); ctx.lineTo(ox - yon * (6 - k), oy - 18); ctx.lineTo(ox - yon * (6 - k), oy + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function blok(x, y, w, h, c) {
    const ctx = O.ctx;
    ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 6) : ctx.rect(x, y, w, h); ctx.fill();
    ctx.lineWidth = Z.cw(); ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 6, y + 4, w - 12, Math.max(2, h * 0.18));
  }

  function kule() {
    const ctx = O.ctx, n = S.n, bh = Math.min(38, (ORTA.yer - ORTA.ust - 20) / n), bw = 160, cx = W / 2;
    ctx.fillStyle = Z.R.kahve; ctx.fillRect(ORTA.x0 + 20, ORTA.yer, ORTA.x1 - ORTA.x0 - 40, 10);
    ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = 2; ctx.strokeRect(ORTA.x0 + 20, ORTA.yer, ORTA.x1 - ORTA.x0 - 40, 10);
    for (let i = 0; i < n; i++) {                  // boş yerler: kesikli (kaç blok kaldığı görünür)
      const y = ORTA.yer - (i + 1) * bh;
      if (i >= S.parca.length) { ctx.setLineDash([6, 6]); ctx.strokeStyle = Z.R.soluk; ctx.lineWidth = 2; ctx.strokeRect(cx - bw / 2 + 2, y + 2, bw - 4, bh - 4); ctx.setLineDash([]); }
    }
    S.parca.forEach((pc, i) => {
      const hedef = ORTA.yer - (i + 1) * bh, k = kolay(pc.t * 1.4 * Z.hiz());
      const y = ORTA.ust - 40 + (hedef - ORTA.ust + 40) * k;
      blok(cx - bw / 2, y, bw, bh - 2, renk(pc.p));
    });
  }

  function cicek(x, yer, h, c, k) {
    const ctx = O.ctx, boy = h * kolay(k), tepe = yer - boy;
    ctx.strokeStyle = Z.kontrast() ? '#1d6b28' : '#6aa35a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, yer); ctx.quadraticCurveTo(x + 6, yer - boy / 2, x, tepe); ctx.stroke();
    if (k > 0.4) { ctx.fillStyle = Z.R.yesil; ctx.beginPath(); ctx.ellipse(x + 10, yer - boy * 0.4, 11, 5, -0.5, 0, 7); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = Z.R.cizgi; ctx.stroke(); }
    const r = 20 * kolay((k - 0.3) / 0.7);
    if (r <= 1) return;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.8, tepe + Math.sin(a) * r * 0.8, r * 0.55, r * 0.38, a, 0, 7); ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    }
    ctx.fillStyle = Z.R.sari; ctx.beginPath(); ctx.arc(x, tepe, r * 0.42, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  }

  function bahce() {
    const ctx = O.ctx, n = S.n, iki = n > 10, satir = iki ? 2 : 1, sutun = Math.ceil(n / satir);
    const genis = ORTA.x1 - ORTA.x0 - 20, ara = genis / sutun;
    ctx.fillStyle = PT.mix(Z.R.kahve, '#ffffff', 0.35); ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ORTA.x0 + 4, iki ? 400 : 470, genis + 12, iki ? 168 : 98, 18) : ctx.rect(ORTA.x0 + 4, 400, genis + 12, 168); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    for (let i = 0; i < n; i++) {
      const r = iki ? (i < sutun ? 0 : 1) : 0, c = iki ? i % sutun : i;
      const x = ORTA.x0 + 10 + ara * (c + 0.5) + (r ? ara * 0.25 : 0), yer = iki ? (r ? 540 : 450) : 520;
      if (x > ORTA.x1) continue;
      ctx.fillStyle = PT.mix(Z.R.kahve, '#000000', 0.1); ctx.beginPath(); ctx.ellipse(x, yer, 18, 7, 0, 0, 7); ctx.fill();
      const pc = S.parca[i];
      if (!pc) { ctx.setLineDash([4, 5]); ctx.strokeStyle = Z.R.soluk; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, yer - 2, 24, 11, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); continue; }
      cicek(x, yer, iki ? 110 : 150, renk(pc.p), pc.t * 1.1 * Z.hiz());
    }
  }

  function resim(K, t) {
    const ctx = O.ctx, g = S.izgara, cw = g.pw / g.cols, ch = g.ph / g.rows;
    if (!RESIM) {
      RESIM = O.onbellek(g.pw, g.ph, (K2) => {
        const c = O.ctx;
        c.fillStyle = '#e9f2f7'; c.fillRect(0, 0, g.pw, g.ph);
        c.fillStyle = '#cfe3b8'; c.fillRect(0, g.ph * 0.78, g.pw, g.ph * 0.22);
        c.fillStyle = '#f6d77c'; c.beginPath(); c.arc(g.pw - 60, 58, 30, 0, 7); c.fill();
        K2.t = 0.35; const s = 1.32;
        K2.at(g.pw / 2 - 130 * s, g.ph - 272 * s - 4, s, () => PT.chars.patara.draw(K2, { state: 'happy', led: 'heart' }));
      });
    }
    ctx.lineWidth = Z.cw(); ctx.strokeStyle = Z.R.cizgi;
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const h = r * g.cols + c, x = g.x + c * cw, y = g.y + r * ch, v = S.acik.get(h);
      const k = v ? Math.min(1, Math.max(0, v.t * 1.3 * Z.hiz())) : 0, sx = Math.abs(Math.cos(k * Math.PI));
      ctx.save(); ctx.translate(x + cw / 2, y + ch / 2); ctx.scale(Math.max(0.02, sx), 1);
      if (k < 0.5) {
        ctx.fillStyle = Z.R.kart; ctx.fillRect(-cw / 2 + 3, -ch / 2 + 3, cw - 6, ch - 6);
        ctx.strokeStyle = Z.R.soluk; ctx.lineWidth = 2; ctx.strokeRect(-cw / 2 + 3, -ch / 2 + 3, cw - 6, ch - 6);
        Z.yazi('?', 0, 2, { boy: Math.min(cw, ch) * 0.45, renk: 'rgba(59,53,47,.25)', duz: true });
      } else {
        ctx.drawImage(RESIM.img, c * cw * 2, r * ch * 2, cw * 2, ch * 2, -cw / 2, -ch / 2, cw, ch);
        if (!S.tamam()) { ctx.strokeStyle = renk(v.p); ctx.lineWidth = 4; ctx.strokeRect(-cw / 2 + 2, -ch / 2 + 2, cw - 4, ch - 4); }
      }
      ctx.restore();
    }
    ctx.lineWidth = Z.cw(); ctx.strokeStyle = Z.R.cizgi; ctx.strokeRect(g.x, g.y, g.pw, g.ph);
  }

  function ciz(K, t, s) {
    if (!s) {   // menünün arkası: iki oyuncu yan yana
      for (const i of [0, 1]) K.at(i ? W - 300 : 300, 300, 1, () => { K.shape(PT.el(0, 0, 70, 64), { fill: renk(i), w: Z.cw(), trace: false, hatch: false }); K.face(0, -4, { s: 3, gap: 7, er: 3.8, skin: renk(i), state: 'happy', blush: false }); });
      return;
    }
    if (S.sv.tip === 'kule') kule(); else if (S.sv.tip === 'bahce') bahce(); else resim(K, t);
    oyuncuKarti(K, 0, t); oyuncuKarti(K, 1, t);
    siraYazisi(t);
  }

  Z.oyun({
    ad: 'sira-bende', baslik: 'Sıra Bende', ust: 'Herkes için Patara · iki oyuncu',
    aciklama: `İki kişi sırayla oynar: <b>${ad(0)}</b> sol kola (↑ ↓ ← →), <b>${ad(1)}</b> sağ kola (SPACE, ENTER, tıklar) dokunur. Sırası gelmeyen bekler.`,
    seviyeler: SEVIYELER,
    tuslar: () => [...SOL, ...SAG],
    kur, guncelle, ciz,
    bitis: (S) => `<p>${S.tur} turun ${S.bagimsiz} turunda ikiniz de sıranızı bekledi.</p>`,
  });
})();
