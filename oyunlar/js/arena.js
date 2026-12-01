/* BIOBUZZ Arenası · FIRST Tech Challenge 2026–27 "BIOBUZZ presented by RTX" oyununun Patara ile oynanan kuşbakışı uyarlaması.
   Kurallar resmî Yarışma Kılavuzu'ndan (Version TU11) alınmıştır: 2'ye 2 ittifak; 30 sn AUTO, 8 sn geçiş, 2 dk TELEOP;
   POLLEN ve NECTAR fırlatılarak KOVAN'ın yukarı bakan HÜCRE'si doldurulur, KOVAN devrilir (TIP); son 60 sn ÇİÇEK'lere NECTAR;
   BAHÇE, AYRILMA (LEAVE), YÜKLEME BÖLGESİ'nde PARK; puan tablosu Tablo 10-2, sıralama puanları Tablo 10-3.
   Sadeleştirmeler: kovanın devrilme eşiği bir yük birimiyle temsil edilir (POLLEN 1, NECTAR 2; ≥ 7 birimde devrilir),
   fırlatma menzili sabittir, saha sorumluluğu ve PIN gibi temas kuralları yoktur.
   Mavi 1 sensin (Patara pedleri); Mavi 2, Kırmızı 1 ve Kırmızı 2'yi bilgisayar sürer. */
