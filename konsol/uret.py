#!/usr/bin/env python3
"""Patara Konsol: 3B baskı parçalarını üretir (STL).

Kart verisi `veri/patara-kart.json` dosyasında; Patara'nın STEP modelinden
(EasyEDA Pro) çıkarıldı: kartın dış hattı, delikleri ve arka yüzdeki
parçaların sınır kutuları. Bütün ölçüler mm, koordinatlar STEP'teki kart
koordinatları (x sağa, y yukarı, kartın ön yüzü yukarı bakar).

Bağlantı: her tuş pedi Patara'nın pedine ince tek damarlı kabloyla bağlanır.
Kablo üst yüzeydeki kanallardan geçer; iki ucu da vida + pul ile sıkıştırılır:
  * Patara tarafı: soyulmuş uç vidanın çevresine "J" kıvrılır, çukura yatar,
    üstüne pul gelir; kart takılıp topuz sıkılınca ped halkası pulu tele bastırır.
  * Ped tarafı: kalıcı bir vida tel halkasını, bakır bandı ve pulu birlikte sıkar.

Kullanım:  python3 uret.py            (stl/ klasörüne yazar)
Gerekenler: pip install manifold3d shapely numpy trimesh
"""
import json
import math
import os

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

KLASOR = os.path.dirname(os.path.abspath(__file__))
KART = json.load(open(os.path.join(KLASOR, 'veri', 'patara-kart.json')))

# ---------------------------------------------------------------- ayarlar
UST = 9.1            # konsolun üst yüzeyi (kartın ön yüzüyle aynı hizada)
KART_KAL = 1.6       # kart kalınlığı
OTURMA = UST - KART_KAL   # kartın arka yüzünün oturduğu düzlem (7.5)
CEP_TABAN = 3.0      # arka yüz parçaları için cebin tabanı (parçalar en çok 3.2 mm)
BOSLUK = 0.4         # kart yuvasının kenar boşluğu
PARCA_PAY = 1.2      # arka yüz parçalarının çevresine bırakılan pay
PED = 25.5           # 25 mm bakır bant için ped yuvası
PED_DERIN = 0.3
KILAVUZ_EN = 1.0     # GND bandının izini gösteren ince oluk
KILAVUZ_DERIN = 0.4
SOMUN_AA = 5.3       # M2.5 somun (anahtar ağzı 5.0) + tolerans
VIDA_DELIK = 2.8     # M2.5 vida geçişi
ORTA_X = 68.1        # kartın simetri ekseni: iki yarı burada birleşir

KABLO_EN = 1.5       # kanal genişliği: 24 AWG tek damarlı kablo (dış çap ~1.2–1.4) sıkıca oturur
KABLO_DERIN = 1.8    # kanal derinliği (kablo yüzeyden taşmaz)
GECIT_DERIN = 3.6    # iki kablonun kesiştiği yerde alttaki kablo için çukur
PUL_CUKUR_R = 3.4    # M2.5 pul (DIN 125: Ø6 x 0.5) + tel halkası için çukur
PUL_CUKUR_DERIN = 0.9    # pul 0.5 + tel 0.5 = 1.0: pul 0.1 mm taşar, sıkınca bastırır
PED_HALKA_DERIN = 0.6    # ped vidasının çevresinde tel halkasının yattığı oluk

# Patara'nın vidalanan pedleri: tam deliğin merkezi (STEP). Kenar çentikleri aynı pede aittir.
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

# Konsol tuş pedleri: (orta x, orta y, en, boy)
TUSLAR = {
    'UP':    (-32.0, 102.0, PED, PED),
    'LEFT':  (-60.0, 76.0, PED, PED),
    'RIGHT': (-4.0, 76.0, PED, PED),
    'DOWN':  (-32.0, 48.0, PED, PED),
    'SPACE': (169.0, 102.0, 50.0, 32.0),
    'ENTER': (171.0, 49.0, 30.0, 26.0),
}

