#!/usr/bin/env python3
"""Patara Taban: Patara'yı bir MDF plakaya sabitlemek için ince 3B baskı taban.

Konsoldan farklı olarak kenarda uzayan kanat ya da tuş yok: taban kartın kendi hattını izler ve kartın
altında kalır (kenardan KENAR mm içeride). Kullanım sırası:
  1. Taban, alttaki dört havşa delikten 3–3,5 mm ahşap (sunta / MDF) vidasıyla MDF plakaya vidalanır.
     Vida başları havşaya gömülür, kartın altındaki boşluğa taşmaz.
  2. Patara dört ayağın üstüne oturur (kartın 4 montaj deliği, STEP'ten) ve dört M2,5 vidayla ayaklara
     vidalanır: ayaklardaki Ø2,2 delik M2,5 vidaya diş açar (ya da isteğe bağlı M2,5 ısıl ek parçası).
  3. Kartın arkasındaki en yüksek parça (buzzer 3,0 mm) ile taban arasında AYAK_H - 3,0 mm boşluk kalır.
Kollardaki pedlerin altı boştur: timsah kıskacın alt çenesi kartın altına rahat girer. CN1–CN3 başlıklarının
ağzının önü de açıktır (Dupont kablo takılır). USB-C fişi kartın üst kenarından dışarı taşar, tabana değmez.

Kart verisi: ../konsol/veri/patara-kart.json (STEP'ten: dış hat, delikler, arka yüz parçalarının kutuları).
Kullanım:  python3 uret.py     (stl/ ve gorsel/ klasörlerine yazar)
Gerekenler: pip install manifold3d shapely numpy trimesh
"""
import json
import math
import os

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

KLASOR = os.path.dirname(os.path.abspath(__file__))
KART = json.load(open(os.path.join(KLASOR, '..', 'konsol', 'veri', 'patara-kart.json')))

# ---------------------------------------------------------------- ölçüler (mm)
TABAN = 2.4          # plaka kalınlığı (havşa için en az 2,2)
AYAK_H = 3.6         # plakanın üstünden kartın arka yüzüne: buzzer (3,0) ile arada 0,6 mm
KART_KAL = 1.6
KENAR = 1.2          # taban kartın hattından bu kadar içeride kalır (üstten bakınca görünmez)
PAH = 0.4            # alt kenar pahı (ilk katman taşmasın)
AYAK_CAP = 5.0       # ayak çapı (alttaki iki delik kartın kenarına 2,9 mm); dipte AYAK_DIP çapına genişler
AYAK_DIP = 8.0
PATARA_VIDA = dict(ad='M2,5', delik=2.2, derin=5.0)   # ayağa diş açan M2,5 vida (Ø2,2 kılavuz delik)
MDF_VIDA = dict(delik=3.8, havsa=7.4)                 # 3–3,5 mm ahşap vidası: Ø3,8 delik, 90° havşa Ø7,4
PED_BOSLUK = 6.0     # kollardaki her ped deliğinin çevresinde tabanın açık kaldığı yarıçap (kıskaç çenesi)
DESTEK_CAP = 6.0     # kolların altında kartı taşıyan vidasız destekler
DESTEK_DIP = 7.0

MONTAJ = [(56.2, 14.3), (80.0, 14.3), (56.4, 115.0), (79.7, 115.0)]     # Patara'nın 4 montaj deliği (Ø3)
PEDLER = {'UP': (39.0, 87.4), 'LEFT': (29.9, 86.1), 'RIGHT': (22.9, 79.3), 'DOWN': (20.5, 71.4), 'GND_S': (21.6, 62.6),
          'SPACE': (97.2, 87.4), 'LCLICK': (106.3, 86.1), 'RCLICK': (113.3, 79.3), 'ENTER': (115.7, 71.4), 'GND_D': (114.8, 62.6)}
# CN1–CN3: ağız yüzünün iki ucu ve dışa bakan yönü (konsol/uret.py ile aynı)
JUMPERLAR = {
    'CN1': ((38.58, 12.27), (32.05, 20.06), (-0.766, -0.643)),
    'CN2': ((73.19, 10.15), (63.02, 10.15), (0.0, -1.0)),
    'CN3': ((103.89, 19.26), (96.69, 12.06), (0.708, -0.707)),
}

kart = Polygon(KART['dis']).buffer(0)
parcalar = unary_union([box(b[0], b[1], b[3], b[4]) for b in KART['alt_parcalar']])
en_derin = -min(b[2] for b in KART['alt_parcalar'])


# ---------------------------------------------------------------- yardımcılar
def parcalar_(g):
    return [] if g.is_empty else list(g.geoms) if hasattr(g, 'geoms') else [g]


