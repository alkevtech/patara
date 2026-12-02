#!/usr/bin/env python3
"""Patara Konsol: 3B baskı parçalarını üretir (STL).

Kart verisi `veri/patara-kart.json` dosyasında; Patara'nın STEP modelinden
(EasyEDA Pro) çıkarıldı: kartın dış hattı, delikleri ve arka yüzdeki
parçaların sınır kutuları. Bütün ölçüler mm, koordinatlar STEP'teki kart
koordinatları (x sağa, y yukarı, kartın ön yüzü yukarı bakar).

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
YOL_EN = 6.6         # 6 mm bakır bant için yol kanalı
YOL_DERIN = 0.3
KILAVUZ_EN = 1.0     # GND bandının izini gösteren ince oluk
KILAVUZ_DERIN = 0.4
SOMUN_AA = 5.3       # M2.5 somun (anahtar ağzı 5.0) + tolerans
SOMUN_UST = 3.0      # somun yuvasının tavanı: somun 1.0–3.0 arasında, cebin altındaki dolu tabanda
VIDA_DELIK = 2.8     # M2.5 vida geçişi
ORTA_X = 68.1        # kartın simetri ekseni: iki yarı burada birleşir

# Vidalanan pedler: tam deliğin merkezi (STEP). Kenar çentikleri aynı pede aittir.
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
# Kullanılmayan pedler (L CLICK, R CLICK): altlarından bant geçmez.
BOS_PEDLER = [(106.3, 86.1), (113.3, 79.3)]

# Konsol tuş pedleri: (orta x, orta y, en, boy)
TUSLAR = {
    'UP':    (-32.0, 102.0, PED, PED),
    'LEFT':  (-60.0, 76.0, PED, PED),
    'RIGHT': (-4.0, 76.0, PED, PED),
    'DOWN':  (-32.0, 48.0, PED, PED),
    'SPACE': (169.0, 102.0, 50.0, 32.0),
    'ENTER': (171.0, 49.0, 30.0, 26.0),
}

# Bakır bant yolları: tuş pedinden kartın pedine (6 mm bant)
YOLLAR = {
    'UP':    [(-19.25, 108.0), (38.4, 108.0), (38.4, 87.4)],
    'LEFT':  [(-60.0, 88.75), (-60.0, 121.0), (29.9, 121.0), (29.9, 86.1)],
    'RIGHT': [(8.75, 85.0), (16.0, 85.0), (22.9, 79.3)],
    'DOWN':  [(-19.25, 48.0), (12.0, 48.0), (12.0, 71.4), (20.5, 71.4)],
    'SPACE': [(144.0, 108.0), (97.2, 108.0), (97.2, 87.4)],
    'ENTER': [(156.0, 49.0), (124.2, 49.0), (124.2, 71.4), (115.7, 71.4)],
}
# GND bandının izi (izole bandın üstüne yapışır; tuş yollarını kesebilir)
GND_IZ = {
    'sol_yatay':  [(-71.0, 76.0), (6.5, 76.0)],
    'sol_dikey':  [(-32.0, 112.5), (-32.0, 30.0), (21.6, 30.0), (21.6, 62.6)],
    'sag_dikey':  [(171.0, 38.0), (171.0, 102.0)],
    'sag_yatay':  [(146.0, 102.0), (192.0, 102.0)],
    'sag_alt':    [(171.0, 38.0), (171.0, 30.0), (114.5, 30.0), (114.5, 62.6)],
}
KESISIM = (29.9, 108.0)   # LEFT yolu UP yolunun üstünden geçer: araya izole bant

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
usb_kanal = box(57.0, 117.0, 78.0, 145.0)          # USB-C kablosu üstten çıkar
parcalar = parcalar.buffer(2.0, join_style=2).buffer(-2.0, join_style=2)   # küçük aralıkları kapat
cep = unary_union([parcalar.intersection(yuva), usb_kanal]).intersection(govde.buffer(5))
# her vida deliğinin çevresinde kartın ped halkasının oturduğu Ø6.6 düz zemin kalır
cep = cep.difference(unary_union([Point(p).buffer(3.3, resolution=32) for p in PEDLER.values()]))

ped_yuvalari = {k: box(x - w / 2, y - h / 2, x + w / 2, y + h / 2) for k, (x, y, w, h) in TUSLAR.items()}
yollar = {k: LineString(p).buffer(YOL_EN / 2, cap_style=2, join_style=1) for k, p in YOLLAR.items()}
kilavuz = unary_union([LineString(p).buffer(KILAVUZ_EN / 2, cap_style=1) for p in GND_IZ.values()])
kilavuz = kilavuz.difference(unary_union(list(ped_yuvalari.values())).buffer(0.01)).difference(yuva)
kesisim_isareti = Point(KESISIM).buffer(5.5).difference(Point(KESISIM).buffer(4.7))

# yollar kart yuvasının içinde kartın oturduğu düzleme iner
yol_dis = unary_union(list(yollar.values())).difference(yuva)
yol_ic = unary_union(list(yollar.values())).intersection(yuva).difference(cep)


def konsol():
    m = prizma(govde, 0, UST)
    m -= prizma(yuva, OTURMA, UST + 1)
    m -= prizma(cep, CEP_TABAN, UST + 1)
    m -= prizma(unary_union(list(ped_yuvalari.values())), UST - PED_DERIN, UST + 1)
    m -= prizma(yol_dis, UST - YOL_DERIN, UST + 1)
    m -= prizma(yol_ic, OTURMA - 0.1, UST + 1)
    m -= prizma(kilavuz.union(kesisim_isareti.difference(yuva)), UST - KILAVUZ_DERIN, UST + 1)
    for x, y in PEDLER.values():
        m -= prizma(altigen(x, y, SOMUN_AA), -1, SOMUN_UST)
        m -= prizma(Point(x, y).buffer(VIDA_DELIK / 2, resolution=24), -1, UST + 1)
    # alt yüz: lastik ayak yerleri (Ø10, 0.6 mm)
    for x, y in [(-60, 34), (-60, 118), (196, 34), (196, 118), (30, 8), (106, 8), (30, 133), (106, 133)]:
        m -= prizma(Point(x, y).buffer(5.2, resolution=24), -1, 0.6)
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
    """M2.5x8 imbus vidanın başına geçen tırtıllı topuz (vida başı Ø4.5 x 2.5)."""
    dis = Point(0, 0).buffer(7.0, resolution=48)
    tirtil = unary_union([Point(7.0 * math.cos(a), 7.0 * math.sin(a)).buffer(0.9, resolution=12)
                          for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)])
    m = prizma(dis.difference(tirtil), 0, 6.0)
    m -= prizma(Point(0, 0).buffer(2.3, resolution=32), -1, 2.6)      # vida başı (alttan girer)
    m -= prizma(Point(0, 0).buffer(1.4, resolution=24), -1, 10)       # vida gövdesi / alyan ağzı
    return m


def deneme(m):
    """Sol kolun köşesi: hizayı ve vidayı 15 dk'lık baskıyla dene."""
    return m ^ prizma(box(8.0, 52.0, 46.0, 98.0), -5, 20)