# Konsol tarafındaki kalıcı vidalar: tel halkası + bakır bant + pul. GND vidaları GND şeridinin ucunda.
KONSOL_VIDA = {
    'UP':    (-23.5, 108.0),
    'LEFT':  (-60.0, 84.5),
    'RIGHT': (4.5, 85.0),
    'DOWN':  (-23.5, 48.0),
    'SPACE': (148.5, 111.0),
    'ENTER': (160.5, 49.0),
    'GND_S': (-32.0, 29.0),
    'GND_D': (171.0, 29.0),
}

# Kablo yolları: konsol vidasından Patara'nın pedine
KABLOLAR = {
    'UP':    [(-23.5, 108.0), (39.0, 108.0), (39.0, 87.4)],
    'LEFT':  [(-60.0, 84.5), (-60.0, 121.0), (29.9, 121.0), (29.9, 86.1)],
    'RIGHT': [(4.5, 85.0), (16.0, 85.0), (22.9, 79.3)],
    'DOWN':  [(-23.5, 48.0), (12.0, 48.0), (12.0, 71.4), (20.5, 71.4)],
    'GND_S': [(-32.0, 29.0), (21.6, 29.0), (21.6, 62.6)],
    'SPACE': [(148.5, 111.0), (97.2, 111.0), (97.2, 87.4)],
    'ENTER': [(160.5, 49.0), (124.2, 49.0), (124.2, 71.4), (115.7, 71.4)],
    'GND_D': [(171.0, 29.0), (114.8, 29.0), (114.8, 62.6)],
}
# UP kablosu LEFT kablosunun altından geçer: önce UP döşenir
GECITLER = [(29.9, 108.0)]

# GND şeridi (izole bandın üstünde 6 mm bakır bant); uçları konsol GND vidalarında biter
GND_IZ = {
    'sol_yatay':  [(-71.0, 76.0), (6.5, 76.0)],
    'sol_dikey':  [(-32.0, 112.5), (-32.0, 25.5)],
    'sag_dikey':  [(171.0, 25.5), (171.0, 102.0)],
    'sag_yatay':  [(146.0, 102.0), (192.0, 102.0)],
}


# ---------------------------------------------------------------- yardımcılar
def yuvarlak_dikd(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, resolution=24)


def cs(geom):
    """shapely (Multi)Polygon -> manifold CrossSection"""
    if geom.is_empty:
        return CrossSection()
    parts = geom.geoms if isinstance(geom, MultiPolygon) else [geom]
    loops = []
    for p in parts:
        ext = np.array(p.exterior.coords[:-1])
        if Polygon(ext).exterior.is_ccw is False:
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


def altigen(x, y, aa):
    r = aa / math.sqrt(3)
    return Polygon([(x + r * math.cos(math.radians(90 + 60 * i)), y + r * math.sin(math.radians(90 + 60 * i))) for i in range(6)])


def daire(p, r):
    return Point(p).buffer(r, resolution=32)


def yaz(m, ad):
    mesh = m.to_mesh()
    t = trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts, process=False)
    yol = os.path.join(KLASOR, 'stl', ad)
    t.export(yol)
    print(f'{ad}: {t.bounds[1][0]-t.bounds[0][0]:.1f} x {t.bounds[1][1]-t.bounds[0][1]:.1f} x {t.bounds[1][2]-t.bounds[0][2]:.1f} mm, '
          f'{t.volume/1000:.1f} cm3, su gecirmez={t.is_watertight}')
    return t


# ---------------------------------------------------------------- geometri
kart = Polygon(KART['dis'])
yuva = kart.buffer(BOSLUK, resolution=16)

govde = unary_union([
    yuvarlak_dikd(4.0, 0.0, 132.2, 141.0, 10),
    yuvarlak_dikd(-80.0, 18.0, 22.0, 136.0, 24),
    yuvarlak_dikd(114.2, 18.0, 216.2, 136.0, 24),
])

# arka yüz parçaları için cep (yalnızca parça olan yerler; kollar düz zemine oturur)
parcalar = unary_union([box(b[0], b[1], b[3], b[4]).buffer(PARCA_PAY, join_style=2) for b in KART['alt_parcalar']])
parcalar = parcalar.buffer(2.0, join_style=2).buffer(-2.0, join_style=2)   # küçük aralıkları kapat
usb_kanal = box(57.0, 117.0, 78.0, 145.0)          # USB-C kablosu üstten çıkar
cep = unary_union([parcalar.intersection(yuva), usb_kanal]).intersection(govde.buffer(5))
# her vida deliğinin çevresinde pul çukuru ve kartın ped halkasının oturduğu düz zemin kalır
cep = cep.difference(unary_union([daire(p, PUL_CUKUR_R + 0.1) for p in PEDLER.values()]))