def cs(geom):
    loops = []
    for p in parcalar_(geom):
        if not isinstance(p, Polygon) or p.area < 1e-4:
            continue
        ext = np.array(p.exterior.coords[:-1])
        loops.append(ext if p.exterior.is_ccw else ext[::-1])
        for r in p.interiors:
            it = np.array(r.coords[:-1])
            loops.append(it[::-1] if Polygon(it).exterior.is_ccw else it)
    return CrossSection(loops)


def prizma(geom, z0, z1):
    return Manifold() if geom.is_empty or z1 <= z0 else cs(geom).extrude(z1 - z0).translate((0, 0, z0))


def koni(p, r0, r1, z0, z1, n=48):
    """z0'da r0, z1'de r1 yarıçaplı kesik koni."""
    return CrossSection.circle(r0, n).extrude(z1 - z0, scale_top=(r1 / r0,) * 2).translate((p[0], p[1], z0))


def daire(p, r):
    return Point(p).buffer(r, resolution=32)


def jumper_agzi(a, b, n, boy=14.0):
    """Başlığın ağzının önü: ağız genişliği + 2 mm, dışa doğru boy mm (kartın kenarına kadar)."""
    a, b, n = np.array(a), np.array(b), np.array(n)
    t = (b - a) / np.linalg.norm(b - a)
    o, w = (a + b) / 2, np.linalg.norm(b - a) / 2 + 2.0
    return Polygon([tuple(o - n * 0.4 + t * w), tuple(o + n * boy + t * w), tuple(o + n * boy - t * w), tuple(o - n * 0.4 - t * w)])


# ---------------------------------------------------------------- yerleşim
# ped boşluğu: yalnızca kenar ile deliğin biraz içi arası (kartın kenarından PED_SERIT mm içeriye kadar): kolun içi taşınır
PED_SERIT = 6.6
ped_bosluk = unary_union([daire(p, PED_BOSLUK) for p in PEDLER.values()]).intersection(kart.difference(kart.buffer(-PED_SERIT)))
jumper_bosluk = unary_union([jumper_agzi(*v) for v in JUMPERLAR.values()])
# kolların altında kartı taşıyan vidasız destekler (pedlerin iç tarafında, parçalardan uzak); tabana bir köprüyle bağlı
ORTA_X = 68.1                     # kart bu dikey eksene göre simetrik
DESTEKLER = [(27.7, 75.5), (2 * ORTA_X - 27.7, 75.5)]
kopru = unary_union([daire(p, DESTEK_CAP / 2 + 1.2) for p in DESTEKLER])
plaka = kart.buffer(-KENAR, join_style=1).union(kopru.intersection(kart.buffer(-KENAR, join_style=1)))
plaka = plaka.difference(ped_bosluk).difference(jumper_bosluk).union(unary_union([daire(p, DESTEK_DIP / 2 + 0.3) for p in DESTEKLER]))
plaka = plaka.union(unary_union([daire(p, AYAK_DIP / 2 + 0.3) for p in MONTAJ]).intersection(kart.buffer(-0.3)))   # ayakların kökü plakanın içinde
plaka = max(parcalar_(plaka.buffer(-1.0).buffer(1.0)), key=lambda p: p.area)   # ince uçları ve kırıntıları at
Z_KART = TABAN + AYAK_H                                                          # kartın arka yüzü


def serbest_nokta(adaylar, r, uzak=()):
    """r yarıçaplı daire plakanın içinde ve kartın arkasındaki parçalardan uzaktaysa uygun."""
    out = []
    for p in adaylar:
        d = daire(p, r)
        if d.within(plaka.buffer(-0.8)) and not d.intersects(parcalar.buffer(0.8)) and all(Point(p).distance(Point(q)) > r * 2 + 4 for q in list(uzak) + out):
            out.append(p)
    return out


# MDF vidaları: plakanın dört köşesine yakın, havşa ile ayaklar ve kenar arasında et kalsın
def mdf_yerleri():
    hedef = [(44.0, 30.0), (92.0, 30.0), (44.0, 104.0), (92.0, 104.0)]
    out = []
    for h in hedef:
        adaylar = sorted([(x, y) for x in np.arange(20, 118, 0.5) for y in np.arange(12, 128, 0.5)], key=lambda p: Point(p).distance(Point(h)))
        for p in adaylar:
            d = daire(p, MDF_VIDA['havsa'] / 2 + 1.2)
            if d.within(plaka) and all(Point(p).distance(Point(q)) > AYAK_DIP / 2 + MDF_VIDA['havsa'] / 2 + 1.5 for q in MONTAJ + DESTEKLER + out):
                out.append(p)
                break
    return out


MDF = mdf_yerleri()


