/* Tozlaşma Bahçesi: oklarla bir kare yürü, SPACE ile açmış çiçekten polen al ya da aynı türden tomurcuğu tozlaştır.
   Bir polen yükü iki tomurcuğa yeter. ENTER: arı dans eder, sıradaki hedefin yolunu gösterir. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H, ctx = O.ctx;
  const SUT = 8, SAT = 5, CW = 96, CH = 88, X0 = (W - SUT * CW) / 2, Y0 = 116, YUK = 2;
  const HARF = { e: 'elma', c: 'cilek', k: 'kabak', a: 'aycicegi' };
  const SEVIYELER = [
    { ad: 'İlk tozlaşma', bilgi: '<b>Elma</b> çiçekleri başka bir elma çiçeğinin poleniyle meyveye döner. Bu yüzden elma bahçelerine arı kovanı konur.',
      harita: ['........', '.e....E.', '........', 'B.......', '....E...'] },
    { ad: 'Tür karışmaz', bilgi: 'Polen yalnızca <b>aynı türden</b> çiçekte işe yarar. <b>Çilekler</b> iyi tozlaşınca daha iri ve düzgün olur.',
      harita: ['c......E', '........', '...B....', '........', 'e......C'] },
    { ad: 'Çitli bahçe', bilgi: 'Arılar yiyecek ararken kovanlarından kilometrelerce uzağa uçabilir; engellerin etrafından dolanmayı bilirler.',
      harita: ['e..#..C.', '...#....', '.B.#.#..', '.....#E.', 'c.#..#C.'] },
    { ad: 'Kabak tarlası', bilgi: '<b>Kabak</b> çiçekleri yalnızca bir sabah açık kalır. Arılar o kısa sürede tozlaştırmazsa meyve oluşmaz.',
      harita: ['k.#E..#K', '..#...#.', 'B...e...', '..#...#.', 'K.#E..#k'] },
    { ad: 'Dört tür', bilgi: 'Bir <b>ayçiçeği</b> başı aslında yüzlerce küçük çiçekten oluşur; her biri tozlaşınca bir çekirdek olur. Ne kadar çok tür, o kadar zengin bahçe!',
      harita: ['a.E.#.C.', '.#..#..A', 'B...c...', 'K.#..#e.', '.k#A.#..'] },
  ];
  let sev = 0, d, toplamYildiz = 0;
  const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function yukle(i) {
    const L = SEVIYELER[i], h = L.harita, kare = [];
    let ari = { c: 0, r: 0 };
    for (let r = 0; r < SAT; r++) for (let c = 0; c < SUT; c++) {
      const ch = h[r][c];
      if (ch === 'B') ari = { c, r };
      const k = HARF[ch.toLowerCase()];
      kare.push(ch === '#' ? { cit: true } : k ? { tur: k, durum: ch === ch.toLowerCase() ? 'cicek' : 'tomurcuk', sallan: 0 } : {});
    }
    d = { L, kare, ari: { ...ari }, onceki: { ...ari }, mt: 0, yon: 1, yuk: null, hamle: 0, ipucu: 0, yol: null, yolT: 0, sars: 0, mesaj: '', mesajT: 0, parca: [], bitti: 0, tampon: null };
    d.hedef = enIyi(ari);
  }
  const k = (c, r) => d.kare[r * SUT + c];
  const icinde = (c, r) => c >= 0 && c < SUT && r >= 0 && r < SAT;

  /* bir kareden ötekilere en kısa yollar (çitlerden geçilmez) */
  function bfs(bas, kareler = d.kare) {
    const uz = new Map([[bas.r * SUT + bas.c, null]]), q = [bas];
    while (q.length) {
      const u = q.shift();
      for (const [a, [dc, dr]] of Object.entries(DIR)) {
        const c = u.c + dc, r = u.r + dr, i = r * SUT + c;
        if (!icinde(c, r) || kareler[i].cit || uz.has(i)) continue;
        uz.set(i, { from: u.r * SUT + u.c, a }); q.push({ c, r });
      }
    }
    return uz;
  }
  const yolu = (uz, hedef) => { const P = []; let i = hedef; while (uz.get(i)) { P.unshift(i); i = uz.get(i).from; } return P; };
  const uzunluk = (uz, i) => (uz.has(i) ? yolu(uz, i).length : Infinity);

  /* sıradaki mantıklı hedef: polen varsa en yakın aynı tür tomurcuk, yoksa ihtiyaç olan türün en yakın çiçeği */
  function hedefBul(kareler, ari, yuk) {
    const uz = bfs(ari, kareler), bekleyen = new Set(kareler.filter((x) => x.durum === 'tomurcuk').map((x) => x.tur));
    let en = -1, eu = Infinity;
    kareler.forEach((x, i) => {
      const iyi = yuk ? x.durum === 'tomurcuk' && x.tur === yuk.tur : x.durum === 'cicek' && bekleyen.has(x.tur);
      if (iyi) { const u = uzunluk(uz, i); if (u < eu) { eu = u; en = i; } }
    });
    if (en < 0 && yuk) return hedefBul(kareler, ari, null); // elindeki türün işi bitti
    return en < 0 ? null : { i: en, uz };
  }
  /* hedef hamle sayısı: açgözlü bir arının hamlesi (oyuncu bunu geçebilir) */
  function enIyi(bas) {
    const kareler = d.kare.map((x) => ({ ...x }));
    let ari = { ...bas }, yuk = null, n = 0;
    for (let guard = 0; guard < 60; guard++) {
      if (!kareler.some((x) => x.durum === 'tomurcuk')) break;
      const h = hedefBul(kareler, ari, yuk); if (!h) break;
      n += yolu(h.uz, h.i).length; ari = { c: h.i % SUT, r: Math.floor(h.i / SUT) };
      const x = kareler[h.i];
      if (x.durum === 'cicek') yuk = { tur: x.tur, n: YUK };
      else { x.durum = 'meyve'; yuk.n--; if (!yuk.n) yuk = null; }
    }
    return n;
  }

  function mesaj(s) { d.mesaj = s; d.mesajT = 3; }
  function adim(a) {
    const [dc, dr] = DIR[a], c = d.ari.c + dc, r = d.ari.r + dr;
    if (dc) d.yon = dc;
    if (!icinde(c, r) || k(c, r).cit) { d.sars = 0.25; O.ses.kotu(); return; }
    d.onceki = { ...d.ari }; d.ari = { c, r }; d.mt = 0.16; d.hamle++; O.ses.vız();
    // ipucu yolu: doğru yöne gidildikçe kısalır, sapınca silinir
    if (d.yol && d.yol.length) { if (d.yol[0] === r * SUT + c) d.yol.shift(); else d.yol = null; }
  }
  function eylem() {
    const x = k(d.ari.c, d.ari.r), T = x.tur && O.TUR[x.tur];
    if (!x.tur) { mesaj('Burada çiçek yok. Bir çiçeğin üstüne git.'); O.ses.tik(); return; }
    if (x.durum === 'cicek') {
      d.yuk = { tur: x.tur, n: YUK }; x.sallan = 0.5; O.ses.pop(); mesaj(`${T.ad} poleni aldın: ${YUK} tomurcuğa yeter.`);
      for (let i = 0; i < 10; i++) d.parca.push({ ...merkez(d.ari), vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 140, t: 0, renk: T.renk });
      return;
    }
    if (x.durum === 'meyve') { mesaj(`Bu ${T.ad.toLowerCase()} zaten meyve verdi.`); O.ses.tik(); return; }
    if (!d.yuk) { mesaj(`Bu bir ${T.ad.toLowerCase()} tomurcuğu. Önce açmış bir ${T.ad.toLowerCase()} çiçeğinden polen al.`); O.ses.kotu(); x.sallan = 0.4; return; }
    if (d.yuk.tur !== x.tur) { mesaj(`Sende ${O.TUR[d.yuk.tur].ad.toLowerCase()} poleni var ama bu bir ${T.ad.toLowerCase()} tomurcuğu. Aynı tür gerekir!`); O.ses.kotu(); x.sallan = 0.4; return; }
    x.durum = 'meyve'; x.sallan = 0.8; d.yuk.n--; O.ses.iyi(); mesaj(`Tozlaştı! ${T.ad} ${T.meyve === 'çekirdek' ? 'çekirdek bağladı' : 'meyve verdi'}.`);
    if (!d.yuk.n) d.yuk = null;
    if (!d.kare.some((y) => y.durum === 'tomurcuk')) { d.bitti = 1.4; O.ses.zafer(); }
  }
  function dans() {
    const h = hedefBul(d.kare, d.ari, d.yuk); if (!h) return;
    d.yol = yolu(h.uz, h.i); d.yolT = 3; d.ipucu++; O.ses.vız();
    const x = d.kare[h.i];
    mesaj(x.durum === 'cicek' ? `Dans: ${O.TUR[x.tur].ad.toLowerCase()} çiçeğine git, polen al.` : `Dans: ${O.TUR[x.tur].ad.toLowerCase()} tomurcuğuna götür.`);
  }
  const merkez = (p) => ({ x: X0 + p.c * CW + CW / 2, y: Y0 + p.r * CH + CH / 2 });

  function kur() { sev = 0; toplamYildiz = 0; yukle(0); }
  function guncelle(dt) {
    if (d.bitti) {
      d.bitti -= dt;
      if (d.bitti <= 0) {
        const y = d.hamle <= d.hedef ? 3 : d.hamle <= d.hedef + 4 ? 2 : 1; toplamYildiz += y;
        const sonSeviye = sev === SEVIYELER.length - 1;
        const html = `<small>Seviye ${sev + 1} / ${SEVIYELER.length} tamam</small><h2>${d.L.ad}</h2><div class="yildiz">${'★'.repeat(y)}${'☆'.repeat(3 - y)}</div>
          <p><b>${d.hamle}</b> hamle (hedef ${d.hedef})${d.ipucu ? ` · ${d.ipucu} dans ipucu` : ''}${d.hamle < d.hedef ? ' · hedefi geçtin!' : ''}</p>
          <div class="bilgi"><b>Biliyor muydun?</b> ${d.L.bilgi}</div>`;
        if (sonSeviye) O.bitir(html + `<p>Bütün bahçeler meyve verdi: toplam <b>${toplamYildiz}</b> / ${SEVIYELER.length * 3} yıldız.</p><div class="bilgi">Yediğimiz meyve ve sebzelerin büyük bölümü arıların ve öteki tozlayıcıların taşıdığı polen sayesinde oluşur.</div>`);
        else O.ara(html + '<p class="basla">SPACE ya da ENTER: sonraki bahçe</p>', () => { sev++; yukle(sev); });
        d.bitti = 0;
      }
      return;
    }
    d.mt = Math.max(0, d.mt - dt); d.sars = Math.max(0, d.sars - dt); d.mesajT -= dt; d.yolT -= dt;
    d.kare.forEach((x) => { if (x.sallan) x.sallan = Math.max(0, x.sallan - dt); });
    for (const x of O.basilar()) {
      if (DIR[x.a]) { if (d.mt > 0.04) d.tampon = x.a; else adim(x.a); }
      else if (x.a === 'space' || x.a === 'click') eylem();
      else if (x.a === 'enter' || x.a === 'rclick') dans();
    }
    if (d.tampon && d.mt <= 0.04) { const a = d.tampon; d.tampon = null; adim(a); }
    d.parca.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }); d.parca = d.parca.filter((p) => p.t < 0.8);
  }

  function ciz(K, t, durum) {
    if (!d) yukle(sev);
    O.kagit('#fbf6e6');
    // çimen kareleri
    for (let r = 0; r < SAT; r++) for (let c = 0; c < SUT; c++) {
      const x = X0 + c * CW, y = Y0 + r * CH;
      ctx.fillStyle = (r + c) % 2 ? '#cfe3a8' : '#c3dc98'; ctx.fillRect(x, y, CW, CH);
    }
    ctx.strokeStyle = C.INK; ctx.lineWidth = 2.6; ctx.strokeRect(X0, Y0, SUT * CW, SAT * CH);
    // ipucu yolu
    if (d.yol && d.yolT > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, d.yolT); ctx.setLineDash([3, 10]); ctx.lineCap = 'round'; ctx.strokeStyle = C.DEEP; ctx.lineWidth = 5;
      const m0 = merkez(d.ari); ctx.beginPath(); ctx.moveTo(m0.x, m0.y);
      d.yol.forEach((i) => { const m = merkez({ c: i % SUT, r: Math.floor(i / SUT) }); ctx.lineTo(m.x, m.y); }); ctx.stroke(); ctx.restore();
      const son = d.yol[d.yol.length - 1]; if (son != null) { const m = merkez({ c: son % SUT, r: Math.floor(son / SUT) }); ctx.save(); ctx.globalAlpha = Math.min(1, d.yolT); ctx.strokeStyle = C.DEEP; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(m.x, m.y, 36 + Math.sin(t * 6) * 3, 0, 7); ctx.stroke(); ctx.restore(); }
    }
    // çitler, çiçekler, tomurcuklar, meyveler
    d.kare.forEach((x, i) => {
      const c = i % SUT, r = Math.floor(i / SUT), m = merkez({ c, r });
      if (x.cit) { K.at(m.x, m.y + 30, 1, () => K.shape('M-44 0 C -48 -26 -30 -50 -10 -44 C 0 -60 26 -56 32 -38 C 50 -36 52 -10 44 0 Z', { lit: '#5e8f3c', w: 2.4, speck: { n: 18, r: 2, color: 'rgba(30,60,20,.35)' } })); return; }
      if (!x.tur) return;
      const sal = x.sallan ? Math.sin(x.sallan * 30) * 0.12 : 0;
      K.rot(m.x, m.y + 30, sal, () => {
        if (x.durum === 'meyve') { O.sap(m.x, m.y + 2, m.y + 34, {}); O.meyve(x.tur, m.x, m.y - 6, 0.95 + (x.sallan > 0 ? Math.sin(x.sallan * 12) * 0.1 : 0)); }
        else { O.sap(m.x, m.y + 2, m.y + 34, {}); O.cicek(x.tur, m.x, m.y - 6, { s: x.durum === 'cicek' ? 0.78 : 0.95, durum: x.durum }); }
      });
      O.etiket(x.durum === 'tomurcuk' ? `${O.TUR[x.tur].ad} · tomurcuk` : O.TUR[x.tur].ad, m.x, m.y + CH / 2 - 9, { boy: 9.5, zemin: x.durum === 'tomurcuk' ? '#fffaf0' : x.durum === 'meyve' ? '#e7f2d6' : PT.mix(O.TUR[x.tur].renk, '#ffffff', 0.55) });
    });
    // arı
    const f = d.mt > 0 ? 1 - d.mt / 0.16 : 1, a = merkez(d.onceki), b = merkez(d.ari);
    const ax = a.x + (b.x - a.x) * f + (d.sars ? Math.sin(d.sars * 60) * 5 : 0), ay = a.y + (b.y - a.y) * f - 22 + Math.sin(t * 3) * 3;
    const dansT = d.yolT > 2.2;
    K.rot(ax, ay, dansT ? Math.sin(t * 30) * 0.25 : 0, () => O.ari(ax, ay, { s: 0.72, yon: d.yon, durum: d.mesajT > 0 && /gerekir|Önce/.test(d.mesaj) ? 'think' : d.yuk ? 'happy' : 'idle', polen: d.yuk ? Array(d.yuk.n).fill(O.TUR[d.yuk.tur].renk) : [], kanat: t * 30 }));
    d.parca.forEach((p) => K.dot(p.x, p.y, 3.5 * (1 - p.t / 0.8), p.renk));
    // gösterge
    O.yaz(`${sev + 1}. ${d.L.ad}`, X0, 54, { boy: 30 });
    O.yaz(`hamle ${d.hamle} · hedef ${d.hedef}`, X0, 84, { mono: true, boy: 13, renk: 'rgba(23,20,17,.65)' });
    const kalan = d.kare.filter((x) => x.durum === 'tomurcuk').length;
    O.yaz(`${kalan} tomurcuk kaldı`, W / 2, 54, { boy: 24, hiza: 'center', renk: kalan ? C.INK : C.DEEP });
    O.yaz('polen yükü', W - X0 - 150, 50, { boy: 20, renk: 'rgba(23,20,17,.6)', hiza: 'right' });
    for (let i = 0; i < YUK; i++) { const v = d.yuk && i < d.yuk.n; K.dot(W - X0 - 126 + i * 26, 44, 10, v ? O.TUR[d.yuk.tur].renk : 'rgba(23,20,17,.1)'); ctx.strokeStyle = C.INK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(W - X0 - 126 + i * 26, 44, 10, 0, 7); ctx.stroke(); }
    O.yaz(d.yuk ? O.TUR[d.yuk.tur].ad : 'boş', W - X0 - 70, 52, { boy: 22 });
    if (d.mesajT > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, d.mesajT * 2); O.etiket(d.mesaj, W / 2, Y0 + SAT * CH + 22, { boy: 13, zemin: '#fff2c4' }); ctx.restore(); }
    else O.yaz('SPACE: polen al / tozlaştır · ENTER: dans ipucu', W / 2, Y0 + SAT * CH + 28, { mono: true, boy: 12, hiza: 'center', renk: 'rgba(23,20,17,.5)' });
  }

  O.veri = () => d; // test için
  O.baslat({
    tuslar: ['up', 'down', 'left', 'right', 'space', 'enter'],
    menu: () => `<small>BIOBUZZ · 1–2 oyuncu · bulmaca</small><h2>Tozlaşma Bahçesi</h2>
      <p>Bahçede tomurcuklar meyve vermek için polen bekliyor. Arıyı açmış bir çiçeğe götür, polen al; sonra <b>aynı türden</b> tomurcuklara taşı. Bir polen yükü iki tomurcuğa yeter.</p>
      ${O.tusHTML([[['↑', '↓', '←', '→'], 'bir kare yürü'], [['SPACE'], 'polen al ya da tozlaştır'], [['ENTER'], 'dans ipucu: sıradaki hedefin yolu']])}
      <p>İki kişi oynayabilir: biri <b>sol kolun</b> oklarını, öteki <b>sağ kolun</b> SPACE ve ENTER pedlerini kullanır.</p>
      <div class="bilgi">Hedef hamle sayısında ya da daha azında bitirirsen 3 yıldız. 5 bahçe var.</div>
      <p class="basla">Başlamak için SPACE ya da ENTER</p>`,
    kur, guncelle, ciz,
  });
})();