ped_yuvalari = {k: box(x - w / 2, y - h / 2, x + w / 2, y + h / 2) for k, (x, y, w, h) in TUSLAR.items()}
pedler_alan = unary_union(list(ped_yuvalari.values()))
kanallar = unary_union([LineString(p).buffer(KABLO_EN / 2, cap_style=1, join_style=1) for p in KABLOLAR.values()])
kanal_dis = kanallar.difference(yuva)
kanal_ic = kanallar.intersection(yuva)
gnd_kilavuz = unary_union([LineString(p).buffer(KILAVUZ_EN / 2, cap_style=1) for p in GND_IZ.values()]).difference(pedler_alan.buffer(0.01))
konsol_halka = unary_union([daire(p, PUL_CUKUR_R) for p in KONSOL_VIDA.values()])


def konsol():
    m = prizma(govde, 0, UST)
    m -= prizma(yuva, OTURMA, UST + 1)
    m -= prizma(cep, CEP_TABAN, UST + 1)
    m -= prizma(pedler_alan, UST - PED_DERIN, UST + 1)
    m -= prizma(gnd_kilavuz, UST - KILAVUZ_DERIN, UST + 1)
    # kablo kanalları: yüzeyde ve kart yuvasının içinde aynı derinlik
    m -= prizma(kanal_dis, UST - KABLO_DERIN, UST + 1)
    m -= prizma(kanal_ic, OTURMA - KABLO_DERIN, UST + 1)
    for p in GECITLER:
        m -= prizma(daire(p, 2.2), UST - GECIT_DERIN, UST + 1)
    # Patara tarafı: pul + tel halkası çukuru, vida, alttan somun
    for p in PEDLER.values():
        m -= prizma(daire(p, PUL_CUKUR_R), OTURMA - PUL_CUKUR_DERIN, UST + 1)
        m -= prizma(altigen(*p, SOMUN_AA), -1, 3.0)
        m -= prizma(daire(p, VIDA_DELIK / 2), -1, UST + 1)
    # konsol tarafı: ped yüzeyinde tel halkası oluğu, vida, alttan somun
    for p in KONSOL_VIDA.values():
        m -= prizma(daire(p, PUL_CUKUR_R).difference(daire(p, 1.5)), UST - PED_DERIN - PED_HALKA_DERIN, UST + 1)
        m -= prizma(altigen(*p, SOMUN_AA), -1, 4.0)
        m -= prizma(daire(p, VIDA_DELIK / 2), -1, UST + 1)
    # alt yüz: lastik ayak yerleri (Ø10, 0.6 mm)
    for x, y in [(-60, 34), (-60, 118), (196, 34), (196, 118), (30, 8), (106, 8), (30, 133), (106, 133)]:
        m -= prizma(daire((x, y), 5.2), -1, 0.6)
    return m


# iki yarıyı birleştiren papyon kamalar (alttan, 2.5 mm derin)
def papyon(x, y, pay=0.0):
    return Polygon([(x - 9 - pay, y - 7 - pay), (x - 9 - pay, y + 7 + pay), (x, y + 3.5 + pay), (x + 9 + pay, y + 7 + pay),
                    (x + 9 + pay, y - 7 - pay), (x, y - 3.5 - pay)])


KAMA_Y = [38.0, 98.0]
KAMA_DERIN = 2.5


def yarilar(m):
    sol = m ^ prizma(box(-200, -50, ORTA_X, 200), -5, 20)
    sag = m ^ prizma(box(ORTA_X, -50, 300, 200), -5, 20)
    for y in KAMA_Y:
        oyuk = prizma(papyon(ORTA_X, y, 0.15), -1, KAMA_DERIN + 0.2)
        sol -= oyuk
        sag -= oyuk
    return sol, sag


def kama():
    return prizma(papyon(0, 0), 0, KAMA_DERIN)


