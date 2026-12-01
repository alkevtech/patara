/* Kovan Atıcısı · eğik atış: robotun fırlatıcısıyla polen ve nektarı kovanlara isabet ettir.
   ↑ ↓ açı, ← → hız, SPACE polen (hafif, rüzgârdan çok etkilenir), ENTER nektar (ağır, rüzgârdan az etkilenir).
   Fizik: g = 9,8 m/s², 1 m = 50 piksel; rüzgâr yatay ivme. Tahmin çizgisi uçuşun yalnızca ilk bölümünü gösterir. */
(function () {
  const O = OYUN, C = PT.C;
  const YER = 540, PX = 50, G = 9.8 * PX, PIV = { x: 132, y: 488 }, KOL = 46;
  const DT = 1 / 240, IPUCU = 0.32; // tahmin çizgisi: uçuşun ilk 0,32 saniyesi
  const MERMI = { polen: { r: 9, ruzgar: 1, e: 0.5, puan: 1 }, nektar: { r: 10, ruzgar: 0.3, e: 0.35, puan: 2 } };
  /* seviyeler: kovan { x, y (taban), s }, engel { tip: 'kutu'|'daire', ... }, platform hareketi { ...hareket: { ay, sure } } */
  const SEVIYELER = [
    { ad: 'Isınma', ruzgar: 0, mermi: { polen: 5, nektar: 1 }, kovanlar: [{ x: 600, y: YER, s: 0.7 }], engeller: [],
      not: 'Rüzgâr yokken ve atış ile iniş aynı yükseklikteyken, en uzağa <b>45°</b> ile atılır. Açıyı değiştirip menzil satırına bak.' },
    { ad: 'Yüksek dal', ruzgar: 0, mermi: { polen: 5, nektar: 1 }, kovanlar: [{ x: 760, y: 360, s: 0.6 }], engeller: [{ tip: 'kutu', x: 690, y: 360, w: 140, h: 16, platform: true }, { tip: 'kutu', x: 752, y: 376, w: 16, h: 164, govde: true }],
      not: 'Yüksekteki bir hedefe iki farklı açıyla ulaşılabilir: alçaktan hızlı ya da yüksekten yavaş. İkisini de dene!' },
    { ad: 'Rüzgârlı tepe', ruzgar: 2.2, mermi: { polen: 6, nektar: 2 }, kovanlar: [{ x: 540, y: YER, s: 0.6 }, { x: 830, y: 420, s: 0.6 }], engeller: [{ tip: 'kutu', x: 770, y: 420, w: 130, h: 16, platform: true }, { tip: 'kutu', x: 828, y: 436, w: 16, h: 104, govde: true }],
      not: 'Arkadan esen rüzgâr mermiyi hızlandırır ve uzağa taşır. Hafif polen rüzgârdan nektardan çok daha fazla etkilenir.' },
    { ad: 'Ağacın ardında', ruzgar: -1.2, mermi: { polen: 6, nektar: 2 }, kovanlar: [{ x: 760, y: YER, s: 0.7 }], engeller: [{ tip: 'kutu', x: 560, y: 330, w: 34, h: 210, govde: true }, { tip: 'daire', x: 577, y: 300, r: 82, agac: true }],
      not: 'Bir engelin ardındaki hedef için yüksek açılı, <b>lob</b> atış gerekir: 60°–75° dene. Yükselen her şey aynı yerçekimiyle iner.' },
    { ad: 'Kule', ruzgar: 0.8, mermi: { polen: 6, nektar: 3 }, kovanlar: [{ x: 800, y: YER, s: 0.55 }, { x: 800, y: 330, s: 0.55 }, { x: 640, y: 250, s: 0.5 }], engeller: [{ tip: 'kutu', x: 740, y: 330, w: 120, h: 16, platform: true }, { tip: 'kutu', x: 792, y: 346, w: 16, h: 150, govde: true }, { tip: 'kutu', x: 590, y: 250, w: 100, h: 16, platform: true }, { tip: 'kutu', x: 632, y: 266, w: 16, h: 274, govde: true }],
      not: 'Aynı fırlatıcıyla üç farklı yükseklik: açı ve hızı birlikte ayarlamak, mühendislerin "parametre ayarı" dediği iştir.' },
    { ad: 'Sallanan dal', ruzgar: 0, mermi: { polen: 7, nektar: 2 }, kovanlar: [{ x: 720, y: 380, s: 0.55, hareket: { ay: 70, sure: 3.2 } }], engeller: [{ tip: 'kutu', x: 660, y: 380, w: 120, h: 16, platform: true, hareket: { ay: 70, sure: 3.2 } }],
      not: 'Hareketli hedefte zamanlama önemli: mermi uçarken hedef yer değiştirir. Hedefin nereye geleceğini tahmin et.' },
    { ad: 'Fırtına', ruzgar: -3.4, mermi: { polen: 6, nektar: 4 }, kovanlar: [{ x: 640, y: YER, s: 0.6 }, { x: 860, y: 460, s: 0.55 }], engeller: [{ tip: 'kutu', x: 805, y: 460, w: 110, h: 16, platform: true }, { tip: 'kutu', x: 852, y: 476, w: 16, h: 64, govde: true }],
      not: 'Karşıdan esen güçlü rüzgârda ağır mermi (nektar) daha isabetlidir: kütlesi büyük olan cisim aynı rüzgârda daha az ivmelenir.' },
    { ad: 'Büyük final', ruzgar: 1.5, mermi: { polen: 9, nektar: 4 }, kovanlar: [{ x: 520, y: 260, s: 0.5 }, { x: 760, y: YER, s: 0.6 }, { x: 880, y: 300, s: 0.5, hareket: { ay: 60, sure: 2.6 } }], engeller: [{ tip: 'kutu', x: 470, y: 260, w: 100, h: 16, platform: true }, { tip: 'kutu', x: 512, y: 276, w: 16, h: 264, govde: true }, { tip: 'kutu', x: 660, y: 380, w: 30, h: 160, govde: true }, { tip: 'daire', x: 675, y: 350, r: 60, agac: true }, { tip: 'kutu', x: 830, y: 300, w: 100, h: 16, platform: true, hareket: { ay: 60, sure: 2.6 } }],
      not: 'Bütün kovanlar doldu! Eğik atışta yatay hareket (rüzgâr hariç) sabit hızla, dikey hareket yerçekimiyle ivmelenerek olur; ikisini birleştiren yol bir <b>parabol</b>dür.' },
  ];
  const kutuDaire = (b, k) => { // daire (b) ile kutu (k) çarpışması: en yakın nokta
    const nx = Math.max(k.x, Math.min(b.x, k.x + k.w)), ny = Math.max(k.y, Math.min(b.y, k.y + k.h));
    const dx = b.x - nx, dy = b.y - ny, d = Math.hypot(dx, dy);
    return d < b.r ? { nx: d ? dx / d : 0, ny: d ? dy / d : -1, d } : null;
  };

  class Atis extends Phaser.Scene {
    constructor() { super('atis'); }
    create() {
      this.dokular();
      this.add.image(480, 300, 'gok').setScale(0.5);
      this.g = this.add.graphics().setDepth(6);
      this.gTahmin = this.add.graphics().setDepth(7);
      this.kol = this.add.image(PIV.x, PIV.y, 'kol').setScale(0.5).setOrigin(0.2, 0.5).setDepth(9);
      this.add.image(PIV.x - 6, YER - 34, 'robot').setScale(0.5).setDepth(10);
      this.bayrak = this.add.image(60, YER - 90, 'bayrak').setScale(0.5).setOrigin(0.06, 0.15).setDepth(3);
      this.add.rectangle(60, YER - 46, 4, 92, 0x3a2e22).setDepth(3);
      this.parca = this.add.particles(-50, -50, 'polen', { speed: { min: 60, max: 220 }, lifespan: 700, scale: { start: 0.6, end: 0 }, emitting: false }).setDepth(20);
      const fs = (b, ek = {}) => ({ fontFamily: '"Caveat Brush", "Comic Sans MS", cursive', fontSize: `${b}px`, color: '#171411', ...ek });
      const ms = (b, ek = {}) => ({ fontFamily: '"JetBrains Mono", monospace', fontSize: `${b}px`, color: '#171411', ...ek });
      this.tBaslik = this.add.text(24, 18, '', fs(32)).setDepth(30);
      this.tOlcum = this.add.text(24, 58, '', ms(13, { lineSpacing: 5 })).setDepth(30);
      this.tRuzgar = this.add.text(90, YER - 132, '', ms(12)).setDepth(30);
      this.tMermi = this.add.text(936, 18, '', ms(13, { align: 'right', lineSpacing: 5 })).setOrigin(1, 0).setDepth(30);
      this.tSon = this.add.text(480, 18, '', ms(12.5, { align: 'center', color: '#b8741a' })).setOrigin(0.5, 0).setDepth(30);
      this.tMesaj = this.add.text(480, 562, '', fs(24, { align: 'center' })).setOrigin(0.5, 0).setDepth(30);
      this.objeler = [];
      this.sev = 0; this.toplamYildiz = 0; this.faz = 'menu';
      this.yukle(0);
      this.menuGoster();
    }

    dokular() {
      const s = this;
      O.doku(s, 'gok', 960, 600, (K, ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, YER); g.addColorStop(0, '#fdf3d6'); g.addColorStop(1, '#eef5df');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 960, YER);
        [[220, 110, 1], [560, 80, 0.8], [840, 140, 1.1]].forEach(([x, y, k]) => K.at(x, y, k, () => K.shape(PT.el(-30, 6, 30, 18) + ' ' + PT.el(6, -6, 34, 26) + ' ' + PT.el(40, 6, 28, 18), { fill: '#fffaf0', w: 2, hatch: false, trace: false })));
        K.shape('M0 540 L 0 520 C 200 500 380 530 560 522 C 740 514 860 526 960 518 L 960 600 L 0 600 Z', { lit: '#9cc46a', w: 0 });
        ctx.fillStyle = '#7fb35a'; ctx.fillRect(0, YER, 960, 60);
        ctx.strokeStyle = C.INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, YER); ctx.lineTo(960, YER); ctx.stroke();
        for (let x = 0; x < 960; x += 24) { ctx.strokeStyle = '#5e9b3f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, YER + 2); ctx.lineTo(x + 3, YER + 14); ctx.moveTo(x + 12, YER + 2); ctx.lineTo(x + 15, YER + 12); ctx.stroke(); }
      });
      O.doku(s, 'robot', 110, 70, (K, ctx) => {
        [[28, 58], [82, 58]].forEach(([x, y]) => K.circle(x, y, 11, { lit: '#3a3f47', w: 2.4, hatch: false }));
        K.shape('M10 18 L 100 18 L 100 52 L 10 52 Z', { lit: '#3f7fd1', w: 2.8 });
        ctx.fillStyle = '#fffaf0'; ctx.font = '500 12px "JetBrains Mono", monospace'; ctx.fillText('PATARA', 30, 40);
      });
      O.doku(s, 'kol', 90, 30, (K) => { K.shape('M4 9 L 78 9 L 78 21 L 4 21 Z', { lit: '#b9bfc9', w: 2.4 }); K.shape('M70 4 L 88 4 L 88 26 L 70 26 Z', { lit: '#4a4f57', w: 2.2, hatch: false }); K.circle(15, 15, 9, { lit: '#f4c430', w: 2.2, hatch: false }); });
      O.doku(s, 'bayrak', 70, 40, (K) => K.shape('M4 4 L 66 18 L 4 34 Z', { lit: '#d9412f', w: 2.4 }));
      O.doku(s, 'polen', 24, 24, (K) => K.circle(12, 12, 9, { lit: '#f4c430', w: 2, speck: { n: 10, r: 1, color: 'rgba(120,80,0,.4)' } }));
      O.doku(s, 'nektar', 26, 26, (K) => K.circle(13, 13, 10, { lit: '#f08c3a', w: 2.2, inside: () => K.dot(10, 9, 2.6, 'rgba(255,255,255,.7)') }));
      O.doku(s, 'kovan', 150, 130, () => O.kovan(75, 118, 1));
      O.doku(s, 'kovan-dolu', 150, 130, () => { O.kovan(75, 118, 1); O.petek(75, 60, 22, true); });
      O.doku(s, 'agac', 180, 180, (K) => K.shape(PT.el(90, 96, 80, 74) + ' ' + PT.el(56, 62, 48, 44) + ' ' + PT.el(124, 62, 48, 44), { lit: '#6aa84f', w: 2.6, speck: { n: 30, r: 2.4, color: 'rgba(30,60,20,.3)' } }));
    }

    yukle(i) {
      this.objeler.forEach((o) => o.destroy()); this.objeler = [];
      const L = SEVIYELER[i];
      this.L = L; this.aci = 45; this.hiz = 0.62; this.ruzgar = L.ruzgar; this.mermi = { ...L.mermi }; this.atis = 0; this.ucan = null; this.son = null; this.t = 0;
      this.engeller = L.engeller.map((e) => ({ ...e, y0: e.y }));
      this.kovanlar = L.kovanlar.map((k) => ({ ...k, y0: k.y, dolu: false, img: null }));
      this.engeller.forEach((e) => {
        if (e.agac) { e.img = this.add.image(e.x, e.y, 'agac').setScale((e.r / 80) * 0.5).setDepth(4); this.objeler.push(e.img); }
      });
      this.kovanlar.forEach((k) => { k.img = this.add.image(k.x, k.y, 'kovan').setOrigin(0.5, 118 / 130).setScale(k.s * 0.5).setDepth(5); this.objeler.push(k.img); });
      this.bayrak.setScale(0.5 * Math.max(0.25, Math.min(1.4, Math.abs(this.ruzgar) / 2.2)), 0.5).setFlipX(this.ruzgar < 0).setVisible(this.ruzgar !== 0);
      this.mesaj('');
    }
    menuGoster() {
      this.faz = 'menu';
      O.panel(`<small>BIOBUZZ · fizik · ortaokul</small><h2>Kovan Atıcısı</h2>
        <p>Robotunun fırlatıcısıyla polen ve nektarı <b>kovanlara</b> isabet ettir. Açıyı ve hızı ayarla; rüzgârı ve engelleri hesaba kat. 8 bölüm.</p>
        ${O.tusHTML([[['↑', '↓'], 'açı (basılı tut: hızlı değişir)'], [['←', '→'], 'atış hızı'], [['SPACE'], 'polen at: hafif, rüzgâra açık'], [['ENTER'], 'nektar at: ağır, rüzgârdan az etkilenir']])}
        <div class="bilgi">Tahmin çizgisi yolun yalnızca <b>ilk bölümünü</b> gösterir; gerisini sen hesaplarsın. Her atıştan sonra menzil ve tepe yüksekliği metre cinsinden yazılır (1 m = 50 piksel, g = 9,8 m/s²).</div>
        <p class="basla">Başlamak için SPACE ya da ENTER</p>`);
    }
    mesaj(s) { this.tMesaj.setText(s); }

    update(time, delta) {
      const dt = Math.min(0.05, delta / 1000), basilar = O.kareAl(), b = (...a) => basilar.some((x) => a.includes(x.a));
      this.kilit = Math.max(0, (this.kilit || 0) - dt); if (this.kilit > 0) basilar.length = 0;
      this.t += dt;
      // hareketli platformlar ve kovanlar
      [...this.engeller, ...this.kovanlar].forEach((o) => { if (o.hareket) o.y = o.y0 + Math.sin((this.t / o.hareket.sure) * Math.PI * 2) * o.hareket.ay; });
      this.kovanlar.forEach((k) => k.img.setPosition(k.x, k.y));
      if (this.faz === 'menu') { if (b('space', 'enter', 'click')) { O.panel(null); O.ses.pop(); this.faz = 'oyna'; this.kilit = 0.25; } }
      else if (this.faz === 'oyna') this.oyna(dt, b);
      else if (this.faz === 'ara') { if (b('space', 'enter', 'click')) { O.panel(null); O.ses.pop(); this.faz = 'oyna'; this.kilit = 0.25; this.sonraki(); } }
      else if (this.faz === 'bitti') { if (b('space', 'click')) { O.panel(null); O.ses.pop(); this.sev = 0; this.toplamYildiz = 0; this.yukle(0); this.faz = 'oyna'; this.kilit = 0.25; } else if (b('enter')) location.href = './'; }
      this.ciz();
    }
    oyna(dt, b) {
      // basılı tut: hızlanarak değişir
      const hizli = (a) => { const k = O.basili(a); this.tut = this.tut || {}; this.tut[a] = k ? (this.tut[a] || 0) + dt : 0; return k ? (this.tut[a] > 0.35 ? 3 : 0) : 0; };
      if (b('up')) this.aci += 1; if (b('down')) this.aci -= 1; if (b('right')) this.hiz += 0.01; if (b('left')) this.hiz -= 0.01;
      this.aci += (hizli('up') - hizli('down')) * 12 * dt; this.hiz += (hizli('right') - hizli('left')) * 0.12 * dt;
      this.aci = Math.max(5, Math.min(85, this.aci)); this.hiz = Math.max(0.3, Math.min(1, this.hiz));
      if (!this.ucan) {
        if (b('space', 'click')) this.at('polen'); else if (b('enter', 'rclick')) this.at('nektar');
      } else this.ilerle(dt);
    }
    v0() { return 6 + this.hiz * 14; } // m/s: 10,2 … 20
    ucNokta() { const a = (Math.round(this.aci) * Math.PI) / 180; return { x: PIV.x + Math.cos(a) * KOL, y: PIV.y - Math.sin(a) * KOL }; }
    at(tip) {
      if (!this.mermi[tip]) { this.mesaj(tip === 'polen' ? 'Polen bitti: ENTER ile nektar at.' : 'Nektar bitti: SPACE ile polen at.'); O.ses.kotu(); return; }
      this.mermi[tip]--; this.atis++;
      const a = (Math.round(this.aci) * Math.PI) / 180, v = this.v0() * PX, p = this.ucNokta();
      this.ucan = { tip, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, r: MERMI[tip].r, t: 0, dur: 0, tepe: p.y, x0: p.x, y0: p.y, img: this.add.image(p.x, p.y, tip).setScale(0.5).setDepth(12) };
      O.ton(260, 0.2, 'triangle', 0.1, 0, 2.4); this.mesaj('');
    }
    /* tek fizik adımı: hem uçuş hem tahmin çizgisi bunu kullanır */
    adim(m, h) {
      m.vx += this.ruzgar * PX * MERMI[m.tip].ruzgar * h; m.vy += G * h;
      m.x += m.vx * h; m.y += m.vy * h;
      const e = MERMI[m.tip].e;
      for (const o of this.engeller) {
        let c = null;
        if (o.tip === 'kutu') c = kutuDaire(m, o);
        else { const dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy); if (d < o.r + m.r) c = { nx: dx / d, ny: dy / d, d: d - o.r }; }
        if (c) {
          const vn = m.vx * c.nx + m.vy * c.ny;
          if (vn < 0) { m.vx -= (1 + e) * vn * c.nx; m.vy -= (1 + e) * vn * c.ny; m.vx *= 0.9; m.vy *= 0.9; m.carpti = true; }
          if (o.tip === 'kutu') { const nx = Math.max(o.x, Math.min(m.x, o.x + o.w)), ny = Math.max(o.y, Math.min(m.y, o.y + o.h)); const d = Math.hypot(m.x - nx, m.y - ny) || 0.01; if (d < m.r) { m.x = nx + (c.nx) * m.r; m.y = ny + (c.ny) * m.r; } }
          else { m.x = o.x + c.nx * (o.r + m.r); m.y = o.y + c.ny * (o.r + m.r); }
        }
      }
      if (m.y > YER - m.r) { m.y = YER - m.r; if (m.vy > 0) { m.vy *= -e; m.vx *= 0.72; m.yerde = true; } }
      if (m.x > 960 + 40 || m.x < -40) m.disari = true;
    }
    ilerle(dt) {
      const m = this.ucan;
      for (let s = 0; s < Math.round(dt / DT); s++) {
        this.adim(m, DT); m.t += DT; m.tepe = Math.min(m.tepe, m.y);
        if (m.yerde && m.menzil == null) m.menzil = (m.x - m.x0) / PX;
        // kovana değen mermi kovana girer (gövde yaklaşık bir daire)
        for (const k of this.kovanlar) {
          if (k.dolu) continue;
          if (Math.hypot(m.x - k.x, m.y - (k.y - 46 * k.s)) < 50 * k.s + m.r) { this.isabet(k, m); return; }
        }
        if (m.disari || (m.yerde && Math.hypot(m.vx, m.vy) < 40) || m.t > 8) { this.bitis(m, false); return; }
      }
      m.img.setPosition(m.x, m.y).setRotation(m.t * 8);
    }
    isabet(k, m) {
      k.dolu = true; k.img.setTexture('kovan-dolu'); this.tweens.add({ targets: k.img, scaleX: k.s * 0.58, scaleY: k.s * 0.58, yoyo: true, duration: 160 });
      this.parca.explode(16, k.x, k.y - 20); O.ses.iyi();
      this.bitis(m, true);
    }
    bitis(m, isabet) {
      m.img.destroy(); this.ucan = null;
      const menzil = m.menzil ?? (m.x - m.x0) / PX, tepe = (m.y0 - m.tepe) / PX;
      this.son = { aci: Math.round(this.aci), v: this.v0(), menzil, tepe, isabet };
      if (isabet) this.mesaj('İsabet! Kovan doldu.');
      else { O.ses.kotu(); this.mesaj(m.disari ? 'Mermi sahadan çıktı.' : m.carpti ? 'Engele çarptı. Açıyı değiştir.' : `Iska: ${menzil >= 0 ? 'menzil' : ''} ${menzil.toFixed(1).replace('.', ',')} m.`); }
      const kalan = this.kovanlar.filter((k) => !k.dolu).length, mermi = this.mermi.polen + this.mermi.nektar;
      if (!kalan) this.time.delayedCall(700, () => this.seviyeBitti());
      else if (!mermi) this.time.delayedCall(700, () => this.basarisiz());
    }
    seviyeBitti() {
      const n = this.kovanlar.length, y = this.atis <= n ? 3 : this.atis <= n + 2 ? 2 : 1; this.toplamYildiz += y;
      O.ses.zafer();
      const html = `<small>Bölüm ${this.sev + 1} / ${SEVIYELER.length} tamam</small><h2>${this.L.ad}</h2><div class="yildiz">${'★'.repeat(y)}${'☆'.repeat(3 - y)}</div>
        <p><b>${this.atis}</b> atışta ${n} kovan (3 yıldız için en çok ${n} atış).</p><div class="bilgi"><b>Fizik notu:</b> ${this.L.not}</div>`;
      if (this.sev === SEVIYELER.length - 1) { this.faz = 'bitti'; O.panel(html + `<p>Toplam <b>${this.toplamYildiz}</b> / ${SEVIYELER.length * 3} yıldız.</p><p class="basla">SPACE: baştan oyna · ENTER: oyun listesi</p>`); }
      else { this.faz = 'ara'; O.panel(html + '<p class="basla">SPACE ya da ENTER: sonraki bölüm</p>'); }
      this.kilit = 0.8;
    }
    basarisiz() { this.faz = 'ara'; this.tekrar = true; O.panel(`<small>Bölüm ${this.sev + 1}</small><h2>Mermi bitti</h2><p>Bazı kovanlar boş kaldı. Son atışının ölçümlerine bak ve açıyı ya da hızı değiştir.</p><p class="basla">SPACE ya da ENTER: bölümü tekrar dene</p>`); this.kilit = 0.8; }
    sonraki() { if (this.tekrar) { this.tekrar = false; this.yukle(this.sev); } else { this.sev++; this.yukle(this.sev); } }

    ciz() {
      const g = this.g; g.clear();
      // platformlar ve gövdeler
      this.engeller.forEach((o) => {
        if (o.tip !== 'kutu') return;
        g.fillStyle(o.platform ? 0x9c6b3c : 0x7a5434, 1).fillRect(o.x, o.y, o.w, o.h);
        g.lineStyle(2.4, 0x171411, 1).strokeRect(o.x, o.y, o.w, o.h);
      });
      this.kol.setRotation((-Math.round(this.aci) * Math.PI) / 180);
      // tahmin çizgisi: uçuşun yalnızca ilk bölümü
      const t = this.gTahmin; t.clear();
      if (this.faz === 'oyna' && !this.ucan) {
        const a = (Math.round(this.aci) * Math.PI) / 180, v = this.v0() * PX, p = this.ucNokta(), m = { tip: this.mermi.polen ? 'polen' : 'nektar', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, r: 8 };
        for (let i = 0, s = 0; s < IPUCU; i++, s += DT) { this.adim(m, DT); if (i % 10 === 0) t.fillStyle(0x171411, 0.55 - s).fillCircle(m.x, m.y, 3.2); if (m.yerde) break; }
      }
      // yazılar
      this.tBaslik.setText(`${this.sev + 1}. ${this.L.ad}`);
      this.tOlcum.setText(`açı   ${Math.round(this.aci)}°\nhız   ${this.v0().toFixed(1).replace('.', ',')} m/s\nrüzgâr ${this.ruzgar === 0 ? 'yok' : `${this.ruzgar > 0 ? '→' : '←'} ${Math.abs(this.ruzgar).toFixed(1).replace('.', ',')} m/s²`}`);
      this.tRuzgar.setText(this.ruzgar ? `rüzgâr ${this.ruzgar > 0 ? '→' : '←'}` : '');
      const dolu = this.kovanlar.filter((k) => k.dolu).length;
      this.tMermi.setText(`kovan  ${dolu}/${this.kovanlar.length}\npolen  ${'●'.repeat(this.mermi.polen) || '–'}\nnektar ${'●'.repeat(this.mermi.nektar) || '–'}\natış   ${this.atis}`);
      this.tSon.setText(this.son ? `son atış: ${this.son.aci}° · ${this.son.v.toFixed(1).replace('.', ',')} m/s · menzil ${this.son.menzil.toFixed(1).replace('.', ',')} m · tepe ${this.son.tepe.toFixed(1).replace('.', ',')} m` : '↑ ↓ açı · ← → hız · SPACE polen · ENTER nektar');
    }
  }

  O.pedSeridi(['up', 'down', 'left', 'right', 'space', 'enter', 'click', 'rclick']);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    window.__oyun = new Phaser.Game({ type: Phaser.AUTO, parent: 'kok', width: 960, height: 600, backgroundColor: '#fbf6e6', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, input: { keyboard: false, mouse: false, touch: false }, scene: [Atis], banner: false });
  });
})();
