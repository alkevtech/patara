/* Ped Avcısı · Patara'nın hangi pedinin hangi tuş olduğunu oynayarak öğren.
   Ekrandaki Patara'nın bir pedi yanar; süre bitmeden o pede (ona bağlı meyveye) dokun.
   Seviyeler: Keşfet (8 pedin hepsini bul) · Sol kol · Sağ kol · İki kol · Şimşek.
   Yanlış pede dokununca oyun hangi pede dokunduğunu gösterir: hata da öğretir. */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H;
  const PS = 1.5, X0 = W / 2 - 130 * PS, Y0 = 168;     // Patara'nın yeri ve ölçeği
  const SOL = ['up', 'left', 'right', 'down'], SAG = ['space', 'click', 'rclick', 'enter'];
  const PEDLER = [[32, 97], [38, 112], [48, 125], [61, 135], [77, 143]];   // kol üstündeki pedler (Patara çiziminde)
  const AD = { up: '↑ UP', left: '← LEFT', right: '→ RIGHT', down: '↓ DOWN', space: 'SPACE', click: 'L CLICK', rclick: 'R CLICK', enter: 'ENTER' };
  const TUS = { up: 'yukarı ok', left: 'sol ok', right: 'sağ ok', down: 'aşağı ok', space: 'boşluk tuşu', click: 'farenin sol tıkı', rclick: 'farenin sağ tıkı', enter: 'Enter tuşu' };
  const SEVIYELER = [
    { ad: 'Keşfet', pedler: [...SOL, ...SAG], kesif: true, not: 'Sekiz pedin hepsine birer kez dokun. Her dokunuşta Patara o pedin adını ve bilgisayara hangi tuşu gönderdiğini gösterir.' },
    { ad: 'Sol kol', pedler: SOL, sure: 3.2, n: 12, not: "Sol kolun pedleri yön tuşlarıdır: yukarıdan aşağı <b>UP, LEFT, RIGHT, DOWN</b>. En alttaki altın renkli olmayan ped GND'dir." },
    { ad: 'Sağ kol', pedler: SAG, sure: 3.2, n: 12, not: 'Sağ kolun pedleri: yukarıdan aşağı <b>SPACE, L CLICK, R CLICK, ENTER</b>. L CLICK ve R CLICK farenin sol ve sağ tıkıdır.' },
    { ad: 'İki kol', pedler: [...SOL, ...SAG], sure: 2.8, n: 16, not: 'Şimdi iki kol birden. Hangi pedin hangi kolda olduğunu hatırla.' },
    { ad: 'Şimşek', pedler: [...SOL, ...SAG], sure: 1.6, n: 20, not: 'Süre kısa! Meyveleri iki elinle hızlıca tut: sol el sol kola, sağ el sağ kola.' },
  ];
  /* her pede kıskaçlı kabloyla bağlı bir nesne: sol kol mutfak seti, sağ kol kırtasiye seti (ana sitedeki gibi) */
  const NESNE = { up: 'muz', left: 'elma', right: 'hamur', down: 'kasik', space: 'folyo', click: 'para', rclick: 'anahtar', enter: 'kalem' };
  const NESNE_AD = { muz: 'muz', elma: 'elma', hamur: 'oyun hamuru', kasik: 'kaşık', folyo: 'folyo', para: 'madeni para', anahtar: 'anahtar', kalem: 'kalem çizgisi' };
  const KABLO = ['#d4553a', '#3f7fd0', '#e8a33d', '#5e9b3f'];
  const YUVA = (a) => { const sag = SAG.includes(a), i = (sag ? SAG : SOL).indexOf(a); return { x: sag ? W - 92 - (i % 2) * 64 : 92 + (i % 2) * 64, y: 196 + i * 96, sag, i }; };
  let NS = null;
  function nesneler() {
    if (NS) return NS;
    NS = {};
    const kar = (ad, st) => {
      const c = PT.chars[ad];
      if (c) { const [x0, y0, x1, y1] = c.box, s = 74 / (y1 - y0); return O.onbellek((x1 - x0) * s + 8, 82, (K) => { K.t = 0.3; K.at(4 - x0 * s, 4 - y0 * s, s, () => c.draw(K, { state: st })); }); }
      return O.onbellek(84, 82, (K) => kirtasiye(K, ad, 42, 74));
    };
    for (const ad of Object.values(NESNE)) NS[ad] = { idle: kar(ad, 'idle'), happy: kar(ad, 'happy') };
    return NS;
  }
  function kirtasiye(K, ad, x, y) {
    const ctx = O.ctx;
    K.at(x, y, 1, () => {
      K.shadow(0, 0, 60, 0.7);
      if (ad === 'folyo') K.shape('M-24 0 C -32 -14 -26 -36 -8 -40 C 6 -46 26 -36 28 -20 C 32 -6 22 2 0 2 C -10 2 -18 2 -24 0 Z', { lit: '#cfd6de', w: 2.4, inside: () => { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.4; for (const d of [[-16, -30, -4, -20], [4, -36, 14, -24], [-12, -12, 6, -8], [10, -16, 20, -10]]) { ctx.beginPath(); ctx.moveTo(d[0], d[1]); ctx.lineTo(d[2], d[3]); ctx.stroke(); } } });
      else if (ad === 'para') { K.ellipse(0, -18, 24, 22, { lit: '#d9a441', w: 2.4 }); K.ellipse(0, -18, 17, 15.5, { fill: 'rgba(0,0,0,0)', w: 1.4, trace: false, hatch: false }); ctx.fillStyle = '#7a5520'; ctx.font = '700 15px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1₺', 0, -17); }
      else if (ad === 'anahtar') { K.circle(-14, -26, 13, { lit: '#c9ced6', w: 2.4 }); K.circle(-14, -26, 5, { fill: C.SHEET, w: 1.6, trace: false, hatch: false }); K.shape('M-2 -30 L 30 -30 L 30 -22 L 24 -22 L 24 -16 L 18 -16 L 18 -22 L 12 -22 L 12 -18 L 6 -18 L 6 -22 L -2 -22 Z', { lit: '#c9ced6', w: 2.2 }); }
      else if (ad === 'kalem') { K.line('M-30 -6 C -16 -14 0 2 14 -6 C 22 -10 28 -8 32 -4', { w: 5, color: '#3a3f45', trace: false }); K.rot(14, -28, -0.5, () => { K.shape('M-14 -32 L 26 -32 L 26 -24 L -14 -24 Z', { lit: '#f2cf4a', w: 2 }); K.shape('M26 -32 L 36 -28 L 26 -24 Z', { fill: '#f0c49a', w: 1.6, trace: false }); K.shape('M33 -29.2 L 36 -28 L 33 -26.8 Z', { fill: C.INK, w: 0 }); K.shape('M-20 -32 L -14 -32 L -14 -24 L -20 -24 Z', { fill: '#e58aa6', w: 1.6, trace: false }); }); }
    });
  }
  let secili = 0, S = null;
  const yildizHTML = (n) => `<span class="yildiz">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;

  /* Patara'nın kollarındaki pedin ekrandaki yeri (çizimin kol sallama ve zıplama hareketiyle birlikte) */
  const salla = (st, t) => (st === 'happy' ? Math.sin(t * 14) * 0.2 : st === 'sad' ? 0.1 : st === 'think' ? -0.12 : Math.sin(t * 1.6) * 0.05);
  function pedYeri(a, t, st) {
    let i = SOL.indexOf(a), sag = false;
    if (i < 0) { i = SAG.indexOf(a); sag = true; }
    let [x, y] = PEDLER[i];
    const sw = sag ? salla(st, t) : st === 'sad' ? 0.1 : 0, c = Math.cos(sw), s = Math.sin(sw), dx = x - 96, dy = y - 140;
    x = 96 + dx * c - dy * s; y = 140 + dx * s + dy * c;
    if (sag) x = 260 - x;
    const hop = st === 'happy' ? Math.abs(Math.sin(t * 8)) * 12 : st === 'surprised' ? Math.max(0, Math.sin(t * 3)) * 3 : 0;
    return { x: X0 + x * PS, y: Y0 + (y - hop + (st === 'sad' ? 2 : 0)) * PS, sag };
  }

  function kur() {
    const sv = SEVIYELER[secili];
    S = { sv, t: 0, ifade: null, ifadeT: 0, bulunan: new Set(), son: null, sonT: 0, hata: null, hataT: 0, puan: 0, seri: 0, enSeri: 0,
      dogru: 0, yanlis: 0, kacti: 0, tepkiler: [], i: 0, hedef: null, kalan: 0, bitti: false, efekt: [] };
    S.geri = sv.kesif ? 0 : 3;            // av seviyelerinde 3-2-1 sayımı
    S.sayimSon = 4;
    O.pedSeridi(sv.pedler);
  }
  function yeniHedef() {
    if (S.i >= S.sv.n) { bitir(); return; }
    const secenek = S.sv.pedler.filter((a) => a !== S.hedef);
    S.hedef = secenek[Math.floor(Math.random() * secenek.length)];
    S.kalan = S.sv.sure; S.i += 1; S.baslT = S.t;
  }
  const ifade = (st, sure) => { S.ifade = st; S.ifadeT = sure; };
  const nota = (a) => O.ses.nota([...SOL, ...SAG].indexOf(a) + 2, 0.25);

  function guncelle(dt, t) {
    if (S.bitti) return;
    S.t += dt;
    S.ifadeT -= dt; if (S.ifadeT <= 0) S.ifade = null;
    S.sonT -= dt; S.hataT -= dt;
    S.efekt = S.efekt.filter((e) => (e.t -= dt) > 0);
    const basilanlar = O.basilar().filter((x) => AD[x.a]);
    if (S.sv.kesif) {
      for (const x of basilanlar) {
        const yeni = !S.bulunan.has(x.a);
        S.bulunan.add(x.a); S.son = x.a; S.sonT = 2.2; nota(x.a);
        if (yeni) { ifade('happy', 0.7); S.efekt.push({ a: x.a, t: 0.6, iyi: true }); }
        if (S.bulunan.size === 8) { const bu = S; S.bitti = 'bekle'; setTimeout(() => S === bu && S.bitti === 'bekle' && bitir(), 900); return; }
      }
      return;
    }
    if (S.geri > 0) {
      S.geri -= dt;
      if (Math.ceil(S.geri) < S.sayimSon) { S.sayimSon = Math.ceil(S.geri); S.sayimSon > 0 ? O.ton(880, 0.08, 'square', 0.04) : O.ton(1320, 0.14, 'square', 0.05); }
      if (S.geri <= 0) yeniHedef();
      return;
    }
    S.kalan -= dt;
    for (const x of basilanlar) {
      if (x.a === S.hedef) {
        const tepki = S.t - S.baslT;
        S.tepkiler.push(tepki); S.dogru += 1; S.seri += 1; S.enSeri = Math.max(S.enSeri, S.seri);
        const kazanc = 100 + Math.round(100 * Math.max(0, S.kalan / S.sv.sure)) + Math.min(10, S.seri) * 10;
        S.puan += kazanc;
        nota(x.a); ifade('happy', 0.45); S.efekt.push({ a: x.a, t: 0.5, iyi: true }); S.efekt.push({ a: x.a, t: 0.9, yazi: `+${kazanc}` });
        yeniHedef(); return;
      }
      S.yanlis += 1; S.seri = 0; O.ses.kotu(); ifade('surprised', 0.6);
      S.hata = { basilan: x.a, aranan: S.hedef }; S.hataT = 1.6; S.efekt.push({ a: x.a, t: 0.6, iyi: false });
    }
    if (S.kalan <= 0) {
      S.kacti += 1; S.seri = 0; O.ton(300, 0.18, 'triangle', 0.06, 0, 0.7); ifade('sad', 0.5);
      S.hata = { kacti: S.hedef }; S.hataT = 1.4;
      yeniHedef();
    }
  }

  function bitir() {
    S.bitti = true;
    const sv = S.sv, sonraki = secili + 1 < SEVIYELER.length;
    let y, html;
    if (sv.kesif) {
      y = 3;
      html = `<small>${sv.ad}</small><h2>Sekiz pedin hepsini buldun!</h2>${yildizHTML(y)}
        <p>Sol kol: <b>UP, LEFT, RIGHT, DOWN</b> · Sağ kol: <b>SPACE, L CLICK, R CLICK, ENTER</b>. İki kolun en altındaki ped GND'dir: siyah kabloyu bağladığın yer.</p>`;
    } else {
      const ort = S.tepkiler.length ? S.tepkiler.reduce((a, b) => a + b, 0) / S.tepkiler.length : 0;
      const oran = S.dogru / sv.n;
      y = oran >= 0.95 && S.yanlis <= 1 ? 3 : oran >= 0.75 ? 2 : oran >= 0.5 ? 1 : 0;
      const r = O.rekor(`ped-${secili}`, S.puan);
      html = `<small>${sv.ad} · bitti</small><h2>${S.dogru} / ${sv.n} doğru</h2>${yildizHTML(y)}
        <p>Puan <b>${S.puan}</b>${r.yeni ? ' · <b>yeni rekor!</b>' : ` · rekor ${r.eski}`} · en uzun seri <b>${S.enSeri}</b></p>
        <p>Ortalama tepki <b>${S.tepkiler.length ? (ort * 1000).toFixed(0) + ' ms' : '—'}</b>${S.tepkiler.length ? ` · en hızlı <b>${(Math.min(...S.tepkiler) * 1000).toFixed(0)} ms</b>` : ''} · yanlış ped ${S.yanlis} · kaçan ${S.kacti}</p>
        <p class="bilgi">${S.dogru + S.yanlis === 0 ? "Hiç dokunuş gelmedi. Patara USB'ye takılı mı, siyah GND kablosu elinde mi, meyveler doğru pedlerde mi? Bir meyveye dokun: alttaki ped şeridinde o ped yanmalı." : y >= 2 ? 'Çok iyi! Bir insanın görsel tepki süresi genellikle 200–300 ms civarındadır; sen de pratik yaptıkça hızlanırsın.' : 'Takıldığın pedlere bak: oyun yanlış dokunduğun pedin adını gösterdi. Bir tur daha dene!'}</p>`;
    }
    if (y >= 2 && sonraki) { secili += 1; O.G.tekrarYazi = `SPACE: sonraki seviye (${SEVIYELER[secili].ad}) · ENTER: oyun listesi`; }
    else O.G.tekrarYazi = 'SPACE: tekrar oyna · ENTER: oyun listesi';
    if (y >= 2) O.ses.zafer();
    O.bitir(html);
  }

  /* ── çizim ── */
  const halka = (x, y, r, renk, kalin, dolgu) => { const c = O.ctx; c.beginPath(); c.arc(x, y, r, 0, 7); if (dolgu) { c.fillStyle = dolgu; c.fill(); } c.strokeStyle = renk; c.lineWidth = kalin; c.stroke(); };
  /* bir pedin nesnesi, kıskaçlı kablosu ve adı; durum: 'hedef' | 'bulundu' | 'son' | 'bos' | 'soluk' */
  function nesneCiz(a, p, t, durum) {
    const ctx = O.ctx, y = YUVA(a), ad = NESNE[a], ns = nesneler()[ad], yon = y.sag ? -1 : 1;
    const hedef = durum === 'hedef', zip = hedef ? Math.abs(Math.sin(t * 8)) * 8 : 0;
    // kablo: nesneden pede, ucunda timsah kıskaç
    const x0 = y.x + yon * 30, y0 = y.y - 10;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + yon * 90, y0 + 30, p.x - yon * 70, p.y + 40, p.x - yon * 9, p.y);
    ctx.strokeStyle = hedef ? '#f4c430' : C.INK; ctx.lineWidth = hedef ? 8 : 5.5; ctx.globalAlpha = durum === 'soluk' ? 0.35 : 1; ctx.stroke();
    ctx.strokeStyle = KABLO[y.i]; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.translate(p.x - yon * 9, p.y); ctx.rotate(yon > 0 ? -0.35 : 0.35);
    ctx.fillStyle = C.SEAL; ctx.strokeStyle = C.INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-9, -4, 16, 8, 3) : ctx.rect(-9, -4, 16, 8); ctx.fill(); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
    // nesne
    if (hedef) { ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 10); ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(y.x, y.y - 30, 46, 0, 7); ctx.fill(); ctx.restore(); }
    O.koy(hedef || durum === 'son' ? ns.happy : ns.idle, y.x, y.y + 8 - zip, { ax: 0.5, ay: 1, alfa: durum === 'soluk' ? 0.4 : 1 });
    // ad
    const yazi = durum === 'bos' ? '?' : AD[a];
    O.etiket(yazi, y.x, y.y + 24, { boy: 13, zemin: hedef || durum === 'son' ? '#f4c430' : durum === 'bulundu' ? '#e3efd6' : 'rgba(255,250,240,.85)' });
  }
  function ciz(K, t, durum) {
    const ctx = O.ctx;
    O.kagit();
    if (!S) kur();
    const st = S.ifade || (durum === 'bitti' ? 'happy' : 'idle');
    const P = PT.chars.patara;
    const isik = S.sv.kesif ? (S.sonT > 0 ? S.son : null) : S.hedef;
    K.at(X0, Y0, PS, () => P.draw(K, { state: st, pad: durum === 'oyna' ? isik : null, led: S.sv.kesif ? 'smile' : null }));
    // nesneler ve kablolar: menüde de görünür (kurulumu gösterir)
    for (const a of [...SOL, ...SAG]) {
      const p = pedYeri(a, t, st);
      let d = 'bulundu';
      if (!S.sv.pedler.includes(a)) d = 'soluk';
      else if (S.sv.kesif) d = durum !== 'oyna' ? 'bulundu' : S.son === a && S.sonT > 0 ? 'son' : S.bulunan.has(a) ? 'bulundu' : 'bos';
      else if (durum === 'oyna' && S.hedef === a) d = 'hedef';
      nesneCiz(a, p, t, d);
    }
    if (durum !== 'oyna' && durum !== 'bitti') return;
    if (S.sv.kesif) {
      for (const a of S.bulunan) { const p = pedYeri(a, t, st); halka(p.x, p.y, 13, C.G, 2.4, 'rgba(94,155,63,.25)'); }
      if (S.son && S.sonT > 0) O.etiket(`${NESNE_AD[NESNE[S.son]]} → ${AD[S.son]}: bilgisayara ${TUS[S.son]} gider`, W / 2, 112, { boy: 16, zemin: '#f4c430' });
      else O.etiket('Bir nesneye dokun: hangi pede bağlı, bilgisayara ne gider?', W / 2, 112, { boy: 15 });
      O.yaz(`${S.bulunan.size} / 8 ped`, 28, 60, { boy: 38 });
    } else if (S.geri > 0) {
      O.yaz(String(Math.ceil(S.geri)), W / 2, 150, { boy: 96, hiza: 'center', renk: '#f4c430', kontur: 6 });
      O.etiket('Hazır ol: yanan nesneye dokun!', W / 2, 190, { boy: 16 });
    } else if (S.hedef) {
      // hedef: kalan süre yayı ve yanıp sönen halka
      const p = pedYeri(S.hedef, t, st), k = Math.max(0, S.kalan / S.sv.sure);
      ctx.save();
      ctx.strokeStyle = k < 0.3 ? '#c4432b' : '#e8a33d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 12);
      ctx.strokeStyle = '#c4432b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 32 + 4 * Math.sin(t * 6), 0, 7); ctx.stroke();
      ctx.restore();
      O.etiket(`Dokun: ${NESNE_AD[NESNE[S.hedef]]} (${AD[S.hedef]})`, W / 2, 112, { boy: 20, zemin: '#f4c430' });
      if (S.hata && S.hataT > 0) {
        const msg = S.hata.kacti ? `Süre bitti: ${AD[S.hata.kacti]} aranıyordu` : `Bu ${NESNE_AD[NESNE[S.hata.basilan]]}: ${AD[S.hata.basilan]} pedi`;
        O.etiket(msg, W / 2, 150, { boy: 15, zemin: '#f6d3c9' });
        if (S.hata.basilan) { const q = pedYeri(S.hata.basilan, t, st); halka(q.x, q.y, 16, '#c4432b', 3, 'rgba(196,67,43,.25)'); }
      }
    }
    if (!S.sv.kesif) {
      O.yaz(`${S.puan}`, 28, 62, { boy: 44 });
      O.yaz(`puan · seri ${S.seri}`, 30, 88, { boy: 20, renk: C.INK });
      O.yaz(`${Math.min(S.i, S.sv.n)} / ${S.sv.n}`, W - 28, 62, { boy: 38, hiza: 'right' });
      O.yaz(S.sv.ad, W - 28, 90, { boy: 22, hiza: 'right', renk: '#b8741a' });
    }
    for (const e of S.efekt) {
      const p = pedYeri(e.a, t, st);
      if (e.yazi) { O.yaz(e.yazi, p.x, p.y - 30 - (0.9 - e.t) * 60, { boy: 28, hiza: 'center', renk: C.G, kontur: 4 }); continue; }
      const k = 1 - e.t / 0.6;
      ctx.save(); ctx.globalAlpha = 1 - k; halka(p.x, p.y, 14 + k * 40, e.iyi ? C.G : '#c4432b', 4); ctx.restore();
    }
  }

  window.__durum = () => S;   // otomatik testler için (oyunu etkilemez)
  O.baslat({
    ad: 'ped-avcisi',
    tuslar: [...SOL, ...SAG],
    tekrarYazi: 'SPACE: tekrar oyna · ENTER: oyun listesi',
    menuTus: (a) => {
      if (a === 'left' || a === 'up') { secili = (secili + SEVIYELER.length - 1) % SEVIYELER.length; O.ses.tik(); return true; }
      if (a === 'right' || a === 'down') { secili = (secili + 1) % SEVIYELER.length; O.ses.tik(); return true; }
      return false;
    },
    menu: () => `<small>Patara'yı öğren · 8 ped</small><h2>Ped Avcısı</h2>
      <p>Patara'nın bir pedi yanar: süre bitmeden o pede dokun! Hangi pedin bilgisayara hangi tuşu gönderdiğini oynayarak öğrenirsin.</p>
      <div class="secenek">${SEVIYELER.map((s, i) => `<span class="${i === secili ? 'on' : ''}">${i + 1}. ${s.ad}</span>`).join('')}</div>
      <p class="bilgi">${SEVIYELER[secili].not}</p>
      <p>Pedlerin hepsine birer iletken nesne bağla (muz, elma, kaşık, oyun hamuru…) ya da doğrudan pedlere parmağınla dokun. Siyah GND kablosu elinde olsun.</p>
      <p class="basla">← → seviye seç · SPACE ile başla</p>`,
    kur,
    guncelle,
    ciz,
  });
})();
