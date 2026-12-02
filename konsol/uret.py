#!/usr/bin/env python3
"""Patara Konsol: 3B baskı parçalarını üretir (STL, çok renkli baskı için ayrı gövde ve aksan parçaları).

Kart verisi `veri/patara-kart.json` dosyasında; Patara'nın STEP modelinden
(EasyEDA Pro) çıkarıldı: kartın dış hattı, delikleri ve arka yüzdeki
parçaların sınır kutuları. Bütün ölçüler mm, koordinatlar STEP'teki kart
koordinatları (x sağa, y yukarı, kartın ön yüzü yukarı bakar).

Bağlantı: her tuş pedi Patara'nın pedine ince tek damarlı kabloyla bağlanır.
Kablolar alt yüzdeki kanallardan geçer ve yalnızca Patara'nın ve bakır pedlerin
altından yukarı çıkar; üstten hiç kablo görünmez. İki ucu da vida + pul ile sıkıştırılır:
  * Patara tarafı: soyulmuş uç vidanın çevresine "J" kıvrılır, çukura yatar,
    üstüne pul gelir; kart takılıp topuz sıkılınca ped halkası pulu tele bastırır.
  * Ped tarafı: kalıcı bir vida tel halkasını, bakır bandı ve pulu birlikte sıkar.

Kullanım:  python3 uret.py            (stl/ klasörüne yazar)
Gerekenler: pip install manifold3d shapely numpy trimesh fonttools
"""
import heapq
import json
import math
import os
from functools import reduce

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

KLASOR = os.path.dirname(os.path.abspath(__file__))
KART = json.load(open(os.path.join(KLASOR, 'veri', 'patara-kart.json')))
FONT = os.path.join(KLASOR, '..', 'assets', 'fonts', 'InstrumentSans-Variable.ttf')

# ---------------------------------------------------------------- ayarlar
UST = 9.1            # konsolun üst yüzeyi (kartın ön yüzüyle aynı hizada)
KART_KAL = 1.6
OTURMA = UST - KART_KAL   # kartın arka yüzünün oturduğu düzlem (7.5)
CEP_TABAN = 3.0      # arka yüz parçaları için cebin tabanı (parçalar en çok 3.2 mm)
BOSLUK = 0.4         # kart yuvasının kenar boşluğu
PARCA_PAY = 1.2
PED = 25.5           # 25 mm bakır bant için ped yuvası
PED_DERIN = 0.3
KILAVUZ_EN = 1.0     # GND şeridinin izini gösteren ince oluk (pedlerin dışında)
KILAVUZ_DERIN = 0.4
SOMUN_AA = 5.3       # M2.5 somun + tolerans
VIDA_DELIK = 2.8
ORTA_X = 68.1        # iki yarı burada birleşir
UST_YUVARLAK = 1.6   # üst kenar yarıçapı
ALT_PAH = 0.6        # alt kenar pahı (ilk katman taşmasına karşı)

KABLO_EN = 1.5       # 24 AWG tek damarlı kablo (dış çap ~1.2–1.4) sıkıca oturur
KABLO_DERIN = 1.6    # alt yüz kanalı
GECIT_DERIN = 3.0    # iki kablonun kesiştiği yerde önce döşenen kablo için derin kısım
CIKIS_R = 1.0        # kablonun yukarı çıktığı delik (Ø2)
UST_OLUK_DERIN = 1.8 # kartın ve bakır bandın altında kalan gizli oluk
PUL_CUKUR_R = 3.4    # M2.5 pul (DIN 125: Ø6 x 0.5) + tel halkası
PUL_CUKUR_DERIN = 0.9
PED_HALKA_DERIN = 0.6

AKSAN_GOMME = 0.6    # gömme aksanlar (yuva çizgisi, yazılar)
CERCEVE_EN = 1.8     # ped çerçevesi
CERCEVE_YUKSEK = 0.8 # ped çerçevesi yüzeyden bu kadar yükselir
CERCEVE_GOMME = 0.4

# Patara'nın vidalanan pedleri: tam deliğin merkezi (STEP)
PEDLER = {
    'UP':    (39.0, 87.4),
    'LEFT':  (29.9, 86.1),
    'RIGHT': (22.9, 79.3),
    'DOWN':  (20.5, 71.4),
    'GND_S': (21.6, 62.6),
    'SPACE': (97.2, 87.4),
    'ENTER': (115.7, 71.4),
    'GND_D': (114.8, 62.6),
}

