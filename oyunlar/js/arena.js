/* BIOBUZZ Arenası · FTC maçı gibi: önce otonom programı yaz (20 sn), sonra robotu sür (100 sn, son 20 sn son oyun).
   Mavi ittifak sensin; kırmızı robotu bilgisayar sürer. Polen ve nektar topla, kovana fırlat, çiçekleri tozlaştır, bahçene park et.
   Girişler yalnızca Patara'nın pedleri: ↑ ↓ ← → · SPACE · ENTER · sol tık · sağ tık. */
(function () {
  const O = OYUN, C = PT.C;
  const F = { x: 30, y: 30, s: 540 }, KARE = 90, HV = { x: 300, y: 300 }, HV_R = 46, KOVAN_HEDEF = 40;
  const R = 26, ON = 30, MENZIL = 190, YUK = 2;
  const PUAN = { polen: 3, nektar: 5, cicek: 2, cesit: 10, park: 10 }, OTO_KAT = 2;
  const SURE = { oto: 20, surucu: 100, son: 20 };
  const BAHCE = { mavi: { x: 30, y: 420, w: 150, h: 150 }, kirmizi: { x: 420, y: 30, w: 150, h: 150 } };
  const CICEKLER = [{ x: 210, y: 54, tur: 'elma' }, { x: 546, y: 210, tur: 'aycicegi' }, { x: 390, y: 546, tur: 'gelincik' }, { x: 54, y: 390, tur: 'lavanta' }];
  const NEKTAR_YER = [0, 60, 120, 180, 240, 300].map((d) => ({ x: HV.x + Math.cos((d * Math.PI) / 180) * 140, y: HV.y + Math.sin((d * Math.PI) / 180) * 140 }));
  const ZORLUK = [{ ad: 'Çaylak', hiz: 0.62, sapma: 0.2, dusun: 0.9 }, { ad: 'Lig', hiz: 0.8, sapma: 0.1, dusun: 0.55 }, { ad: 'Şampiyon', hiz: 0.95, sapma: 0.035, dusun: 0.3 }];
  const KOMUT = { ileri: { ok: '↑', ad: 'ileri 1 kare' }, geri: { ok: '↓', ad: 'geri 1 kare' }, sol: { ok: '←', ad: 'sola 45°' }, sag: { ok: '→', ad: 'sağa 45°' }, firlat: { ok: '⤴', ad: 'fırlat' }, birak: { ok: '✿', ad: 'çiçeğe bırak' } };
  const MAKS_KOMUT = 12;
  let zorluk = 1;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const aciFark = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const icinde = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const sure = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

  class Mac extends Phaser.Scene {
    constructor() { super('mac'); }

    create() {
      this.dokular();
      this.add.image(F.x + F.s / 2, F.y + F.s / 2, 'saha').setScale(0.5);
      this.cizgi = this.add.graphics().setDepth(5);
      this.add.image(HV.x, HV.y, 'kovan').setScale(0.5).setDepth(3);
      this.cicekler = CICEKLER.map((c) => ({ ...c, img: this.add.image(c.x, c.y, `cicek-${c.tur}-0`).setScale(0.5).setDepth(2), mavi: 0, kirmizi: 0 }));
      this.parca = this.add.particles(-50, -50, 'kivilcim', { speed: { min: 60, max: 200 }, lifespan: 600, scale: { start: 0.7, end: 0 }, emitting: false }).setDepth(20);
      // sağ panel
      const fs = (b, ek = {}) => ({ fontFamily: '"Caveat Brush", "Comic Sans MS", cursive', fontSize: `${b}px`, color: '#171411', ...ek });
      const ms = (b, ek = {}) => ({ fontFamily: '"JetBrains Mono", monospace', fontSize: `${b}px`, color: '#171411', ...ek });
      this.add.rectangle(760, 300, 360, 600, 0xfbf6e6).setDepth(0);
      this.tFaz = this.add.text(600, 28, '', ms(13, { color: '#b8741a', letterSpacing: 1 }));
      this.tSure = this.add.text(600, 44, '', fs(54));
      this.tSkor = this.add.text(600, 112, '', fs(34));
      this.tDetay = this.add.text(600, 160, '', ms(12.5, { lineSpacing: 6 }));
      this.tYuk = this.add.text(600, 330, '', ms(12.5));
      this.yukImg = [0, 1].map((i) => this.add.image(668 + i * 30, 338, 'polen').setScale(0.6).setVisible(false));
      this.tMesaj = this.add.text(600, 372, '', fs(24, { wordWrap: { width: 340 } }));
      this.tTus = this.add.text(600, 470, '', ms(11.5, { color: 'rgba(23,20,17,.7)', lineSpacing: 5 }));
      this.faz = 'menu';
      this.kur();
      this.menuGoster();
    }

    /* ── dokular: Devre Kasabası'nın mürekkep setiyle çizilir ── */
    dokular() {
      const s = this;
      O.doku(s, 'saha', F.s, F.s, (K, ctx) => {
        for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { ctx.fillStyle = (r + c) % 2 ? '#d9d6cf' : '#cfcbc3'; ctx.fillRect(c * KARE, r * KARE, KARE, KARE); }
        ctx.strokeStyle = 'rgba(23,20,17,.18)'; ctx.lineWidth = 1.5;
        for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * KARE, 0); ctx.lineTo(i * KARE, F.s); ctx.moveTo(0, i * KARE); ctx.lineTo(F.s, i * KARE); ctx.stroke(); }
        [['mavi', '#7ab8ff'], ['kirmizi', '#ef8a7a']].forEach(([k, col]) => {
          const b = BAHCE[k], x = b.x - F.x, y = b.y - F.y;
          ctx.fillStyle = PT.mix(col, '#c9e0a0', 0.55); ctx.fillRect(x, y, b.w, b.h);
          ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.strokeRect(x + 3, y + 3, b.w - 6, b.h - 6);
          for (let i = 0; i < 9; i++) K.dot(x + 18 + (i % 3) * 50 + (i * 7) % 13, y + 22 + Math.floor(i / 3) * 48, 4, '#6aa84f');
          O.yaz('BAHÇE', x + b.w / 2, y + b.h / 2 + 8, { boy: 26, hiza: 'center', renk: 'rgba(23,20,17,.35)' });
        });
        ctx.strokeStyle = C.INK; ctx.lineWidth = 6; ctx.strokeRect(3, 3, F.s - 6, F.s - 6);
      });
      O.doku(s, 'kovan', 120, 120, (K, ctx) => {
        for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) { const x = 60 + c * 22 + (r % 2 ? 11 : 0), y = 60 + r * 19; if (Math.hypot(x - 60, y - 60) < 50) O.petek(x, y, 12, (r * 5 + c * 3 + 20) % 3 !== 0, { kalin: 1.6 }); }
        K.circle(60, 60, 13, { fill: '#2b2118', w: 2.4, hatch: false });
        ctx.strokeStyle = C.INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(60, 60, 52, 0, 7); ctx.stroke();
      });
      CICEKLER.forEach((c) => [0, 1].forEach((acik) => O.doku(s, `cicek-${c.tur}-${acik}`, 70, 70, () => O.cicek(c.tur, 35, 35, { s: acik ? 0.62 : 0.85, durum: acik ? 'cicek' : 'tomurcuk', polensiz: !acik }))));
      O.doku(s, 'polen', 22, 22, (K) => K.circle(11, 11, 8, { lit: '#f4c430', w: 2, speck: { n: 10, r: 1, color: 'rgba(120,80,0,.4)' } }));
      O.doku(s, 'nektar', 24, 24, (K) => K.circle(12, 12, 9, { lit: '#f08c3a', w: 2.2, inside: () => K.dot(9, 8, 2.5, 'rgba(255,255,255,.7)') }));
      O.doku(s, 'kivilcim', 12, 12, (K) => K.dot(6, 6, 5, '#ffd84a'));
      [['mavi', '#3f7fd1'], ['kirmizi', '#d14a3f']].forEach(([k, col]) => O.doku(s, `robot-${k}`, 76, 76, (K, ctx) => {
        // tekerlekler, şasi, tampon, alım ağzı (ön = sağ), fırlatıcı
        [[14, 12], [50, 12], [14, 64], [50, 64]].forEach(([x, y]) => { ctx.fillStyle = '#2b2118'; ctx.fillRect(x - 9, y - 6, 18, 12); });
        K.shape('M12 16 L 62 16 L 62 60 L 12 60 Z', { lit: '#b9bfc9', w: 2.6, hatchK: 0.5 });
        ctx.fillStyle = col; ctx.fillRect(10, 13, 54, 6); ctx.fillRect(10, 57, 54, 6); ctx.fillRect(8, 13, 6, 50);
        K.shape('M62 22 L 72 26 L 72 50 L 62 54 Z', { lit: '#4a4f57', w: 2.2, hatch: false });
        K.circle(36, 38, 11, { lit: '#f4c430', w: 2.2, hatch: false });
        K.line('M36 38 L 54 38', { w: 5, trace: false });
        O.yaz(k === 'mavi' ? 'P' : 'R', 22, 44, { mono: true, boy: 12, renk: '#fffaf0', hiza: 'center' });
      }));
    }

    /* ── maç kurulumu ── */
    kur() {
      (this.ogeler || []).forEach((o) => o.img.destroy());
      (this.robotlar || []).forEach((r) => { r.img.destroy(); r.yukImg.forEach((i) => i.destroy()); });
      this.ogeler = [];
      NEKTAR_YER.forEach((p) => this.oge('nektar', p.x, p.y));
      for (let i = 0, n = 0; n < 12 && i < 400; i++) {
        const p = { x: F.x + 40 + Math.random() * (F.s - 80), y: F.y + 40 + Math.random() * (F.s - 80) };
        if (dist(p, HV) < 110 || icinde(p, BAHCE.mavi) || icinde(p, BAHCE.kirmizi) || CICEKLER.some((c) => dist(c, p) < 60) || this.ogeler.some((o) => dist(o, p) < 44)) continue;
        this.oge('polen', p.x, p.y); n++;
      }
      const robot = (takim, x, y, a) => {
        const r = { takim, x, y, a, v: 0, w: 0, yuk: ['polen'], bekle: 0, puan: { oto: 0, kovan: 0, cicek: 0, cesit: 0, park: 0 }, cicek: new Set(), img: this.add.image(x, y, `robot-${takim}`).setScale(0.5).setDepth(8) };
        r.yukImg = [0, 1].map(() => this.add.image(x, y, 'polen').setScale(0.42).setDepth(9).setVisible(false));
        return r;
      };
      this.robotlar = [robot('mavi', 105, 495, -Math.PI / 2), robot('kirmizi', 495, 105, Math.PI / 2)];
      [this.mavi, this.kirmizi] = this.robotlar;
      this.ucanlar = [];
      this.program = []; this.prog = null; this.ai = { hedef: null, dusun: 0, takilma: 0, son: { x: 0, y: 0 } };
      this.zaman = 0; this.ikmal = 15; this.mesaj = ''; this.mesajT = 0;
    }
    oge(tip, x, y) { const o = { tip, x, y, img: this.add.image(x, y, tip).setScale(0.5).setDepth(4) }; this.ogeler.push(o); return o; }

    menuGoster() {
      this.faz = 'menu';
      O.panel(`<small>BIOBUZZ · FTC tarzı maç · ortaokul</small><h2>BIOBUZZ Arenası</h2>
        <p>Mavi robot sensin, kırmızıyı bilgisayar sürüyor. <b>Polen ve nektarı topla, kovana fırlat</b>, çiçekleri tozlaştır, maç bitmeden bahçene park et.</p>
        ${O.tusHTML([[['↑', '↓'], 'ileri / geri'], [['←', '→'], 'sola / sağa dön (tank sürüşü)'], [['SPACE'], 'yükü kovana fırlat (menzil 190, nişan çizgisine bak)'], [['ENTER'], 'çiçeğe polen bırak (tozlaştır)']])}
        <p><b>Maç:</b> önce <b>otonom programı</b> yazarsın; robot ilk ${SURE.oto} saniyeyi kendi başına oynar ve puanlar <b>iki kat</b> sayılır. Sonra ${SURE.surucu} saniye sen sürersin; son ${SURE.son} saniye <b>son oyun</b>: bahçene park et.</p>
        <div class="bilgi">Puanlar: kovana polen ${PUAN.polen}, nektar ${PUAN.nektar} · çiçeğe polen ${PUAN.cicek} · 4 farklı çiçek (çeşitlilik) +${PUAN.cesit} · park +${PUAN.park}</div>
        <div class="secenek">${ZORLUK.map((z, i) => `<span class="${i === zorluk ? 'on' : ''}">Rakip: ${z.ad}</span>`).join('')}</div>
        <p>← → ile rakibi seç.</p><p class="basla">SPACE ya da ENTER: otonom planına geç</p>`);
    }

    /* ═════════ döngü ═════════ */
    update(time, delta) {
      const dt = Math.min(0.05, delta / 1000), basilar = O.kareAl(), b = (a) => basilar.some((x) => x.a === a);
      this.kilit = Math.max(0, (this.kilit || 0) - dt);
      if (this.kilit > 0) basilar.length = 0;
      if (this.faz === 'menu') {
        if (b('left') || b('right')) { zorluk = (zorluk + (b('right') ? 1 : 2)) % 3; O.ses.tik(); this.menuGoster(); }
        else if (b('space') || b('enter') || b('click')) { O.panel(null); O.ses.pop(); this.kur(); this.faz = 'plan'; this.kilit = 0.2; }
      } else if (this.faz === 'plan') this.plan(basilar);
      else if (this.faz === 'oto' || this.faz === 'surucu') this.oyna(dt, basilar);
      else if (this.faz === 'gecis') { this.zaman -= dt; if (this.zaman <= 0) { this.faz = 'surucu'; this.zaman = SURE.surucu; this.duyur('Sürücüler, başlayın!'); O.ses.zafer(); } }
      else if (this.faz === 'bitti') { if (b('space') || b('click')) { O.panel(null); O.ses.pop(); this.kur(); this.faz = 'plan'; this.kilit = 0.2; } else if (b('enter')) location.href = './'; }
      this.ciz(dt, time / 1000);
    }

    plan(basilar) {
      for (const x of basilar) {
        const k = { up: 'ileri', down: 'geri', left: 'sol', right: 'sag', space: 'firlat', rclick: 'birak' }[x.a];
        if (k) { if (this.program.length < MAKS_KOMUT) { this.program.push(k); O.ses.tik(); } else this.duyur(`En çok ${MAKS_KOMUT} komut.`); }
        else if (x.a === 'click') { this.program.pop(); O.ses.pop(); }
        else if (x.a === 'enter') { this.faz = 'oto'; this.zaman = SURE.oto; this.prog = { i: 0, kalan: 0, aktif: null }; this.duyur('Otonom başladı: robot programını çalıştırıyor.'); O.ses.zafer(); return; }
      }
    }

    /* ── maç ── */
    oyna(dt, basilar) {
      this.zaman -= dt;
      const M = this.mavi;
      if (this.faz === 'oto') this.otonom(M, dt);
      else {
        const hedefV = (O.basili('up') ? 190 : 0) - (O.basili('down') ? 130 : 0);
        M.v += (hedefV - M.v) * Math.min(1, dt * 8);
        M.w = (O.basili('right') ? 2.8 : 0) - (O.basili('left') ? 2.8 : 0);
        for (const x of basilar) { if (x.a === 'space' || x.a === 'click') this.firlat(M); if (x.a === 'enter' || x.a === 'rclick') this.birak(M); }
        this.ikmal -= dt;
        if (this.ikmal <= 0) { this.ikmal = 15; this.ikmalYap(); }
      }
      this.yapay(this.kirmizi, dt);
      this.robotlar.forEach((r) => this.hareket(r, dt));
      this.carpisma();
      this.robotlar.forEach((r) => this.al(r));
      this.ucus(dt);
      if (this.zaman <= 0) {
        if (this.faz === 'oto') { this.faz = 'gecis'; this.zaman = 2.2; this.robotlar.forEach((r) => { r.v = 0; r.w = 0; }); this.duyur('Otonom bitti. Sürücü fazı geliyor…'); }
        else this.bitir();
      } else if (this.faz === 'surucu' && this.zaman <= SURE.son && !this.sonOyun) { this.sonOyun = true; this.duyur('SON OYUN! Bahçene park et: +10'); O.ses.zafer(); }
    }

    /* otonom: komutları sırayla uygula */
    otonom(r, dt) {
      const P = this.prog;
      if (!P.aktif) {
        if (P.i >= this.program.length) { r.v = 0; r.w = 0; return; }
        const k = this.program[P.i++];
        P.aktif = k; P.bas = { x: r.x, y: r.y, a: r.a };
        P.kalan = k === 'ileri' || k === 'geri' ? KARE / 150 : k === 'sol' || k === 'sag' ? (Math.PI / 4) / 2.6 : 0.5;
        if (k === 'firlat') this.firlat(r);
        if (k === 'birak') this.birak(r);
      }
      const k = P.aktif;
      r.v = k === 'ileri' ? 150 : k === 'geri' ? -150 : 0;
      r.w = k === 'sag' ? 2.6 : k === 'sol' ? -2.6 : 0;
      P.kalan -= dt;
      if (P.kalan <= 0) {
        if (k === 'sol' || k === 'sag') r.a = P.bas.a + (k === 'sag' ? 1 : -1) * Math.PI / 4; // açı tam 45° kalsın
        r.v = 0; r.w = 0; P.aktif = null;
      }
    }

    hareket(r, dt) {
      if (!icinde(r, BAHCE[r.takim])) r.cikti = true;
      r.a += r.w * dt;
      r.x += Math.cos(r.a) * r.v * dt; r.y += Math.sin(r.a) * r.v * dt;
      r.bekle = Math.max(0, r.bekle - dt);
    }
    carpisma() {
      const itt = (r, c, rr) => { const d = dist(r, c); if (d < rr && d > 0.01) { r.x = c.x + ((r.x - c.x) / d) * rr; r.y = c.y + ((r.y - c.y) / d) * rr; } };
      this.robotlar.forEach((r) => {
        itt(r, HV, HV_R + R);
        this.cicekler.forEach((c) => itt(r, c, 22 + R));
        r.x = Math.max(F.x + R, Math.min(F.x + F.s - R, r.x)); r.y = Math.max(F.y + R, Math.min(F.y + F.s - R, r.y));
      });
      const [a, b] = this.robotlar, d = dist(a, b);
      if (d < 2 * R && d > 0.01) { const k = (2 * R - d) / 2, ux = (a.x - b.x) / d, uy = (a.y - b.y) / d; a.x += ux * k; a.y += uy * k; b.x -= ux * k; b.y -= uy * k; }
    }
    on(r) { return { x: r.x + Math.cos(r.a) * ON, y: r.y + Math.sin(r.a) * ON }; }
    al(r) {
      if (r.yuk.length >= YUK) return;
      const p = this.on(r);
      const o = this.ogeler.find((x) => dist(x, p) < 24);
      if (!o) return;
      r.yuk.push(o.tip); o.img.destroy(); this.ogeler.splice(this.ogeler.indexOf(o), 1);
      if (r.takim === 'mavi') O.ses.pop();
    }
    nisan(r) { return { x: r.x + Math.cos(r.a) * (ON + MENZIL), y: r.y + Math.sin(r.a) * (ON + MENZIL) }; }
    firlat(r) {
      if (!r.yuk.length || r.bekle > 0) { if (r.takim === 'mavi' && !r.yuk.length) this.duyur('Yük yok: önce polen ya da nektar topla.'); return; }
      const tip = r.yuk.shift(), bas = this.on(r), son = this.nisan(r);
      r.bekle = 0.45;
      const img = this.add.image(bas.x, bas.y, tip).setScale(0.5).setDepth(15);
      this.ucanlar.push({ tip, r, bas, son, t: 0, T: 0.6, img, oto: this.faz === 'oto' });
      O.ton(r.takim === 'mavi' ? 300 : 240, 0.18, 'triangle', 0.08, 0, 2.2);
    }
    ucus(dt) {
      this.ucanlar = this.ucanlar.filter((u) => {
        u.t += dt; const f = Math.min(1, u.t / u.T);
        u.img.setPosition(u.bas.x + (u.son.x - u.bas.x) * f, u.bas.y + (u.son.y - u.bas.y) * f).setScale(0.5 + Math.sin(f * Math.PI) * 0.7);
        if (f < 1) return true;
        u.img.destroy();
        if (dist(u.son, HV) < KOVAN_HEDEF) {
          const p = PUAN[u.tip] * (u.oto ? OTO_KAT : 1);
          u.r.puan[u.oto ? 'oto' : 'kovan'] += p;
          this.parca.explode(14, HV.x, HV.y);
          if (u.r.takim === 'mavi') { O.ses.iyi(); this.duyur(`Kovana ${u.tip === 'nektar' ? 'nektar' : 'polen'}! +${p}${u.oto ? ' (otonom ×2)' : ''}`); }
          else this.duyur(`Kırmızı kovana attı: +${p}`, true);
        } else {
          const x = Math.max(F.x + 14, Math.min(F.x + F.s - 14, u.son.x)), y = Math.max(F.y + 14, Math.min(F.y + F.s - 14, u.son.y));
          const p = dist({ x, y }, HV) < HV_R + 10 ? { x: HV.x + ((x - HV.x) / (dist({ x, y }, HV) || 1)) * (HV_R + 16), y: HV.y + ((y - HV.y) / (dist({ x, y }, HV) || 1)) * (HV_R + 16) } : { x, y };
          this.oge(u.tip, p.x, p.y);
          if (u.r.takim === 'mavi') { O.ses.kotu(); this.duyur('Iska! Kovanın ortasına nişan al: çizginin ucu kovanın içinde olmalı.'); }
        }
        return false;
      });
    }
    birak(r) {
      const p = this.on(r), c = this.cicekler.find((x) => dist(x, p) < 48);
      if (!c) { if (r.takim === 'mavi') this.duyur('Yakında çiçek yok: önünü bir çiçeğe çevir.'); return; }
      const i = r.yuk.indexOf('polen');
      if (i < 0) { if (r.takim === 'mavi') this.duyur('Çiçeğe polen gerekir; nektar kovana gider.'); return; }
      r.yuk.splice(i, 1); c[r.takim]++; r.cicek.add(c.tur);
      const oto = this.faz === 'oto', p2 = PUAN.cicek * (oto ? OTO_KAT : 1);
      r.puan[oto ? 'oto' : 'cicek'] += p2;
      c.img.setTexture(`cicek-${c.tur}-1`); this.tweens.add({ targets: c.img, scale: 0.62, yoyo: true, duration: 180 });
      this.parca.explode(8, c.x, c.y);
      let ek = '';
      if (r.cicek.size === 4 && !r.puan.cesit) { r.puan.cesit = PUAN.cesit; ek = ` · 4 tür çiçek: çeşitlilik +${PUAN.cesit}!`; }
      if (r.takim === 'mavi') { O.ses.iyi(); this.duyur(`Tozlaştırdın: +${p2}${ek}`); } else if (ek) this.duyur(`Kırmızı çeşitlilik bonusu aldı`, true);
    }
    ikmalYap() {
      // insan oyuncular sahaya yeni polen verir (FTC'deki gibi)
      [[300, F.y + 26], [300, F.y + F.s - 26], [F.x + 26, 220], [F.x + F.s - 26, 380]].forEach((p) => { if (!this.ogeler.some((o) => dist(o, p) < 30)) this.oge('polen', p.x, p.y); });
      this.duyur('İnsan oyuncular sahaya polen verdi.');
    }

    /* ── kırmızı robot: basit ama kararlı bir strateji ── */
    yapay(r, dt) {
      if (this.faz === 'gecis') return;
      const Z = ZORLUK[zorluk], A = this.ai, hiz = 190 * Z.hiz * (this.faz === 'oto' ? 0.6 : 1); // otonomda robotlar daha temkinli
      A.dusun -= dt;
      const sonOyun = this.faz === 'surucu' && this.zaman < 14;
      if (A.dusun <= 0 || !A.hedef) {
        A.dusun = Z.dusun;
        if (sonOyun) A.hedef = { tip: 'park', x: 495, y: 105 };
        else if (r.yuk.length && (r.yuk.length >= YUK || !this.ogeler.length || (r.yuk.includes('polen') && Math.random() < 0.15))) {
          const cicekHedef = r.yuk.includes('polen') && r.cicek.size < 4 && Math.random() < 0.35 && this.cicekler.filter((c) => !r.cicek.has(c.tur)).sort((a, b) => dist(a, r) - dist(b, r))[0];
          if (cicekHedef) A.hedef = { tip: 'cicek', x: cicekHedef.x, y: cicekHedef.y };
          else { const d = dist(r, HV) || 1, rr = ON + MENZIL; let x = HV.x + ((r.x - HV.x) / d) * rr, y = HV.y + ((r.y - HV.y) / d) * rr; x = Math.max(F.x + R + 4, Math.min(F.x + F.s - R - 4, x)); y = Math.max(F.y + R + 4, Math.min(F.y + F.s - R - 4, y)); if (Math.abs(dist({ x, y }, HV) - rr) > 20) { const a = Math.atan2(y - HV.y, x - HV.x) + 0.4; x = HV.x + Math.cos(a) * rr; y = HV.y + Math.sin(a) * rr; } A.hedef = { tip: 'atis', x, y }; }
        } else if (this.ogeler.length) {
          const o = this.ogeler.slice().sort((a, b) => dist(a, r) - (a.tip === 'nektar' ? 60 : 0) - (dist(b, r) - (b.tip === 'nektar' ? 60 : 0)))[0];
          A.hedef = { tip: 'al', x: o.x, y: o.y };
        } else A.hedef = { tip: 'bekle', x: 450, y: 250 };
      }
      const H = A.hedef, nokta = H.tip === 'al' || H.tip === 'cicek' ? this.on(r) : r, d = dist(nokta, H);
      // yol kovanın içinden geçiyorsa yanından dolaş: kovanın kenarında bir ara noktaya yönel
      let hx = H.x, hy = H.y;
      const sx = H.x - r.x, sy = H.y - r.y, L2 = sx * sx + sy * sy || 1, u = Math.max(0, Math.min(1, ((HV.x - r.x) * sx + (HV.y - r.y) * sy) / L2));
      if (dist({ x: r.x + sx * u, y: r.y + sy * u }, HV) < HV_R + R + 12 && u > 0.05 && u < 0.95) {
        let nx = -sy, ny = sx; const k = Math.hypot(nx, ny) || 1; nx /= k; ny /= k;
        if ((r.x - HV.x) * nx + (r.y - HV.y) * ny < 0) { nx = -nx; ny = -ny; }
        hx = HV.x + nx * (HV_R + R + 40); hy = HV.y + ny * (HV_R + R + 40);
      }
      const yon = Math.atan2(hy - r.y, hx - r.x);
      if (H.tip === 'atis' && d < 14) {
        const hedefA = Math.atan2(HV.y - r.y, HV.x - r.x) + (A.sapma ?? (A.sapma = (Math.random() - 0.5) * 2 * Z.sapma));
        const fa = aciFark(r.a, hedefA); r.v = 0; r.w = Math.sign(fa) * Math.min(2.6, Math.abs(fa) * 8);
        if (Math.abs(fa) < 0.04) { this.firlat(r); A.sapma = undefined; A.hedef = null; }
        return;
      }
      if (H.tip === 'cicek' && d < 40) { r.v = 0; const fa = aciFark(r.a, Math.atan2(H.y - r.y, H.x - r.x)); r.w = Math.sign(fa) * Math.min(2.6, Math.abs(fa) * 8); if (Math.abs(fa) < 0.08) { this.birak(r); A.hedef = null; } return; }
      if (H.tip === 'park' && d < 10) { r.v = 0; r.w = 0; return; }
      const fa = aciFark(r.a, yon);
      r.w = Math.sign(fa) * Math.min(2.6 * Z.hiz + 0.4, Math.abs(fa) * 6);
      r.v = Math.abs(fa) < 0.5 ? Math.min(hiz, d * 4 + 30) : Math.abs(fa) < 1.2 ? hiz * 0.3 : 0;
      // takılırsa geri çekil
      A.takilma = dist(r, A.son) < 0.4 && r.v > 20 ? A.takilma + dt : 0; A.son = { x: r.x, y: r.y };
      if (A.takilma > 0.8) { r.v = -120; r.w = 2; A.takilma = 0; A.hedef = null; A.dusun = 0.5; }
      if (H.tip === 'al' && !this.ogeler.some((o) => o.x === H.x && o.y === H.y)) A.hedef = null;
    }

    duyur(s, rakip) { this.mesaj = s; this.mesajT = 3.5; this.mesajRakip = !!rakip; }
    toplam(r) { return Object.values(r.puan).reduce((a, b) => a + b, 0); }

    bitir() {
      this.faz = 'bitti';
      this.robotlar.forEach((r) => { r.v = 0; r.w = 0; if (r.cikti && icinde(r, BAHCE[r.takim])) r.puan.park = PUAN.park; }); // park: bahçeden çıkıp geri dönene
      const m = this.toplam(this.mavi), k = this.toplam(this.kirmizi), sonuc = m > k ? 'Mavi ittifak kazandı!' : m < k ? 'Kırmızı ittifak kazandı' : 'Berabere!';
      m >= k ? O.ses.zafer() : O.ses.kotu();
      const satir = (ad, key) => `<tr><td>${ad}</td><td>${this.mavi.puan[key]}</td><td>${this.kirmizi.puan[key]}</td></tr>`;
      O.panel(`<small>Maç bitti · rakip ${ZORLUK[zorluk].ad}</small><h2>${sonuc}</h2><p style="font-size:30px;font-family:var(--brush);margin:0">Mavi ${m} · ${k} Kırmızı</p>
        <table style="width:100%;border-collapse:collapse;font-family:var(--mono);font-size:13px;margin:8px 0">
        <tr style="text-align:left;border-bottom:2px solid var(--ink)"><th>Puan</th><th>Mavi</th><th>Kırmızı</th></tr>
        ${satir('Otonom (×2)', 'oto')}${satir('Kovan', 'kovan')}${satir('Çiçek', 'cicek')}${satir('Çeşitlilik', 'cesit')}${satir('Park', 'park')}</table>
        <div class="bilgi"><b>Mühendis notu:</b> ${this.not(m, k)}</div>
        <p class="basla">SPACE: yeni maç · ENTER: oyun listesi</p>`);
      this.kilit = 1;
    }
    not() {
      const M = this.mavi.puan;
      if (!M.oto) return 'Otonom fazında puan alamadın. Robot önceden yüklü bir polenle başlar: programına "ileri" ve "fırlat" komutları ekleyip nişan çizgisinin ucunu kovana getirmeyi dene. Otonom puanları iki kat sayılır!';
      if (!M.park) return 'Son oyunda bahçene park etmek 10 puan. Son 20 saniyede bahçe yönüne dön.';
      if (!M.cesit) return 'Dört farklı çiçeği tozlaştırırsan 10 puanlık çeşitlilik bonusu alırsın: gerçek bahçelerde de arılar için çiçek çeşitliliği önemlidir.';
      return 'Harika strateji! Bir sonraki maçta daha zor rakibi dene ya da otonom programını kısaltıp daha çok puan almaya çalış.';
    }

    /* ── çizim ── */
    ciz(dt, t) {
      const g = this.cizgi; g.clear();
      this.robotlar.forEach((r) => {
        r.img.setPosition(r.x, r.y).setRotation(r.a);
        r.yukImg.forEach((im, i) => { const tip = r.yuk[i]; im.setVisible(!!tip); if (tip) im.setTexture(tip).setPosition(r.x + Math.cos(r.a + Math.PI) * 4 + Math.cos(r.a + Math.PI / 2) * (i ? 9 : -9), r.y + Math.sin(r.a + Math.PI) * 4 + Math.sin(r.a + Math.PI / 2) * (i ? 9 : -9)); });
      });
      const M = this.mavi;
      // nişan çizgisi: yük varken
      if (M.yuk.length && (this.faz === 'surucu' || this.faz === 'oto')) {
        const a = this.on(M), b = this.nisan(M), ic = dist(b, HV) < KOVAN_HEDEF;
        g.lineStyle(3, ic ? 0x3a9a3a : 0x171411, ic ? 0.9 : 0.35);
        for (let i = 0; i < 14; i++) { const f0 = i / 14, f1 = (i + 0.5) / 14; g.lineBetween(a.x + (b.x - a.x) * f0, a.y + (b.y - a.y) * f0, a.x + (b.x - a.x) * f1, a.y + (b.y - a.y) * f1); }
        g.lineStyle(3, ic ? 0x3a9a3a : 0x171411, ic ? 1 : 0.5); g.strokeCircle(b.x, b.y, 10);
      }
      // son oyun: bahçe yanıp söner
      if (this.sonOyun && this.faz === 'surucu') { const B = BAHCE.mavi; g.lineStyle(6, 0x3f7fd1, 0.5 + 0.5 * Math.sin(t * 8)); g.strokeRect(B.x + 4, B.y + 4, B.w - 8, B.h - 8); }
      // plan: hayalet yol
      if (this.faz === 'plan') this.hayalet(g);
      // sağ panel yazıları
      const faz = { menu: 'BIOBUZZ ARENASI', plan: 'OTONOM PLANI', oto: 'OTONOM', gecis: 'GEÇİŞ', surucu: this.sonOyun ? 'SON OYUN' : 'SÜRÜCÜ FAZI', bitti: 'MAÇ BİTTİ' }[this.faz];
      this.tFaz.setText(faz);
      this.tSure.setText(this.faz === 'plan' ? `${this.program.length}/${MAKS_KOMUT} komut` : this.faz === 'oto' || this.faz === 'surucu' || this.faz === 'gecis' ? sure(Math.ceil(this.zaman)) : '').setFontSize(this.faz === 'plan' ? 38 : 54).setColor(this.sonOyun && this.faz === 'surucu' ? '#c4432b' : '#171411');
      const m = this.toplam(M), k = this.toplam(this.kirmizi);
      this.tSkor.setText(`Mavi ${m}  ·  ${k} Kırmızı`);
      if (this.faz === 'plan') {
        this.tDetay.setText(this.program.length ? this.program.map((c, i) => `${String(i + 1).padStart(2, ' ')}. ${KOMUT[c].ok}  ${KOMUT[c].ad}`).join('\n') : 'Henüz komut yok.\nRobot önceden yüklü 1 polenle başlar.\nSoldaki kesik çizgi programının yolunu,\nyeşil daire kovana giden atışı gösterir.');
        this.tTus.setText('↑ ileri  ↓ geri  ← sola 45°  → sağa 45°\nSPACE fırlat  SAĞ TIK çiçeğe bırak\nSOL TIK son komutu sil\nENTER otonomu başlat');
      } else {
        const P = M.puan;
        this.tDetay.setText(`Otonom ×2   ${P.oto}\nKovan       ${P.kovan}\nÇiçek       ${P.cicek}\nÇeşitlilik  ${P.cesit}   (${M.cicek.size}/4 tür)\nPark        ${P.park}`);
        this.tTus.setText('↑ ↓ ileri / geri   ← → dön\nSPACE kovana fırlat\nENTER çiçeğe polen bırak\n\nNişan çizgisi yeşilse atış kovana gider.');
      }
      this.tYuk.setText(this.faz === 'plan' ? '' : 'Yük:');
      this.yukImg.forEach((im, i) => { const tip = M.yuk[i]; im.setVisible(this.faz !== 'plan' && !!tip); if (tip) im.setTexture(tip); });
      this.mesajT -= dt;
      this.tMesaj.setText(this.mesajT > 0 ? this.mesaj : '').setColor(this.mesajRakip ? '#c4432b' : '#171411');
    }
    /* programı çalıştırmadan önce yolunu göster (çarpışmasız tahmin) */
    hayalet(g) {
      let x = this.mavi.x, y = this.mavi.y, a = this.mavi.a, yuk = this.mavi.yuk.length;
      g.lineStyle(4, 0x3f7fd1, 0.7); g.beginPath(); g.moveTo(x, y);
      for (const c of this.program) {
        if (c === 'ileri' || c === 'geri') { const s = c === 'ileri' ? 1 : -1; x = Math.max(F.x + R, Math.min(F.x + F.s - R, x + Math.cos(a) * KARE * s)); y = Math.max(F.y + R, Math.min(F.y + F.s - R, y + Math.sin(a) * KARE * s)); g.lineTo(x, y); }
        else if (c === 'sol' || c === 'sag') a += (c === 'sag' ? 1 : -1) * Math.PI / 4;
      }
      g.strokePath();
      x = this.mavi.x; y = this.mavi.y; a = this.mavi.a;
      for (const c of this.program) {
        if (c === 'ileri' || c === 'geri') { const s = c === 'ileri' ? 1 : -1; x = Math.max(F.x + R, Math.min(F.x + F.s - R, x + Math.cos(a) * KARE * s)); y = Math.max(F.y + R, Math.min(F.y + F.s - R, y + Math.sin(a) * KARE * s)); }
        else if (c === 'sol' || c === 'sag') a += (c === 'sag' ? 1 : -1) * Math.PI / 4;
        else if (c === 'firlat' && yuk > 0) { yuk--; const bx = x + Math.cos(a) * (ON + MENZIL), by = y + Math.sin(a) * (ON + MENZIL), ic = dist({ x: bx, y: by }, HV) < KOVAN_HEDEF; g.lineStyle(3, ic ? 0x3a9a3a : 0x8a7f72, 0.9); g.lineBetween(x, y, bx, by); g.strokeCircle(bx, by, 12); }
      }
      // hayalet robot: son konum
      g.lineStyle(3, 0x3f7fd1, 0.8); g.strokeRect(x - 18, y - 18, 36, 36); g.lineBetween(x, y, x + Math.cos(a) * 26, y + Math.sin(a) * 26);
    }
  }

  O.pedSeridi(['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick']);
  const basla = () => {
    window.__oyun = new Phaser.Game({
      type: Phaser.AUTO, parent: 'kok', width: 960, height: 600, backgroundColor: '#fbf6e6',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      input: { keyboard: false, mouse: false, touch: false }, // girişi ortak.js okur (Patara pedleri)
      scene: [Mac], banner: false,
    });
  };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(basla);
})();
