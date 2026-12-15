/* Sakin Ol · nefes molası. Bir pede basılı tut: nefes al (daire büyür); bırak: nefes ver (daire küçülür).
   1 Rehberli: kesikli halka yavaş bir ritmi kendisi gösterir (4 sn al, 5 sn ver), öğrenci basıp bırakarak izler.
   2 Serbest: ritmi öğrenci belirler; en az 2,5 sn basılı tutup bırakınca bir nefes sayılır.
   3 Sessiz köşe: jeton yok, son yok; yalnızca sakin bir deniz. Öğretmen ESC ile çıkar.
   Hiçbir şey hızlı değil, yanıp sönmüyor; sesler kısık ve uzun. */
(function () {
  const O = OYUN, Z = OZEL, W = O.W, H = O.H;
  const PEDLER = ['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick'];
  const AL = 4, VER = 5, HAZIR = 2.6;          // rehberli ritim (saniye)
  const MERKEZ = { x: W / 2, y: 336 }, R0 = 74, R1 = 214;
  const SEVIYELER = [
    { ad: 'Rehberli', tip: 'rehber', not: 'Halka yavaşça büyür ve küçülür. Halka büyürken bir pede basılı tut, küçülürken bırak. Her nefes bir yıldız.', yonerge: 'Halkayı izle. Büyürken basılı tut, küçülürken bırak.' },
    { ad: 'Serbest', tip: 'serbest', not: 'Ritmi sen belirle: basılı tut ve nefes al, bırak ve nefes ver. Uzun bir nefes bir yıldız.', yonerge: 'Bir pede basılı tut ve nefes al.' },
    { ad: 'Sessiz köşe', tip: 'sessiz', serbest: true, not: 'Jeton yok, süre yok. Kaplumbağa denizde yüzer; basılı tutunca yükselir. Öğretmen ESC ile çıkar.', yonerge: 'Sessiz köşe. Kaplumbağayı izle.' },
  ];
  let S = null;
  const tutuyor = () => PEDLER.some((a) => O.basili(a)) || O.basili('dokun');   // iPad: ekrana parmakla basılı tutmak da olur
  const yumusat = (p) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, p)));

  function kur(sv, s) {
    S = s;
    Object.assign(S, { b: 0, faz: 'hazir', fazT: 0, tutT: 0, alTut: 0, serbestT: 0, ipucu: false, bosT: 0, kabarcik: [], balik: [], sonTut: false, mesaj: '', mesajT: 0, turX: 0 });
    for (let i = 0; i < 14; i++) S.kabarcik.push(yeniKabarcik(true));
    for (let i = 0; i < 2; i++) S.balik.push({ x: -120 - i * 420, y: 150 + i * 230, v: 16 + i * 6, yon: 1, c: i ? Z.R.turuncu : Z.R.sari });
  }
  function yeniKabarcik(ilk) {
    return { x: 40 + Math.random() * (W - 80), y: ilk ? Math.random() * H : H + 20, r: 3 + Math.random() * 7, v: 12 + Math.random() * 16, f: Math.random() * 6 };
  }
  const soyleSakin = (m) => Z.soyle(m, { hiz: 0.8 });

  function guncelle(dt, t) {
    const h = Z.hiz(), tut = tutuyor(), sv = S.sv;
    // kabarcıklar ve balıklar: hep yavaş
    for (const k of S.kabarcik) { k.y -= k.v * dt * h * (tut && sv.tip !== 'rehber' ? 1.6 : 1); if (k.y < -20) Object.assign(k, yeniKabarcik(false)); }
    for (const f of S.balik) { f.x += f.v * dt * h * f.yon; if (f.x > W + 140) { f.yon = -1; f.y = 120 + Math.random() * 360; } if (f.x < -140) { f.yon = 1; f.y = 120 + Math.random() * 360; } }
    if (S.mesajT > 0) S.mesajT -= dt;
    // nefes değeri: basılı tutunca 4 sn'de dolar, bırakınca 5 sn'de boşalır
    S.b = tut ? Math.min(1, S.b + dt / AL) : Math.max(0, S.b - dt / VER);
    if (tut && !S.sonTut && sv.tip !== 'rehber') O.ton(196, 3.6, 'sine', 0.03, 0, 1.5);
    if (!tut && S.sonTut && sv.tip !== 'rehber') O.ton(294, 4.4, 'sine', 0.025, 0, 0.67);

    if (sv.tip === 'rehber') {
      S.fazT += dt;
      if (S.faz === 'al' && tut) S.alTut += dt;
      if (S.faz === 'hazir' && S.fazT >= HAZIR) { S.faz = 'al'; S.fazT = 0; S.alTut = 0; O.ton(196, 3.8, 'sine', 0.03, 0, 1.5); soyleSakin('Nefes al.'); }
      else if (S.faz === 'al' && S.fazT >= AL) {
        S.faz = 'ver'; S.fazT = 0; O.ton(294, 4.6, 'sine', 0.025, 0, 0.67); soyleSakin('Nefes ver.');
        S.ipucu = S.alTut < 0.5;                     // bu nefeste hiç basılmadıysa ped simgesi parlasın
      } else if (S.faz === 'ver' && S.fazT >= VER) {
        S.turBitti({ bagimsiz: S.alTut / AL >= 0.6 });
        S.faz = S.tamam() ? 'dinlen' : 'al'; S.fazT = 0; S.alTut = 0;
        if (S.faz === 'al') { O.ton(196, 3.8, 'sine', 0.03, 0, 1.5); setTimeout(() => S && S.faz === 'al' && soyleSakin('Nefes al.'), 700); }
      }
    } else if (sv.tip === 'serbest') {
      if (tut) { S.tutT += dt; S.bosT = 0; S.ipucu = false; } else S.bosT += dt;
      if (!tut && S.sonTut) {                         // bırakıldı
        if (S.tutT >= 2.5 && !S.tamam()) { S.turBitti({ bagimsiz: !S.ipucuOldu }); S.ipucuOldu = false; S.mesaj = 'Güzel bir nefes'; S.mesajT = 2.2; }
        else if (S.tutT > 0.3 && !S.tamam()) { S.mesaj = 'Biraz daha uzun tut'; S.mesajT = 2.2; }
        S.tutT = 0;
      }
      if (Z.ayar.ipucu > 0 && !S.ipucu && !tut && S.bosT > Z.ayar.ipucu && !S.tamam()) { S.ipucu = true; S.ipucuOldu = true; soyleSakin('Bir pede basılı tut ve nefes al.'); }
    } else {
      // sessiz köşe: kaplumbağa yavaşça sağa sola yüzer; basılı tutunca yükselir, kısık bir nota
      S.turX += dt * 0.12 * h;
      if (tut && !S.sonTut) Z.ses.dokun(Math.floor(Math.random() * 5));
    }
    S.sonTut = tut;
  }

  /* ── çizim ── */
  function deniz(K, t) {
    const ctx = O.ctx, k = Z.kontrast();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, k ? '#dbeeff' : '#d6e8ea'); g.addColorStop(1, k ? '#8fc0ec' : '#a9cbd3');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // ışık hüzmeleri (çok soluk, yavaş)
    if (!k) { ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 4; i++) { const x = 120 + i * 240 + Math.sin(t * 0.15 + i) * 20; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x + 170, H); ctx.lineTo(x + 60, H); ctx.fill(); } }
    // kum
    ctx.fillStyle = k ? '#f2d77a' : '#ead8b0'; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 548 + Math.sin(x * 0.012) * 10);
    ctx.lineTo(W, H); ctx.fill();
    ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = Z.cw() * 0.7; ctx.beginPath();
    for (let x = 0; x <= W; x += 20) x ? ctx.lineTo(x, 548 + Math.sin(x * 0.012) * 10) : ctx.moveTo(x, 548);
    ctx.stroke();
    // yosunlar: çok yavaş salınır
    const h = Z.hiz();
    for (const [x, boy, c] of [[70, 170, Z.R.yesil], [118, 120, '#7fae80'], [W - 90, 190, Z.R.yesil], [W - 140, 110, '#7fae80'], [250, 80, '#7fae80'], [W - 280, 90, Z.R.yesil]]) {
      ctx.strokeStyle = c; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, 560);
      for (let i = 1; i <= 8; i++) { const yy = 560 - (boy * i) / 8, sw = Math.sin(t * 0.5 * h + i * 0.6 + x) * i * 2.2; ctx.lineTo(x + sw, yy); }
      ctx.stroke();
    }
    // balıklar
    for (const f of S.balik) balik(K, f.x, f.y, f.yon, f.c, t);
    // kabarcıklar
    ctx.lineWidth = 1.6; ctx.strokeStyle = k ? 'rgba(0,0,0,.45)' : 'rgba(59,53,47,.3)';
    for (const b of S.kabarcik) { const x = b.x + Math.sin(t * 0.8 + b.f) * 6; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  function balik(K, x, y, yon, c, t) {
    const ctx = O.ctx;
    ctx.save(); ctx.translate(x, y); ctx.scale(yon, 1);
    const k = Math.sin(t * 2 * Z.hiz()) * 0.18;
    ctx.save(); ctx.translate(-26, 0); ctx.rotate(k); K.shape('M0 0 L -22 -14 L -22 14 Z', { fill: c, w: Z.cw() * 0.8, trace: false, hatch: false }); ctx.restore();
    K.shape(PT.el(0, 0, 30, 17), { fill: c, w: Z.cw() * 0.8, trace: false, hatch: false });
    K.dot(14, -4, 3, Z.R.cizgi);
    ctx.restore();
  }
  /* deniz kaplumbağası: merkez (x, y), yüzgeçler yavaşça kürek çeker */
  function kaplumbaga(K, x, y, s, t, yon = 1) {
    const ctx = O.ctx, h = Z.hiz(), kur = Math.sin(t * 1.1 * h), w = Z.cw();
    ctx.save(); ctx.translate(x, y); ctx.scale(s * yon, s);
    const yuzgec = (px, py, a, uzun) => { ctx.save(); ctx.translate(px, py); ctx.rotate(a); K.shape(`M0 0 C ${uzun * 0.4} -12 ${uzun} -10 ${uzun} 0 C ${uzun * 0.7} 8 ${uzun * 0.3} 10 0 6 Z`, { fill: '#9cc48a', w, trace: false, hatch: false }); ctx.restore(); };
    yuzgec(30, -26, -0.6 + kur * 0.35, 58); yuzgec(30, 26, 0.6 - kur * 0.35, 58);
    yuzgec(-34, -22, -2.4 - kur * 0.2, 30); yuzgec(-34, 22, 2.4 + kur * 0.2, 30);
    K.shape(PT.el(66, 0, 24, 20), { fill: '#9cc48a', w, trace: false, hatch: false });
    K.face(70, -2, { s: 1.5, gap: 7, er: 3.6, skin: '#9cc48a', state: 'happy', brows: false, blush: false });
    K.shape(PT.el(0, 0, 56, 42), { fill: Z.kontrast() ? '#8b5a1f' : '#b58b5c', w: w + 0.4, trace: false, hatch: false });
    ctx.strokeStyle = 'rgba(59,53,47,.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-18, -38); ctx.lineTo(-10, 0); ctx.lineTo(-18, 38); ctx.moveTo(18, -38); ctx.lineTo(10, 0); ctx.lineTo(18, 38); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(-54, 0); ctx.lineTo(-30, 0); ctx.moveTo(54, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.restore();
  }

  function ciz(K, t, s) {
    const ctx = O.ctx;
    if (!s) { S = S || { kabarcik: [], balik: [] }; deniz(K, t); kaplumbaga(K, W / 2, 330, 1.3, t); return; }
    deniz(K, t);
    const sv = S.sv, tut = tutuyor();
    if (sv.tip === 'sessiz') {
      const x = W / 2 + Math.sin(S.turX) * 260, yon = Math.cos(S.turX) >= 0 ? 1 : -1;
      kaplumbaga(K, x, 430 - S.b * 240 + Math.sin(t * 0.7) * 6, 1.05, t, yon);
      Z.yazi('Sessiz köşe', W / 2, 70, { boy: 40, renk: 'rgba(59,53,47,.55)' });
      Z.yazi('Öğretmen: çıkmak için ESC', W - 20, H - 18, { boy: 18, hiza: 'right', renk: 'rgba(59,53,47,.45)' });
      return;
    }
    // nefes dairesi: yumuşak dolgu; rehberli seviyede hedef halka kesikli
    const r = R0 + (R1 - R0) * yumusat(S.b);
    ctx.fillStyle = Z.kontrast() ? 'rgba(255,255,255,.75)' : 'rgba(255,253,248,.55)';
    ctx.beginPath(); ctx.arc(MERKEZ.x, MERKEZ.y, r, 0, 7); ctx.fill();
    ctx.lineWidth = Z.cw(); ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    let yazi = tut ? 'Nefes al' : S.b > 0.02 ? 'Nefes ver' : '';
    if (sv.tip === 'rehber') {
      const p = S.faz === 'al' ? yumusat(S.fazT / AL) : S.faz === 'ver' ? 1 - yumusat(S.fazT / VER) : 0;
      const rg = R0 + (R1 - R0) * p;
      ctx.save(); ctx.setLineDash([12, 12]); ctx.lineWidth = Z.cw() + 2; ctx.strokeStyle = Z.kontrast() ? '#0044aa' : '#5f87a8';
      ctx.beginPath(); ctx.arc(MERKEZ.x, MERKEZ.y, rg, 0, 7); ctx.stroke(); ctx.restore();
      yazi = S.faz === 'al' ? 'Nefes al' : S.faz === 'ver' ? 'Nefes ver' : S.faz === 'hazir' ? 'Hazır ol' : 'Aferin';
    }
    kaplumbaga(K, MERKEZ.x, MERKEZ.y + Math.sin(t * 0.8) * 4, 0.7 + 0.35 * yumusat(S.b), t);
    if (yazi) Z.yazi(yazi, W / 2, 100, { boy: 52 });
    if (sv.tip === 'serbest' && S.mesajT > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, S.mesajT); Z.yazi(S.mesaj, W / 2, 148, { boy: 30, renk: 'rgba(59,53,47,.75)' }); ctx.restore(); }
    // hangi ped: sol altta büyük SPACE simgesi ("ya da herhangi bir ped")
    if (S.ipucu && !tut) Z.hale(52, 500, 116, 70, t, 14);
    Z.ped('space', 110, 530, { s: 1, bas: tut });
    Z.yazi('basılı tut', 110, 580, { boy: 22 });
  }

  Z.oyun({
    ad: 'sakin-ol', baslik: 'Sakin Ol',
    aciklama: 'Bir pede basılı tut: nefes al, daire büyür. Bırak: nefes ver, daire küçülür. Yavaş, sakin, acele yok.',
    seviyeler: SEVIYELER,
    tuslar: () => PEDLER,
    kur, guncelle, ciz,
    bitis: (S) => (S.sv.tip === 'rehber' ? `<p>${S.tur} nefes aldı; ${S.bagimsiz} nefeste halkayı kendi başına izledi.</p>` : `<p>${S.tur} uzun nefes aldı.</p>`),
  });
})();