def taban():
    m = prizma(plaka.buffer(-PAH, join_style=1), 0, PAH) + prizma(plaka, PAH, TABAN)
    ayak_siniri = prizma(plaka, 0, Z_KART)          # ayak kökleri plakanın kenarından taşmasın (havada kalmasın)
    for p in MONTAJ:
        m += (koni(p, AYAK_DIP / 2, AYAK_CAP / 2, TABAN - 0.01, TABAN + 1.2) ^ ayak_siniri) + prizma(daire(p, AYAK_CAP / 2), TABAN + 1.0, Z_KART)
        m -= prizma(daire(p, PATARA_VIDA['delik'] / 2), Z_KART - PATARA_VIDA['derin'], Z_KART + 1)
        m -= koni(p, PATARA_VIDA['delik'] / 2 - 0.01, PATARA_VIDA['delik'] / 2 + 0.4, Z_KART - 0.4, Z_KART + 0.001)   # ağız pahı (yukarı açılır)
    for p in DESTEKLER:
        m += koni(p, DESTEK_DIP / 2, DESTEK_CAP / 2, TABAN - 0.01, TABAN + 1.0) + prizma(daire(p, DESTEK_CAP / 2), TABAN + 0.8, Z_KART)
    hr, dr = MDF_VIDA['havsa'] / 2, MDF_VIDA['delik'] / 2
    for p in MDF:
        m -= prizma(daire(p, dr), -1, TABAN + 1)
        m -= koni(p, dr, hr + 0.01, TABAN - (hr - dr), TABAN + 0.01)      # 90° havşa: yükseklik = yarıçap farkı
    return m


def kart_modeli():
    """Önizleme için kart: 1,6 mm levha, delikleri açık (baskı için değil)."""
    g = kart
    for x, y, r in KART['delikler']:
        if r >= 1.0:
            g = g.difference(daire((x, y), r))
    m = prizma(g, Z_KART, Z_KART + KART_KAL)
    for b in KART['alt_parcalar']:
        m += prizma(box(b[0], b[1], b[3], b[4]), Z_KART + b[2], Z_KART + 0.001)
    return m


def deneme():
    """Vida deneme parçası: bir ayak (M2,5 diş açma) ve bir havşa delik, 24 × 14 mm."""
    g = box(0, 0, 24, 14).buffer(2, join_style=1).buffer(-2, join_style=1)
    m = prizma(g, 0, TABAN)
    p = (6.0, 7.0)
    m += koni(p, AYAK_DIP / 2, AYAK_CAP / 2, TABAN - 0.01, TABAN + 1.2) + prizma(daire(p, AYAK_CAP / 2), TABAN + 1.0, Z_KART)
    m -= prizma(daire(p, PATARA_VIDA['delik'] / 2), Z_KART - PATARA_VIDA['derin'], Z_KART + 1)
    q, hr, dr = (17.0, 7.0), MDF_VIDA['havsa'] / 2, MDF_VIDA['delik'] / 2
    m -= prizma(daire(q, dr), -1, TABAN + 1)
    m -= koni(q, dr, hr + 0.01, TABAN - (hr - dr), TABAN + 0.01)
    return m


def yaz(m, ad, klasor='stl'):
    mesh = m.to_mesh()
    t = trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts, process=False)
    t.export(os.path.join(KLASOR, klasor, ad))
    b = t.bounds
    print(f'{ad}: {b[1][0]-b[0][0]:.1f} x {b[1][1]-b[0][1]:.1f} x {b[1][2]-b[0][2]:.1f} mm, {t.volume/1000:.1f} cm3, kapalı={t.is_watertight}')
    return t


def yaz_3mf(nesneler, ad):
    """3MF: her nesne ayrı (Bambu Studio'da ayrı parça), A1 tablasının (256 × 256) ortasına yerleşik.
    nesneler: [(ad, Manifold, (x, y) kaydırma)]"""
    import zipfile
    ob, it = [], []
    for i, (nad, m, (dx, dy)) in enumerate(nesneler, start=1):
        mesh = m.to_mesh()
        v, f = mesh.vert_properties[:, :3], mesh.tri_verts
        vs = ''.join(f'<vertex x="{x:.4f}" y="{y:.4f}" z="{z:.4f}"/>' for x, y, z in v)
        ts = ''.join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in f)
        ob.append(f'<object id="{i}" name="{nad}" type="model"><mesh><vertices>{vs}</vertices><triangles>{ts}</triangles></mesh></object>')
        it.append(f'<item objectid="{i}" transform="1 0 0 0 1 0 0 0 1 {dx:.3f} {dy:.3f} 0"/>')
    model = ('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="tr" '
             'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
             f'<resources>{"".join(ob)}</resources><build>{"".join(it)}</build></model>')
    tur = ('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
           '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
           '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    with zipfile.ZipFile(os.path.join(KLASOR, 'stl', ad), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', tur); z.writestr('_rels/.rels', rels); z.writestr('3D/3dmodel.model', model)
    print(f'{ad}: {len(nesneler)} nesne')