(function () {
  const O = OYUN;
  /* ── saha: 144 in kare, 6×6 karo; 1 karo = 90 piksel (1 in = 3,75 px) ── */
  const F = { x: 50, y: 30, s: 540 }, KARE = 90, U = (u) => F.x + u * F.s, V = (v) => F.y + v * F.s;
  const MERKEZ = { x: U(0.5), y: V(0.5) };
  const CERCEVE = { x: MERKEZ.x - 93, y: MERKEZ.y - 73, w: 186, h: 146 }; // HIVE çerçevesi 49,5 × 39 in
  const HUCRE_W = 70, HUCRE_H = 44;
  const KOVAN = { // her ittifakın iki hücresi; başta mavi üst, kırmızı alt hücre yukarı bakar (Şekil 10-2)
    mavi: { x: MERKEZ.x + 60, hucre: { ust: MERKEZ.y - 70, alt: MERKEZ.y + 70 }, yukari: 'ust' },
    kirmizi: { x: MERKEZ.x - 60, hucre: { ust: MERKEZ.y - 70, alt: MERKEZ.y + 70 }, yukari: 'alt' },
  };
  const CICEKLER = [{ x: U(0.33), y: V(0) + 15, tur: 'elma' }, { x: U(1) - 15, y: V(0.33), tur: 'aycicegi' }, { x: U(0.67), y: V(1) - 15, tur: 'gelincik' }, { x: U(0) + 15, y: V(0.67), tur: 'lavanta' }];
  const BAHCE = { mavi: { x: U(1) - 86, y: V(0), w: 86, h: 22 }, kirmizi: { x: U(0), y: V(1) - 22, w: 86, h: 22 } }; // 23 × 2 in şerit (oyunda biraz derin)
  const YUKLEME = { kirmizi: { x: U(0), y: V(0.17), w: 41, h: 86 }, mavi: { x: U(1) - 41, y: V(0.67), w: 41, h: 86 } }; // 23 × 11 in
  const R = 28, ON = 30, MENZIL = 170, KAPASITE = 4, ESIK = 7, AGIRLIK = { polen: 1, nektar: 2 }, CICEK_KAP = 6;
  const PUAN = { leave: 3, parkOto: 5, park: 5, tip: 20, hucre: 2, altNektar: 5, cicek: 2, bahce: 1, buyukFaul: 20 };
  const SURE = { oto: 30, gecis: 8, teleop: 120 };
  const ZORLUK = [{ ad: 'Çaylak', hiz: 0.6, sapma: 0.16, dusun: 0.9 }, { ad: 'Lig', hiz: 0.78, sapma: 0.08, dusun: 0.55 }, { ad: 'Şampiyon', hiz: 0.92, sapma: 0.03, dusun: 0.3 }];
  const KOMUT = { ileri: { ok: '↑', ad: 'ileri 1 karo' }, geri: { ok: '↓', ad: 'geri 1 karo' }, sol: { ok: '←', ad: 'sola 15°' }, sag: { ok: '→', ad: 'sağa 15°' }, firlat: { ok: '⤴', ad: 'fırlat' }, cek: { ok: '✿', ad: 'çiçekten polen çek' } };
  const MAKS_KOMUT = 16, DONUS = Math.PI / 12;
  const RENK = { mavi: 0x3f7fd1, kirmizi: 0xd14a3f, polen: 0xf4c430 };
  let zorluk = 1;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const aciFark = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const icinde = (p, r, pay = 0) => p.x >= r.x - pay && p.x <= r.x + r.w + pay && p.y >= r.y - pay && p.y <= r.y + r.h + pay;
  const sure = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const rakip = (t) => (t === 'mavi' ? 'kirmizi' : 'mavi');
  const hucreRect = (takim, h) => ({ x: KOVAN[takim].x - HUCRE_W / 2, y: KOVAN[takim].hucre[h] - HUCRE_H / 2, w: HUCRE_W, h: HUCRE_H });
  const kendiYaninda = (takim, p) => (takim === 'mavi' ? p.x >= MERKEZ.x : p.x <= MERKEZ.x); // AUTO'da sahanın yarısı (G402)

  class Mac extends Phaser.Scene {
    constructor() { super('mac'); }

    create() {
      this.dokular();
      this.add.image(F.x + F.s / 2, F.y + F.s / 2, 'saha').setScale(0.5);
      this.add.image(MERKEZ.x, MERKEZ.y, 'cerceve').setScale(0.5).setDepth(3);
      CICEKLER.forEach((c) => this.add.image(c.x, c.y, `cicek-${c.tur}`).setScale(0.5).setDepth(2));
      this.g = this.add.graphics().setDepth(6);
      this.gUst = this.add.graphics().setDepth(14);
      this.parca = this.add.particles(-50, -50, 'kivilcim', { speed: { min: 60, max: 200 }, lifespan: 600, scale: { start: 0.7, end: 0 }, emitting: false }).setDepth(20);
      const fs = (b, ek = {}) => ({ fontFamily: '"Caveat Brush", "Comic Sans MS", cursive', fontSize: `${b}px`, color: '#171411', ...ek });
      const ms = (b, ek = {}) => ({ fontFamily: '"JetBrains Mono", monospace', fontSize: `${b}px`, color: '#171411', ...ek });
      this.tFaz = this.add.text(650, 22, '', ms(12.5, { color: '#b8741a' }));
      this.tSure = this.add.text(650, 36, '', fs(50));
      this.tSkor = this.add.text(650, 96, '', fs(30));
      this.tDetay = this.add.text(650, 138, '', ms(11.5, { lineSpacing: 4 }));
      this.tYuk = this.add.text(650, 330, '', ms(12));
      this.tMesaj = this.add.text(650, 356, '', fs(21, { wordWrap: { width: 300 }, lineSpacing: -2 }));
      this.tTus = this.add.text(650, 478, '', ms(10.5, { color: 'rgba(23,20,17,.7)', lineSpacing: 4 }));
      this.etiketler = [];
      this.faz = 'menu';
      this.kur();
      this.menuGoster();
    }

    /* ── dokular: Devre Kasabası'nın mürekkep setiyle ── */
    dokular() {
      const s = this, C = PT.C;
      O.doku(s, 'saha', F.s, F.s, (K, ctx) => {
        for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { ctx.fillStyle = (r + c) % 2 ? '#d9d6cf' : '#cfcbc3'; ctx.fillRect(c * KARE, r * KARE, KARE, KARE); }
        ctx.strokeStyle = 'rgba(23,20,17,.16)'; ctx.lineWidth = 1.4;
        for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * KARE, 0); ctx.lineTo(i * KARE, F.s); ctx.moveTo(0, i * KARE); ctx.lineTo(F.s, i * KARE); ctx.stroke(); }
        // AUTO'daki orta çizgi (A–C kırmızı, D–F mavi sütunlar)
        ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(23,20,17,.22)'; ctx.beginPath(); ctx.moveTo(F.s / 2, 0); ctx.lineTo(F.s / 2, F.s); ctx.stroke(); ctx.setLineDash([]);
        const bant = (r, col, dolgu) => { ctx.fillStyle = dolgu; ctx.fillRect(r.x - F.x, r.y - F.y, r.w, r.h); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.strokeRect(r.x - F.x + 2, r.y - F.y + 2, r.w - 4, r.h - 4); };
        bant(YUKLEME.kirmizi, '#d14a3f', 'rgba(209,74,63,.18)'); bant(YUKLEME.mavi, '#3f7fd1', 'rgba(63,127,209,.18)');
        bant(BAHCE.kirmizi, '#d14a3f', 'rgba(120,180,80,.35)'); bant(BAHCE.mavi, '#3f7fd1', 'rgba(120,180,80,.35)');
        ctx.strokeStyle = C.INK; ctx.lineWidth = 6; ctx.strokeRect(3, 3, F.s - 6, F.s - 6);
      });
      O.doku(s, 'cerceve', CERCEVE.w + 10, CERCEVE.h + 10, (K, ctx) => {
        const w = CERCEVE.w, h = CERCEVE.h;
        ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(w / 2 + 5, h / 2 + 5); ctx.lineTo(8, h + 2); ctx.moveTo(w + 2, 8); ctx.lineTo(w / 2 + 5, h / 2 + 5); ctx.lineTo(w + 2, h + 2); ctx.stroke();
        ctx.strokeStyle = C.INK; ctx.lineWidth = 2.4; ctx.strokeRect(5, 5, w, h);
        ctx.fillStyle = 'rgba(23,20,17,.06)'; ctx.fillRect(5, 5, w, h);
        K.circle(w / 2 + 5, h / 2 + 5, 9, { lit: '#b9bfc9', w: 2, hatch: false });
      });
      CICEKLER.forEach((c) => O.doku(s, `cicek-${c.tur}`, 70, 70, () => O.cicek(c.tur, 35, 35, { s: 0.55, durum: 'cicek', polensiz: true })));
      O.doku(s, 'kivilcim', 12, 12, (K) => K.dot(6, 6, 5, '#ffd84a'));
      [['mavi', '#3f7fd1', '1'], ['mavi2', '#3f7fd1', '2'], ['kirmizi', '#d14a3f', '1'], ['kirmizi2', '#d14a3f', '2']].forEach(([k, col, no]) => O.doku(s, `robot-${k}`, 76, 76, (K, ctx) => {
        [[14, 12], [50, 12], [14, 64], [50, 64]].forEach(([x, y]) => { ctx.fillStyle = '#2b2118'; ctx.fillRect(x - 9, y - 6, 18, 12); });
        K.shape('M12 16 L 62 16 L 62 60 L 12 60 Z', { lit: '#b9bfc9', w: 2.6, hatchK: 0.5 });
        ctx.fillStyle = col; ctx.fillRect(9, 13, 56, 6); ctx.fillRect(9, 57, 56, 6); ctx.fillRect(7, 13, 6, 50);
        K.shape('M62 22 L 72 26 L 72 50 L 62 54 Z', { lit: '#4a4f57', w: 2.2, hatch: false });
        K.circle(40, 38, 10, { lit: '#f4c430', w: 2.2, hatch: false });
        K.line('M40 38 L 58 38', { w: 5, trace: false });
        O.yaz(no, 22, 44, { mono: true, boy: 14, renk: '#fffaf0', hiza: 'center' });
      }));
    }

    /* ── maç kurulumu (Bölüm 10.3.1) ── */
    kur() {
      (this.robotlar || []).forEach((r) => r.img.destroy());
      this.etiketler.forEach((e) => e.destroy()); this.etiketler = [];
      this.ogeler = []; // sahadaki serbest skor öğeleri: { tip: 'polen' | 'nektar', renk?: takım, x, y }
      ['mavi', 'kirmizi'].forEach((t) => { const b = BAHCE[t]; for (let i = 0; i < 4; i++) this.ogeler.push({ tip: 'polen', x: (t === 'mavi' ? b.x + b.w - 10 - i * 18 : b.x + 10 + i * 18), y: b.y + b.h / 2 }); });
      this.cicek = CICEKLER.map((c) => ({ ...c, alt: 4, ust: [] })); // alt: alttan çekilebilen polen, ust: puan hacmindeki yığın (alttan üste)
      this.kovan = { mavi: { yukari: 'ust', hucre: { ust: [{ tip: 'nektar', renk: 'mavi' }, { tip: 'nektar', renk: 'mavi' }, { tip: 'nektar', renk: 'mavi' }], alt: [] }, tip: { oto: 0, teleop: 0 } },
        kirmizi: { yukari: 'alt', hucre: { alt: [{ tip: 'nektar', renk: 'kirmizi' }, { tip: 'nektar', renk: 'kirmizi' }, { tip: 'nektar', renk: 'kirmizi' }], ust: [] }, tip: { oto: 0, teleop: 0 } } };
      this.alan = { mavi: 5, kirmizi: 5 }; // ittifak alanında bekleyen nektar
      this.faul = { mavi: 0, kirmizi: 0 }; // rakibe yazılan faul puanı (bu ittifaka eklenir)
      const robot = (ad, takim, doku, x, y, a, insan) => {
        const r = { ad, takim, x, y, a, v: 0, w: 0, yuk: ['polen', 'polen', 'polen', 'polen'].map((tip) => ({ tip })), bekle: 0, leave: false, parkOto: false, park: false, insan,
          img: this.add.image(x, y, doku).setScale(0.5).setDepth(8), ai: { hedef: null, dusun: Math.random() * 0.5, takilma: 0, son: { x, y } } };
        return r;
      };
      this.robotlar = [
        robot('Mavi 1 (sen)', 'mavi', 'robot-mavi', U(1) - R, V(0.5), Math.PI, true),
        robot('Mavi 2', 'mavi', 'robot-mavi2', U(1) - R, V(0.9), Math.PI, false),
        robot('Kırmızı 1', 'kirmizi', 'robot-kirmizi', U(0) + R, V(0.5), 0, false),
        robot('Kırmızı 2', 'kirmizi', 'robot-kirmizi2', U(0) + R, V(0.1), 0, false),
      ];
      this.ben = this.robotlar[0];
      this.ucanlar = [];
      this.program = []; this.prog = null; this.zaman = 0; this.sonDakika = false; this.mesaj = ''; this.mesajT = 0; this.g410Uyari = 0;
    }

    menuGoster() {
      this.faz = 'menu';
      O.panel(`<small>FTC 2026–27 · resmî kurallarla · 2'ye 2</small><h2>BIOBUZZ Arenası</h2>
        <p>Mavi ittifaktasın: <b>Mavi 1</b> sensin, Mavi 2 ortağın. Kırmızı ittifakın iki robotunu bilgisayar sürüyor. Polen ve nektarı kovanının <b>yukarı bakan hücresine</b> fırlat: hücre dolunca kovan <b>devrilir</b> (+20) ve insan oyuncun sahaya bir nektar daha sokar. Son 60 saniyede nektarla <b>çiçekleri sahiplen</b>, maç biterken <b>yükleme bölgene park et</b>.</p>
        ${O.tusHTML([[['↑', '↓'], 'ileri / geri'], [['←', '→'], 'dön (tank sürüşü)'], [['SPACE'], 'fırlat (önce polen) · SAĞ TIK: nektar fırlat'], [['ENTER'], 'çiçeğe koy · bahçeye bırak · yoksa çiçekten polen çek'], [['SOL TIK'], 'çiçeğin altından polen çek']])}
        <div class="bilgi"><b>Maç:</b> ${SURE.oto} sn otonom (programını sen yazarsın) · ${SURE.gecis} sn geçiş · ${SURE.teleop / 60} dk sürücü. <b>Puanlar</b> (Tablo 10-2): devirme ${PUAN.tip} · hücrede kalan her öğe ${PUAN.hucre} · sahip olunan çiçekteki her öğe ${PUAN.cicek} · en alttaki nektar bonusu ${PUAN.altNektar} · bahçe ${PUAN.bahce} · ayrılma ${PUAN.leave} · park ${PUAN.parkOto} + ${PUAN.park}. Sıralama puanları: Sürü (ayrılma + park ≥ 16), Polenleyici 1 ve 2 (≥ 4 ve ≥ 7 devirme).</div>
        <p style="font-size:13px">Kurallar FTC Yarışma Kılavuzu'ndan (TU11). Oyun sadeleştirmesi: kovan, yukarı bakan hücrede yaklaşık ${ESIK} birim yük olunca devrilir (polen 1, nektar 2); fırlatma menzili sabittir.</p>
        <div class="secenek">${ZORLUK.map((z, i) => `<span class="${i === zorluk ? 'on' : ''}">Seviye: ${z.ad}</span>`).join('')}</div>
        <p>← → ile robotların seviyesini seç.</p><p class="basla">SPACE ya da ENTER: otonom planına geç</p>`);
    }

    /* ═════════ döngü ═════════ */
    update(time, delta) {
      const dt = Math.min(0.05, delta / 1000), basilar = O.kareAl(), b = (...a) => basilar.some((x) => a.includes(x.a));
      this.kilit = Math.max(0, (this.kilit || 0) - dt);
      if (this.kilit > 0) basilar.length = 0;
      if (this.faz === 'menu') {
        if (b('left', 'right')) { zorluk = (zorluk + (b('right') ? 1 : 2)) % 3; O.ses.tik(); this.menuGoster(); }
        else if (b('space', 'enter', 'click')) { O.panel(null); O.ses.pop(); this.kur(); this.faz = 'plan'; this.kilit = 0.2; }
      } else if (this.faz === 'plan') this.plan(basilar);
      else if (this.faz === 'oto' || this.faz === 'teleop') this.oyna(dt, basilar);
      else if (this.faz === 'gecis') { this.zaman -= dt; this.ucus(dt); if (this.zaman <= 0) { this.faz = 'teleop'; this.zaman = SURE.teleop; this.duyur('TELEOP: sürücüler, başlayın!'); O.ses.zafer(); } }
      else if (this.faz === 'bitti') { if (b('space', 'click')) { O.panel(null); O.ses.pop(); this.kur(); this.faz = 'plan'; this.kilit = 0.2; } else if (b('enter')) location.href = './'; }
      this.ciz(dt, time / 1000);
    }

    plan(basilar) {
      for (const x of basilar) {
        const k = { up: 'ileri', down: 'geri', left: 'sol', right: 'sag', space: 'firlat', rclick: 'cek' }[x.a];
        if (k) { if (this.program.length < MAKS_KOMUT) { this.program.push(k); O.ses.tik(); } else this.duyur(`En çok ${MAKS_KOMUT} komut.`); }
        else if (x.a === 'click') { this.program.pop(); O.ses.pop(); }
        else if (x.a === 'enter') { this.faz = 'oto'; this.zaman = SURE.oto; this.prog = { i: 0, kalan: 0, aktif: null }; this.duyur('AUTO başladı: robotun programını çalıştırıyor.'); O.ses.zafer(); return; }
      }
    }

    oyna(dt, basilar) {
      this.zaman -= dt;
      const M = this.ben;
      if (this.faz === 'oto') this.otonom(M, dt);
      else {
        const hedefV = (O.basili('up') ? 200 : 0) - (O.basili('down') ? 140 : 0);
        M.v += (hedefV - M.v) * Math.min(1, dt * 8);
        M.w = (O.basili('right') ? 2.8 : 0) - (O.basili('left') ? 2.8 : 0);
        for (const x of basilar) {
          if (x.a === 'space') this.firlat(M, null);
          else if (x.a === 'rclick') this.firlat(M, 'nektar');
          else if (x.a === 'enter') this.eylem(M);
          else if (x.a === 'click') this.cek(M);
        }
        if (!this.sonDakika && this.zaman <= 60) this.sonDakikaBasla();
      }
      this.robotlar.forEach((r) => { if (!r.insan || this.faz !== 'oto') this.yapay(r, dt); });
      this.robotlar.forEach((r) => this.hareket(r, dt));
      this.carpisma();
      this.robotlar.forEach((r) => this.al(r));
      this.ucus(dt);
      if (this.zaman <= 0) {
        if (this.faz === 'oto') this.otoBitti();
        else this.bitir();
      }
    }

    /* AUTO sonu: AYRILMA ve AUTO PARK değerlendirmesi (10.5.F) */
    otoBitti() {
      this.robotlar.forEach((r) => {
        r.v = 0; r.w = 0;
        r.leave = Math.min(r.x - F.x, F.x + F.s - r.x, r.y - F.y, F.y + F.s - r.y) > R + 3;
        r.parkOto = icinde(r, YUKLEME[r.takim], R * 0.6);
      });
      this.faz = 'gecis'; this.zaman = SURE.gecis;
      const M = this.ben;
      this.duyur(`AUTO bitti. ${M.leave ? `Ayrılma +${PUAN.leave}` : 'Ayrılma yok (duvara değiyorsun)'}${M.parkOto ? ` · park +${PUAN.parkOto}` : ''}. Geçiş: robotlar hareketsiz (G403).`);
    }
    sonDakikaBasla() {
      this.sonDakika = true;
      ['mavi', 'kirmizi'].forEach((t) => { while (this.alan[t] > 0) this.nektarGir(t); });
      this.duyur('SON 60 SANİYE: bütün nektarlar sahada. Artık çiçeklere nektar konabilir (G410).');
      O.ses.zafer();
    }
    nektarGir(t) {
      if (this.alan[t] <= 0) return;
      this.alan[t]--;
      const z = YUKLEME[t];
      this.ogeler.push({ tip: 'nektar', renk: t, x: z.x + 12 + Math.random() * (z.w - 24), y: z.y + 12 + Math.random() * (z.h - 24) });
    }

    /* otonom: komutları sırayla uygula */
    otonom(r, dt) {
      const P = this.prog;
      if (!P.aktif) {
        if (P.i >= this.program.length) { r.v = 0; r.w = 0; return; }
        const k = this.program[P.i++];
        P.aktif = k; P.bas = { a: r.a };
        P.kalan = k === 'ileri' || k === 'geri' ? KARE / 150 : k === 'sol' || k === 'sag' ? DONUS / 2 : 0.5;
        if (k === 'firlat') this.firlat(r, null);
        if (k === 'cek') this.cek(r);
      }
      const k = P.aktif;
      r.v = k === 'ileri' ? 150 : k === 'geri' ? -150 : 0;
      r.w = k === 'sag' ? 2 : k === 'sol' ? -2 : 0;
      P.kalan -= dt;
      if (P.kalan <= 0) {
        if (k === 'sol' || k === 'sag') r.a = P.bas.a + (k === 'sag' ? 1 : -1) * DONUS;
        r.v = 0; r.w = 0; P.aktif = null;
      }
    }

    hareket(r, dt) {
      if (this.faz === 'gecis') return;
      r.a += r.w * dt;
      r.x += Math.cos(r.a) * r.v * dt; r.y += Math.sin(r.a) * r.v * dt;
      r.bekle = Math.max(0, r.bekle - dt);
    }
    carpisma() {
      this.robotlar.forEach((r) => {
        // HIVE çerçevesi: dikdörtgen engel
        const nx = Math.max(CERCEVE.x, Math.min(r.x, CERCEVE.x + CERCEVE.w)), ny = Math.max(CERCEVE.y, Math.min(r.y, CERCEVE.y + CERCEVE.h)), d = Math.hypot(r.x - nx, r.y - ny);
        if (d < R) { if (d > 0.01) { r.x = nx + ((r.x - nx) / d) * R; r.y = ny + ((r.y - ny) / d) * R; } else r.x += r.x < MERKEZ.x ? -2 : 2; }
        this.cicek.forEach((c) => { const dc = dist(r, c); if (dc < 20 + R && dc > 0.01) { r.x = c.x + ((r.x - c.x) / dc) * (20 + R); r.y = c.y + ((r.y - c.y) / dc) * (20 + R); } });
        r.x = Math.max(F.x + R, Math.min(F.x + F.s - R, r.x)); r.y = Math.max(F.y + R, Math.min(F.y + F.s - R, r.y));
      });
      for (let i = 0; i < this.robotlar.length; i++) for (let j = i + 1; j < this.robotlar.length; j++) {
        const a = this.robotlar[i], b = this.robotlar[j], d = dist(a, b);
        if (d < 2 * R && d > 0.01) { const k = (2 * R - d) / 2, ux = (a.x - b.x) / d, uy = (a.y - b.y) / d; a.x += ux * k; a.y += uy * k; b.x -= ux * k; b.y -= uy * k; }
      }
    }
    on(r) { return { x: r.x + Math.cos(r.a) * ON, y: r.y + Math.sin(r.a) * ON }; }

    /* sahadan öğe alma: en çok 4 öğe (G407), rakip nektarı alınmaz (G408) */
    al(r) {
      if (r.yuk.length >= KAPASITE) return;
      const p = this.on(r), i = this.ogeler.findIndex((o) => dist(o, p) < 20);
      if (i < 0) return;
      const o = this.ogeler[i];
      if (o.tip === 'nektar' && o.renk !== r.takim) { if (r.insan && this.mesajT < 1) this.duyur('G408: rakibin nektarına dokunamazsın.'); return; }
      if (this.faz === 'oto' && !kendiYaninda(r.takim, o)) { this.faul[rakip(r.takim)] += PUAN.buyukFaul; if (r.insan) this.duyur('BÜYÜK FAUL (G402): AUTO\'da rakip yarıdaki öğeyi aldın, rakibe +20.'); }
      this.ogeler.splice(i, 1); r.yuk.push({ tip: o.tip, renk: o.renk });
      if (r.insan) O.ses.pop();
    }
    /* çiçeğin altındaki açıklıktan polen çek (yalnız POLLEN, G418) */
    cek(r) {
      const p = this.on(r), c = this.cicek.find((x) => dist(x, p) < 42);
      if (!c) { if (r.insan) this.duyur('Polen çekmek için önünü bir çiçeğe çevir.'); return false; }
      if (r.yuk.length >= KAPASITE) { if (r.insan) this.duyur('Robot dolu: en çok 4 öğe (G407).'); return false; }
      if (!c.alt) { if (r.insan) this.duyur('Bu çiçeğin altında polen kalmadı.'); return false; }
      c.alt--; r.yuk.push({ tip: 'polen' }); if (r.insan) O.ses.pop(); return true;
    }
    /* ENTER: çiçeğe koy, bahçeye bırak ya da polen çek */
    eylem(r) {
      const p = this.on(r), c = this.cicek.find((x) => dist(x, p) < 42);
      if (icinde(r, BAHCE[r.takim], 34) && r.yuk.length) {
        const o = r.yuk.pop(), b = BAHCE[r.takim];
        this.ogeler.push({ tip: o.tip, renk: o.renk, x: b.x + 12 + Math.random() * (b.w - 24), y: b.y + b.h / 2 });
        if (r.insan) { O.ses.iyi(); this.duyur(`Bahçeye bıraktın: +${PUAN.bahce}`); } return;
      }
      if (!c) { if (r.insan) this.duyur('Yakında çiçek ya da bahçe yok.'); return; }
      if (!r.yuk.length) { this.cek(r); return; }
      this.cicegeKoy(r, c);
    }
    cicegeKoy(r, c) {
      if (c.ust.length >= CICEK_KAP) { if (r.insan) this.duyur('Çiçek dolu.'); return false; }
      const nektarI = r.yuk.findIndex((o) => o.tip === 'nektar');
      let i = this.sonDakika && nektarI >= 0 ? nektarI : r.yuk.findIndex((o) => o.tip === 'polen');
      if (i < 0) i = nektarI;
      const o = r.yuk[i];
      if (o.tip === 'nektar' && !this.sonDakika) {
        if (r.insan && this.g410Uyari <= 0) { this.g410Uyari = 3; this.duyur('G410: nektar çiçeğe ancak SON 60 SANİYEDE girer. Yine de koymak için 3 sn içinde tekrar ENTER (büyük faul, rakibe +20).'); return false; }
        if (!r.insan) return false;
        this.faul[rakip(r.takim)] += PUAN.buyukFaul; this.duyur('BÜYÜK FAUL (G410): rakibe +20.');
      }
      r.yuk.splice(i, 1); c.ust.push({ tip: o.tip, renk: o.renk });
      this.parca.explode(8, c.x, c.y);
      if (r.insan) { O.ses.iyi(); this.duyur(o.tip === 'nektar' ? `Nektar çiçekte: en üstteki nektar senin, çiçek ${this.sahip(c) === 'mavi' ? 'artık mavinin' : 'kimin?'}` : 'Polen çiçekte: sahibine +2.'); }
      return true;
    }
    sahip(c) { for (let i = c.ust.length - 1; i >= 0; i--) if (c.ust[i].tip === 'nektar') return c.ust[i].renk; return null; }
    altNektar(c) { const n = c.ust.find((o) => o.tip === 'nektar'); return n ? n.renk : null; }

    /* fırlat: menzil sabit; iniş noktası yukarı bakan hücrenin içindeyse hücreye girer */
    nisan(r) { return { x: r.x + Math.cos(r.a) * (ON + MENZIL), y: r.y + Math.sin(r.a) * (ON + MENZIL) }; }
    firlat(r, tercih) {
      if (r.bekle > 0) return;
      let i = tercih ? r.yuk.findIndex((o) => o.tip === tercih) : r.yuk.findIndex((o) => o.tip === 'polen');
      if (i < 0 && !tercih) i = 0;
      if (i < 0 || !r.yuk.length) { if (r.insan) this.duyur(tercih ? 'Nektarın yok.' : 'Yük yok: polen ya da nektar topla.'); return; }
      const o = r.yuk.splice(i, 1)[0], bas = this.on(r), son = this.nisan(r);
      r.bekle = 0.4;
      this.ucanlar.push({ o, r, bas, son, t: 0, T: 0.55 });
      if (r.insan) O.ton(300, 0.18, 'triangle', 0.08, 0, 2.2);
    }
    ucus(dt) {
      this.ucanlar = this.ucanlar.filter((u) => {
        u.t += dt; if (u.t < u.T) return true;
        let hedef = null;
        ['mavi', 'kirmizi'].forEach((t) => { const k = this.kovan[t]; if (icinde(u.son, hucreRect(t, k.yukari), 4)) hedef = t; });
        if (hedef) {
          const k = this.kovan[hedef]; k.hucre[k.yukari].push(u.o);
          this.parca.explode(6, KOVAN[hedef].x, KOVAN[hedef].hucre[k.yukari]);
          if (u.r.insan) { O.ses.iyi(); if (hedef !== 'mavi') this.duyur('Rakibin hücresine attın: onlara yardım ettin!'); }
          this.devrilmeKontrol(hedef);
        } else {
          let x = Math.max(F.x + 10, Math.min(F.x + F.s - 10, u.son.x)), y = Math.max(F.y + 10, Math.min(F.y + F.s - 10, u.son.y));
          if (icinde({ x, y }, CERCEVE, 6)) { const dx = x - MERKEZ.x, dy = y - MERKEZ.y; if (Math.abs(dx) / CERCEVE.w > Math.abs(dy) / CERCEVE.h) x = MERKEZ.x + Math.sign(dx) * (CERCEVE.w / 2 + 14); else y = MERKEZ.y + Math.sign(dy) * (CERCEVE.h / 2 + 14); }
          this.ogeler.push({ ...u.o, x, y });
          if (u.r.insan) { O.ses.kotu(); this.duyur('Iska. Nişan çizgisinin ucu yukarı bakan hücrede (parlak olan) olmalı.'); }
        }
        return false;
      });
    }
    /* kovan devrilmesi (10.5.1): dolu hücre aşağı döner, içindekiler sahaya dökülür; insan oyuncu 1 nektar sokar */
    devrilmeKontrol(t) {
      const k = this.kovan[t], h = k.hucre[k.yukari], yuk = h.reduce((a, o) => a + AGIRLIK[o.tip], 0);
      if (yuk < ESIK) return;
      const eski = k.yukari; k.yukari = eski === 'ust' ? 'alt' : 'ust';
      const donem = this.faz === 'teleop' ? 'teleop' : 'oto'; k.tip[donem]++;
      const yon = t === 'mavi' ? 1 : -1;
      h.splice(0).forEach((o, i) => this.ogeler.push({ ...o, x: KOVAN[t].x + yon * (40 + (i % 3) * 22), y: KOVAN[t].hucre[eski] + (eski === 'ust' ? -1 : 1) * (CERCEVE.h / 2 - 50 + 26 + Math.floor(i / 3) * 18) }));
      if (!this.sonDakika) this.nektarGir(t);
      this.parca.explode(24, KOVAN[t].x, MERKEZ.y);
      this.cameras.main.shake(140, 0.004);
      if (t === 'mavi') { O.ses.zafer(); this.duyur(`KOVAN DEVRİLDİ! +${PUAN.tip}. İnsan oyuncun yükleme bölgesine 1 nektar soktu.`); }
      else this.duyur('Kırmızı kovan devrildi.', true);
    }

    /* ── puan: Tablo 10-2 ── */
    puan(t) {
      const R2 = this.robotlar.filter((r) => r.takim === t), k = this.kovan[t];
      const p = { leave: R2.filter((r) => r.leave).length * PUAN.leave, parkOto: R2.filter((r) => r.parkOto).length * PUAN.parkOto, tipOto: k.tip.oto * PUAN.tip, tip: k.tip.teleop * PUAN.tip,
        hucre: k.hucre[k.yukari].length * PUAN.hucre, cicek: 0, altNektar: 0, bahce: 0, park: R2.filter((r) => r.park).length * PUAN.park, faul: this.faul[t] };
      this.cicek.forEach((c) => { if (this.sahip(c) === t) p.cicek += c.ust.length * PUAN.cicek; if (this.altNektar(c) === t) p.altNektar += PUAN.altNektar; });
      p.bahce = this.ogeler.filter((o) => icinde(o, BAHCE[t], 4)).length * PUAN.bahce;
      p.toplam = Object.values(p).reduce((a, b) => a + b, 0);
      p.tipSayi = k.tip.oto + k.tip.teleop;
      return p;
    }

    /* ── bilgisayar robotları: ittifakı için puan arar ── */
    yapay(r, dt) {
      if (this.faz === 'gecis') return;
      const Z = ZORLUK[r.takim === 'mavi' ? 1 : zorluk], A = r.ai, oto = this.faz === 'oto', hiz = 190 * Z.hiz * (oto ? 0.75 : 1);
      A.dusun -= dt;
      const kalan = this.zaman, park = !oto && kalan < 13, sonD = !oto && this.sonDakika;
      if (A.dusun <= 0 || !A.hedef) {
        A.dusun = Z.dusun;
        const nektar = r.yuk.some((o) => o.tip === 'nektar'), polen = r.yuk.some((o) => o.tip === 'polen');
        if (park || (oto && !r.yuk.length)) A.hedef = { tip: 'park', ...this.merkezi(YUKLEME[r.takim]) };
        else if (sonD && nektar) {
          const c = this.cicek.filter((x) => this.sahip(x) !== r.takim && x.ust.length < CICEK_KAP).sort((a, b) => dist(a, r) - dist(b, r))[0];
          A.hedef = c ? { tip: 'cicek', c, x: c.x, y: c.y } : this.atisHedefi(r);
        } else if (r.yuk.length && (r.yuk.length >= KAPASITE || polen || oto || !this.serbest(r).length)) A.hedef = this.atisHedefi(r);
        else {
          const o = this.serbest(r).sort((a, b) => dist(a, r) - dist(b, r))[0], c = this.cicek.filter((x) => x.alt > 0 && (!oto || kendiYaninda(r.takim, x))).sort((a, b) => dist(a, r) - dist(b, r))[0];
          if (o && (!c || dist(o, r) < dist(c, r) + 60)) A.hedef = { tip: 'al', o, x: o.x, y: o.y };
          else if (c) A.hedef = { tip: 'cek', c, x: c.x, y: c.y };
          else A.hedef = r.yuk.length ? this.atisHedefi(r) : { tip: 'park', ...this.merkezi(YUKLEME[r.takim]) };
        }
      }
      const H = A.hedef, varis = H.tip === 'al' || H.tip === 'cek' || H.tip === 'cicek' ? this.on(r) : r, d = dist(varis, H);
      const yonel = (hx, hy) => { const fa = aciFark(r.a, Math.atan2(hy - r.y, hx - r.x)); r.w = Math.sign(fa) * Math.min(2.6, Math.abs(fa) * 7); return fa; };
      if (H.tip === 'atis' && d < 12) {
        const hk = KOVAN[r.takim], hy = hk.hucre[this.kovan[r.takim].yukari];
        if (A.sapma == null) A.sapma = (Math.random() - 0.5) * 2 * Z.sapma;
        const fa = aciFark(r.a, Math.atan2(hy - r.y, hk.x - r.x) + A.sapma); r.v = 0; r.w = Math.sign(fa) * Math.min(2.4, Math.abs(fa) * 8);
        if (Math.abs(fa) < 0.03) { this.firlat(r, r.yuk.some((o) => o.tip === 'polen') ? null : 'nektar'); A.sapma = null; if (!r.yuk.length) A.hedef = null; }
        return;
      }
      if ((H.tip === 'cicek' || H.tip === 'cek') && d < 34) {
        r.v = 0; const fa = yonel(H.x, H.y);
        if (Math.abs(fa) < 0.12) { if (H.tip === 'cicek') { const i = r.yuk.findIndex((o) => o.tip === 'nektar'); if (i >= 0 && H.c.ust.length < CICEK_KAP) { const o = r.yuk.splice(i, 1)[0]; H.c.ust.push(o); this.parca.explode(6, H.c.x, H.c.y); } } else this.cek(r); A.hedef = null; A.dusun = 0.25; }
        return;
      }
      if (H.tip === 'park' && d < 8) { r.v = 0; r.w = 0; return; }
      // çerçevenin içinden geçen yolu köşeden dolaş
      const ara = this.araNokta(r, H), fa = yonel(ara.x, ara.y), da = dist(r, ara);
      r.v = Math.abs(fa) < 0.5 ? Math.min(hiz, da * 4 + 30) : Math.abs(fa) < 1.2 ? hiz * 0.3 : 0;
      A.takilma = dist(r, A.son) < 0.4 && r.v > 20 ? A.takilma + dt : 0; A.son = { x: r.x, y: r.y };
      if (A.takilma > 0.7) { r.v = -120; r.w = 2.2; A.takilma = 0; A.hedef = null; A.dusun = 0.45; }
      if (H.tip === 'al' && !this.ogeler.includes(H.o)) A.hedef = null;
    }
    serbest(r) { return this.ogeler.filter((o) => (o.tip === 'polen' || o.renk === r.takim) && !icinde(o, BAHCE[r.takim], 4) && (this.faz !== 'oto' || kendiYaninda(r.takim, o))); }
    merkezi(z) { return { x: z.x + z.w / 2, y: z.y + z.h / 2 }; }
    atisHedefi(r) {
      const hk = KOVAN[r.takim], hy = hk.hucre[this.kovan[r.takim].yukari], L = ON + MENZIL, yon = r.takim === 'mavi' ? 1 : -1;
      const secenek = [];
      for (let a = -1.3; a <= 1.31; a += 0.26) secenek.push({ x: hk.x + yon * Math.cos(a) * L, y: hy + Math.sin(a) * L });
      // takım arkadaşının durduğu ya da gittiği noktadan uzak dur: iki robot aynı yere sıkışmasın
      const ortak = this.robotlar.filter((q) => q !== r && q.takim === r.takim), dolu = (p) => ortak.some((q) => dist(q, p) < 70 || (q.ai.hedef && dist(q.ai.hedef, p) < 70));
      const p = secenek.filter((q) => q.x > F.x + R + 4 && q.x < F.x + F.s - R - 4 && q.y > F.y + R + 4 && q.y < F.y + F.s - R - 4 && !icinde(q, CERCEVE, R + 4))
        .sort((a, b) => dist(a, r) + (dolu(a) ? 500 : 0) - dist(b, r) - (dolu(b) ? 500 : 0))[0] || { x: hk.x + yon * L * 0.9, y: MERKEZ.y };
      return { tip: 'atis', x: p.x, y: p.y };
    }
    araNokta(r, H) {
      const kesik = (a, b) => { for (let i = 1; i < 12; i++) { const f = i / 12; if (icinde({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, CERCEVE, R + 4)) return true; } return false; };
      if (!kesik(r, H)) return H;
      const p = R + 22, kose = [{ x: CERCEVE.x - p, y: CERCEVE.y - p }, { x: CERCEVE.x + CERCEVE.w + p, y: CERCEVE.y - p }, { x: CERCEVE.x - p, y: CERCEVE.y + CERCEVE.h + p }, { x: CERCEVE.x + CERCEVE.w + p, y: CERCEVE.y + CERCEVE.h + p }];
      return kose.filter((k) => !kesik(r, k)).sort((a, b) => dist(r, a) + dist(a, H) - dist(r, b) - dist(b, H))[0] || H;
    }

    duyur(s, rakipMi) { this.mesaj = s; this.mesajT = 4; this.mesajRakip = !!rakipMi; }

    bitir() {
      this.faz = 'bitti';
      this.robotlar.forEach((r) => { r.v = 0; r.w = 0; r.park = icinde(r, YUKLEME[r.takim], R * 0.6); });
      const m = this.puan('mavi'), k = this.puan('kirmizi');
      const rp = (p, q) => ({ win: p.toplam > q.toplam ? 3 : p.toplam === q.toplam ? 1 : 0, swarm: p.leave + p.parkOto + p.park >= 16 ? 1 : 0, p1: p.tipSayi >= 4 ? 1 : 0, p2: p.tipSayi >= 7 ? 1 : 0 });
      const rm = rp(m, k), rk = rp(k, m), top = (x) => x.win + x.swarm + x.p1 + x.p2;
      const sonuc = m.toplam > k.toplam ? 'Mavi ittifak kazandı!' : m.toplam < k.toplam ? 'Kırmızı ittifak kazandı' : 'Berabere!';
      m.toplam >= k.toplam ? O.ses.zafer() : O.ses.kotu();
      const sat = (ad, a, b) => `<tr><td>${ad}</td><td>${a}</td><td>${b}</td></tr>`;
      O.panel(`<small>Maç bitti · seviye ${ZORLUK[zorluk].ad}</small><h2>${sonuc}</h2><p style="font-size:30px;font-family:var(--brush);margin:0">Mavi ${m.toplam} · ${k.toplam} Kırmızı</p>
        <table style="width:100%;border-collapse:collapse;font-family:var(--mono);font-size:12px;margin:8px 0">
        <tr style="text-align:left;border-bottom:2px solid var(--ink)"><th>Tablo 10-2</th><th>Mavi</th><th>Kırmızı</th></tr>
        ${sat('AUTO ayrılma', m.leave, k.leave)}${sat('AUTO park', m.parkOto, k.parkOto)}${sat(`AUTO devirme`, m.tipOto, k.tipOto)}${sat('TELEOP devirme', m.tip, k.tip)}${sat('Hücrede kalan', m.hucre, k.hucre)}${sat('Çiçek sahipliği', m.cicek, k.cicek)}${sat('En alttaki nektar', m.altNektar, k.altNektar)}${sat('Bahçe', m.bahce, k.bahce)}${sat('TELEOP park', m.park, k.park)}${sat('Faul (rakipten)', m.faul, k.faul)}
        <tr style="border-top:2px solid var(--ink)"><td>Sıralama puanı (RP)</td><td>${top(rm)}</td><td>${top(rk)}</td></tr></table>
        <p style="font-size:13px;margin:4px 0">RP: galibiyet 3 / beraberlik 1 · Sürü (ayrılma + park ≥ 16): ${rm.swarm ? '✓' : '✗'} · Polenleyici 1 (≥ 4 devirme): ${rm.p1 ? '✓' : '✗'} · Polenleyici 2 (≥ 7): ${rm.p2 ? '✓' : '✗'} · mavi devirme: ${m.tipSayi}</p>
        <div class="bilgi"><b>Koç notu:</b> ${this.not(m)}</div>
        <p class="basla">SPACE: yeni maç · ENTER: oyun listesi</p>`);
      this.kilit = 1;
    }
    not(m) {
      if (!m.tipOto && !this.ben.leave) return 'Otonomda puan alamadın. Robotun 4 polenle başlar ve mavi hücrede zaten 3 nektar var: bir polen bile kovanı devirir (+20). Başlangıçta bir kez → (15° sağa) ve SPACE dene; hayalet önizleme yeşilse isabet!';
      if (!m.park) return 'Maç sonunda yükleme bölgende (sağ duvardaki mavi kutu) olmak +5. Son 15 saniyede park et.';
      if (!m.cicek) return 'Son 60 saniyede nektarını çiçeklere koy: en üstteki nektar çiçeğin sahibini belirler ve çiçekteki her öğe sahibine 2 puan getirir.';
      if (m.tipSayi < 4) return '4 devirme Polenleyici 1 sıralama puanı getirir. Ortağınla birlikte hücreyi daha hızlı doldurmayı dene.';
      return 'Güçlü bir maç! Daha zor seviyeyi dene ya da otonom programına ikinci bir atış ekle.';
    }

    /* ── çizim ── */
    ciz(dt, t) {
      const g = this.g; g.clear(); const gu = this.gUst; gu.clear();
      // ittifak alanları (saha dışı): bekleyen nektar
      [['kirmizi', 8], ['mavi', F.x + F.s + 6]].forEach(([tk, x]) => {
        g.fillStyle(RENK[tk], 0.16).fillRect(x, V(0.32), 34, F.s * 0.36);
        for (let i = 0; i < this.alan[tk]; i++) { g.fillStyle(RENK[tk], 1).fillCircle(x + 17, V(0.36) + i * 30, 9); g.lineStyle(2, 0x171411, 1).strokeCircle(x + 17, V(0.36) + i * 30, 9); }
      });
      // kovan hücreleri: yukarı bakan açık ve parlak, aşağı bakan koyu
      ['mavi', 'kirmizi'].forEach((tk) => ['ust', 'alt'].forEach((h) => {
        const k = this.kovan[tk], rc = hucreRect(tk, h), yukari = k.yukari === h;
        g.fillStyle(RENK[tk], yukari ? 0.95 : 0.35).fillRect(rc.x, rc.y, rc.w, rc.h);
        g.lineStyle(yukari ? 3.5 : 2, 0x171411, 1).strokeRect(rc.x, rc.y, rc.w, rc.h);
        if (yukari) {
          g.fillStyle(0xfffaf0, 0.85).fillRect(rc.x + 6, rc.y + 6, rc.w - 12, rc.h - 12);
          k.hucre[h].forEach((o, i) => { const x = rc.x + 14 + (i % 5) * 11, y = rc.y + 14 + Math.floor(i / 5) * 12; g.fillStyle(o.tip === 'polen' ? RENK.polen : RENK[o.renk], 1).fillCircle(x, y, o.tip === 'polen' ? 4.5 : 5.5); });
          const yuk = k.hucre[h].reduce((a, o) => a + AGIRLIK[o.tip], 0);
          g.fillStyle(0x171411, 0.18).fillRect(rc.x + 4, rc.y + rc.h - 7, rc.w - 8, 4); g.fillStyle(0x3a9a3a, 1).fillRect(rc.x + 4, rc.y + rc.h - 7, ((rc.w - 8) * Math.min(yuk, ESIK)) / ESIK, 4);
        }
      }));
      // çiçek yığınları: sahibinin rengiyle halka
      this.cicek.forEach((c) => {
        const s = this.sahip(c);
        g.lineStyle(4, s ? RENK[s] : 0x171411, s ? 1 : 0.25).strokeCircle(c.x, c.y, 24);
        const a0 = Math.atan2(MERKEZ.y - c.y, MERKEZ.x - c.x);
        c.ust.forEach((o, i) => { const a = a0 + (i - (CICEK_KAP - 1) / 2) * 0.42, x = c.x + Math.cos(a) * 32, y = c.y + Math.sin(a) * 32; gu.fillStyle(o.tip === 'polen' ? RENK.polen : RENK[o.renk], 1).fillCircle(x, y, o.tip === 'polen' ? 4.5 : 6); gu.lineStyle(1.5, 0x171411, 1).strokeCircle(x, y, o.tip === 'polen' ? 4.5 : 6); });
        for (let i = 0; i < c.alt; i++) g.fillStyle(RENK.polen, 1).fillCircle(c.x - 9 + (i % 2) * 18, c.y - 6 + Math.floor(i / 2) * 12, 4);
      });
      // sahadaki öğeler
      this.ogeler.forEach((o) => { const r = o.tip === 'polen' ? 6 : 8; g.fillStyle(o.tip === 'polen' ? RENK.polen : RENK[o.renk], 1).fillCircle(o.x, o.y, r); g.lineStyle(1.6, 0x171411, 1).strokeCircle(o.x, o.y, r); });
      // uçan öğeler
      this.ucanlar.forEach((u) => { const f = u.t / u.T, x = u.bas.x + (u.son.x - u.bas.x) * f, y = u.bas.y + (u.son.y - u.bas.y) * f, s = 1 + Math.sin(f * Math.PI) * 0.9, r = (u.o.tip === 'polen' ? 6 : 8) * s; gu.fillStyle(u.o.tip === 'polen' ? RENK.polen : RENK[u.o.renk], 1).fillCircle(x, y, r); gu.lineStyle(1.6, 0x171411, 1).strokeCircle(x, y, r); });
      // robotlar ve yükleri
      this.robotlar.forEach((r) => {
        r.img.setPosition(r.x, r.y).setRotation(r.a);
        r.yuk.forEach((o, i) => { const bx = r.x + Math.cos(r.a + Math.PI) * 6, by = r.y + Math.sin(r.a + Math.PI) * 6, k = (i - 1.5) * 9; gu.fillStyle(o.tip === 'polen' ? RENK.polen : RENK[o.renk], 1).fillCircle(bx + Math.cos(r.a + Math.PI / 2) * k, by + Math.sin(r.a + Math.PI / 2) * k, 4); });
      });
      const M = this.ben;
      gu.lineStyle(3, 0xf4c430, 0.9).strokeCircle(M.x, M.y, R + 6);
      // nişan çizgisi
      if (M.yuk.length && (this.faz === 'teleop' || this.faz === 'oto')) {
        const a = this.on(M), b = this.nisan(M), k = this.kovan.mavi, ic = icinde(b, hucreRect('mavi', k.yukari), 4);
        gu.lineStyle(3, ic ? 0x3a9a3a : 0x171411, ic ? 0.95 : 0.35);
        for (let i = 0; i < 14; i++) { const f0 = i / 14, f1 = (i + 0.5) / 14; gu.lineBetween(a.x + (b.x - a.x) * f0, a.y + (b.y - a.y) * f0, a.x + (b.x - a.x) * f1, a.y + (b.y - a.y) * f1); }
        gu.lineStyle(3, ic ? 0x3a9a3a : 0x171411, ic ? 1 : 0.5).strokeCircle(b.x, b.y, 9);
      }
      // park zamanı: yükleme bölgesi yanıp söner
      if (this.faz === 'teleop' && this.zaman < 15) { const z = YUKLEME.mavi; gu.lineStyle(5, RENK.mavi, 0.5 + 0.5 * Math.sin(t * 8)).strokeRect(z.x + 3, z.y + 3, z.w - 6, z.h - 6); }
      if (this.faz === 'plan') this.hayalet(gu);
      // sağ panel
      const faz = { menu: 'BIOBUZZ ARENASI', plan: 'OTONOM PLANI', oto: 'AUTO', gecis: 'GEÇİŞ · robotlar hareketsiz', teleop: this.sonDakika ? 'TELEOP · SON 60 SN' : 'TELEOP', bitti: 'MAÇ BİTTİ' }[this.faz];
      this.tFaz.setText(faz);
      this.tSure.setText(this.faz === 'plan' ? `${this.program.length}/${MAKS_KOMUT} komut` : ['oto', 'teleop', 'gecis'].includes(this.faz) ? sure(Math.ceil(this.zaman)) : '').setFontSize(this.faz === 'plan' ? 36 : 50).setColor(this.sonDakika && this.faz === 'teleop' ? '#c4432b' : '#171411');
      const pm = this.puan('mavi'), pk = this.puan('kirmizi');
      this.tSkor.setText(this.faz === 'plan' || this.faz === 'menu' ? 'Maç başlamadı' : `Mavi ${pm.toplam}  ·  ${pk.toplam} Kırmızı`);
      if (this.faz === 'plan') {
        this.tDetay.setText(this.program.length ? this.program.map((c, i) => `${String(i + 1).padStart(2, ' ')}. ${KOMUT[c].ok}  ${KOMUT[c].ad}`).join('\n') : 'Henüz komut yok.\nRobotun 4 polenle başlar. Mavi\nhücrede 3 nektar var: 1 polen\nkovanı devirir (+20)!\n\nKesik çizgi yolu, yeşil daire\nkovana giden atışı gösterir.\nOrta çizginin ötesindeki öğeye\nAUTO\'da dokunmak büyük faul.');
        this.tTus.setText('↑ ileri  ↓ geri  ← → 15° dön\nSPACE fırlat  SAĞ TIK polen çek\nSOL TIK son komutu sil\nENTER otonomu başlat');
      } else {
        const satir = (ad, a, b) => `${ad.padEnd(14, ' ')}${String(a).padStart(4, ' ')}${String(b).padStart(6, ' ')}`;
        this.tDetay.setText([satir('', 'MAVİ', 'KIRM'), satir('Devirme', pm.tipSayi, pk.tipSayi), satir('Ayrılma+park', pm.leave + pm.parkOto + pm.park, pk.leave + pk.parkOto + pk.park), satir('Hücrede', pm.hucre, pk.hucre), satir('Çiçek', pm.cicek + pm.altNektar, pk.cicek + pk.altNektar), satir('Bahçe', pm.bahce, pk.bahce), satir('Faul', pm.faul, pk.faul)].join('\n'));
        this.tTus.setText('↑ ↓ sür  ← → dön\nSPACE polen fırlat  SAĞ TIK nektar fırlat\nENTER çiçeğe koy / bahçeye bırak / polen çek\nSOL TIK çiçekten polen çek');
      }
      this.tYuk.setText(this.faz === 'plan' ? '' : `Yük ${M.yuk.length}/4: ${M.yuk.map((o) => (o.tip === 'polen' ? 'polen' : 'nektar')).join(', ') || '—'}`);
      this.mesajT -= dt; this.g410Uyari -= dt;
      this.tMesaj.setText(this.mesajT > 0 ? this.mesaj : '').setColor(this.mesajRakip ? '#c4432b' : '#171411');
    }
    /* programın hayalet önizlemesi (çarpışmasız) */
    hayalet(g) {
      let x = this.ben.x, y = this.ben.y, a = this.ben.a, yuk = this.ben.yuk.length;
      const adim = (s) => { x = Math.max(F.x + R, Math.min(F.x + F.s - R, x + Math.cos(a) * KARE * s)); y = Math.max(F.y + R, Math.min(F.y + F.s - R, y + Math.sin(a) * KARE * s)); };
      g.lineStyle(4, RENK.mavi, 0.7); g.beginPath(); g.moveTo(x, y);
      const atislar = [];
      for (const c of this.program) {
        if (c === 'ileri' || c === 'geri') { adim(c === 'ileri' ? 1 : -1); g.lineTo(x, y); }
        else if (c === 'sol' || c === 'sag') a += (c === 'sag' ? 1 : -1) * DONUS;
        else if (c === 'firlat' && yuk > 0) { yuk--; atislar.push({ x, y, a }); }
      }
      g.strokePath();
      let yukari = this.kovan.mavi.yukari, dolu = this.kovan.mavi.hucre[yukari].reduce((s2, o) => s2 + AGIRLIK[o.tip], 0);
      atislar.forEach((p) => {
        const bx = p.x + Math.cos(p.a) * (ON + MENZIL), by = p.y + Math.sin(p.a) * (ON + MENZIL), ic = icinde({ x: bx, y: by }, hucreRect('mavi', yukari), 4);
        g.lineStyle(3, ic ? 0x3a9a3a : 0x8a7f72, 0.9); g.lineBetween(p.x, p.y, bx, by); g.strokeCircle(bx, by, 10);
        if (ic) { dolu += 1; if (dolu >= ESIK) { yukari = yukari === 'ust' ? 'alt' : 'ust'; dolu = 0; } }
      });
      g.lineStyle(3, RENK.mavi, 0.8); g.strokeRect(x - 18, y - 18, 36, 36); g.lineBetween(x, y, x + Math.cos(a) * 26, y + Math.sin(a) * 26);
    }
  }

  O.pedSeridi(['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick']);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    window.__oyun = new Phaser.Game({
      type: Phaser.AUTO, parent: 'kok', width: 960, height: 600, backgroundColor: '#fbf6e6',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      input: { keyboard: false, mouse: false, touch: false }, // girişi ortak.js okur (Patara pedleri)
      scene: [Mac], banner: false,
    });
  });
})();
