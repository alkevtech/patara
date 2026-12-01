/* BIOBUZZ Arenası · FIRST Tech Challenge 2026–27 "BIOBUZZ presented by RTX" sahasının yayın kamerası açısından 3B canlandırması.
   Bütün ölçüler Yarışma Kılavuzu'ndan (TU11, Bölüm 9–10), inç cinsinden: 144 × 144 in saha, 36 karo, ortada iki kovanlı HIVE çerçevesi
   (49,5 in geniş, pivot 44 in yükseklikte, hücreler 18,8 in arayla, ağız 20 × 14 in), duvarlarda 4 ÇİÇEK (üst ağız 21,5 in),
   köşelerde 23 in BAHÇE şeritleri, 23 × 11 in YÜKLEME BÖLGELERİ. 40 polen (2,8 in), 8 + 8 nektar (3,6 in).
   Phaser: Matter fizik motoru yerdeki topları ve robotları yürütür (robot topu iter, top yuvarlanır); fırlatılan top 3B balistik
   uçar (g = 386 in/s²) ve hücrenin ağzından düşerse girer; kovan devrilmesi tween ile tahterevalli gibi döner; partiküller, kamera sarsıntısı.
   Sadeleştirme: kovan, yukarı bakan hücrede ≥ 7 yük birimi olunca devrilir (polen 1, nektar 2); fırlatıcı sabit hızla atar.
   Mavi 1 sensin (Patara pedleri); Mavi 2, Kırmızı 1 ve Kırmızı 2'yi bilgisayar sürer. */
