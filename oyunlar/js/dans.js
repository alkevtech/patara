/* Sallanma Dansı: nektar damlaları dört şeritte düşer; ← ↓ ↑ → ile tam çizgide bas.
   Solda dansçı arı müziğe uyup gerçek sallanma dansını yapar: düz koşunun yönü çiçeklerin güneşe göre yönü,
   koşunun süresi uzaklığıdır. Şarkı bitince dansın ne anlattığı açıklanır. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H, ctx = O.ctx;
  const SERIT = [{ a: 'left', ok: '←', ad: 'LEFT', x: 548, renk: '#e58aa6' }, { a: 'down', ok: '↓', ad: 'DOWN', x: 650, renk: '#7fb35a' }, { a: 'up', ok: '↑', ad: 'UP', x: 752, renk: '#f4c430' }, { a: 'right', ok: '→', ad: 'RIGHT', x: 854, renk: '#7ab8ff' }];
  const VURUS_Y = 486, UST_Y = 96, YOL = 1.8, HIZ = (VURUS_Y - UST_Y) / YOL;
  const SEVIYE = [
    { ad: 'Tomurcuk', bpm: 80, aciklama: 'iki vuruşta bir nota, yavaş' },
    { ad: 'Çiçek', bpm: 96, aciklama: 'her vuruşta nota' },
    { ad: 'Kovan', bpm: 112, aciklama: 'hızlı, arada çift nota' },
  ];
  const ARENA = { x: 40, y: 86, w: 420, h: 470, cx: 250, cy: 330 };
  let sev = 0, d;

  function sarki(L) {
    const bps = L.bpm / 60, notalar = [], olcu = 4, giris = 4; // 4 vuruş sayım
    let ser = 1;
    const adim = () => { ser = Math.max(0, Math.min(3, ser + [-1, 1, -2, 2, 0][Math.floor(Math.random() * 5)])); if (Math.random() < 0.2) ser = Math.floor(Math.random() * 4); return ser; };
    const toplam = sev === 0 ? 48 : sev === 1 ? 56 : 64;
    for (let b = 0; b < toplam; b++) {
      const bar = Math.floor(b / olcu), son = b >= toplam - 2;
      if (sev === 0 && b % 2) continue;
      if (sev === 1 && b % olcu === 3 && bar % 2 === 1) continue;
      if (son && b === toplam - 1) continue;
      notalar.push({ v: b, ser: adim() });
      if (sev === 2 && b % 2 === 1 && Math.random() < 0.45 && !son) notalar.push({ v: b + 0.5, ser: adim() });
      if (sev === 2 && b % 8 === 6 && Math.random() < 0.5) { const s2 = (ser + 2) % 4; notalar.push({ v: b, ser: s2, cift: true }); }
    }
    return { bps, giris, toplam, notalar: notalar.map((n, i) => ({ ...n, t: (n.v + giris) / bps, ses: n.ser * 2 + (Math.floor(n.v / 8) % 2), vur: null, kac: false })) };
  }

  function kur() {
    const L = SEVIYE[sev], S = sarki(L);
    const acilar = [-70, -45, -20, 25, 50, 75];
    d = { L, S, t0: performance.now(), t: -0.2, son: -1, puan: 0, seri: 0, enSeri: 0, harika: 0, iyi: 0, kacan: 0, yazilar: [], parca: [], flas: [0, 0, 0, 0], aci: acilar[Math.floor(Math.random() * acilar.length)], bitti: false, parilti: 0 };
  }
  const zaman = (ms) => (ms - d.t0) / 1000;

  function guncelle() {
    if (d.bitti) return;
    d.t = zaman(performance.now());
    const S = d.S, vurus = Math.floor(d.t * S.bps);
    if (vurus > d.son) { d.son = vurus; if (vurus < S.giris) O.ses.zil(); if (vurus >= 0 && vurus < S.toplam + S.giris) (vurus % 4 === 0 ? O.ses.vurus : O.ses.zil)(); }
    // basışları değerlendir: basılan anın zamanı kullanılır, kare hızı değil
    for (const x of O.basilar()) {
      const si = SERIT.findIndex((s) => s.a === x.a); if (si < 0) continue;
      const tb = zaman(x.t); d.flas[si] = 0.18;
      let en = null, ef = 0.22;
      for (const n of S.notalar) { if (n.ser !== si || n.vur || n.kac) continue; const f = Math.abs(n.t - tb); if (f < ef) { ef = f; en = n; } }
      if (!en) { O.ses.tik(); continue; }
      const sonuc = ef < 0.08 ? 'harika' : ef < 0.16 ? 'iyi' : 'erken';
      if (sonuc === 'erken') { yaz(tb < en.t ? 'erken' : 'geç', si, '#8a7f72'); continue; }
      en.vur = sonuc; d.seri++; d.enSeri = Math.max(d.enSeri, d.seri);
      d[sonuc]++; d.puan += Math.round((sonuc === 'harika' ? 100 : 60) * (1 + Math.min(d.seri, 30) / 15));
      O.ses.nota(en.ses, 0.32); yaz(sonuc === 'harika' ? 'Harika!' : 'İyi', si, sonuc === 'harika' ? C.DEEP : C.INK);
      if (sonuc === 'harika') { d.parilti = 0.5; for (let i = 0; i < 8; i++) d.parca.push({ x: SERIT[si].x, y: VURUS_Y, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 220, t: 0, renk: SERIT[si].renk }); }
    }
    for (const n of S.notalar) if (!n.vur && !n.kac && d.t - n.t > 0.18) { n.kac = true; d.kacan++; d.seri = 0; yaz('kaçtı', n.ser, C.SEAL); }
    d.flas = d.flas.map((f) => Math.max(0, f - 1 / 60));
    d.parilti = Math.max(0, d.parilti - 1 / 60);
    d.yazilar.forEach((y) => (y.t += 1 / 60)); d.yazilar = d.yazilar.filter((y) => y.t < 0.7);
    d.parca.forEach((p) => { p.t += 1 / 60; p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 6; }); d.parca = d.parca.filter((p) => p.t < 0.7);
    const sonT = S.notalar[S.notalar.length - 1].t + 1.6;
    if (d.t > sonT) { d.bitti = true; bitir(); }
  }
  const yaz = (s, si, renk) => d.yazilar.push({ s, x: SERIT[si].x, t: 0, renk });

  function bitir() {
    const N = d.S.notalar.length, isabet = (d.harika + 0.6 * d.iyi) / N, yildiz = isabet >= 0.9 ? 3 : isabet >= 0.7 ? 2 : isabet >= 0.4 ? 1 : 0;
    const taraf = d.aci < 0 ? 'soluna' : 'sağına', uzak = Math.round((60 / d.L.bpm) * 1000 / 50) * 50;
    O.bitir(`<small>${d.L.ad} · şarkı bitti</small><h2>${d.puan} puan</h2>
      <div class="yildiz">${'★'.repeat(yildiz)}${'☆'.repeat(3 - yildiz)}</div>
      <p><b>${d.harika}</b> harika, <b>${d.iyi}</b> iyi, <b>${d.kacan}</b> kaçan · en uzun seri <b>${d.enSeri}</b></p>
      <div class="bilgi"><b>Dans ne anlattı?</b> Dansçı arının düz koşusu yukarıdan <b>${Math.abs(d.aci)}° ${taraf}</b> eğikti: çiçekler <b>güneşin ${Math.abs(d.aci)}° ${taraf}</b>. Her düz koşu yaklaşık ${(60 / d.L.bpm).toFixed(2).replace('.', ',')} saniye sürdü: çiçekler kovandan yaklaşık <b>${uzak} metre</b> uzakta. Gerçek bal arıları da karanlık kovanın içinde, petek üstünde böyle dans ederek arkadaşlarına yolu tarif eder.</div>`);
  }

  /* dansçının yeri: düz koşu (1 vuruş, sallanarak) + yarım daire dönüş (1 vuruş), dönüş bir sağdan bir soldan */
  function dansci(beat) {
    const a = (d.aci * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a), L = 150;
    const cyc = ((beat % 2) + 2) % 2, taraf = Math.floor(beat / 2) % 2 ? 1 : -1, cx = ARENA.cx, cy = ARENA.cy;
    if (cyc < 1) {
      const s = Math.sin(cyc * Math.PI * 14) * 7;
      return { x: cx - dx * L / 2 + dx * L * cyc + px * s, y: cy - dy * L / 2 + dy * L * cyc + py * s, yon: Math.atan2(dy, dx), salla: true };
    }
    const u = cyc - 1, r = L / 2, th = taraf * Math.PI * u, vx = dx * r, vy = dy * r;
    const x = cx + vx * Math.cos(th) - vy * Math.sin(th), y = cy + vx * Math.sin(th) + vy * Math.cos(th);
    const tx = -(vx * Math.sin(th) + vy * Math.cos(th)) * taraf, ty = (vx * Math.cos(th) - vy * Math.sin(th)) * taraf;
    return { x, y, yon: Math.atan2(ty, tx), salla: false };
  }

  function ciz(K, t, durum) {
    if (!d) kur();
    O.kagit('#fbf6e6');
    // petek sahnesi
    ctx.save();
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 16) : ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.fillStyle = '#f3d98a'; ctx.fill(); ctx.clip();
    for (let r = 0; r < 16; r++) for (let c = 0; c < 12; c++) O.petek(ARENA.x + c * 38 + (r % 2) * 19, ARENA.y + r * 33, 21, (c * 7 + r * 3) % 5 === 0, { cizgi: 'rgba(120,80,20,.35)', kalin: 1.4, renk: '#eab53a', bos: 'rgba(255,240,190,.5)' });
    ctx.restore();
    ctx.strokeStyle = C.INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 16) : ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.stroke();
    O.etiket('↑ yukarı = güneşin yönü', ARENA.cx, ARENA.y + 22, { zemin: '#fff2c4', boy: 12 });
    const beat = durum === 'oyna' ? Math.max(0, d.t * d.S.bps - d.S.giris) : t * 1.2;
    const p = dansci(beat);
    // yönü gösteren silik çizgi
    const a = (d.aci * Math.PI) / 180;
    ctx.save(); ctx.setLineDash([4, 8]); ctx.strokeStyle = 'rgba(23,20,17,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ARENA.cx - Math.sin(a) * 100, ARENA.cy + Math.cos(a) * 100); ctx.lineTo(ARENA.cx + Math.sin(a) * 120, ARENA.cy - Math.cos(a) * 120); ctx.stroke(); ctx.restore();
    // izleyen arılar dansçıya döner
    [[-120, 150], [130, 140], [-140, -110], [120, -150]].forEach(([ox, oy], i) => {
      const x = ARENA.cx + ox, y = ARENA.cy + oy, yon = Math.atan2(p.y - y, p.x - x);
      K.rot(x, y, yon, () => O.ari(x, y, { s: 0.62, kanat: 0.4 + Math.sin(t * 3 + i) * 0.2, ph: i }));
    });
    if (d.parilti > 0) { ctx.save(); ctx.globalAlpha = d.parilti; K.oval(p.x, p.y, 54, 40, '#fff2a8'); ctx.restore(); }
    K.rot(p.x, p.y, p.yon, () => O.ari(p.x, p.y, { s: 0.9, kanat: p.salla ? t * 40 : 0.5, durum: d.seri >= 8 ? 'happy' : 'idle' }));
    // şeritler
    SERIT.forEach((s, i) => {
      ctx.fillStyle = i % 2 ? 'rgba(23,20,17,.035)' : 'rgba(23,20,17,.06)'; ctx.fillRect(s.x - 46, UST_Y - 30, 92, VURUS_Y - UST_Y + 74);
      ctx.save(); if (d.flas[i] > 0) { ctx.globalAlpha = d.flas[i] * 4; K.oval(s.x, VURUS_Y, 48, 42, s.renk); } ctx.restore();
      O.petek(s.x, VURUS_Y, 36, false, { bos: 'rgba(255,250,240,.9)', kalin: 3 });
      O.yaz(s.ok, s.x, VURUS_Y + 2, { mono: true, boy: 26, hiza: 'center', taban: 'middle' });
      O.etiket(s.ad, s.x, VURUS_Y + 58, { boy: 12, zemin: s.renk });
    });
    // notalar: nektar damlaları
    if (durum !== 'menu') for (const n of d.S.notalar) {
      if (n.vur) continue;
      const y = VURUS_Y - (n.t - d.t) * HIZ; if (y < UST_Y - 40 || y > VURUS_Y + 60) continue;
      const s = SERIT[n.ser];
      ctx.save(); if (n.kac) ctx.globalAlpha = 0.3;
      K.at(s.x, y, 1.15, () => K.shape('M0 -26 C -14 -6 -18 6 -14 14 C -8 26 8 26 14 14 C 18 6 14 -6 0 -26 Z', { lit: s.renk, w: 2.4, hatchK: 0.5 }));
      O.yaz(s.ok, s.x, y + 6, { mono: true, boy: 16, hiza: 'center', taban: 'middle' });
      ctx.restore();
    }
    d.parca.forEach((q) => K.dot(q.x, q.y, 4 * (1 - q.t / 0.7), q.renk));
    d.yazilar.forEach((y) => O.yaz(y.s, y.x, VURUS_Y - 60 - y.t * 40, { boy: 26, hiza: 'center', renk: y.renk, kontur: 5 }));
    // sayım
    if (durum === 'oyna' && d.t * d.S.bps < d.S.giris) { const k = d.S.giris - Math.floor(d.t * d.S.bps); O.yaz(String(k), 701, 300, { boy: 110, hiza: 'center', taban: 'middle', kontur: 8 }); }
    // gösterge
    O.yaz(`${d.puan}`, W - 24, 46, { boy: 34, hiza: 'right' });
    O.yaz(d.seri >= 4 ? `seri ×${d.seri}` : '', W - 24, 72, { boy: 20, hiza: 'right', renk: C.DEEP });
    const N = d.S.notalar.length, ilerleme = durum === 'menu' ? 0 : Math.max(0, Math.min(1, d.t / (d.S.notalar[N - 1].t + 1)));
    O.yaz(d.L.ad, ARENA.x, 56, { boy: 24 });
    for (let i = 0; i < 10; i++) O.petek(ARENA.x + 118 + i * 25, 48, 12, i < Math.round(ilerleme * 10), { kalin: 1.6 });
  }

  O.veri = () => d; // test için
  O.baslat({
    tuslar: ['left', 'down', 'up', 'right'],
    baslaTus: ['up', 'down'],
    tekrarYazi: '↑ UP: tekrar dans et · ENTER: oyun listesi',
    menuTus: (a) => { if (a === 'left' || a === 'right') { sev = (sev + (a === 'right' ? 1 : 2)) % 3; d = null; O.ses.tik(); return true; } return false; },
    menu: () => `<small>BIOBUZZ · 1 oyuncu · ritim</small><h2>Sallanma Dansı</h2>
      <p>Nektar damlaları şeritlerden iner. Damla altıgenin üstüne geldiği anda o şeridin pedine dokun. Müzik sen çaldıkça çıkar!</p>
      ${O.tusHTML([[['← LEFT', '↓ DOWN', '↑ UP', '→ RIGHT'], 'dört şerit']])}
      <p>Patara'nın sol kolundaki dört pede dört meyve bağla: davul setin hazır.</p>
      <div class="secenek">${SEVIYE.map((s, i) => `<span class="${i === sev ? 'on' : ''}">${s.ad} · ${s.bpm} vuruş</span>`).join('')}</div>
      <p>← → ile seviye seç: <b>${SEVIYE[sev].aciklama}</b>.</p>
      <div class="bilgi">Soldaki arıyı izle: gerçek bal arıları <b>sallanma dansıyla</b> çiçeklerin yönünü ve uzaklığını anlatır. Şarkının sonunda dansın ne dediğini göreceksin.</div>
      <p class="basla">Başlamak için ↑ UP ya da SPACE</p>`,
    kur, guncelle, ciz,
  });
})();
