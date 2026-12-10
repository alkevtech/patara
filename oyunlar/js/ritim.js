/* Ritim Kaplumbağası · notalar şeritlerden düşer, çizgiye geldiğinde doğru pede dokun: melodiyi sen çalarsın.
   Şeritler: ← ↓ ↑ → (pes sesten tize) ve SPACE (davul). Ekrandaki Patara'nın piyanosunda çalınan nota yanar;
   oyun sonunda şarkının notaları yazılır: aynı ezgiyi kartın dokunmatik piyanosunda da çalabilirsin.
   Şarkılar: telifsiz halk ezgileri ve klasikler + bir özgün Patara ezgisi. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H;
  const SERIT = ['left', 'down', 'up', 'right', 'space'];
  const SX = [330, 420, 510, 600, 730];                    // şerit ortaları
  const OK = { left: '←', down: '↓', up: '↑', right: '→', space: 'SPACE' };
  const RENK = { left: '#e58aa6', down: '#5b9bd5', up: '#6aa84f', right: '#e8a33d', space: '#9a7fd1' };
  const CIZGI = 506;                                       // vuruş çizgisi
  const MUKEMMEL = 0.09, IYI = 0.18;                       // saniye: çocuklar için geniş pencere
  const FREK = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const NOTA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SOLFEJ = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
  /* "C4:1" = nota:vuruş · "R:1" = sus · "D" = davul (SPACE) vuruşla birlikte, nota sürmez */
  const midi = (n) => 12 * (+n.slice(-1) + 1) + NOTA[n[0]];
  const SARKILAR = [
    { ad: 'Küçük Yıldız', kaynak: "Fransız halk ezgisi “Ah! vous dirai-je, maman” (18. yüzyıl)", bpm: 92, sure: 2.1, zor: 1,
      ezgi: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
    { ad: 'Neşeye Övgü', kaynak: 'Beethoven, 9. Senfoni (1824)', bpm: 104, sure: 1.9, zor: 1,
      ezgi: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2 D4 D4 E4 C4 D4 E4:0.5 F4:0.5 E4 C4 D4 E4:0.5 F4:0.5 E4 D4 C4 D4 G3:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2' },
    { ad: 'Frère Jacques', kaynak: 'Fransız halk şarkısı (18. yüzyıl)', bpm: 112, sure: 1.7, zor: 2,
      ezgi: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
    { ad: 'Patara Dansı', kaynak: 'Özgün ezgi: Patara için', bpm: 116, sure: 1.5, zor: 3, davul: true,
      ezgi: 'C4 E4 G4 E4 A4 G4 E4 C4 D4 F4 A4 F4 G4:2 R:2 E4 G4 C5 G4 A4 G4 E4 D4 C4 E4 D4 B3 C4:2 R:2 G4 G4 A4 G4 E4:0.5 F4:0.5 G4 E4 C4 D4 D4 E4 F4 E4:2 R:2 C5 B4 A4 G4 F4 E4 D4 B3 C4 E4 G4 E4 C4:2 R:2' },
  ];
  const seritSec = (m) => (m <= 62 ? 0 : m <= 65 ? 1 : m <= 69 ? 2 : 3);   // pes → ←, tiz → →
  function notalar(s) {
    const spb = 60 / s.bpm, liste = [];
    let b = 0;
    for (const tok of s.ezgi.split(/\s+/)) {
      const [n, d] = tok.split(':'), dur = +(d || 1);
      if (n !== 'R') { const m = midi(n); liste.push({ t: b * spb, m, ad: n.slice(0, -1), serit: seritSec(m), sure: dur * spb }); }
      b += dur;
    }
    if (s.davul) for (let k = 0; k < b; k += 2) liste.push({ t: k * spb, davul: true, serit: 4, sure: spb });   // her iki vuruşta bir davul
    liste.sort((a, c) => a.t - c.t);
    return { liste, vurus: b, spb };
  }

  let secili = 0, S = null;
  const yildizHTML = (n) => `<span class="yildiz">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
  function kur() {
    const s = SARKILAR[secili], n = notalar(s);
    const gecikme = 4 * n.spb + 0.6;              // dört vuruşluk sayım
    S = { s, ...n, bas: performance.now() / 1000 + gecikme, puan: 0, seri: 0, enSeri: 0, muk: 0, iyi: 0, kac: 0, yazi: [], tikSon: -99,
      son: null, sonNota: null, sonT: 0, ifade: null, ifadeT: 0, bitti: false };
    O.pedSeridi(s.davul ? SERIT : SERIT.slice(0, 4));
  }
  const zaman = () => performance.now() / 1000 - S.bas;

  function guncelle(dt) {
    if (S.bitti) return;
    const st = zaman();
    // metronom: sayım ve şarkı boyunca hafif tık
    const v = Math.floor(st / S.spb);
    if (v > S.tikSon && st > -4 * S.spb - 0.05) {
      S.tikSon = v;
      if (st < 0) O.ton(v % 4 === 0 ? 1320 : 990, 0.05, 'square', 0.03);
      else if (v < S.vurus) O.ton(v % 4 === 0 ? 180 : 140, 0.06, 'sine', v % 4 === 0 ? 0.08 : 0.04, 0, 0.6);
    }
    S.ifadeT -= dt; if (S.ifadeT <= 0) S.ifade = null;
    S.sonT -= dt;
    S.yazi = S.yazi.filter((y) => (y.t -= dt) > 0);
    // basışlar: basıldığı anın zamanıyla değerlendirilir (kare gecikmesinden bağımsız)
    for (const x of O.basilar()) {
      const serit = SERIT.indexOf(x.a);
      if (serit < 0) continue;
      const tb = x.t / 1000 - S.bas;
      let en = null;
      for (const n of S.liste) if (!n.bitti && n.serit === serit && Math.abs(n.t - tb) <= IYI && (!en || Math.abs(n.t - tb) < Math.abs(en.t - tb))) en = n;
      S.son = serit; S.sonT = 0.12;
      if (!en) continue;                         // boşa basış: ceza yok
      en.bitti = true;
      const fark = Math.abs(en.t - tb), muk = fark <= MUKEMMEL;
      if (muk) S.muk += 1; else S.iyi += 1;
      S.seri += 1; S.enSeri = Math.max(S.enSeri, S.seri);
      S.puan += (muk ? 100 : 50) * (1 + Math.min(4, Math.floor(S.seri / 8)));
      if (en.davul) O.ses.vurus(); else { O.ton(FREK(en.m), Math.max(0.16, en.sure * 0.9), 'triangle', 0.13); S.sonNota = en; }
      S.yazi.push({ x: SX[serit], yazi: muk ? 'Harika!' : 'İyi', renk: muk ? '#3d8a3a' : '#b8741a', t: 0.5 });
      if (S.seri > 0 && S.seri % 10 === 0) { S.ifade = 'happy'; S.ifadeT = 1; }
    }
    // kaçan notalar
    for (const n of S.liste) if (!n.bitti && st - n.t > IYI) {
      n.bitti = true; n.kacti = true; S.kac += 1; S.seri = 0;
      S.yazi.push({ x: SX[n.serit], yazi: 'Kaçtı', renk: '#c4432b', t: 0.5 }); S.ifade = 'surprised'; S.ifadeT = 0.4;
    }
    if (st > S.vurus * S.spb + 1.2) bitir();
  }

  function bitir() {
    S.bitti = true;
    const top = S.liste.length, oran = (S.muk + S.iyi * 0.6) / top;
    const y = oran >= 0.9 ? 3 : oran >= 0.7 ? 2 : oran >= 0.45 ? 1 : 0;
    const r = O.rekor(`ritim-${secili}`, S.puan);
    // ilk iki ölçünün notaları: kartın piyanosunda çalmak için
    const ilk = S.liste.filter((n) => !n.davul).slice(0, 14).map((n) => `${n.ad}${n.m >= 72 ? "'" : ''}`);
    const sonraki = y >= 2 && secili + 1 < SARKILAR.length;
    if (sonraki) secili += 1;
    O.G.tekrarYazi = sonraki ? `SPACE: sonraki şarkı (${SARKILAR[secili].ad}) · ENTER: oyun listesi` : 'SPACE: tekrar çal · ENTER: oyun listesi';
    if (y >= 2) O.ses.zafer();
    O.bitir(`<small>${S.s.ad} · bitti</small><h2>%${Math.round(oran * 100)} isabet</h2>${yildizHTML(y)}
      <p>Puan <b>${S.puan}</b>${r.yeni ? ' · <b>yeni rekor!</b>' : ` · rekor ${r.eski}`} · harika <b>${S.muk}</b> · iyi <b>${S.iyi}</b> · kaçan <b>${S.kac}</b> · en uzun seri <b>${S.enSeri}</b></p>
      <p class="bilgi">Kartın piyanosunda da çal: <b>${ilk.join(' ')}</b><br>(${ilk.map((n) => SOLFEJ[n[0]]).join(' ')}) · piyanonun tuşları soldan sağa C D E F G A B C.</p>
      <p style="font-size:13px;color:var(--ink-soft)">${S.s.kaynak}</p>`);
  }

  /* ── çizim ── */
  function ciz(K, t, durum) {
    const ctx = O.ctx;
    O.kagit('#fbf3e2');
    if (!S) kur();
    const st = durum === 'oyna' || durum === 'bitti' ? zaman() : -9, hiz = (CIZGI + 40) / S.s.sure;
    const davul = !!S.s.davul;
    // şeritler
    SERIT.forEach((a, i) => {
      if (i === 4 && !davul) return;
      const x = SX[i], w = i === 4 ? 110 : 74;
      ctx.fillStyle = PT.mix(RENK[a], '#fffaf0', 0.82); ctx.fillRect(x - w / 2, 0, w, H);
      ctx.strokeStyle = 'rgba(23,20,17,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.lineTo(x - w / 2, H); ctx.moveTo(x + w / 2, 0); ctx.lineTo(x + w / 2, H); ctx.stroke();
    });
    // vuruş çizgisi ve ped yuvaları
    K.line(`M280 ${CIZGI} L ${davul ? 800 : 650} ${CIZGI}`, { w: 3, trace: false });
    SERIT.forEach((a, i) => {
      if (i === 4 && !davul) return;
      const bas = S.son === i && S.sonT > 0, x = SX[i];
      if (i === 4) K.shape(`M${x - 48} ${CIZGI - 20} L ${x + 48} ${CIZGI - 20} Q ${x + 54} ${CIZGI - 20} ${x + 54} ${CIZGI - 14} L ${x + 54} ${CIZGI + 14} Q ${x + 54} ${CIZGI + 20} ${x + 48} ${CIZGI + 20} L ${x - 48} ${CIZGI + 20} Q ${x - 54} ${CIZGI + 20} ${x - 54} ${CIZGI + 14} L ${x - 54} ${CIZGI - 14} Q ${x - 54} ${CIZGI - 20} ${x - 48} ${CIZGI - 20} Z`, { fill: bas ? RENK[a] : '#fffaf0', w: 2.6, trace: false });
      else K.circle(x, CIZGI, 26, { fill: bas ? RENK[a] : '#fffaf0', w: 2.6, trace: false });
      O.yaz(OK[a], x, CIZGI + (i === 4 ? 6 : 9), { boy: i === 4 ? 22 : 30, hiza: 'center', renk: C.INK });
    });
    // notalar
    for (const n of S.liste) {
      if (n.bitti && !n.kacti) continue;
      const y = CIZGI - (n.t - st) * hiz;
      if (y < -40 || y > H + 40) continue;
      const x = SX[n.serit], a = SERIT[n.serit];
      ctx.globalAlpha = n.kacti ? 0.3 : 1;
      if (n.davul) K.shape(`M${x - 44} ${y - 12} L ${x + 44} ${y - 12} L ${x + 44} ${y + 12} L ${x - 44} ${y + 12} Z`, { lit: RENK[a], w: 2.4, trace: false, hatch: false });
      else {
        // uzun nota: arkasında kuyruk
        if (n.sure > S.spb * 1.2) { ctx.fillStyle = PT.mix(RENK[a], '#fffaf0', 0.4); ctx.fillRect(x - 6, y - (n.sure - S.spb * 0.5) * hiz, 12, (n.sure - S.spb * 0.5) * hiz); }
        K.circle(x, y, 22, { lit: RENK[a], w: 2.4, trace: false, hatch: false });
        O.yaz(n.ad, x, y + 7, { boy: 20, hiza: 'center', renk: '#fffaf0', kontur: 3, konturRenk: 'rgba(23,20,17,.55)' });
      }
      ctx.globalAlpha = 1;
    }
    for (const y of S.yazi) O.yaz(y.yazi, y.x, CIZGI - 52 - (0.5 - y.t) * 50, { boy: 26, hiza: 'center', renk: y.renk, kontur: 4 });
    // Patara: dans eder, piyanosunda son nota yanar
    const ifade = S.ifade || (S.seri >= 8 ? 'happy' : 'idle');
    const piyano = S.sonNota ? Math.min(7, ['C', 'D', 'E', 'F', 'G', 'A', 'B'].indexOf(S.sonNota.ad) + (S.sonNota.m >= 72 ? 7 : 0)) : null;
    const sallan = durum === 'oyna' && st > 0 ? Math.sin((st / S.spb) * Math.PI) * 0.06 : 0;
    K.rot(150, 560, sallan, () => K.at(30, 300, 0.92, () => PT.chars.patara.draw(K, { state: ifade, led: 'note', note: piyano != null && piyano >= 0 ? piyano : null })));
    // sayım
    if (durum === 'oyna' && st < 0) {
      const kalan = Math.ceil(-st / S.spb);
      if (kalan <= 4) O.yaz(kalan > 3 ? 'Hazır…' : String(kalan), 520, 250, { boy: 90, hiza: 'center', kontur: 6 });
    }
    // sağ üst: şarkı, puan, seri, ilerleme
    O.yaz(S.s.ad, W - 24, 48, { boy: 30, hiza: 'right' });
    O.yaz(`${S.puan}`, W - 24, 96, { boy: 44, hiza: 'right' });
    O.yaz(S.seri >= 8 ? `seri ${S.seri} · ×${1 + Math.min(4, Math.floor(S.seri / 8))}` : `seri ${S.seri}`, W - 24, 126, { boy: 22, hiza: 'right', renk: S.seri >= 8 ? '#b8741a' : C.INK });
    const ilerle = Math.max(0, Math.min(1, st / (S.vurus * S.spb)));
    ctx.fillStyle = 'rgba(23,20,17,.12)'; ctx.fillRect(W - 184, 142, 160, 8); ctx.fillStyle = '#e8a33d'; ctx.fillRect(W - 184, 142, 160 * ilerle, 8);
  }

  O.baslat({
    ad: 'ritim',
    tuslar: SERIT,
    tekrarYazi: 'SPACE: tekrar çal · ENTER: oyun listesi',
    menuTus: (a) => {
      if (a === 'left' || a === 'up') { secili = (secili + SARKILAR.length - 1) % SARKILAR.length; S = null; O.ses.tik(); return true; }
      if (a === 'right' || a === 'down') { secili = (secili + 1) % SARKILAR.length; S = null; O.ses.tik(); return true; }
      return false;
    },
    menu: () => `<small>Patara'yı öğren · 4–5 ped</small><h2>Ritim Kaplumbağası</h2>
      <p>Notalar şeritlerden düşer. Nota çizgideki yuvaya geldiği anda o şeridin pedine dokun: melodiyi sen çalarsın! Soldan sağa pes sesten tize: <b>← ↓ ↑ →</b>.</p>
      <div class="secenek">${SARKILAR.map((s, i) => `<span class="${i === secili ? 'on' : ''}">${s.ad} ${'♪'.repeat(s.zor)}</span>`).join('')}</div>
      <p class="bilgi">${SARKILAR[secili].davul ? '<b>Patara Dansı</b>nda davul da var: mor şerit <b>SPACE</b>. ' : ''}Sol kolun dört pedine dört meyve bağla. Ekrandaki Patara'nın piyanosunda çaldığın nota yanar: aynı ezgiyi kartın piyanosunda da çalabilirsin.</p>
      <p class="basla">← → şarkı seç · SPACE ile başla</p>`,
    kur,
    guncelle,
    ciz,
  });
})();
