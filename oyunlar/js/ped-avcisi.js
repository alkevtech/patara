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
    if (!sv.kesif) yeniHedef();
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
    S.kalan -= dt;
    for (const x of basilanlar) {
      if (x.a === S.hedef) {
        const tepki = S.t - S.baslT;
        S.tepkiler.push(tepki); S.dogru += 1; S.seri += 1; S.enSeri = Math.max(S.enSeri, S.seri);
        S.puan += 100 + Math.round(100 * Math.max(0, S.kalan / S.sv.sure)) + Math.min(10, S.seri) * 10;
        nota(x.a); ifade('happy', 0.45); S.efekt.push({ a: x.a, t: 0.5, iyi: true });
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
  function ciz(K, t, durum) {
    const ctx = O.ctx;
    O.kagit();
    if (!S) kur();
    const st = S.ifade || (durum === 'bitti' ? 'happy' : 'idle');
    const P = PT.chars.patara;
    const isik = S.sv.kesif ? (S.sonT > 0 ? S.son : null) : S.hedef;
    K.at(X0, Y0, PS, () => P.draw(K, { state: st, pad: durum === 'oyna' ? isik : null, led: S.sv.kesif ? 'smile' : null }));
    if (durum !== 'oyna' && durum !== 'bitti') return;
    // kesif: bulunan pedlere ✓, son dokunulanın adı
    if (S.sv.kesif) {
      for (const a of S.sv.pedler) {
        const p = pedYeri(a, t, st);
        if (S.bulunan.has(a)) { K.circle(p.x, p.y, 13, { fill: 'rgba(94,155,63,.25)', w: 2.4, color: C.G, trace: false }); }
        etiketPed(a, p, S.bulunan.has(a) ? (S.son === a && S.sonT > 0 ? '#f4c430' : '#e3efd6') : 'rgba(255,250,240,.75)', S.bulunan.has(a) ? AD[a] : '?');
      }
      if (S.son && S.sonT > 0) {
        O.etiket(`${AD[S.son]}: bilgisayara ${TUS[S.son]} gider`, W / 2, 112, { boy: 17, zemin: '#f4c430' });
      } else O.etiket('Bir pede dokun: hangi tuş olduğunu göreyim', W / 2, 112, { boy: 16 });
      O.yaz(`${S.bulunan.size} / 8 ped`, 28, 60, { boy: 38 });
    } else {
      // hedef: yanıp sönen halka ve kalan süre yayı
      const p = pedYeri(S.hedef, t, st), k = Math.max(0, S.kalan / S.sv.sure);
      ctx.save();
      ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 12);
      ctx.strokeStyle = '#c4432b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 32 + 4 * Math.sin(t * 6), 0, 7); ctx.stroke();
      ctx.restore();
      etiketPed(S.hedef, p, '#f4c430', AD[S.hedef]);
      O.etiket(`Dokun: ${AD[S.hedef]}`, W / 2, 112, { boy: 20, zemin: '#f4c430' });
      if (S.hata && S.hataT > 0) {
        const msg = S.hata.kacti ? `Süre bitti: ${AD[S.hata.kacti]} aranıyordu` : `Bu ${AD[S.hata.basilan]} pediydi`;
        O.etiket(msg, W / 2, 150, { boy: 15, zemin: '#f6d3c9' });
        if (S.hata.basilan) { const q = pedYeri(S.hata.basilan, t, st); K.circle(q.x, q.y, 16, { fill: 'rgba(196,67,43,.25)', w: 3, color: '#c4432b', trace: false }); }
      }
      O.yaz(`${S.puan}`, 28, 62, { boy: 44 });
      O.yaz(`puan · seri ${S.seri}`, 30, 88, { boy: 20, renk: C.INK });
      O.yaz(`${Math.min(S.i, S.sv.n)} / ${S.sv.n}`, W - 28, 62, { boy: 38, hiza: 'right' });
      O.yaz(S.sv.ad, W - 28, 90, { boy: 22, hiza: 'right', renk: '#b8741a' });
    }
    for (const e of S.efekt) {
      const p = pedYeri(e.a, t, st), k = 1 - e.t / 0.6;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.iyi ? C.G : '#c4432b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, 14 + k * 40, 0, 7); ctx.stroke(); ctx.restore();
    }
  }
  /* etiketler kolun yanında, eşit aralıklı bir sütunda: pedden etikete kesik çizgi */
  function etiketPed(a, p, zemin, yazi) {
    const i = p.sag ? SAG.indexOf(a) : SOL.indexOf(a), ctx = O.ctx;
    const ex = p.sag ? X0 + 260 * PS + 40 : X0 - 40, ey = Y0 + (70 + i * 26) * PS;
    ctx.strokeStyle = 'rgba(23,20,17,.45)'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(p.x + (p.sag ? 12 : -12), p.y); ctx.lineTo(ex + (p.sag ? -6 : 6), ey); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
    const w = ctx.measureText(yazi).width + 16;
    O.etiket(yazi, ex + (p.sag ? w / 2 : -w / 2), ey, { boy: 14, zemin });
  }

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