def bant_katmanlari():
    """Önizleme sayfası için bant katmanları: her biri kart yuvasının dışı ('dis', üst yüzey)
    ve içi ('ic', kartın altında kalan düzlem) olarak ayrılmış çokgenler."""
    def coz(g):
        g = g.buffer(0)
        parts = g.geoms if hasattr(g, 'geoms') else [g]
        return [[[round(x, 2), round(y, 2)] for x, y in p.exterior.coords] for p in parts if not p.is_empty and p.area > 0.05]

    def bol(g):
        return {'dis': coz(g.difference(yuva)), 'ic': coz(g.intersection(yuva))}

    temas = unary_union([Point(p).buffer(4.5) for p in PEDLER.values()])
    pedler = unary_union(list(ped_yuvalari.values()))
    bakir = unary_union([pedler] + [LineString(p).buffer(3.0, cap_style=2, join_style=1) for p in YOLLAR.values()])
    # her yol, vida noktası hariç izole bantla kaplanır
    izole_yol = unary_union([LineString(p).buffer(3.6, cap_style=2, join_style=1) for p in YOLLAR.values()]).difference(pedler).difference(temas)
    izole_gnd = unary_union([LineString(p).buffer(4.75, cap_style=2, join_style=1) for p in GND_IZ.values()]).difference(temas)
    gnd = unary_union([LineString(p).buffer(3.0, cap_style=2, join_style=1) for p in GND_IZ.values()])
    return {
        'kart': KART['dis'], 'delikler': KART['delikler'], 'govde': list(govde.exterior.coords),
        'yuva': list(yuva.exterior.coords), 'pedler': PEDLER, 'tuslar': TUSLAR, 'kesisim': KESISIM,
        'ust': UST, 'oturma': OTURMA, 'orta_x': ORTA_X,
        'bakir': bol(bakir), 'izole': bol(unary_union([izole_yol, izole_gnd])), 'gnd': bol(gnd),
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