(function () {
  const O = OYUN;
  const W = 1280, H = 720;
  /* ── ölçüler (inç) ── */
  const SAHA = 144, KARO = 24, PX = 4; // Matter dünyasında 1 inç = 4 birim
  const PIVOT = { v: 72, z: 44 }, KOL = 9.4, EGIM = (28 * Math.PI) / 180;
  const KOVAN_U = { kirmizi: 60, mavi: 84 }, HUCRE = { w: 20, d: 12, h: 14 };
  const CERCEVE_U = [47.3, 96.7], CERCEVE_V = [52.5, 91.5], CERCEVE_Z = 46;
  const CICEKLER = [{ u: 48, v: 4.5, tur: 'elma' }, { u: 139.5, v: 48, tur: 'aycicegi' }, { u: 96, v: 139.5, tur: 'gelincik' }, { u: 4.5, v: 96, tur: 'lavanta' }];
  const CICEK_R = 4.5, CICEK_UST = 21.5, CICEK_ORTA = 13, CICEK_KAP = 6;
  const BAHCE = { mavi: { u0: 121, u1: 144, v0: 0, v1: 3 }, kirmizi: { u0: 0, u1: 23, v0: 141, v1: 144 } };
  const YUKLEME = { kirmizi: { u0: 0, u1: 11, v0: 24, v1: 47 }, mavi: { u0: 133, u1: 144, v0: 97, v1: 120 } };
  const ROBOT_YARI = 9, ON_ALIM = [8, 14.5], KAPASITE = 4;
  const TOP_R = { polen: 1.4, nektar: 1.8 }, AGIRLIK = { polen: 1, nektar: 2 }, ESIK = 7;
  const G = 386, ATIS = { vh: 104, vz: 182, z0: 16, on: 5 };
  const PUAN = { leave: 3, parkOto: 5, park: 5, tip: 20, hucre: 2, altNektar: 5, cicek: 2, bahce: 1, buyukFaul: 20 };
  const SURE = { oto: 30, gecis: 8, teleop: 120 };
  const ZORLUK = [{ ad: 'Çaylak', hiz: 0.6, sapma: 0.09, dusun: 0.9 }, { ad: 'Lig', hiz: 0.78, sapma: 0.045, dusun: 0.55 }, { ad: 'Şampiyon', hiz: 0.92, sapma: 0.015, dusun: 0.3 }];
  const KOMUT = { ileri: { ok: '↑', ad: 'ileri 1 karo (24 in)' }, geri: { ok: '↓', ad: 'geri 1 karo' }, sol: { ok: '←', ad: 'sola 15°' }, sag: { ok: '→', ad: 'sağa 15°' }, firlat: { ok: '⤴', ad: 'fırlat' }, cek: { ok: '✿', ad: 'çiçekten polen çek' } };
  const MAKS_KOMUT = 16, DONUS = Math.PI / 12;
  const R = { mavi: 0x2f6fd6, kirmizi: 0xd33a2c, polen: 0xf3c623, metal: 0xb9c0c9, koyu: 0x2b2f36 };
  let zorluk = 1;
  const rakip = (t) => (t === 'mavi' ? 'kirmizi' : 'mavi');
  const icinde = (p, z, pay = 0) => p.u >= z.u0 - pay && p.u <= z.u1 + pay && p.v >= z.v0 - pay && p.v <= z.v1 + pay;
  const dist = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);
  const aciFark = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const sure = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const kendiYaninda = (t, p) => (t === 'mavi' ? p.u >= 72 : p.u <= 72); // AUTO'da A–C kırmızı, D–F mavi sütunlar

  /* ── yayın kamerası izdüşümü: v = 0 uzak duvar, v = 144 seyirci tarafı ── */
  const K = 5.6, olc = (v) => 0.8 + 0.2 * (v / SAHA);
  const P = (u, v, z = 0) => { const s = olc(v); return { x: W / 2 + (u - 72) * K * s, y: 132 + v * 3.2 - z * K * s * 0.8, s }; };

  /* hücrenin konumu: t = +1 uzak hücre yukarıda, -1 yakın hücre yukarıda */
  const hucreKonum = (takim, h, t) => { const a = t * EGIM, sg = h === 'uzak' ? -1 : 1; return { u: KOVAN_U[takim], v: PIVOT.v + sg * KOL * Math.cos(a), z: PIVOT.z - sg * KOL * Math.sin(a) }; };

  /* fırlatıcının menzili: hücre ağzına (z = 55,4 in) inerken yatay uzaklık (robot merkezinden) */
  const AGIZ_Z = PIVOT.z + KOL * Math.sin(EGIM) + HUCRE.h / 2;
  const MENZIL = (() => { let z = ATIS.z0, vz = ATIS.vz, x = ATIS.on; for (let i = 0; i < 2000; i++) { const dt = 1 / 600; x += ATIS.vh * dt; vz -= G * dt; z += vz * dt; if (vz < 0 && z <= AGIZ_Z) return x; } return 70; })();

  class Mac extends Phaser.Scene {
    constructor() { super('mac'); }

    create() {
      this.zemin = this.add.graphics().setDepth(0);
      this.g = this.add.graphics().setDepth(5);
      this.ust = this.add.graphics().setDepth(30);
      this.panelG = this.add.graphics().setDepth(40);
      this.zeminCiz();
      // Phaser parçacıkları: devirmede ve skorda
      const t = this.make.graphics({ x: 0, y: 0, add: false }); t.fillStyle(0xffe27a, 1).fillCircle(6, 6, 6); t.generateTexture('kivilcim', 12, 12); t.destroy();
      this.parca = this.add.particles(-50, -50, 'kivilcim', { speed: { min: 80, max: 260 }, lifespan: 700, scale: { start: 0.8, end: 0 }, gravityY: 300, emitting: false }).setDepth(35);
      const ms = (b, ek = {}) => ({ fontFamily: '"JetBrains Mono", monospace', fontSize: `${b}px`, color: '#fffaf0', ...ek });
      const fs = (b, ek = {}) => ({ fontFamily: '"Caveat Brush", "Comic Sans MS", cursive', fontSize: `${b}px`, color: '#171411', ...ek });
      this.tSure = this.add.text(W / 2, 14, '', ms(30, { fontStyle: 'bold' })).setOrigin(0.5, 0).setDepth(41);
      this.tFaz = this.add.text(W / 2, 50, '', ms(12, { color: '#ffd84a' })).setOrigin(0.5, 0).setDepth(41);
      this.tKirmizi = this.add.text(W / 2 - 112, 12, '', ms(38, { fontStyle: 'bold' })).setOrigin(1, 0).setDepth(41);
      this.tMavi = this.add.text(W / 2 + 112, 12, '', ms(38, { fontStyle: 'bold' })).setOrigin(0, 0).setDepth(41);
      this.tKirmiziAlt = this.add.text(W / 2 - 112, 56, '', ms(11)).setOrigin(1, 0).setDepth(41);
      this.tMaviAlt = this.add.text(W / 2 + 112, 56, '', ms(11)).setOrigin(0, 0).setDepth(41);
      this.tMesaj = this.add.text(W / 2, H - 58, '', fs(24, { align: 'center', wordWrap: { width: 900 } })).setOrigin(0.5, 0).setDepth(41);
      this.tTus = this.add.text(W / 2, H - 22, '', ms(11.5, { color: 'rgba(23,20,17,.75)' })).setOrigin(0.5, 0).setDepth(41);
      this.tPlan = this.add.text(W - 18, 96, '', ms(12.5, { color: '#171411', align: 'left', lineSpacing: 4, backgroundColor: 'rgba(255,250,240,0.92)', padding: { x: 10, y: 8 } })).setOrigin(1, 0).setDepth(41);
      this.etiket = [0, 1, 2, 3].map(() => this.add.text(0, 0, '', ms(11, { backgroundColor: '#171411', padding: { x: 5, y: 2 } })).setOrigin(0.5, 1).setDepth(36));
      this.faz = 'menu';
      this.kur();
      this.menuGoster();
    }

    /* ── zemin: karolar, bantlar, bahçeler, yükleme bölgeleri, ittifak alanları (bir kez çizilir) ── */
    zeminCiz() {
      const g = this.zemin;
      g.fillStyle(0xf1eadc, 1).fillRect(0, 0, W, H);
      // ittifak alanları (saha dışında, yan duvarlarda)
      [['kirmizi', -40, -4], ['mavi', SAHA + 4, SAHA + 40]].forEach(([t, u0, u1]) => this.dortgen(g, [[u0, 34], [u1, 34], [u1, 110], [u0, 110]], 0, R[t], 0.18));
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
        this.dortgen(g, [[c * KARO, r * KARO], [(c + 1) * KARO, r * KARO], [(c + 1) * KARO, (r + 1) * KARO], [c * KARO, (r + 1) * KARO]], 0, (r + c) % 2 ? 0x8d9097 : 0x878a91, 1);
      }
      g.lineStyle(1.2, 0x5f6268, 0.8);
      for (let i = 0; i <= 6; i++) { const a = P(i * KARO, 0), b = P(i * KARO, SAHA), c = P(0, i * KARO), d = P(SAHA, i * KARO); g.lineBetween(a.x, a.y, b.x, b.y); g.lineBetween(c.x, c.y, d.x, d.y); }
      // bantlar: yükleme bölgeleri ve bahçeler
      ['kirmizi', 'mavi'].forEach((t) => {
        const z = YUKLEME[t]; this.dortgen(g, [[z.u0, z.v0], [z.u1, z.v0], [z.u1, z.v1], [z.u0, z.v1]], 0, R[t], 0.22); this.bant(g, z, R[t]);
        const b = BAHCE[t]; this.dortgen(g, [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]], 0, 0x7fb35a, 0.85); this.bant(g, b, R[t]);
      });
      // uzak duvar ve yan duvarlar (alüminyum çerçeve + şeffaf panel), 12 in
      this.duvar(g, [0, 0], [SAHA, 0]); this.duvar(g, [0, 0], [0, SAHA]); this.duvar(g, [SAHA, 0], [SAHA, SAHA]);
    }
    dortgen(g, pts, z, renk, alfa) { g.fillStyle(renk, alfa); g.fillPoints(pts.map(([u, v]) => P(u, v, z)), true); }
    bant(g, z, renk) { g.lineStyle(3, renk, 1); g.strokePoints([P(z.u0, z.v0), P(z.u1, z.v0), P(z.u1, z.v1), P(z.u0, z.v1)], true); }
    duvar(g, [u0, v0], [u1, v1], alfa = 1) {
      const a = P(u0, v0), b = P(u1, v1), c = P(u1, v1, 12), d = P(u0, v0, 12);
      g.fillStyle(0xdfe7ee, 0.35 * alfa).fillPoints([a, b, c, d], true);
      g.lineStyle(3, 0x9aa1a9, alfa).lineBetween(d.x, d.y, c.x, c.y); g.lineStyle(2, 0x9aa1a9, alfa).lineBetween(a.x, a.y, b.x, b.y);
    }

    /* ── maç kurulumu (Bölüm 10.3.1) ── */
    kur() {
      if (this.matter.world) this.matter.world.getAllBodies().forEach((b) => this.matter.world.remove(b));
      const M = this.matter;
      // duvarlar, çiçek tabanları, çerçeve ayakları: Matter statik gövdeleri
      [[SAHA / 2, -5, SAHA + 20, 10], [SAHA / 2, SAHA + 5, SAHA + 20, 10], [-5, SAHA / 2, 10, SAHA + 20], [SAHA + 5, SAHA / 2, 10, SAHA + 20]].forEach(([u, v, w, h]) => M.add.rectangle(u * PX, v * PX, w * PX, h * PX, { isStatic: true, label: 'duvar' }));
      CICEKLER.forEach((c) => M.add.circle(c.u * PX, c.v * PX, CICEK_R * PX, { isStatic: true, label: 'cicek' }));
      CERCEVE_U.forEach((u) => M.add.rectangle(u * PX, 72 * PX, 1.5 * PX, (CERCEVE_V[1] - CERCEVE_V[0]) * PX, { isStatic: true, label: 'cerceve' }));
      this.toplar = []; this.ucanlar = [];
      ['mavi', 'kirmizi'].forEach((t) => { const b = BAHCE[t]; for (let i = 0; i < 4; i++) this.yereKoy({ tip: 'polen' }, t === 'mavi' ? SAHA - 1.6 - i * 3 : 1.6 + i * 3, t === 'mavi' ? 1.6 : SAHA - 1.6); });
      this.cicek = CICEKLER.map((c) => ({ ...c, alt: 4, ust: [] }));
      this.kovan = {
        mavi: { t: 1, yukari: 'uzak', hucre: { uzak: [1, 2, 3].map(() => ({ tip: 'nektar', renk: 'mavi' })), yakin: [] }, tip: { oto: 0, teleop: 0 } },
        kirmizi: { t: -1, yukari: 'yakin', hucre: { yakin: [1, 2, 3].map(() => ({ tip: 'nektar', renk: 'kirmizi' })), uzak: [] }, tip: { oto: 0, teleop: 0 } },
      };
      this.alan = { mavi: 5, kirmizi: 5 }; this.faul = { mavi: 0, kirmizi: 0 };
      const robot = (ad, takim, u, v, a, insan) => {
        const body = M.add.rectangle(u * PX, v * PX, ROBOT_YARI * 2 * PX, ROBOT_YARI * 2 * PX, { frictionAir: 0.35, density: 0.02, inertia: Infinity, label: 'robot' });
        M.body.setAngle(body, a);
        return { ad, takim, body, a, hiz: 0, don: 0, yuk: [1, 2, 3, 4].map(() => ({ tip: 'polen' })), bekle: 0, leave: false, parkOto: false, park: false, insan, ai: { hedef: null, dusun: Math.random() * 0.4, takilma: 0, son: { u, v } } };
      };
      this.robotlar = [robot('SEN · Mavi 1', 'mavi', SAHA - ROBOT_YARI - 0.5, 72, Math.PI, true), robot('Mavi 2', 'mavi', SAHA - ROBOT_YARI - 0.5, 130, Math.PI, false),
        robot('Kırmızı 1', 'kirmizi', ROBOT_YARI + 0.5, 72, 0, false), robot('Kırmızı 2', 'kirmizi', ROBOT_YARI + 0.5, 14, 0, false)];
      this.ben = this.robotlar[0];
      this.program = []; this.prog = null; this.zaman = 0; this.sonDakika = false; this.mesaj = ''; this.mesajT = 0; this.g410 = 0;
    }
    yereKoy(o, u, v, vu = 0, vv = 0) {
      const body = this.matter.add.circle(u * PX, v * PX, TOP_R[o.tip] * PX, { restitution: 0.45, frictionAir: 0.045, density: 0.0006, label: 'top' });
      this.matter.body.setVelocity(body, { x: (vu * PX) / 60, y: (vv * PX) / 60 });
      const top = { ...o, body }; this.toplar.push(top); return top;
    }
    yer(r) { return { u: r.body.position.x / PX, v: r.body.position.y / PX }; }
    on(r, d = 12) { const p = this.yer(r); return { u: p.u + Math.cos(r.a) * d, v: p.v + Math.sin(r.a) * d }; }

    menuGoster() {
      this.faz = 'menu';
      O.panel(`<small>FTC 2026–27 · resmî saha ve kurallar · 2'ye 2</small><h2>BIOBUZZ Arenası</h2>
        <p>Gerçek BIOBUZZ sahası, yayın kamerası açısından. Mavi ittifaktasın: <b>Mavi 1</b> sensin. Robotunun fırlatıcısı topları yay çizerek atar: kovanının <b>yukarı bakan hücresine</b> düşürürsen hücre dolar, kovan <b>devrilir</b> (+20) ve insan oyuncun sahaya bir nektar sokar. Son 60 saniyede nektarla <b>çiçekleri sahiplen</b>, maç biterken <b>yükleme bölgene park et</b>.</p>
        ${O.tusHTML([[['↑', '↓'], 'ileri / geri'], [['←', '→'], 'dön'], [['SPACE'], 'fırlat (önce polen) · SAĞ TIK: nektar fırlat'], [['ENTER'], 'çiçeğe koy · bahçeye bırak · yoksa çiçekten polen çek'], [['SOL TIK'], 'çiçeğin altından polen çek']])}
        <div class="bilgi"><b>Atış:</b> fırlatıcı hep aynı hızla atar; topun hücreye düşmesi için hücreye yaklaşık <b>${Math.round(MENZIL)} in</b> (${(MENZIL * 2.54 / 100).toFixed(1).replace('.', ',')} m) uzakta durup ona dönmelisin. Yerdeki yeşil iz atışın nereye ineceğini gösterir.</div>
        <div class="secenek">${ZORLUK.map((z, i) => `<span class="${i === zorluk ? 'on' : ''}">Seviye: ${z.ad}</span>`).join('')}</div>
        <p style="font-size:13px">Kurallar: FTC Yarışma Kılavuzu TU11. Sadeleştirme: kovan ≈ ${ESIK} yük biriminde devrilir (polen 1, nektar 2). ← → ile seviye seç.</p>
        <p class="basla">SPACE ya da ENTER: otonom planına geç</p>`);
    }

    /* ═════════ döngü ═════════ */
    update(time, delta) {
      const dt = Math.min(0.05, delta / 1000), basilar = O.kareAl(), b = (...a) => basilar.some((x) => a.includes(x.a));
      this.kilit = Math.max(0, (this.kilit || 0) - dt); if (this.kilit > 0) basilar.length = 0;
      if (this.faz === 'menu') {
        if (b('left', 'right')) { zorluk = (zorluk + (b('right') ? 1 : 2)) % 3; O.ses.tik(); this.menuGoster(); }
        else if (b('space', 'enter', 'click')) { O.panel(null); O.ses.pop(); this.kur(); this.faz = 'plan'; this.kilit = 0.2; }
      } else if (this.faz === 'plan') this.plan(basilar);
      else if (this.faz === 'oto' || this.faz === 'teleop') this.oyna(dt, basilar);
      else if (this.faz === 'gecis') { this.zaman -= dt; this.robotlar.forEach((r) => this.sur(r, 0, 0)); this.ucus(dt); if (this.zaman <= 0) { this.faz = 'teleop'; this.zaman = SURE.teleop; this.duyur('TELEOP: sürücüler, başlayın!'); O.ses.zafer(); } }
      else if (this.faz === 'bitti') { this.robotlar.forEach((r) => this.sur(r, 0, 0)); if (b('space', 'click')) { O.panel(null); O.ses.pop(); this.kur(); this.faz = 'plan'; this.kilit = 0.2; } else if (b('enter')) location.href = './'; }
      else this.robotlar.forEach((r) => this.sur(r, 0, 0));
      this.ciz(dt, time / 1000);
    }
    plan(basilar) {
      this.robotlar.forEach((r) => this.sur(r, 0, 0));
      for (const x of basilar) {
        const k = { up: 'ileri', down: 'geri', left: 'sol', right: 'sag', space: 'firlat', rclick: 'cek' }[x.a];
        if (k) { if (this.program.length < MAKS_KOMUT) { this.program.push(k); O.ses.tik(); } else this.duyur(`En çok ${MAKS_KOMUT} komut.`); }
        else if (x.a === 'click') { this.program.pop(); O.ses.pop(); }
        else if (x.a === 'enter') { this.faz = 'oto'; this.zaman = SURE.oto; this.prog = { i: 0, kalan: 0, aktif: null }; this.duyur('AUTO: robotlar programlarını çalıştırıyor.'); O.ses.zafer(); return; }
      }
    }
    oyna(dt, basilar) {
      this.zaman -= dt;
      const M = this.ben;
      if (this.faz === 'oto') this.otonom(M, dt);
      else {
        M.hiz += ((O.basili('up') ? 55 : 0) - (O.basili('down') ? 40 : 0) - M.hiz) * Math.min(1, dt * 7);
        M.don = (O.basili('right') ? 2.5 : 0) - (O.basili('left') ? 2.5 : 0);
        for (const x of basilar) { if (x.a === 'space') this.firlat(M, null); else if (x.a === 'rclick') this.firlat(M, 'nektar'); else if (x.a === 'enter') this.eylem(M); else if (x.a === 'click') this.cek(M); }
        if (!this.sonDakika && this.zaman <= 60) this.sonDakikaBasla();
      }
      this.robotlar.forEach((r) => { if (!r.insan) this.yapay(r, dt); this.sur(r, r.hiz, r.don, dt); r.bekle = Math.max(0, r.bekle - dt); this.al(r); });
      this.ucus(dt);
      if (this.zaman <= 0) { if (this.faz === 'oto') this.otoBitti(); else this.bitir(); }
    }
    /* robotu Matter gövdesiyle sür: hız in/s, dönüş rad/s */
    sur(r, hiz, don, dt = 1 / 60) {
      r.a += don * dt; this.matter.body.setAngle(r.body, r.a);
      this.matter.body.setVelocity(r.body, { x: (Math.cos(r.a) * hiz * PX) / 60, y: (Math.sin(r.a) * hiz * PX) / 60 });
    }
    otonom(r, dt) {
      const Pg = this.prog;
      if (!Pg.aktif) {
        if (Pg.i >= this.program.length) { r.hiz = 0; r.don = 0; return; }
        const k = this.program[Pg.i++];
        Pg.aktif = k; Pg.bas = r.a;
        Pg.kalan = k === 'ileri' || k === 'geri' ? KARO / 40 : k === 'sol' || k === 'sag' ? DONUS / 1.5 : 0.55;
        if (k === 'firlat') this.firlat(r, null);
        if (k === 'cek') this.cek(r);
      }
      const k = Pg.aktif;
      r.hiz = k === 'ileri' ? 40 : k === 'geri' ? -40 : 0; r.don = k === 'sag' ? 1.5 : k === 'sol' ? -1.5 : 0;
      Pg.kalan -= dt;
      if (Pg.kalan <= 0) { if (k === 'sol' || k === 'sag') r.a = Pg.bas + (k === 'sag' ? 1 : -1) * DONUS; r.hiz = 0; r.don = 0; Pg.aktif = null; }
    }
    otoBitti() {
      this.robotlar.forEach((r) => { const p = this.yer(r); r.hiz = 0; r.don = 0; r.leave = Math.min(p.u, SAHA - p.u, p.v, SAHA - p.v) > ROBOT_YARI + 1; r.parkOto = icinde(p, YUKLEME[r.takim], ROBOT_YARI * 0.7); });
      this.faz = 'gecis'; this.zaman = SURE.gecis;
      const M = this.ben;
      this.duyur(`AUTO bitti. ${M.leave ? `Ayrılma +${PUAN.leave}` : 'Ayrılma yok: robot duvara değiyor'}${M.parkOto ? ` · park +${PUAN.parkOto}` : ''}. Geçiş: robotlar hareketsiz (G403).`);
    }
    sonDakikaBasla() {
      this.sonDakika = true;
      ['mavi', 'kirmizi'].forEach((t) => { while (this.alan[t] > 0) this.nektarGir(t); });
      this.duyur('SON 60 SANİYE: bütün nektarlar sahada. Artık çiçeklere nektar konabilir (G410).'); O.ses.zafer();
    }
    nektarGir(t) {
      if (this.alan[t] <= 0) return; this.alan[t]--;
      const z = YUKLEME[t]; this.yereKoy({ tip: 'nektar', renk: t }, z.u0 + 3 + Math.random() * (z.u1 - z.u0 - 6), z.v0 + 3 + Math.random() * (z.v1 - z.v0 - 6));
    }

    /* yerden alım: önden en çok 4 öğe (G407), rakip nektarı alınmaz (G408) */
    al(r) {
      if (r.yuk.length >= KAPASITE) return;
      const p = this.yer(r), c = Math.cos(r.a), s = Math.sin(r.a);
      for (const t of this.toplar) {
        const dx = t.body.position.x / PX - p.u, dy = t.body.position.y / PX - p.v, lx = dx * c + dy * s, ly = -dx * s + dy * c;
        if (lx < ON_ALIM[0] || lx > ON_ALIM[1] || Math.abs(ly) > 7.5) continue;
        if (t.tip === 'nektar' && t.renk !== r.takim) { if (r.insan && this.mesajT < 1) this.duyur('G408: rakibin nektarını kontrol edemezsin.'); continue; }
        if (this.faz === 'oto' && !kendiYaninda(r.takim, { u: dx + p.u, v: dy + p.v })) { if (!r.insan) continue; this.faul[rakip(r.takim)] += PUAN.buyukFaul; this.duyur('BÜYÜK FAUL: AUTO\'da rakip yarıdaki öğeyi aldın (rakibe +20).'); }
        this.matter.world.remove(t.body); this.toplar.splice(this.toplar.indexOf(t), 1);
        r.yuk.push({ tip: t.tip, renk: t.renk }); if (r.insan) O.ses.pop();
        return;
      }
    }
    cicekYakin(r) { const p = this.on(r, 13); return this.cicek.find((c) => dist(c, p) < 9); }
    cek(r) {
      const c = this.cicekYakin(r);
      if (!c) { if (r.insan) this.duyur('Polen çekmek için önünü bir çiçeğin tabanına dayamalısın.'); return false; }
      if (r.yuk.length >= KAPASITE) { if (r.insan) this.duyur('Robot dolu: en çok 4 öğe (G407).'); return false; }
      if (!c.alt) { if (r.insan) this.duyur('Bu çiçeğin altında polen kalmadı.'); return false; }
      c.alt--; r.yuk.push({ tip: 'polen' }); if (r.insan) O.ses.pop(); return true;
    }
    eylem(r) {
      const p = this.yer(r);
      if (icinde(p, BAHCE[r.takim], 14) && r.yuk.length) { const o = r.yuk.pop(), b = BAHCE[r.takim]; this.yereKoy(o, Math.max(b.u0 + 2, Math.min(b.u1 - 2, p.u)), (b.v0 + b.v1) / 2); if (r.insan) { O.ses.iyi(); this.duyur(`Bahçeye bıraktın: +${PUAN.bahce}`); } return; }
      const c = this.cicekYakin(r);
      if (!c) { if (r.insan) this.duyur('Yakında çiçek ya da bahçe yok.'); return; }
      if (!r.yuk.length) { this.cek(r); return; }
      this.cicegeKoy(r, c);
    }
    cicegeKoy(r, c) {
      if (c.ust.length >= CICEK_KAP) { if (r.insan) this.duyur('Çiçek dolu.'); return false; }
      const ni = r.yuk.findIndex((o) => o.tip === 'nektar');
      let i = this.sonDakika && ni >= 0 ? ni : r.yuk.findIndex((o) => o.tip === 'polen'); if (i < 0) i = ni;
      const o = r.yuk[i];
      if (o.tip === 'nektar' && !this.sonDakika) {
        if (!r.insan) return false;
        if (this.g410 <= 0) { this.g410 = 3; this.duyur('G410: nektar çiçeğe ancak SON 60 SANİYEDE girer. Yine de koymak için 3 sn içinde tekrar ENTER (büyük faul, rakibe +20).'); return false; }
        this.faul[rakip(r.takim)] += PUAN.buyukFaul; this.duyur('BÜYÜK FAUL (G410): rakibe +20.');
      }
      r.yuk.splice(i, 1); c.ust.push({ tip: o.tip, renk: o.renk });
      const q = P(c.u, c.v, CICEK_UST); this.parca.explode(8, q.x, q.y);
      if (r.insan) { O.ses.iyi(); this.duyur(o.tip === 'nektar' ? `Nektar çiçekte: en üstteki nektar ${this.sahip(c) === 'mavi' ? 'mavinin, çiçek artık sizin' : 'kimin?'}` : 'Polen çiçekte: çiçeğin sahibine +2.'); }
      return true;
    }
    sahip(c) { for (let i = c.ust.length - 1; i >= 0; i--) if (c.ust[i].tip === 'nektar') return c.ust[i].renk; return null; }
    altNektar(c) { const n = c.ust.find((o) => o.tip === 'nektar'); return n ? n.renk : null; }

    /* ── fırlatma: sabit hızlı fırlatıcı, 3B balistik uçuş ── */
    firlat(r, tercih) {
      if (r.bekle > 0) return;
      let i = tercih ? r.yuk.findIndex((o) => o.tip === tercih) : r.yuk.findIndex((o) => o.tip === 'polen');
      if (i < 0 && !tercih) i = 0;
      if (i < 0 || !r.yuk.length) { if (r.insan) this.duyur(tercih ? 'Nektarın yok.' : 'Yük yok: polen ya da nektar topla.'); return; }
      const o = r.yuk.splice(i, 1)[0], p = this.on(r, ATIS.on);
      r.bekle = 0.45;
      this.ucanlar.push({ ...o, u: p.u, v: p.v, z: ATIS.z0, vu: Math.cos(r.a) * ATIS.vh, vv: Math.sin(r.a) * ATIS.vh, vz: ATIS.vz, r, t: 0 });
      if (r.insan) O.ton(300, 0.18, 'triangle', 0.08, 0, 2.2);
    }
    /* uçan topu bir adım ilerlet; sonuç: null (uçuyor) | {hucre: takım} | {yer} */
    adim(u, dt) {
      u.vz -= G * dt; u.u += u.vu * dt; u.v += u.vv * dt; const z0 = u.z; u.z += u.vz * dt;
      const rr = TOP_R[u.tip];
      for (const t of ['mavi', 'kirmizi']) {
        const k = this.kovan[t];
        for (const h of ['uzak', 'yakin']) {
          const c = hucreKonum(t, h, k.t), rim = c.z + HUCRE.h / 2, ic = Math.abs(u.u - c.u) < HUCRE.w / 2 - rr * 0.4 && Math.abs(u.v - c.v) < HUCRE.d / 2 + 1;
          if (h === k.yukari && u.vz < 0 && z0 >= rim && u.z < rim && ic) return { hucre: t };
          // hücrenin dış yüzüne çarpma: geri sek
          if (Math.abs(u.u - c.u) < HUCRE.w / 2 + rr && Math.abs(u.v - c.v) < HUCRE.d / 2 + rr && u.z < c.z + HUCRE.h / 2 && u.z > c.z - HUCRE.h / 2 - rr) { u.vu *= -0.3; u.vv *= -0.3; u.vz = Math.min(u.vz, 0) * 0.3; }
        }
      }
      if (u.z < 12 && (u.u < rr || u.u > SAHA - rr)) { u.vu *= -0.4; u.u = Math.max(rr, Math.min(SAHA - rr, u.u)); }
      if (u.z < 12 && (u.v < rr || u.v > SAHA - rr)) { u.vv *= -0.4; u.v = Math.max(rr, Math.min(SAHA - rr, u.v)); }
      if (u.z <= rr) { u.z = rr; if (u.vz < -60) { u.vz = -u.vz * 0.35; u.vu *= 0.6; u.vv *= 0.6; } else return { yer: true }; }
      return null;
    }
    ucus(dt) {
      this.ucanlar = this.ucanlar.filter((u) => {
        let s = null;
        for (let i = 0; i < 4 && !s; i++) s = this.adim(u, dt / 4);
        if (!s) return true;
        if (s.hucre) {
          const k = this.kovan[s.hucre]; k.hucre[k.yukari].push({ tip: u.tip, renk: u.renk });
          const c = hucreKonum(s.hucre, k.yukari, k.t), q = P(c.u, c.v, c.z + 7); this.parca.explode(8, q.x, q.y);
          if (u.r && u.r.insan) { O.ses.iyi(); this.duyur(s.hucre === 'mavi' ? 'Hücreye girdi!' : 'Rakibin hücresine attın: onlara yardım ettin!'); }
          this.devrilme(s.hucre);
        } else {
          this.yereKoy({ tip: u.tip, renk: u.renk }, u.u, u.v, u.vu * 0.5, u.vv * 0.5);
          if (u.r && u.r.insan) { O.ses.kotu(); this.duyur(`Iska. Hücreye ${Math.round(MENZIL)} in uzaklıktan, tam karşıdan at: yerdeki iz hücrenin altına gelmeli.`); }
        }
        return false;
      });
    }
    /* kovan devrilmesi (10.5.1): tahterevalli tween ile döner, dolu hücre aşağı bakınca içi dökülür */
    devrilme(t) {
      const k = this.kovan[t], h = k.hucre[k.yukari], yuk = h.reduce((a, o) => a + AGIRLIK[o.tip], 0);
      if (yuk < ESIK || k.donuyor) return;
      const eski = k.yukari; k.yukari = eski === 'uzak' ? 'yakin' : 'uzak'; k.donuyor = true;
      k.tip[this.faz === 'teleop' ? 'teleop' : 'oto']++;
      this.tweens.add({ targets: k, t: k.yukari === 'uzak' ? 1 : -1, duration: 650, ease: 'Back.easeOut', onComplete: () => {
        k.donuyor = false;
        const c = hucreKonum(t, eski, k.t);
        h.splice(0).forEach((o) => this.ucanlar.push({ ...o, u: c.u + (Math.random() - 0.5) * 10, v: c.v + (Math.random() - 0.5) * 6, z: c.z - 6, vu: (Math.random() - 0.5) * 60, vv: (eski === 'uzak' ? -1 : 1) * (20 + Math.random() * 40), vz: 0, r: null }));
      } });
      if (!this.sonDakika) this.nektarGir(t);
      const q = P(KOVAN_U[t], 72, 50); this.parca.explode(26, q.x, q.y);
      this.cameras.main.shake(160, 0.005);
      if (t === 'mavi') { O.ses.zafer(); this.duyur(`KOVAN DEVRİLDİ! +${PUAN.tip}. İnsan oyuncun yükleme bölgesine 1 nektar soktu.`); } else this.duyur('Kırmızı kovan devrildi.', true);
    }

    /* ── puan: Tablo 10-2 ── */
    puan(t) {
      const R2 = this.robotlar.filter((r) => r.takim === t), k = this.kovan[t];
      const p = { leave: R2.filter((r) => r.leave).length * PUAN.leave, parkOto: R2.filter((r) => r.parkOto).length * PUAN.parkOto, tipOto: k.tip.oto * PUAN.tip, tip: k.tip.teleop * PUAN.tip,
        hucre: k.hucre[k.yukari].length * PUAN.hucre, cicek: 0, altNektar: 0, bahce: 0, park: R2.filter((r) => r.park).length * PUAN.park, faul: this.faul[t] };
      this.cicek.forEach((c) => { if (this.sahip(c) === t) p.cicek += c.ust.length * PUAN.cicek; if (this.altNektar(c) === t) p.altNektar += PUAN.altNektar; });
      p.bahce = this.toplar.filter((o) => icinde({ u: o.body.position.x / PX, v: o.body.position.y / PX }, BAHCE[t], TOP_R[o.tip])).length * PUAN.bahce;
      p.toplam = Object.values(p).reduce((a, b) => a + b, 0);
      p.tipSayi = k.tip.oto + k.tip.teleop;
      return p;
    }

    /* ── bilgisayar robotları ── */
    yapay(r, dt) {
      const Z = ZORLUK[r.takim === 'mavi' ? 1 : zorluk], A = r.ai, oto = this.faz === 'oto', hiz = 55 * Z.hiz * (oto ? 0.75 : 1), p = this.yer(r);
      A.dusun -= dt;
      const park = !oto && this.zaman < 13, sonD = !oto && this.sonDakika;
      if (A.dusun <= 0 || !A.hedef) {
        A.dusun = Z.dusun;
        const nektar = r.yuk.some((o) => o.tip === 'nektar'), polen = r.yuk.some((o) => o.tip === 'polen');
        if (park || (oto && !r.yuk.length)) A.hedef = { tip: 'park', ...this.merkez(YUKLEME[r.takim]) };
        else if (sonD && nektar) { const c = this.cicek.filter((x) => this.sahip(x) !== r.takim && x.ust.length < CICEK_KAP).sort((a, b) => dist(a, p) - dist(b, p))[0]; A.hedef = c ? { tip: 'cicek', c, u: c.u, v: c.v } : this.atisHedefi(r); }
        else if (r.yuk.length && (r.yuk.length >= KAPASITE || polen || oto || !this.serbest(r).length)) A.hedef = this.atisHedefi(r);
        else {
          const o = this.serbest(r).sort((a, b) => this.uz(a, p) - this.uz(b, p))[0], c = this.cicek.filter((x) => x.alt > 0 && (!oto || kendiYaninda(r.takim, x))).sort((a, b) => dist(a, p) - dist(b, p))[0];
          if (o && (!c || this.uz(o, p) < dist(c, p) + 20)) A.hedef = { tip: 'al', o, u: o.body.position.x / PX, v: o.body.position.y / PX };
          else if (c) A.hedef = { tip: 'cek', c, u: c.u, v: c.v };
          else A.hedef = r.yuk.length ? this.atisHedefi(r) : { tip: 'park', ...this.merkez(YUKLEME[r.takim]) };
        }
      }
      const Hd = A.hedef;
      if (Hd.tip === 'al' && this.toplar.includes(Hd.o)) { Hd.u = Hd.o.body.position.x / PX; Hd.v = Hd.o.body.position.y / PX; }
      const varis = Hd.tip === 'al' || Hd.tip === 'cek' || Hd.tip === 'cicek' ? this.on(r, 11) : p, d = dist(varis, Hd);
      const yonel = (u, v, ek = 0) => { const fa = aciFark(r.a, Math.atan2(v - p.v, u - p.u) + ek); r.don = Math.sign(fa) * Math.min(2.4, Math.abs(fa) * 6); return fa; };
      if (Hd.tip === 'atis' && d < 3) {
        const c = hucreKonum(r.takim, this.kovan[r.takim].yukari, this.kovan[r.takim].t);
        if (A.sapma == null) A.sapma = (Math.random() - 0.5) * 2 * Z.sapma;
        r.hiz = 0; const fa = yonel(c.u, c.v, A.sapma);
        if (Math.abs(fa) < 0.02 && !this.kovan[r.takim].donuyor) { this.firlat(r, r.yuk.some((o) => o.tip === 'polen') ? null : 'nektar'); A.sapma = null; if (!r.yuk.length) A.hedef = null; }
        return;
      }
      if ((Hd.tip === 'cicek' || Hd.tip === 'cek') && d < 5) {
        r.hiz = 0; const fa = yonel(Hd.u, Hd.v);
        if (Math.abs(fa) < 0.12) { if (Hd.tip === 'cicek') { const i = r.yuk.findIndex((o) => o.tip === 'nektar'); if (i >= 0 && Hd.c.ust.length < CICEK_KAP) Hd.c.ust.push(r.yuk.splice(i, 1)[0]); } else this.cek(r); A.hedef = null; A.dusun = 0.25; }
        return;
      }
      if (Hd.tip === 'park' && d < 2) { r.hiz = 0; r.don = 0; return; }
      const fa = yonel(Hd.u, Hd.v);
      r.hiz = Math.abs(fa) < 0.5 ? Math.min(hiz, d * 3 + 8) : Math.abs(fa) < 1.2 ? hiz * 0.25 : 0;
      A.takilma = dist(p, A.son) < 0.08 && r.hiz > 10 ? A.takilma + dt : 0; A.son = p;
      if (A.takilma > 0.8) { r.hiz = -35; r.don = 2; A.takilma = 0; A.hedef = null; A.dusun = 0.5; }
      if (Hd.tip === 'al' && !this.toplar.includes(Hd.o)) A.hedef = null;
    }
    uz(o, p) { return Math.hypot(o.body.position.x / PX - p.u, o.body.position.y / PX - p.v); }
    serbest(r) { return this.toplar.filter((o) => { const q = { u: o.body.position.x / PX, v: o.body.position.y / PX }; return (o.tip === 'polen' || o.renk === r.takim) && !icinde(q, BAHCE[r.takim], 3) && (this.faz !== 'oto' || kendiYaninda(r.takim, q)) && q.u > 4 && q.u < SAHA - 4 && q.v > 4 && q.v < SAHA - 4; }); }
    merkez(z) { return { u: (z.u0 + z.u1) / 2, v: (z.v0 + z.v1) / 2 }; }
    atisHedefi(r) {
      const k = this.kovan[r.takim], c = hucreKonum(r.takim, k.yukari, k.t), p = this.yer(r), sec = [];
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) sec.push({ u: c.u + Math.cos(a) * MENZIL, v: c.v + Math.sin(a) * MENZIL });
      const ortak = this.robotlar.filter((q) => q !== r && q.takim === r.takim), dolu = (q) => ortak.some((o) => dist(this.yer(o), q) < 22 || (o.ai.hedef && dist(o.ai.hedef, q) < 22));
      const uygun = sec.filter((q) => q.u > 11 && q.u < SAHA - 11 && q.v > 11 && q.v < SAHA - 11 && !(q.u > CERCEVE_U[0] - 11 && q.u < CERCEVE_U[1] + 11 && q.v > CERCEVE_V[0] - 11 && q.v < CERCEVE_V[1] + 11) && !this.cicek.some((x) => dist(x, q) < 16));
      const q = uygun.sort((a, b) => dist(a, p) + (dolu(a) ? 300 : 0) - dist(b, p) - (dolu(b) ? 300 : 0))[0] || { u: c.u, v: c.v + MENZIL };
      return { tip: 'atis', u: q.u, v: q.v };
    }

    duyur(s, rakipMi) { this.mesaj = s; this.mesajT = 4.5; this.mesajRakip = !!rakipMi; }

    bitir() {
      this.faz = 'bitti';
      this.robotlar.forEach((r) => { r.hiz = 0; r.don = 0; r.park = icinde(this.yer(r), YUKLEME[r.takim], ROBOT_YARI * 0.7); });
      const m = this.puan('mavi'), k = this.puan('kirmizi');
      const rp = (a, b) => ({ win: a.toplam > b.toplam ? 3 : a.toplam === b.toplam ? 1 : 0, swarm: a.leave + a.parkOto + a.park >= 16 ? 1 : 0, p1: a.tipSayi >= 4 ? 1 : 0, p2: a.tipSayi >= 7 ? 1 : 0 });
      const rm = rp(m, k), rk = rp(k, m), top = (x) => x.win + x.swarm + x.p1 + x.p2;
      const sonuc = m.toplam > k.toplam ? 'Mavi ittifak kazandı!' : m.toplam < k.toplam ? 'Kırmızı ittifak kazandı' : 'Berabere!';
      m.toplam >= k.toplam ? O.ses.zafer() : O.ses.kotu();
      const sat = (ad, a, b) => `<tr><td>${ad}</td><td>${a}</td><td>${b}</td></tr>`;
      O.panel(`<small>Maç bitti · seviye ${ZORLUK[zorluk].ad}</small><h2>${sonuc}</h2><p style="font-size:30px;font-family:var(--brush);margin:0">Kırmızı ${k.toplam} · ${m.toplam} Mavi</p>
        <table style="width:100%;border-collapse:collapse;font-family:var(--mono);font-size:12px;margin:8px 0">
        <tr style="text-align:left;border-bottom:2px solid var(--ink)"><th>Tablo 10-2</th><th>Mavi</th><th>Kırmızı</th></tr>
        ${sat('AUTO ayrılma', m.leave, k.leave)}${sat('AUTO park', m.parkOto, k.parkOto)}${sat('AUTO devirme', m.tipOto, k.tipOto)}${sat('TELEOP devirme', m.tip, k.tip)}${sat('Hücrede kalan', m.hucre, k.hucre)}${sat('Çiçek sahipliği', m.cicek, k.cicek)}${sat('En alttaki nektar', m.altNektar, k.altNektar)}${sat('Bahçe', m.bahce, k.bahce)}${sat('TELEOP park', m.park, k.park)}${sat('Faul (rakipten)', m.faul, k.faul)}
        <tr style="border-top:2px solid var(--ink)"><td>Sıralama puanı (RP)</td><td>${top(rm)}</td><td>${top(rk)}</td></tr></table>
        <p style="font-size:13px;margin:4px 0">Sürü (ayrılma + park ≥ 16): ${rm.swarm ? '✓' : '✗'} · Polenleyici 1 (≥ 4 devirme): ${rm.p1 ? '✓' : '✗'} · Polenleyici 2 (≥ 7): ${rm.p2 ? '✓' : '✗'} · mavi devirme: ${m.tipSayi}</p>
        <div class="bilgi"><b>Koç notu:</b> ${this.not(m)}</div>
        <p class="basla">SPACE: yeni maç · ENTER: oyun listesi</p>`);
      this.kilit = 1;
    }
    not(m) {
      if (!m.tipOto) return `Otonomda kovanı devirmedin. Mavi hücrede zaten 3 nektar var: tek bir polen kovanı devirir (+20). Planda bir iki "ileri" ve dönüşle robotunu hücreden ${Math.round(MENZIL)} in uzağa getirip SPACE ekle; önizlemedeki iz yeşilse isabet.`;
      if (!m.park) return 'Maç sonunda yükleme bölgende (sağ duvardaki mavi bant) olmak +5. Son 15 saniyede oraya dön.';
      if (!m.cicek) return 'Son 60 saniyede nektarını çiçeklere koy: en üstteki nektar çiçeğin sahibini belirler, çiçekteki her öğe sahibine 2 puan getirir.';
      if (m.tipSayi < 4) return '4 devirme Polenleyici 1 sıralama puanı getirir. Ortağınla atış noktalarını paylaşın, hücreyi hızlı doldurun.';
      return 'Güçlü maç! Şampiyon seviyesini dene ya da otonom programına ikinci atış ekle.';
    }

    /* ═════════ çizim ═════════ */
    ciz(dt, t) {
      const g = this.g; g.clear(); const u = this.ust; u.clear();
      const ogeler = []; // derinliğe göre sıralanacak çizimler: { v, f }
      // ittifak alanındaki nektarlar ve insan oyuncular
      [['kirmizi', -22], ['mavi', SAHA + 22]].forEach(([tk, uu]) => {
        for (let i = 0; i < this.alan[tk]; i++) ogeler.push({ v: 40 + i * 13, f: () => this.top(g, uu + (i % 2) * 6 - 3, 40 + i * 13, 1.8, 'nektar', tk) });
        [60, 86].forEach((vv, j) => ogeler.push({ v: vv, f: () => this.insan(g, uu + (tk === 'mavi' ? 8 : -8), vv, R[tk], j) }));
      });
      // çiçekler
      this.cicek.forEach((c) => ogeler.push({ v: c.v, f: () => this.cicekCiz(g, c) }));
      // kovan çerçevesi ve hücreler
      ogeler.push({ v: 52, f: () => this.cerceve(g, 'arka') });
      ['mavi', 'kirmizi'].forEach((tk) => ['uzak', 'yakin'].forEach((h) => { const c = hucreKonum(tk, h, this.kovan[tk].t); ogeler.push({ v: c.v + 0.1, f: () => this.hucreCiz(g, tk, h) }); }));
      ogeler.push({ v: 92, f: () => this.cerceve(g, 'on') });
      // yerdeki toplar (gölge yok: zemindeler)
      this.toplar.forEach((o) => { const q = { u: o.body.position.x / PX, v: o.body.position.y / PX }; ogeler.push({ v: q.v, f: () => this.top(g, q.u, q.v, TOP_R[o.tip], o.tip, o.renk) }); });
      // uçan toplar: zemine gölge, havada top
      this.ucanlar.forEach((o) => { const s = P(o.u, o.v); g.fillStyle(0x000000, 0.18).fillEllipse(s.x, s.y, 10 * s.s, 4 * s.s); ogeler.push({ v: o.v, f: () => this.top(g, o.u, o.v, TOP_R[o.tip], o.tip, o.renk, o.z) }); });
      // robotlar
      this.robotlar.forEach((r) => { const p = this.yer(r); ogeler.push({ v: p.v + ROBOT_YARI * 0.3, f: () => this.robotCiz(g, r, p) }); });
      ogeler.sort((a, b) => a.v - b.v).forEach((o) => o.f());
      // yakın duvar (seyirci tarafı), yarı saydam, en önde
      this.duvar(g, [0, SAHA], [SAHA, SAHA], 0.8);
      // oyuncu işaretleri: halka, nişan izi, plan önizlemesi
      const M = this.ben, mp = this.yer(M);
      this.etiketler();
      if (this.faz === 'plan') this.hayalet(u);
      else if ((this.faz === 'teleop' || this.faz === 'oto') && M.yuk.length) this.nisan(u, M, mp);
      if (this.faz === 'teleop' && this.zaman < 15) { const z = YUKLEME.mavi; u.lineStyle(5, R.mavi, 0.5 + 0.5 * Math.sin(t * 8)).strokePoints([P(z.u0, z.v0), P(z.u1, z.v0), P(z.u1, z.v1), P(z.u0, z.v1)], true); }
      this.skorbord(dt);
    }
    top(g, uu, vv, r, tip, renk, z) {
      const s = P(uu, vv, (z ?? r) ), rr = Math.max(2.2, r * K * s.s * 0.9), col = tip === 'polen' ? R.polen : R[renk];
      g.fillStyle(col, 1).fillCircle(s.x, s.y - rr * 0.2, rr); g.lineStyle(1.3, 0x171411, 0.9).strokeCircle(s.x, s.y - rr * 0.2, rr);
      g.fillStyle(0xffffff, 0.5).fillCircle(s.x - rr * 0.35, s.y - rr * 0.55, rr * 0.3);
    }
    insan(g, uu, vv, renk, j) {
      // sürüş ekibi üyesi: ayakta, takım tişörtü, elinde kumanda
      const a = P(uu, vv), k = a.s * K * 0.42, x = a.x, y = a.y;
      g.fillStyle(0x000000, 0.15).fillEllipse(x, y, 26 * k, 8 * k);
      g.fillStyle(0x34405a, 1).fillRect(x - 6 * k, y - 30 * k, 5 * k, 30 * k).fillRect(x + 1 * k, y - 30 * k, 5 * k, 30 * k); // bacaklar
      g.fillStyle(renk, 1).fillRoundedRect(x - 9 * k, y - 58 * k, 18 * k, 30 * k, 5 * k); // tişört
      g.lineStyle(4 * k, 0xe9c39b, 1).lineBetween(x - 8 * k, y - 52 * k, x - 4 * k, y - 38 * k).lineBetween(x + 8 * k, y - 52 * k, x + 4 * k, y - 38 * k); // kollar
      g.fillStyle(j ? 0x2b2f36 : 0x4a4f57, 1).fillRoundedRect(x - 7 * k, y - 42 * k, 14 * k, 7 * k, 2 * k); // kumanda
      g.fillStyle(0xe9c39b, 1).fillCircle(x, y - 66 * k, 7 * k); g.fillStyle(0x3a2a1f, 1).fillEllipse(x, y - 70 * k, 14 * k, 6 * k); // baş
    }
    cicekCiz(g, c) {
      const taban = P(c.u, c.v), orta = P(c.u, c.v, CICEK_ORTA), ust = P(c.u, c.v, CICEK_UST), r = CICEK_R * K * taban.s;
      g.fillStyle(0x3b3f45, 1).fillEllipse(taban.x, taban.y, r * 2.2, r * 0.9);
      for (let i = 0; i < c.alt; i++) this.top(g, c.u - 1.6 + (i % 2) * 3.2, c.v - 0.8 + Math.floor(i / 2) * 1.6, 1.4, 'polen');
      g.lineStyle(2, 0xdadfe5, 1); [-1, 1].forEach((k) => { g.lineBetween(taban.x + k * r * 0.8, taban.y, ust.x + k * r * 0.7, ust.y); });
      g.lineStyle(3, 0xdadfe5, 1).strokeEllipse(orta.x, orta.y, r * 1.8, r * 0.7);
      // yığın: orta halka ile üst halka arası (puan hacmi)
      c.ust.forEach((o, i) => this.top(g, c.u, c.v, TOP_R[o.tip], o.tip, o.renk, CICEK_ORTA + 1.6 + i * 1.5));
      // üst halka: çiçek taç yaprakları, sahibinin rengiyle çerçeve
      const sahip = this.sahip(c), T = O.TUR[c.tur];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.fillStyle(Phaser.Display.Color.HexStringToColor(T.yaprak).color, 1).fillEllipse(ust.x + Math.cos(a) * r * 1.3, ust.y + Math.sin(a) * r * 0.5, r * 1.1, r * 0.55); }
      g.lineStyle(4, sahip ? R[sahip] : 0xf2f2f2, 1).strokeEllipse(ust.x, ust.y, r * 1.6, r * 0.62);
    }
    cerceve(g, yan) {
      // iki üçgen ayak (u = 47,3 ve 96,7) ve tepeyi bağlayan kiriş; 'arka' uzak bacakları, 'on' yakın bacakları çizer
      const v0 = yan === 'arka' ? CERCEVE_V[0] : CERCEVE_V[1];
      CERCEVE_U.forEach((uu) => { const a = P(uu, v0), b = P(uu, 72, CERCEVE_Z); g.lineStyle(6 * a.s, 0x6c737c, 1).lineBetween(a.x, a.y, b.x, b.y); });
      if (yan === 'arka') { const a = P(CERCEVE_U[0], 72, CERCEVE_Z), b = P(CERCEVE_U[1], 72, CERCEVE_Z); g.lineStyle(7, 0x5b6169, 1).lineBetween(a.x, a.y, b.x, b.y); [KOVAN_U.kirmizi, KOVAN_U.mavi].forEach((uu) => { const p = P(uu, 72, PIVOT.z); g.fillStyle(0x2b2f36, 1).fillCircle(p.x, p.y, 5); }); }
      if (yan === 'on') { const a = P(72, 72, CERCEVE_Z + 6); g.fillStyle(0x171411, 1).fillRoundedRect(a.x - 46, a.y - 16, 92, 16, 4); }
    }
    hucreCiz(g, tk, h) {
      const k = this.kovan[tk], c = hucreKonum(tk, h, k.t), yukari = k.yukari === h && !k.donuyor;
      const w = HUCRE.w / 2, d = HUCRE.d / 2, z0 = c.z - HUCRE.h / 2, z1 = c.z + HUCRE.h / 2;
      // kol: pivottan hücreye
      const pv = P(c.u, PIVOT.v, PIVOT.z), cc = P(c.u, c.v, c.z); g.lineStyle(4, 0x4a4f57, 1).lineBetween(pv.x, pv.y, cc.x, cc.y);
      const q = (uu, vv, zz) => P(c.u + uu, c.v + vv, zz), renk = R[tk];
      g.fillStyle(renk, 0.55).fillPoints([q(-w, d, z0), q(w, d, z0), q(w, d, z1), q(-w, d, z1)], true); // ön yüz
      g.lineStyle(1, 0xffffff, 0.35); for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) { const m = q(i * 4 + (j % 2) * 2, d, z0 + 4 + j * 6), r6 = 2.2 * K * m.s * 0.6; g.strokePoints([0, 1, 2, 3, 4, 5].map((n) => ({ x: m.x + r6 * Math.cos(Math.PI / 6 + n * Math.PI / 3), y: m.y + r6 * Math.sin(Math.PI / 6 + n * Math.PI / 3) })), true); }
      g.fillStyle(Phaser.Display.Color.ValueToColor(renk).darken(25).color, 0.7).fillPoints([q(w, -d, z0), q(w, d, z0), q(w, d, z1), q(w, -d, z1)], true);
      if (yukari) {
        g.fillStyle(0x1b1d22, 0.9).fillPoints([q(-w, -d, z1), q(w, -d, z1), q(w, d, z1), q(-w, d, z1)], true); // açık ağız
        k.hucre[h].forEach((o, i) => this.top(g, c.u - 7 + (i % 5) * 3.5, c.v - 3 + Math.floor(i / 5) * 3, TOP_R[o.tip], o.tip, o.renk, z1 - 2));
        const yuk = k.hucre[h].reduce((a, o) => a + AGIRLIK[o.tip], 0), b = q(-w, d, z0 - 2);
        g.fillStyle(0x171411, 0.5).fillRect(b.x, b.y, 60, 5); g.fillStyle(0x6fd36b, 1).fillRect(b.x, b.y, (60 * Math.min(yuk, ESIK)) / ESIK, 5);
      } else g.fillStyle(Phaser.Display.Color.ValueToColor(renk).lighten(10).color, 0.75).fillPoints([q(-w, -d, z1), q(w, -d, z1), q(w, d, z1), q(-w, d, z1)], true);
      g.lineStyle(2, 0x171411, 0.85).strokePoints([q(-w, -d, z1), q(w, -d, z1), q(w, d, z1), q(-w, d, z1)], true);
      g.strokePoints([q(-w, d, z0), q(w, d, z0), q(w, d, z1), q(-w, d, z1)], true);
    }
    robotCiz(g, r, p) {
      const c = Math.cos(r.a), s = Math.sin(r.a), y = ROBOT_YARI;
      const kose = (lx, ly, z) => P(p.u + lx * c - ly * s, p.v + lx * s + ly * c, z);
      const kutu = (x0, x1, y0, y1, z0, z1, ust, yan, kenar = 0x171411) => {
        const yuzler = [[[x1, y0], [x1, y1], [1, 0]], [[x0, y1], [x0, y0], [-1, 0]], [[x1, y1], [x0, y1], [0, 1]], [[x0, y0], [x1, y0], [0, -1]]];
        yuzler.forEach(([a, b, n]) => { const nv = n[0] * s + n[1] * c; if (nv <= 0.01) return; g.fillStyle(yan, 1).fillPoints([kose(a[0], a[1], z0), kose(b[0], b[1], z0), kose(b[0], b[1], z1), kose(a[0], a[1], z1)], true); g.lineStyle(1.2, kenar, 0.7).strokePoints([kose(a[0], a[1], z0), kose(b[0], b[1], z0), kose(b[0], b[1], z1), kose(a[0], a[1], z1)], true); });
        g.fillStyle(ust, 1).fillPoints([kose(x0, y0, z1), kose(x1, y0, z1), kose(x1, y1, z1), kose(x0, y1, z1)], true); g.lineStyle(1.2, kenar, 0.8).strokePoints([kose(x0, y0, z1), kose(x1, y0, z1), kose(x1, y1, z1), kose(x0, y1, z1)], true);
      };
      const ps = P(p.u, p.v); g.fillStyle(0x000000, 0.22).fillEllipse(ps.x + 3, ps.y + 2, 26 * K * ps.s / 2.6, 10 * K * ps.s / 2.6);
      if (r.insan) { g.lineStyle(3, 0xffd84a, 0.95).strokeEllipse(ps.x, ps.y, 30 * K * ps.s / 2.4, 12 * K * ps.s / 2.4); }
      kutu(-y, y, -y, y, 0, 5, R[r.takim], Phaser.Display.Color.ValueToColor(R[r.takim]).darken(15).color); // tampon
      kutu(-y + 1.5, y - 1.5, -y + 1.5, y - 1.5, 5, 11, 0xc9ced5, 0x9aa1a9); // şasi
      kutu(y - 1, y + 1.6, -7, 7, 1, 5, 0x2b2f36, 0x3b3f45); // alım silindiri (önde)
      kutu(-4, 4, -4.5, 4.5, 11, 16, 0x3b3f45, 0x4a4f57); // fırlatıcı gövdesi
      kutu(3, 8, -2, 2, 13, 17, 0x5b6169, 0x6c737c); // namlu
      r.yuk.forEach((o, i) => this.top(g, p.u + (-5 + (i % 2) * 3.5) * c - (-2.5 + Math.floor(i / 2) * 5) * s, p.v + (-5 + (i % 2) * 3.5) * s + (-2.5 + Math.floor(i / 2) * 5) * c, TOP_R[o.tip] * 0.85, o.tip, o.renk, 12));
    }
    etiketler() {
      this.robotlar.forEach((r, i) => { const p = this.yer(r), q = P(p.u, p.v, 26); this.etiket[i].setText(r.ad).setPosition(q.x, q.y).setBackgroundColor(r.takim === 'mavi' ? '#2f6fd6' : '#d33a2c').setColor(r.insan ? '#ffd84a' : '#fffaf0'); });
    }
    /* nişan: fırlatıcının yayını ve yerdeki iz; hücreye düşecekse yeşil */
    nisan(g, r, p) {
      const u = { tip: 'polen', u: p.u + Math.cos(r.a) * ATIS.on, v: p.v + Math.sin(r.a) * ATIS.on, z: ATIS.z0, vu: Math.cos(r.a) * ATIS.vh, vv: Math.sin(r.a) * ATIS.vh, vz: ATIS.vz };
      const yol = []; let s = null;
      for (let i = 0; i < 400 && !s; i++) { s = this.adimTahmin(u, 1 / 120); if (i % 4 === 0) yol.push(P(u.u, u.v, u.z)); }
      const ok = s && s.hucre === 'mavi', col = ok ? 0x3a9a3a : 0xfffaf0;
      yol.forEach((q, i) => { if (i % 2 === 0) g.fillStyle(col, ok ? 0.95 : 0.55).fillCircle(q.x, q.y, 2.4); });
      const iz = P(u.u, u.v); g.lineStyle(3, ok ? 0x3a9a3a : 0x171411, 0.8).strokeEllipse(iz.x, iz.y, 22, 9);
    }
    adimTahmin(u, dt) { // uçuşla aynı fizik, hücre içeriğini değiştirmeden
      u.vz -= G * dt; u.u += u.vu * dt; u.v += u.vv * dt; const z0 = u.z; u.z += u.vz * dt;
      for (const t of ['mavi', 'kirmizi']) { const k = this.kovan[t], c = hucreKonum(t, k.yukari, k.t), rim = c.z + HUCRE.h / 2; if (u.vz < 0 && z0 >= rim && u.z < rim && Math.abs(u.u - c.u) < HUCRE.w / 2 - 0.6 && Math.abs(u.v - c.v) < HUCRE.d / 2 + 1) return { hucre: t }; }
      if (u.z <= 1.4 || u.u < 0 || u.u > SAHA || u.v < 0 || u.v > SAHA) return { yer: true };
      return null;
    }
    /* otonom planı: yol ve atışların hayalet önizlemesi */
    hayalet(g) {
      const p = this.yer(this.ben); let uu = p.u, vv = p.v, a = this.ben.a, yuk = this.ben.yuk.length;
      const pts = [P(uu, vv)]; const atislar = [];
      for (const c of this.program) {
        if (c === 'ileri' || c === 'geri') { const k = c === 'ileri' ? 1 : -1; uu = Math.max(ROBOT_YARI, Math.min(SAHA - ROBOT_YARI, uu + Math.cos(a) * KARO * k)); vv = Math.max(ROBOT_YARI, Math.min(SAHA - ROBOT_YARI, vv + Math.sin(a) * KARO * k)); pts.push(P(uu, vv)); }
        else if (c === 'sol' || c === 'sag') a += (c === 'sag' ? 1 : -1) * DONUS;
        else if (c === 'firlat' && yuk > 0) { yuk--; atislar.push({ uu, vv, a }); }
      }
      g.lineStyle(4, R.mavi, 0.8).strokePoints(pts, false);
      atislar.forEach((q, j) => {
        const u = { tip: 'polen', u: q.uu + Math.cos(q.a) * ATIS.on, v: q.vv + Math.sin(q.a) * ATIS.on, z: ATIS.z0, vu: Math.cos(q.a) * ATIS.vh, vv: Math.sin(q.a) * ATIS.vh, vz: ATIS.vz };
        let s = null; const yol = []; for (let i = 0; i < 400 && !s; i++) { s = this.adimTahmin(u, 1 / 120); if (i % 6 === 0) yol.push(P(u.u, u.v, u.z)); }
        const ok = s && s.hucre === 'mavi' && j === 0; yol.forEach((w) => g.fillStyle(ok ? 0x3a9a3a : 0xfffaf0, 0.9).fillCircle(w.x, w.y, 2.2));
      });
      const son = P(uu, vv); g.lineStyle(3, R.mavi, 0.9).strokeCircle(son.x, son.y, 14); g.lineBetween(son.x, son.y, son.x + Math.cos(a) * 24, son.y + Math.sin(a) * 12);
    }
    /* FTC yayın skorbordu */
    skorbord(dt) {
      const g = this.panelG; g.clear();
      g.fillStyle(0x171411, 0.92).fillRoundedRect(W / 2 - 330, 6, 660, 72, 12);
      g.fillStyle(R.kirmizi, 1).fillRoundedRect(W / 2 - 322, 12, 220, 60, 8);
      g.fillStyle(R.mavi, 1).fillRoundedRect(W / 2 + 102, 12, 220, 60, 8);
      const faz = { menu: 'BIOBUZZ', plan: 'OTONOM PLANI', oto: 'AUTO', gecis: 'GEÇİŞ', teleop: this.sonDakika ? 'TELEOP · SON 60 SN' : 'TELEOP', bitti: 'MAÇ BİTTİ' }[this.faz];
      this.tFaz.setText(faz);
      this.tSure.setText(this.faz === 'plan' ? `${this.program.length}/${MAKS_KOMUT}` : ['oto', 'teleop', 'gecis'].includes(this.faz) ? sure(this.zaman) : '–').setColor(this.sonDakika && this.faz === 'teleop' ? '#ff8a7a' : '#fffaf0');
      const oyunda = !['menu', 'plan'].includes(this.faz), m = this.puan('mavi'), k = this.puan('kirmizi');
      this.tKirmizi.setText(oyunda ? String(k.toplam) : '0'); this.tMavi.setText(oyunda ? String(m.toplam) : '0');
      this.tKirmiziAlt.setText(`devirme ${k.tipSayi} · nektar ${this.alan.kirmizi}`); this.tMaviAlt.setText(`devirme ${m.tipSayi} · nektar ${this.alan.mavi}`);
      if (this.faz === 'plan') {
        this.tPlan.setText(['OTONOM PROGRAMI', ...(this.program.length ? this.program.map((c, i) => `${i + 1}. ${KOMUT[c].ok} ${KOMUT[c].ad}`) : ['henüz komut yok']), '', '↑ ↓ ileri/geri  ← → 15° dön', 'SPACE fırlat  SAĞ TIK polen çek', 'SOL TIK sil  ENTER başlat'].join('\n'));
        this.tTus.setText(`Mavi hücrede 3 nektar var: 1 polen kovanı devirir (+20). Atış uzaklığı ≈ ${Math.round(MENZIL)} in. Beyaz noktalar atışın yayı; yeşilse hücreye düşer.`);
      } else {
        this.tPlan.setText(oyunda ? `YÜK ${this.ben.yuk.length}/4\n${this.ben.yuk.map((o) => (o.tip === 'polen' ? '● polen' : '● nektar')).join('\n') || '—'}` : '');
        this.tTus.setText('↑ ↓ sür · ← → dön · SPACE polen fırlat · SAĞ TIK nektar fırlat · ENTER çiçeğe koy / bahçeye bırak · SOL TIK polen çek');
      }
      this.mesajT -= dt; this.g410 -= dt;
      this.tMesaj.setText(this.mesajT > 0 ? this.mesaj : '').setColor(this.mesajRakip ? '#b3261e' : '#171411');
    }
  }

  O.pedSeridi(['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick']);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    window.__oyun = new Phaser.Game({
      type: Phaser.AUTO, parent: 'kok', width: W, height: H, backgroundColor: '#f1eadc',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'matter', matter: { gravity: { x: 0, y: 0 }, enableSleeping: false, debug: false } },
      input: { keyboard: false, mouse: false, touch: false }, // girişi ortak.js okur (Patara pedleri)
      scene: [Mac], banner: false,
    });
  });
})();