def topuz():
    """M2.5x8 imbus vidanın başına geçen tırtıllı topuz (vida başı Ø4.5 x 2.5).
    Ø8: Patara'nın ped delikleri arası 8.3–9.8 mm, komşu topuzlar birbirine değmez."""
    dis = Point(0, 0).buffer(4.0, resolution=48)
    tirtil = unary_union([Point(4.0 * math.cos(a), 4.0 * math.sin(a)).buffer(0.45, resolution=12)
                          for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
    m = prizma(dis.difference(tirtil), 0, 9.0)
    m -= prizma(Point(0, 0).buffer(2.3, resolution=32), -1, 2.6)      # vida başı (alttan girer)
    m -= prizma(Point(0, 0).buffer(1.4, resolution=24), -1, 10)       # vida gövdesi / alyan ağzı
    return m


def deneme(m):
    """Sol kolun köşesi: hizayı, vidayı ve pul çukurunu 15 dk'lık baskıyla dene."""
    return m ^ prizma(box(8.0, 52.0, 46.0, 98.0), -5, 20)


def kablo_3b(noktalar):
    """Önizleme için kablo ekseni: kanal tabanının 0.7 mm üstünden geçer."""
    out = []
    pts = [np.array(p, float) for p in noktalar]
    for a, b in zip(pts[:-1], pts[1:]):
        n = max(2, int(np.linalg.norm(b - a) / 1.0))
        for i in range(n):
            q = a + (b - a) * i / n
            ic = yuva.contains(Point(q))
            z = (OTURMA if ic else UST) - KABLO_DERIN + 0.7
            if any(np.hypot(*(q - g)) < 2.2 for g in GECITLER) and noktalar is KABLOLAR['UP']:
                z = UST - GECIT_DERIN + 0.7
            out.append([round(q[0], 2), round(q[1], 2), round(z, 2)])
    out.append([round(pts[-1][0], 2), round(pts[-1][1], 2), round(OTURMA - PUL_CUKUR_DERIN + 0.25, 2)])
    return out


def kablo_boylari():
    return {k: round(LineString(p).length / 10 + 6) for k, p in KABLOLAR.items()}   # cm, iki uca 3'er cm pay


def bant_katmanlari():
    """Önizleme sayfası için: bakır pedler, GND şeridinin altındaki izole bant, GND şeridi, kablolar."""
    def coz(g):
        g = g.buffer(0)
        parts = g.geoms if hasattr(g, 'geoms') else [g]
        return [[[round(x, 2), round(y, 2)] for x, y in p.exterior.coords] for p in parts if not p.is_empty and p.area > 0.05]

    gnd = unary_union([LineString(p).buffer(3.0, cap_style=2) for p in GND_IZ.values()])
    izole = unary_union([LineString(p).buffer(4.75, cap_style=2) for p in GND_IZ.values()]).intersection(pedler_alan)
    return {
        'kart': KART['dis'], 'delikler': KART['delikler'], 'pedler': PEDLER, 'konsol_vida': KONSOL_VIDA,
        'tuslar': TUSLAR, 'ust': UST, 'oturma': OTURMA,
        'bakir': coz(pedler_alan), 'izole': coz(izole), 'gnd': coz(gnd),
        'kablolar': {k: kablo_3b(p) for k, p in KABLOLAR.items()}, 'kablo_cm': kablo_boylari(),
    }


if __name__ == '__main__':
    os.makedirs(os.path.join(KLASOR, 'stl'), exist_ok=True)
    tum = konsol()
    sol, sag = yarilar(tum)
    yaz(tum, 'patara-konsol-tek-parca.stl')
    yaz(sol, 'patara-konsol-sol.stl')
    yaz(sag, 'patara-konsol-sag.stl')
    yaz(kama(), 'patara-konsol-kama-x2.stl')
    yaz(topuz(), 'patara-konsol-topuz-x8.stl')
    yaz(deneme(tum), 'patara-konsol-deneme.stl')
    json.dump(bant_katmanlari(), open(os.path.join(KLASOR, 'veri', 'yerlesim.json'), 'w'))
    print('kablo boylari (cm):', kablo_boylari(), 'toplam', sum(kablo_boylari().values()))