ART = (-31.0, 76.0)  # yön haçının merkezi
ADIM = 27.0
TUSLAR = {
    'UP':    (ART[0], ART[1] + ADIM, PED, PED),
    'LEFT':  (ART[0] - ADIM, ART[1], PED, PED),
    'RIGHT': (ART[0] + ADIM, ART[1], PED, PED),
    'DOWN':  (ART[0], ART[1] - ADIM, PED, PED),
    'SPACE': (169.0, 102.0, 50.0, 32.0),
    'ENTER': (171.0, 49.0, 30.0, 26.0),
}
OK_YON = {'UP': (0, 1), 'DOWN': (0, -1), 'LEFT': (-1, 0), 'RIGHT': (1, 0)}

# Konsol tarafındaki kalıcı vidalar; GND vidaları GND şeritlerinin buluştuğu yerde
KONSOL_VIDA = {
    'UP':    (ART[0] + 7.5, ART[1] + ADIM + 5.0),
    'LEFT':  (ART[0] - ADIM - 5.0, ART[1] + 8.0),
    'RIGHT': (ART[0] + ADIM + 5.0, ART[1] + 8.0),
    'DOWN':  (ART[0] + 7.5, ART[1] - ADIM - 5.0),
    'SPACE': (150.0, 111.5),
    'ENTER': (161.0, 44.0),
    'GND_S': ART,
    'GND_D': (171.0, 74.0),
}

# GND şeridi (izole bandın üstünde 6 mm bakır)
GND_IZ = {
    'sol_yatay': [(ART[0] - ADIM - 10.0, ART[1]), (ART[0] + ADIM + 10.0, ART[1])],
    'sol_dikey': [(ART[0], ART[1] - ADIM - 10.0), (ART[0], ART[1] + ADIM + 10.0)],
    'sag_dikey': [(171.0, 39.0), (171.0, 102.0)],
    'sag_yatay': [(147.0, 102.0), (191.0, 102.0)],
}
YAZILAR = {'SPACE': (128.0, 102.0), 'ENTER': (138.0, 49.0)}
KABLO_SIRA = ['UP', 'LEFT', 'RIGHT', 'DOWN', 'GND_S', 'SPACE', 'ENTER', 'GND_D']
AYAKLAR = [(-60, 34), (-60, 118), (196, 34), (196, 118), (30, 8), (106, 8), (30, 133), (106, 133)]
KAMA_Y = [38.0, 98.0]
KAMA_DERIN = 2.5


# ---------------------------------------------------------------- yardımcılar
def yuvarlak_dikd(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, resolution=24)


def parcalar_(g):
    if g.is_empty:
        return []
    return list(g.geoms) if hasattr(g, 'geoms') else [g]


def cs(geom):
    loops = []
    for p in parcalar_(geom):
        if not isinstance(p, Polygon) or p.area < 1e-4:
            continue
        ext = np.array(p.exterior.coords[:-1])
        if not p.exterior.is_ccw:
            ext = ext[::-1]
        loops.append(ext)
        for r in p.interiors:
            it = np.array(r.coords[:-1])
            if Polygon(it).exterior.is_ccw:
                it = it[::-1]
            loops.append(it)
    return CrossSection(loops)


def prizma(geom, z0, z1):
    if geom.is_empty or z1 <= z0:
        return Manifold()
    return cs(geom).extrude(z1 - z0).translate((0, 0, z0))


def altigen(p, aa):
    r = aa / math.sqrt(3)
    return Polygon([(p[0] + r * math.cos(math.radians(90 + 60 * i)), p[1] + r * math.sin(math.radians(90 + 60 * i))) for i in range(6)])


def daire(p, r):
    return Point(p).buffer(r, resolution=32)


def yaz(m, ad):
    mesh = m.to_mesh()
    t = trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts, process=False)
    t.export(os.path.join(KLASOR, 'stl', ad))
    b = t.bounds
    print(f'{ad}: {b[1][0]-b[0][0]:.1f} x {b[1][1]-b[0][1]:.1f} x {b[1][2]-b[0][2]:.1f} mm, {t.volume/1000:.1f} cm3, su gecirmez={t.is_watertight}')