def ortala(m, x, y):
    """Nesnenin taban kutusunun ortasını (x, y)'ye getiren kaydırma."""
    b = m.bounding_box()
    return (x - (b[0] + b[3]) / 2, y - (b[1] + b[4]) / 2)


def sema(yol):
    """Üstten ölçülü şema: kartın hattı, taban, ayaklar, destekler, MDF vidaları, ped boşlukları."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(8, 9))
    ax.set_aspect('equal'); ax.axis('off')
    ax.fill(*kart.exterior.xy, fc='#e6f0dc', ec='#5e9b3f', lw=1.4, ls='--', label='Patara (kartın hattı)')
    for p in parcalar_(plaka):
        ax.fill(*p.exterior.xy, fc='#f2e6c9', ec='#7a5520', lw=1.6, label='taban')
        for h in p.interiors:
            ax.fill(*h.xy, fc='#e6f0dc', ec='#7a5520', lw=1)
    for b in KART['alt_parcalar']:
        if b[2] < -1.5:
            ax.add_patch(plt.Rectangle((b[0], b[1]), b[3] - b[0], b[4] - b[1], fc='none', ec='#999', lw=0.8, ls=':'))
    for i, p in enumerate(MONTAJ):
        ax.add_patch(plt.Circle(p, AYAK_CAP / 2, fc='#c9a25a', ec='#4a3420', lw=1.2))
        ax.add_patch(plt.Circle(p, PATARA_VIDA['delik'] / 2, fc='white', ec='#4a3420', lw=0.8))
    for p in DESTEKLER:
        ax.add_patch(plt.Circle(p, DESTEK_CAP / 2, fc='#d8c08a', ec='#4a3420', lw=1.2))
    for p in MDF:
        ax.add_patch(plt.Circle(p, MDF_VIDA['havsa'] / 2, fc='#ffffff', ec='#1d5fa8', lw=1.6))
        ax.add_patch(plt.Circle(p, MDF_VIDA['delik'] / 2, fc='#1d5fa8', ec='none'))
    for ad, p in PEDLER.items():
        ax.add_patch(plt.Circle(p, 1.5, fc='#efc04a', ec='#4a3420', lw=0.8))
    ax.text(68, 136, 'USB-C', ha='center', fontsize=10, color='#555')
    from matplotlib.lines import Line2D
    ax.legend(handles=[
        Line2D([], [], marker='s', ls='', ms=12, mfc='#f2e6c9', mec='#7a5520', label=f'taban ({TABAN} mm)'),
        Line2D([], [], marker='o', ls='', ms=10, mfc='#c9a25a', mec='#4a3420', label=f'ayak: Patara {PATARA_VIDA["ad"]} vidayla'),
        Line2D([], [], marker='o', ls='', ms=10, mfc='#d8c08a', mec='#4a3420', label='destek (vidasız)'),
        Line2D([], [], marker='o', ls='', ms=10, mfc='white', mec='#1d5fa8', label='MDF vidası (havşa, 3–3,5 mm)'),
        Line2D([], [], marker='o', ls='', ms=7, mfc='#efc04a', mec='#4a3420', label='ped (altı boş: kıskaç girer)'),
    ], loc='lower center', bbox_to_anchor=(0.5, -0.06), ncol=2, frameon=False, fontsize=9.5)
    ax.set_xlim(8, 128); ax.set_ylim(2, 140)
    plt.savefig(yol, dpi=160, bbox_inches='tight', facecolor='white')


if __name__ == '__main__':
    for k in ('stl', 'gorsel'):
        os.makedirs(os.path.join(KLASOR, k), exist_ok=True)
    print(f'kartın arkasındaki en derin parça {en_derin:.2f} mm; boşluk {AYAK_H - en_derin:.2f} mm')
    print('destekler', [tuple(map(float, p)) for p in DESTEKLER], 'MDF vidaları', [tuple(map(float, p)) for p in MDF])
    T, D = taban(), deneme()
    yaz(T, 'patara-taban.stl')
    yaz(D, 'patara-taban-vida-deneme.stl')
    yaz_3mf([('patara-taban', T, ortala(T, 128, 128))], 'patara-taban.3mf')
    yaz_3mf([('vida-deneme', D, ortala(D, 128, 128))], 'patara-taban-vida-deneme.3mf')
    yaz_3mf([('patara-taban', T, ortala(T, 113, 128)), ('vida-deneme', D, ortala(D, 200, 128))], 'patara-taban-ve-deneme.3mf')
    yaz(kart_modeli(), 'kart-onizleme.stl', 'gorsel')
    sema(os.path.join(KLASOR, 'gorsel', 'taban-sema.png'))
