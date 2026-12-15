/* Patara Oyunları · Herkes için Patara: otizmli (OSB) öğrenciler için sakin oyunların ortak katmanı.
   ortak.js'in (OYUN) üstüne gelir. İlkeler:
   · Öngörülebilir akış: her oyun aynı sırayla ilerler (Önce–Sonra kartı → turlar → jeton panosu dolar → ödül → BİTTİ).
   · Hata yok, ceza yok: yanlış seçimde ses ya da kırmızı yok; doğru seçenek yumuşakça gösterilir, öğrenci yeniden dener.
   · Süre baskısı yok: geri sayım, puan düşmesi, kaybetme yok. Bir süre yanıt gelmezse yalnızca ipucu belirir.
   · Duyusal yük az: soluk renkler, yavaş hareket, yanıp sönme yok, yumuşak ve kısık sesler; ses ve hareket ayarlanır.
   · Öğretmen ayarları (ogretmen.html) tarayıcıda saklanır; her oyunun sonucu (bağımsız / ipuçlu) kayda geçer.
   Kullanım: OZEL.oyun({ ad, baslik, seviyeler, tuslar, kur(sv), guncelle(dt, t, basilar), ciz(K, t) }) */
(function () {
  const O = OYUN, C = PT.C, W = O.W, H = O.H;
  const AYAR_A = 'patara-ozel:ayar', KAYIT_A = 'patara-ozel:kayit';
  const VARSAYILAN = {
    ses: 0.5,            // 0 sessiz · 0.25 kısık · 0.5 orta · 1 normal
    konusma: true,       // sesli yönerge (tarayıcının Türkçe sesi)
    tur: 5,              // jeton panosundaki tur sayısı
    ipucu: 8,            // yanıt gelmezse kaç saniye sonra ipucu (0: ipucu yok)
    kabul: 0,            // ped en az bu kadar ms basılı kalınca sayılır (kazara dokunmalar için)
    tekrar: 500,         // sayılan bir basıştan sonra bu kadar ms yeni basış sayılmaz (art arda basma için)
    tema: 'sakin',       // 'sakin' · 'kontrast' (az görenler için kalın çizgi, beyaz zemin)
    hareket: 'az',       // 'az' · 'normal'
    odul: 'balon',       // 'balon' · 'yildiz' · 'dans' · 'muzik' · 'yok'
    ogrenci: '',         // kayıt için (isteğe bağlı)
    oyuncu1: 'Mavi', oyuncu2: 'Turuncu',
  };
  const oku = () => { try { return { ...VARSAYILAN, ...JSON.parse(localStorage.getItem(AYAR_A) || '{}') }; } catch (e) { return { ...VARSAYILAN }; } };
  const Z = (window.OZEL = { VARSAYILAN, ayar: oku() });
  Z.ayarYaz = (a) => { Z.ayar = { ...Z.ayar, ...a }; try { localStorage.setItem(AYAR_A, JSON.stringify(Z.ayar)); } catch (e) { /* depolama yok */ } sesUygula(); };
  const azHareket = () => Z.ayar.hareket === 'az' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  Z.hiz = () => (azHareket() ? 0.55 : 1);           // animasyonların hız çarpanı
  Z.kontrast = () => Z.ayar.tema === 'kontrast';

  /* ── renkler: soluk ve sıcak; kontrast temada doygun ── */
  Z.R = {
    zemin: '#f6f1e7', kart: '#fffdf8', cizgi: '#3b352f', soluk: 'rgba(59,53,47,.14)',
    mavi: '#86abc9', yesil: '#97c08e', sari: '#efd181', turuncu: '#e9a977', pembe: '#e5abb9', mor: '#b6a6d3', kahve: '#b89270',
    vurgu: '#f2c75c',
  };
  if (Z.kontrast()) Object.assign(Z.R, { zemin: '#ffffff', kart: '#ffffff', cizgi: '#000000', soluk: 'rgba(0,0,0,.3)', mavi: '#2f6fb3', yesil: '#2e8a3a', sari: '#f2c200', turuncu: '#e06a00', pembe: '#d4447a', mor: '#7046b8', kahve: '#7a4b22', vurgu: '#ffcc00' });
  Z.cw = () => (Z.kontrast() ? 4 : 2.6);                  // çizgi kalınlığı
  document.body.classList.toggle('kontrast', Z.kontrast());

  /* ── ses: kısık, yumuşak dalga; sert dalga biçimleri yumuşatılır ── */
  const tonAsil = O.ton;
  O.ton = (f, d, tip = 'sine', g = 0.1, at = 0, kay = 0) => {
    if (Z.ayar.ses <= 0) return;
    const yumusak = tip === 'sawtooth' || tip === 'square' ? 'triangle' : tip;
    tonAsil(f, d, yumusak, g * Z.ayar.ses * 0.9, at, kay);
  };
  const sesUygula = () => { O.sesAcik = Z.ayar.ses > 0; };
  sesUygula();
  const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
  Z.ses = {
    dokun: (i = 0) => O.ton(PENTA[(i % PENTA.length + PENTA.length) % PENTA.length], 0.35, 'sine', 0.09),
    iyi: () => { O.ton(523.25, 0.3, 'sine', 0.08); O.ton(659.25, 0.4, 'sine', 0.07, 0.14); },
    jeton: () => { O.ton(659.25, 0.25, 'triangle', 0.07); O.ton(987.77, 0.45, 'sine', 0.05, 0.1); },
    yumusak: () => O.ton(392, 0.25, 'sine', 0.05),            // yanlış seçimde: nötr, alçak bir ses (ceza değil)
    bitti: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => O.ton(f, 0.5, 'sine', 0.07, i * 0.22)),
    melodi: () => [392, 440, 523.25, 440, 523.25, 659.25, 587.33, 523.25].forEach((f, i) => O.ton(f, 0.38, 'triangle', 0.07, i * 0.3)),
  };

  /* ── sesli yönerge: tarayıcının Türkçe sesi (varsa); kısa ve sakin ── */
  let ses = null;
  const sesSec = () => { try { const v = speechSynthesis.getVoices(); ses = v.find((x) => /^tr/i.test(x.lang)) || null; } catch (e) { ses = null; } };
  if ('speechSynthesis' in window) { sesSec(); speechSynthesis.onvoiceschanged = sesSec; }
  Z.soyle = (metin, o = {}) => {
    if (!Z.ayar.konusma || Z.ayar.ses <= 0 || !('speechSynthesis' in window) || !metin) return;
    try {
      if (!o.sira) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(metin);
      u.lang = 'tr-TR'; if (ses) u.voice = ses;
      u.rate = o.hiz || 0.88; u.pitch = 1.05; u.volume = Math.min(1, Z.ayar.ses * 1.6);
      speechSynthesis.speak(u);
    } catch (e) { /* konuşma yok */ }
  };
  Z.sus = () => { try { speechSynthesis.cancel(); } catch (e) { /* yok */ } };
  /* iPad Safari konuşmayı da ilk dokunuşta açar */
  let konusmaAcik = false;
  const konusmaKilidi = () => { if (konusmaAcik || !('speechSynthesis' in window)) return; konusmaAcik = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* yok */ } };
  ['pointerdown', 'keydown'].forEach((t) => addEventListener(t, konusmaKilidi, { capture: true, passive: true }));

  /* ── giriş süzgeci: kabul süresi (basılı tutma) ve tekrar süzgeci ──
     Z.girdi() her karede bir kez çağrılır, sayılan basışları döndürür: [{ a }]. */
  const PEDLER = ['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick'];
  const bekleyen = {};
  let sonKabul = -1e9;
  Z.girdi = (izinli = PEDLER) => {
    const simdi = performance.now(), cikti = [];
    for (const x of O.basilar()) {
      if (x.a === 'dokun' && izinli.includes('dokun')) { cikti.push({ a: 'dokun' }); continue; }
      if (!izinli.includes(x.a)) continue;
      if (Z.ayar.kabul > 0) bekleyen[x.a] = x.t; else cikti.push({ a: x.a });
    }
    for (const a of Object.keys(bekleyen)) {
      if (!O.basili(a)) { delete bekleyen[a]; continue; }                // erken bırakıldı: kazara dokunuş
      if (simdi - bekleyen[a] >= Z.ayar.kabul) { delete bekleyen[a]; cikti.push({ a }); }
    }
    if (!cikti.length) return cikti;
    if (simdi - sonKabul < Z.ayar.tekrar) return [];
    sonKabul = simdi;
    return cikti.slice(0, 1);                                            // aynı karede tek basış: kafa karışmasın
  };
  /* kabul süresi doluyorsa basılan pedin ilerleme oranı (0–1): ekranda dolan halka için */
  Z.dolum = () => {
    if (Z.ayar.kabul <= 0) return null;
    const a = Object.keys(bekleyen)[0];
    return a ? { a, k: Math.min(1, (performance.now() - bekleyen[a]) / Z.ayar.kabul) } : null;
  };

  /* ── çizim yardımcıları ── */
  let ctx = O.ctx;
  const yuvarlak = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
  Z.kart = (x, y, w, h, o = {}) => {
    ctx = O.ctx;
    if (o.golge !== false) { ctx.fillStyle = Z.R.soluk; yuvarlak(x + 4, y + 5, w, h, o.r ?? 18); ctx.fill(); }
    ctx.fillStyle = o.zemin || Z.R.kart; yuvarlak(x, y, w, h, o.r ?? 18); ctx.fill();
    ctx.lineWidth = o.kalin ?? Z.cw(); ctx.strokeStyle = o.cizgi || Z.R.cizgi; ctx.stroke();
  };
  Z.yazi = (s, x, y, o = {}) => {
    ctx = O.ctx;
    const boy = (o.boy || 30) * (Z.kontrast() ? 1.12 : 1);
    ctx.font = o.duz ? `600 ${boy}px "Fraunces", Georgia, serif` : `${boy}px "Caveat Brush", "Comic Sans MS", cursive`;
    ctx.fillStyle = o.renk || Z.R.cizgi; ctx.textAlign = o.hiza || 'center'; ctx.textBaseline = o.taban || 'middle';
    ctx.fillText(s, x, y);
  };
  Z.zemin = () => {
    ctx = O.ctx;
    ctx.fillStyle = Z.R.zemin; ctx.fillRect(0, 0, W, H);
    if (!Z.kontrast()) { ctx.fillStyle = 'rgba(59,53,47,.035)'; for (let x = 40; x < W; x += 40) for (let y = 40; y < H; y += 40) ctx.fillRect(x - 1, y - 1, 2, 2); }
  };
  /* ipucu ışıltısı: yanıp sönmez, yavaşça büyüyüp küçülen yumuşak hale */
  Z.hale = (x, y, w, h, t, r = 22) => {
    ctx = O.ctx;
    const k = 0.5 + 0.5 * Math.sin(t * 2.2 * Z.hiz());
    ctx.save(); ctx.globalAlpha = 0.35 + 0.35 * k; ctx.strokeStyle = Z.R.vurgu; ctx.lineWidth = 10 + 6 * k;
    yuvarlak(x - 8, y - 8, w + 16, h + 16, r + 8); ctx.stroke(); ctx.restore();
  };

  /* Patara pedini gösteren büyük tuş simgesi: (x, y) merkez */
  const PED_YAZI = { up: '↑', down: '↓', left: '←', right: '→', space: 'SPACE', enter: 'ENTER', click: 'SOL TIK', rclick: 'SAĞ TIK', dokun: 'dokun' };
  Z.PED_AD = { up: 'yukarı ok', down: 'aşağı ok', left: 'sol ok', right: 'sağ ok', space: 'boşluk', enter: 'Enter', click: 'sol tık', rclick: 'sağ tık' };
  Z.ped = (a, x, y, o = {}) => {
    ctx = O.ctx;
    const s = o.s || 1, yazi = PED_YAZI[a] || a, kisa = yazi.length <= 1;
    const w = (kisa ? 64 : 22 + yazi.length * 17) * s, h = 58 * s, bas = o.bas ? 4 * s : 0;
    ctx.fillStyle = Z.R.cizgi; yuvarlak(x - w / 2, y - h / 2 + 6 * s, w, h, 12 * s); ctx.fill();
    ctx.fillStyle = o.renk || (o.bas ? Z.R.vurgu : Z.R.kart); yuvarlak(x - w / 2, y - h / 2 + bas, w, h - 2 * s, 12 * s); ctx.fill();
    ctx.lineWidth = Z.cw(); ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
    ctx.fillStyle = Z.R.cizgi; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = kisa ? `700 ${34 * s}px "Fraunces", Georgia, serif` : `500 ${17 * s}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText(yazi, x, y + bas + (kisa ? 1 : 2) * s);
  };

  /* jeton panosu: üstte, dolu jetonlar yıldızlı. Kaç tur kaldığını her an gösterir (öngörülebilirlik). */
  Z.jetonlar = (dolu, toplam, t, o = {}) => {
    ctx = O.ctx;
    const r = o.r || 22, ara = r * 2 + 14, x0 = W / 2 - ((toplam - 1) * ara) / 2, y = o.y || 38;
    for (let i = 0; i < toplam; i++) {
      const x = x0 + i * ara, on = i < dolu, yeni = on && i === dolu - 1 && o.yeniT > 0;
      const s = yeni ? 1 + 0.25 * Math.sin(Math.min(1, o.yeniT) * Math.PI) : 1;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7);
      ctx.fillStyle = on ? Z.R.sari : Z.R.kart; ctx.fill();
      ctx.lineWidth = Z.cw(); ctx.strokeStyle = on ? Z.R.cizgi : Z.R.soluk; ctx.setLineDash(on ? [] : [5, 5]); ctx.stroke(); ctx.setLineDash([]);
      if (on) yildiz(0, 0, r * 0.62, Z.R.kart);
      ctx.restore();
    }
  };
  const yildiz = (Z.yildiz = (x, y, r, renk, don = 0) => {
    ctx = O.ctx;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = don - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = Z.R.cizgi; ctx.stroke();
  });

  /* büyük, sade Patara başı (duygular ve geri bildirim için): duygu 'mutlu' · 'uzgun' · 'saskin' · 'kizgin' · 'sakin' */
  Z.DUYGU = { mutlu: 'happy', uzgun: 'sad', saskin: 'surprised', kizgin: 'idle', sakin: 'idle', dusunceli: 'think' };
  Z.bas = (K, duygu, x, y, s = 1, t = 0) => {
    ctx = O.ctx;
    const st = Z.DUYGU[duygu] || 'idle', kiz = duygu === 'kizgin';
    K.at(x, y, s, () => {
      K.shape(PT.el(0, 0, 92, 78), { lit: Z.kontrast() ? '#4f9a35' : '#7fb267', w: Z.cw() + 0.8, hatch: !Z.kontrast(), trace: false });
      K.face(0, -8, { s: 4.6, gap: 7.2, er: 4.4, skin: Z.kontrast() ? '#5aa53f' : '#8fbd78', my: 8.2, bh: 2.4, state: st, stern: kiz, look: 0, blush: false, ph: 9 });
      K.dot(-9, 22, 2.6); K.dot(9, 22, 2.6);
      if (duygu === 'mutlu') { K.oval(-62, 18, 13, 7, 'rgba(214,96,70,.32)'); K.oval(62, 18, 13, 7, 'rgba(214,96,70,.32)'); }
      if (kiz) { K.oval(-62, 18, 14, 8, 'rgba(214,70,50,.4)'); K.oval(62, 18, 14, 8, 'rgba(214,70,50,.4)');
        ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (const sx of [-1, 1]) { const k = Math.sin(t * 2) * 3; ctx.beginPath(); ctx.moveTo(sx * 84, -60 + k); ctx.quadraticCurveTo(sx * 98, -72 + k, sx * 90, -86 + k); ctx.stroke(); } }
      if (duygu === 'uzgun') K.shape('M44 4 C 38 16 40 24 46 24 C 52 24 54 16 44 4 Z', { fill: '#9cc6e6', w: 2, trace: false, hatch: false });
      if (duygu === 'saskin') { ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(Math.sin(a) * 96, -Math.cos(a) * 92); ctx.lineTo(Math.sin(a) * 112, -Math.cos(a) * 108); ctx.stroke(); } }
    });
  };
  Z.DUYGU_AD = { mutlu: 'Mutlu', uzgun: 'Üzgün', saskin: 'Şaşkın', kizgin: 'Kızgın' };

  /* ── ödül: jeton panosu dolunca öğretmenin seçtiği kısa ve sakin bir an (3–4 sn) ── */
  Z.ODUL_AD = { balon: 'balonlar', yildiz: 'yıldızlar', dans: 'Patara dansı', muzik: 'müzik', yok: 'teşekkür' };
  function odulKur() {
    const tur = Z.ayar.odul, p = [];
    const n = tur === 'yok' ? 0 : 9;
    const renk = [Z.R.mavi, Z.R.sari, Z.R.pembe, Z.R.yesil, Z.R.mor, Z.R.turuncu];
    for (let i = 0; i < n; i++) p.push({ x: 110 + ((i * 331) % 9) * 90, y: H + 30 + (i * 151) % 300, v: 140 + (i * 53) % 70, r: 26 + (i * 13) % 14, c: renk[i % renk.length], f: i * 1.3 });
    if (tur === 'muzik' || tur === 'dans') Z.ses.melodi(); else Z.ses.bitti();
    return { tur, t: 0, p, sure: tur === 'yok' ? 1.6 : 4 };
  }
  function odulCiz(K, od, t) {
    const h = Z.hiz();
    for (const b of od.p) {
      const y = b.y - od.t * b.v * (0.6 + 0.4 * h), x = b.x + Math.sin(od.t * 1.2 + b.f) * 14;
      if (od.tur === 'balon') {
        ctx.strokeStyle = Z.R.cizgi; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y + b.r * 1.2); ctx.quadraticCurveTo(x - 8, y + b.r * 2, x, y + b.r * 2.8); ctx.stroke();
        K.shape(PT.el(x, y, b.r, b.r * 1.2), { fill: b.c, w: Z.cw(), trace: false, hatch: false });
        K.oval(x - b.r * 0.35, y - b.r * 0.45, b.r * 0.2, b.r * 0.32, 'rgba(255,255,255,.6)');
      } else if (od.tur === 'yildiz') yildiz(x, y, b.r, b.c, od.t * 0.4 + b.f);
      else if (od.tur === 'muzik') { Z.yazi(b.f % 2.6 < 1.3 ? '♪' : '♫', x, y, { boy: b.r * 2.2, duz: true, renk: Z.R.cizgi }); }
    }
    if (od.tur === 'dans' || od.tur === 'muzik' || od.tur === 'yok') {
      K.at(W / 2 - 130 * 1.2, 150, 1.2, () => PT.chars.patara.draw(K, { state: od.tur === 'yok' ? 'idle' : 'happy', wave: true }));
    }
    Z.yazi('Aferin!', W / 2, 92, { boy: 64 });
  }

  /* ── kayıt: her oyunun sonucu (öğretmen sayfasında tablo) ── */
  Z.kayitlar = () => { try { return JSON.parse(localStorage.getItem(KAYIT_A) || '[]'); } catch (e) { return []; } };
  Z.kaydet = (k) => {
    const liste = Z.kayitlar();
    liste.push({ tarih: new Date().toISOString(), ogrenci: Z.ayar.ogrenci || '', ...k });
    try { localStorage.setItem(KAYIT_A, JSON.stringify(liste.slice(-800))); } catch (e) { /* depolama yok */ }
  };
  Z.kayitSil = () => { try { localStorage.removeItem(KAYIT_A); } catch (e) { /* yok */ } };

  /* ── oyun kabuğu: menü (Önce–Sonra kartı, seviye seçimi) → turlar → jeton panosu → ödül → BİTTİ ──
     G = { ad, baslik, aciklama, seviyeler: [{ ad, not, yonerge }], tuslar(sv), kur(sv, S), guncelle(dt, t, basilar, S),
           ciz(K, t, S), bitis(S) → { ozet } }
     Oyun, bir tur bitince S.turBitti({ bagimsiz }) çağırır. */
  const SEVIYE_A = (ad) => `patara-ozel:seviye:${ad}`;
  Z.oyun = (G) => {
    let secili = 0;
    try { secili = Math.min(G.seviyeler.length - 1, +(localStorage.getItem(SEVIYE_A(G.ad)) || 0)); } catch (e) { /* yok */ }
    let S = null;
    const sonra = Z.ODUL_AD[Z.ayar.odul];
    const menu = () => {
      const sv = G.seviyeler[secili];
      const tur = sv.serbest ? 'serbest' : G.turYazi ? G.turYazi(sv) : `${Z.ayar.tur} tur`;
      return `<small>${G.ust || 'Herkes için Patara'}</small><h2>${G.baslik}</h2>
        <div class="once-sonra"><div><span>Önce</span><b>${G.baslik}</b><em>${tur}</em></div><i>→</i><div><span>Sonra</span><b>${sonra}</b><em>${Z.ayar.odul === 'yok' ? '' : 'ödül'}</em></div></div>
        <p>${G.aciklama}</p>
        <div class="seviyeler">${G.seviyeler.map((s, i) => `<span class="${i === secili ? 'on' : ''}">${i + 1}. ${s.ad}</span>`).join('')}</div>
        <p class="sv-not">${sv.not}</p>
        <p class="basla">Başlamak için SPACE'e ya da ENTER'a dokun</p>
        <p class="ogr-not">Öğretmen: ↑ ↓ ile seviye seç · ayarlar sağ üstte ⚙</p>`;
    };
    const kur = () => {
      const sv = G.seviyeler[secili];
      S = { sv, seviye: secili, t: 0, tur: 0, toplam: sv.serbest ? 0 : Z.ayar.tur, bagimsiz: 0, ipuclu: 0, yeniT: 0, odul: null, bitti: false, t0: performance.now() };
      S.turBitti = (o = {}) => {
        S.tur += 1; o.bagimsiz ? S.bagimsiz++ : S.ipuclu++;
        S.yeniT = 1; Z.ses.jeton();
        if (S.toplam && S.tur >= S.toplam) setTimeout(() => { if (O.G && S && !S.bitti) { S.odul = odulKur(); } }, 900);
      };
      S.bitir = () => { if (!S.bitti && !S.odul) S.odul = odulKur(); };
      S.tamam = () => !!S.toplam && S.tur >= S.toplam;          // son tur da bitti: yeni tur başlatma
      O.pedSeridi(G.tuslar(sv));
      G.kur(sv, S);
      if (sv.yonerge) setTimeout(() => Z.soyle(typeof sv.yonerge === 'function' ? sv.yonerge(S) : sv.yonerge), 300);
    };
    const bitis = () => {
      S.bitti = true; S.odul = null; Z.sus();
      const ozet = (G.bitis && G.bitis(S)) || '';
      const sure = Math.round((performance.now() - S.t0) / 1000);
      if (!S.sv.serbest || S.tur > 0) Z.kaydet({ oyun: G.ad, seviye: S.sv.ad, bagimsiz: S.bagimsiz, ipuclu: S.ipuclu, toplam: S.tur, sure });
      Z.soyle('Bitti. Aferin!');
      O.bitir(`<small>${G.baslik} · ${S.sv.ad}</small><h2>Bitti!</h2>
        <p class="yildiz">${'★'.repeat(Math.min(10, S.tur))}</p>${ozet}
        <p class="sonra-not">Şimdi sıra: <b>${sonra}</b>${Z.ayar.ogrenci ? ` · ${Z.ayar.ogrenci}` : ''}</p>`);
    };
    O.baslat({
      ad: G.ad,
      tuslar: G.tuslar(G.seviyeler[secili]),
      tekrarYazi: 'SPACE: bir daha · ENTER: oyun listesi',
      menu,
      menuTus(a) {
        if (a === 'up' || a === 'down') {
          secili = (secili + (a === 'down' ? 1 : -1) + G.seviyeler.length) % G.seviyeler.length;
          try { localStorage.setItem(SEVIYE_A(G.ad), String(secili)); } catch (e) { /* yok */ }
          O.pedSeridi(G.tuslar(G.seviyeler[secili])); Z.ses.dokun(secili); return true;
        }
        return false;
      },
      kur,
      guncelle(dt, t) {
        if (!S || S.bitti) return;
        S.t += dt; S.yeniT = Math.max(0, S.yeniT - dt * 1.6);
        if (S.odul) { S.odul.t += dt; O.basilar(); if (S.odul.t >= S.odul.sure) bitis(); return; }
        G.guncelle(dt, t, Z.girdi(G.izinli ? G.izinli(S.sv) : undefined), S);
      },
      ciz(K, t, durum) {
        ctx = O.ctx;
        Z.zemin();
        if (!S) { G.ciz(K, t, null); return; }
        if (S.odul) { odulCiz(K, S.odul, t); return; }
        G.ciz(K, t, S);
        if (S.toplam) Z.jetonlar(S.tur, S.toplam, t, { yeniT: S.yeniT });
        const d = Z.dolum();
        if (d) { ctx.save(); ctx.lineWidth = 8; ctx.strokeStyle = Z.R.vurgu; ctx.beginPath(); ctx.arc(W - 46, H - 46, 24, -Math.PI / 2, -Math.PI / 2 + d.k * Math.PI * 2); ctx.stroke(); ctx.restore(); }
      },
    });
  };
})();