def metin(yazi, merkez, boy=4.6, aralik=0.55):
    """Yazıyı font çizgilerinden çokgene çevirir (Instrument Sans, kalın)."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    f = instantiateVariableFont(TTFont(FONT), {'wght': 700, 'wdth': 100}, inplace=False) if 'fvar' in TTFont(FONT) else TTFont(FONT)
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
    cap = f['OS/2'].sCapHeight or upm * 0.7
    olcek = boy / cap
    harfler, x = [], 0.0
    for ch in yazi:
        g = cmap[ord(ch)]
        pen = DecomposingRecordingPen(gs)
        gs[g].draw(pen)
        konturlar, cur = [], []
        for op, args in pen.value:
            if op == 'moveTo':
                cur = [args[0]]
            elif op == 'lineTo':
                cur.append(args[0])
            elif op in ('qCurveTo', 'curveTo'):
                p0 = cur[-1]
                pts = list(args)
                if op == 'qCurveTo':      # TrueType: ardışık kontrol noktaları, aralarında örtük noktalar
                    ctrl, son = pts[:-1], pts[-1]
                    seq = [p0]
                    for i, c in enumerate(ctrl):
                        nxt = son if i == len(ctrl) - 1 else ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2)
                        a = seq[-1]
                        for t in np.linspace(0, 1, 7)[1:]:
                            seq.append(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * nxt[0],
                                        (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * nxt[1]))
                    cur.extend(seq[1:])
                else:
                    c1, c2, e = pts
                    for t in np.linspace(0, 1, 9)[1:]:
                        cur.append(tuple((1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * e[i] for i in range(2)))
            elif op in ('closePath', 'endPath'):
                if len(cur) > 2:
                    konturlar.append(Polygon([(x + px * olcek, py * olcek) for px, py in cur]).buffer(0))
                cur = []
        if konturlar:
            harfler.append(reduce(lambda a, b: a.symmetric_difference(b), konturlar))
        x += f['hmtx'][g][0] * olcek + aralik
    g = unary_union(harfler)
    minx, miny, maxx, maxy = g.bounds
    return affinity.translate(g, merkez[0] - (minx + maxx) / 2, merkez[1] - (miny + maxy) / 2)


# ---------------------------------------------------------------- yerleşim
kart = Polygon(KART['dis'])
yuva = kart.buffer(BOSLUK, resolution=16)
govde = unary_union([
    yuvarlak_dikd(4.0, 0.0, 132.2, 141.0, 10),
    yuvarlak_dikd(-80.0, 18.0, 22.0, 136.0, 24),
    yuvarlak_dikd(114.2, 18.0, 216.2, 136.0, 24),
]).buffer(-8, resolution=24).buffer(8, resolution=24).buffer(10, resolution=24).buffer(-10, resolution=24)  # iç köşeler yumuşak

parcalar = unary_union([box(b[0], b[1], b[3], b[4]).buffer(PARCA_PAY, join_style=2) for b in KART['alt_parcalar']])
parcalar = parcalar.buffer(2.0, join_style=2).buffer(-2.0, join_style=2)
usb_kanal = box(57.0, 117.0, 78.0, 145.0)
cep = unary_union([parcalar.intersection(yuva), usb_kanal]).intersection(govde.buffer(5))
cep = cep.difference(unary_union([daire(p, PUL_CUKUR_R + 0.1) for p in PEDLER.values()]))

ped_yuvalari = {k: box(x - w / 2, y - h / 2, x + w / 2, y + h / 2) for k, (x, y, w, h) in TUSLAR.items()}
pedler_alan = unary_union(list(ped_yuvalari.values()))
gnd_bakir = unary_union([LineString(p).buffer(3.0, cap_style=2) for p in GND_IZ.values()])
gnd_izole = unary_union([LineString(p).buffer(4.75, cap_style=2) for p in GND_IZ.values()]).intersection(pedler_alan)


def ped_cercevesi(k):
    x, y, w, h = TUSLAR[k]
    ped = ped_yuvalari[k]
    dis = ped.buffer(CERCEVE_EN + 0.2, join_style=1, resolution=8)
    if k in OK_YON:                      # yön pedlerinde çerçeve, okun baktığı yönde sivri bir uçla biter
        dx, dy = OK_YON[k]
        kenar = (x + dx * (w / 2 + CERCEVE_EN + 0.2), y + dy * (h / 2 + CERCEVE_EN + 0.2))
        nx, ny = -dy, dx
        uc = Polygon([(kenar[0] + nx * 6 - dx * 0.5, kenar[1] + ny * 6 - dy * 0.5), (kenar[0] + dx * 3.6, kenar[1] + dy * 3.6),
                      (kenar[0] - nx * 6 - dx * 0.5, kenar[1] - ny * 6 - dy * 0.5)])
        dis = dis.union(uc)
    return dis.difference(ped.buffer(0.2, join_style=2))


cerceveler = unary_union([ped_cercevesi(k) for k in TUSLAR])
yuva_cizgisi = yuva.buffer(3.4, resolution=24).difference(yuva.buffer(2.6, resolution=24)).difference(usb_kanal.buffer(1.0))
yazilar = unary_union([metin(t, p) for t, p in YAZILAR.items()])
gomme_aksan = unary_union([yuva_cizgisi, yazilar])
gnd_kilavuz = unary_union([LineString(p).buffer(KILAVUZ_EN / 2, cap_style=1) for p in GND_IZ.values()]) \
    .difference(pedler_alan.buffer(0.01)).difference(cerceveler.buffer(0.3))


def cikis_noktasi(merkez, uygun, tercih):
    """Vidanın çevresinde kablonun yukarı çıkacağı yeri seçer: somun yuvasına ve başka şeylere değmeyen, tercih yönüne en yakın açı."""
    en_iyi = None
    for derece in range(0, 360, 5):
        a = math.radians(derece)
        p = (merkez[0] + 5.1 * math.cos(a), merkez[1] + 5.1 * math.sin(a))
        if not uygun(Point(p)):
            continue
        puan = math.cos(a - math.atan2(tercih[1], tercih[0]))
        if en_iyi is None or puan > en_iyi[0]:
            en_iyi = (puan, p)
    assert en_iyi, f'çıkış yeri bulunamadı: {merkez}'
    return en_iyi[1]


tum_vidalar = list(PEDLER.values()) + list(KONSOL_VIDA.values())
somun_engel = unary_union([altigen(p, SOMUN_AA).buffer(0.9) for p in tum_vidalar])
kart_ici = kart.buffer(-0.8)

CIKIS_P, CIKIS_K = {}, {}
for k in KABLO_SIRA:
    s = PEDLER[k]
    diger_pul = unary_union([daire(q, PUL_CUKUR_R + 0.6) for n, q in PEDLER.items() if n != k] + [cep.buffer(0.6)]
                            + [daire(q, 2 * CIKIS_R + 3.2) for q in list(CIKIS_P.values()) + list(CIKIS_K.values())])
    diger_somun = unary_union([altigen(q, SOMUN_AA).buffer(0.9) for q in tum_vidalar if q != s])
    CIKIS_P[k] = cikis_noktasi(s, lambda pt: pt.buffer(CIKIS_R).within(kart_ici) and not pt.buffer(CIKIS_R).intersects(diger_pul)
                               and not pt.buffer(CIKIS_R + 0.75).intersects(diger_somun) and pt.distance(Point(s)) > 4.9,
                               (-1, 0) if s[0] < ORTA_X else (1, 0))
    kv = KONSOL_VIDA[k]
    if k.startswith('GND'):
        alan = gnd_bakir.buffer(-1.6)                     # GND kablosu GND bakırının altından çıkar
        yasak = pedler_alan.buffer(1.0)
    else:
        alan = ped_yuvalari[k].buffer(-2.2)
        yasak = gnd_izole.buffer(1.2)
    CIKIS_K[k] = cikis_noktasi(kv, lambda pt: pt.buffer(CIKIS_R).within(alan) and not pt.buffer(CIKIS_R).intersects(yasak),
                               (ORTA_X - kv[0], 0.0001))


# ---------------------------------------------------------------- alt yüz kablo yolları (A*)
IZGARA = 0.5
X0, Y0, X1, Y1 = -82.0, -2.0, 218.0, 143.0
NX, NY = int((X1 - X0) / IZGARA) + 1, int((Y1 - Y0) / IZGARA) + 1


def rasterla(geom):
    from shapely import contains_xy
    xs = X0 + np.arange(NX) * IZGARA
    ys = Y0 + np.arange(NY) * IZGARA
    gx, gy = np.meshgrid(xs, ys, indexing='ij')
    return contains_xy(geom, gx, gy)


def a_yildiz(maliyet, bas, son):
    def h(i, j):
        return math.hypot(i - son[0], j - son[1])
    acik = [(h(*bas), 0.0, bas, None)]
    gel, g = {}, {bas: 0.0}
    komsu = [(1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)]
    while acik:
        f, gc, u, ata = heapq.heappop(acik)
        if u in gel:
            continue
        gel[u] = ata
        if u == son:
            break
        for di, dj, d in komsu:
            v = (u[0] + di, u[1] + dj)
            if not (0 <= v[0] < NX and 0 <= v[1] < NY) or v in gel:
                continue
            c = maliyet[v]
            if not np.isfinite(c):
                continue
            ng = gc + d * c + (0.6 if (ata and (u[0] - ata[0], u[1] - ata[1]) != (di, dj)) else 0)   # gereksiz dönüş olmasın
            if ng < g.get(v, 1e18):
                g[v] = ng
                heapq.heappush(acik, (ng + h(*v), ng, v, u))
    yol, u = [], son
    while u is not None:
        yol.append((X0 + u[0] * IZGARA, Y0 + u[1] * IZGARA))
        u = gel.get(u)
    return yol[::-1]


def ij(p):
    return (int(round((p[0] - X0) / IZGARA)), int(round((p[1] - Y0) / IZGARA)))


def kablo_yollari():
    yari = KABLO_EN / 2 + 0.6
    sabit = unary_union([
        somun_engel.buffer(yari - 0.6),
        unary_union([daire(p, 5.2) for p in AYAKLAR]).buffer(yari),
        unary_union([papyon(ORTA_X, y, 0.15) for y in KAMA_Y]).buffer(yari),
        govde.exterior.buffer(3.0 + yari),
        box(ORTA_X - 1.2 - yari, -10, ORTA_X + 1.2 + yari, 200),          # kablolar iki yarı arasında geçmez
    ]).union(Polygon(govde.exterior).buffer(0).symmetric_difference(box(X0, Y0, X1, Y1)))
    temel = np.where(rasterla(sabit), np.inf, 1.0)
    yollar, kesisim = {}, []
    for k in KABLO_SIRA:
        m = temel.copy()
        for n, p in yollar.items():                    # öteki kabloların kanalı: geçilebilir ama pahalı
            m[rasterla(LineString(p).buffer(KABLO_EN + 0.6)) & np.isfinite(m)] += 400.0
        for n in KABLO_SIRA:                          # öteki kabloların çıkış deliklerinden kanal geçmez
            if n == k:
                continue
            for q in (CIKIS_P[n], CIKIS_K[n]):
                m[rasterla(daire(q, CIKIS_R + yari + 0.5))] = np.inf
        for q in (CIKIS_P[k], CIKIS_K[k]):
            m[rasterla(daire(q, CIKIS_R + 0.3))] = 1.0
        ham = a_yildiz(m, ij(CIKIS_K[k]), ij(CIKIS_P[k]))
        yol = list(LineString([CIKIS_K[k]] + ham[1:-1] + [CIKIS_P[k]]).simplify(0.15).coords)
        for n, p in yollar.items():
            x = LineString(yol).intersection(LineString(p))
            for pt in parcalar_(x):
                if isinstance(pt, Point):
                    kesisim.append((round(pt.x, 2), round(pt.y, 2), n, k))
        yollar[k] = yol
    return yollar, kesisim


def papyon(x, y, pay=0.0):
    return Polygon([(x - 9 - pay, y - 7 - pay), (x - 9 - pay, y + 7 + pay), (x, y + 3.5 + pay), (x + 9 + pay, y + 7 + pay),
                    (x + 9 + pay, y - 7 - pay), (x, y - 3.5 - pay)])


ALT_YOL, KESISIM = kablo_yollari()


# ---------------------------------------------------------------- gövde
def yumusak_govde():
    """Üst kenarı yuvarlatılmış, alt kenarı pahlı gövde (katman katman)."""
    m = prizma(govde.buffer(-ALT_PAH * 0.5), 0, ALT_PAH * 0.5) + prizma(govde.buffer(-ALT_PAH * 0.25), ALT_PAH * 0.5, ALT_PAH)
    m += prizma(govde, ALT_PAH, UST - UST_YUVARLAK)
    n = 6
    for i in range(n):
        z0 = UST - UST_YUVARLAK + UST_YUVARLAK * i / n
        z1 = UST - UST_YUVARLAK + UST_YUVARLAK * (i + 1) / n
        h = z1 - (UST - UST_YUVARLAK)
        iceri = UST_YUVARLAK - math.sqrt(max(UST_YUVARLAK ** 2 - h ** 2, 0))
        m += prizma(govde.buffer(-iceri, resolution=24), z0, z1)
    return m


def konsol():
    m = yumusak_govde()
    m -= prizma(yuva, OTURMA, UST + 1)
    m -= prizma(cep, CEP_TABAN, UST + 1)
    m -= prizma(pedler_alan, UST - PED_DERIN, UST + 1)
    m -= prizma(gnd_kilavuz, UST - KILAVUZ_DERIN, UST + 1)
    m -= prizma(gomme_aksan, UST - AKSAN_GOMME, UST + 1)
    m -= prizma(cerceveler, UST - CERCEVE_GOMME, UST + 1)
    for k in KABLO_SIRA:
        # alt yüz kanalı
        kanal = LineString(ALT_YOL[k]).buffer(KABLO_EN / 2, resolution=8)
        m -= prizma(kanal, -1, KABLO_DERIN)
        # yukarı çıkış delikleri
        m -= prizma(daire(CIKIS_P[k], CIKIS_R), -1, UST + 1)
        m -= prizma(daire(CIKIS_K[k], CIKIS_R), -1, UST + 1)
        # Patara tarafı: kartın altında kalan gizli oluk, pul çukuru, vida, somun
        s = PEDLER[k]
        m -= prizma(LineString([CIKIS_P[k], s]).buffer(KABLO_EN / 2), OTURMA - UST_OLUK_DERIN, UST + 1)
        m -= prizma(daire(s, PUL_CUKUR_R), OTURMA - PUL_CUKUR_DERIN, UST + 1)
        m -= prizma(altigen(s, SOMUN_AA), -1, 3.0)
        m -= prizma(daire(s, VIDA_DELIK / 2), -1, UST + 1)
        # ped tarafı: bakır bandın altında kalan gizli oluk, tel halkası oluğu, vida, somun
        kv = KONSOL_VIDA[k]
        m -= prizma(LineString([CIKIS_K[k], kv]).buffer(KABLO_EN / 2), UST - PED_DERIN - UST_OLUK_DERIN, UST + 1)
        m -= prizma(daire(kv, PUL_CUKUR_R).difference(daire(kv, 1.5)), UST - PED_DERIN - PED_HALKA_DERIN, UST + 1)
        m -= prizma(altigen(kv, SOMUN_AA), -1, 4.0)
        m -= prizma(daire(kv, VIDA_DELIK / 2), -1, UST + 1)
    for x, y, alt, ust in KESISIM:          # önce döşenen kablo kesişmede daha derine iner
        m -= prizma(daire((x, y), 1.8), -1, GECIT_DERIN)
    for p in AYAKLAR:
        m -= prizma(daire(p, 5.2), -1, 0.6)
    return m


def aksan():
    """İkinci renk: ped çerçeveleri (kabartma), yuva çizgisi ve yazılar (gömme, yüzeyle aynı hizada)."""
    return prizma(cerceveler, UST - CERCEVE_GOMME, UST + CERCEVE_YUKSEK) + prizma(gomme_aksan, UST - AKSAN_GOMME, UST)


def yarilar(m, kama_oyugu=True):
    sol = m ^ prizma(box(-200, -50, ORTA_X, 200), -5, 20)
    sag = m ^ prizma(box(ORTA_X, -50, 300, 200), -5, 20)
    if kama_oyugu:
        for y in KAMA_Y:
            oyuk = prizma(papyon(ORTA_X, y, 0.15), -1, KAMA_DERIN + 0.2)
            sol -= oyuk
            sag -= oyuk
    return sol, sag


def kama():
    return prizma(papyon(0, 0), 0, KAMA_DERIN)


def topuz():
    """M2.5x8 imbus vidanın başına geçen tırtıllı topuz. Ø8: ped delikleri arası 8.3–9.8 mm."""
    dis = Point(0, 0).buffer(4.0, resolution=48)
    tirtil = unary_union([Point(4.0 * math.cos(a), 4.0 * math.sin(a)).buffer(0.45, resolution=12)
                          for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
    m = prizma(dis.difference(tirtil), 0, 8.4) + prizma(dis.difference(tirtil).buffer(-0.5), 8.4, 9.0)
    m -= prizma(Point(0, 0).buffer(2.3, resolution=32), -1, 2.6)
    m -= prizma(Point(0, 0).buffer(1.4, resolution=24), -1, 10)
    return m


def deneme(m):
    return m ^ prizma(box(8.0, 52.0, 46.0, 98.0), -5, 20)


# ---------------------------------------------------------------- önizleme verisi
def kablo_3b(k):
    """Önizleme için kablonun ekseni: Patara'nın altından çıkar, alt yüzden geçer, pedin altından çıkar."""
    z_alt = KABLO_DERIN - 0.7
    pts = [[*KONSOL_VIDA[k], UST - PED_DERIN - 0.7], [*CIKIS_K[k], UST - PED_DERIN - 0.9], [*CIKIS_K[k], z_alt]]
    pts += [[x, y, z_alt] for x, y in ALT_YOL[k][1:-1]]
    pts += [[*CIKIS_P[k], z_alt], [*CIKIS_P[k], OTURMA - 0.9], [*PEDLER[k], OTURMA - 0.7]]
    return [[round(v, 2) for v in p] for p in pts]


def kablo_boylari():
    return {k: round((LineString(ALT_YOL[k]).length + 2 * UST + 12) / 10 + 3) for k in KABLO_SIRA}


def onizleme_verisi():
    def coz(g):
        return [[[round(x, 2), round(y, 2)] for x, y in p.exterior.coords] for p in parcalar_(g.buffer(0)) if p.area > 0.05]
    return {
        'kart': KART['dis'], 'delikler': KART['delikler'], 'pedler': PEDLER, 'konsol_vida': KONSOL_VIDA,
        'tuslar': TUSLAR, 'ust': UST, 'oturma': OTURMA, 'ped_derin': PED_DERIN,
        'bakir': coz(pedler_alan), 'izole': coz(gnd_izole), 'gnd': coz(gnd_bakir),
        'kablolar': {k: kablo_3b(k) for k in KABLO_SIRA}, 'kablo_cm': kablo_boylari(),
        'kesisim': KESISIM,
    }


if __name__ == '__main__':
    os.makedirs(os.path.join(KLASOR, 'stl'), exist_ok=True)
    for eski in os.listdir(os.path.join(KLASOR, 'stl')):
        os.remove(os.path.join(KLASOR, 'stl', eski))
    tum, ak = konsol(), aksan()
    sol, sag = yarilar(tum)
    asol, asag = yarilar(ak, kama_oyugu=False)
    yaz(tum, 'patara-konsol-tek-parca-govde.stl')
    yaz(ak, 'patara-konsol-tek-parca-aksan.stl')
    yaz(sol, 'patara-konsol-sol-govde.stl')
    yaz(asol, 'patara-konsol-sol-aksan.stl')
    yaz(sag, 'patara-konsol-sag-govde.stl')
    yaz(asag, 'patara-konsol-sag-aksan.stl')
    yaz(kama(), 'patara-konsol-kama-x2.stl')
    yaz(topuz(), 'patara-konsol-topuz-x8.stl')
    yaz(deneme(tum), 'patara-konsol-deneme.stl')
    json.dump(onizleme_verisi(), open(os.path.join(KLASOR, 'veri', 'yerlesim.json'), 'w'))
    print('kesisimler:', KESISIM)
    print('kablo boylari (cm):', kablo_boylari(), 'toplam', sum(kablo_boylari().values()))
