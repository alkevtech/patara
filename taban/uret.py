#!/usr/bin/env python3
"""Patara Taban: Patara'nın altına giren, pedlerinden geçen vidalarla MDF plakaya tutturulan ince taban.

Taban kartla aynı hattadır (kenarda kanat yok). Kullanım:
  1. Tabanı MDF'nin üstüne koy, delikleri kalemle işaretle ya da tabanın deliklerinden doğrudan Ø2,5–3 mm matkapla del:
     taban aynı zamanda delme şablonudur.
  2. Patara'yı tabanın üstüne koy. Her pedin deliğinden bir M2 vida geçir: vida pedden, tabandan ve MDF'den geçer.
  3. MDF'nin altında: pul, kablonun soyulmuş ucu (vidaya "J" kıvrılır), pul, somun. Kablolar MDF'nin altında döşenir.
Taban, altı kapalı 1 mm zeminin üstünde sade bir çerçevedir: ortası 3,6 mm derin tek büyük boşluk, kenarda şerit, kolların altı dolu. Çerçeveye denk gelen parçalar
üstten açılan ceplere girer (taban 4 mm, en yüksek parça buzzer 3,0 mm); kart düz oturur, pedlerin çevresinde tabana basar. CN1–CN3 başlıklarının ağzının önü açıktır (Dupont kablo),
USB-C fişinin altı (kartın üst kenarı, x 57–78) tabanda boydan boya açıktır. Başın iki yanındaki
BOOT ve RESET tuşlarının altında zemine kadar cep vardır: tuşlar tabana basmaz, yandan kalem ucuyla basılır. İsteğe bağlı: kartın 4 montaj deliğinden de vida geçer.

Kart verisi: ../konsol/veri/patara-kart.json (STEP'ten: dış hat, delikler, arka yüz parçalarının kutuları).
Kullanım:  python3 uret.py     (stl/ ve gorsel/ klasörlerine yazar)
Gerekenler: pip install manifold3d shapely numpy trimesh matplotlib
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
TABAN = 4.6          # toplam kalınlık: zemin + kartın altındaki boşluk
ZEMIN = 1.0          # alttaki kapalı zemin (ortadaki boşluğun altı kapalı); üstünde 3,6 mm boşluk: buzzer 3,02 + pay
KART_KAL = 1.6
KENAR = 0.3          # taban kartın hattından bu kadar içeride (üstten bakınca kartın kenarından taşmaz)
PAH = 0.4            # alt kenar pahı (ilk katman taşmasın)
PARCA_PAY = 0.6      # kartın arkasındaki parçaların çevresinde açıklık payı
PED_VIDA = dict(ad='M2', delik=2.4, pul=5.0)     # konsoldaki gibi: pedin Ø3 deliğinden geçen M2 vida
MONTAJ_DELIK = 2.8   # kartın 4 montaj deliği (Ø3): isteğe bağlı M2 / M2,5 vida
CERCEVE = 5.0        # kenardaki çerçevenin genişliği
OTURMA_R = 3.1       # her ped deliğinin çevresinde kartın bastığı en küçük dolu halka (pul Ø5 + pay)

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
jumper_bosluk = unary_union([jumper_agzi(*v) for v in JUMPERLAR.values()])
dis = kart.buffer(-KENAR, join_style=1)
# sade çerçeve: kenarda ÇERCEVE mm şerit, kolların altı ve vida deliklerinin çevresi dolu; ortası tek büyük boşluk.
dolu = unary_union([daire(p, OTURMA_R + 2.4) for p in PEDLER.values()] + [daire(p, MONTAJ_DELIK / 2 + 2.0) for p in MONTAJ])
acik = kart.buffer(-CERCEVE, join_style=1).difference(dolu).buffer(-2.0, join_style=1).buffer(2.0, join_style=1)
# USB-C fişi kartın üst kenarından takılır ve kartın altına iner (konsoldaki kanalla aynı: x 57–78): taban burada boydan boya açık.
# Kanal y = 118,5'ten başlar: üstteki iki montaj deliğinin çevresi dolu kalsın.
USB_KANAL = box(57.0, 118.5, 78.0, 140.0)
USB_ACIK = USB_KANAL.union(box(50.0, 121.5, 86.0, 140.0))   # kanalın iki yanında ince parmak kalmasın
plaka = max(parcalar_(dis.difference(acik).difference(USB_ACIK).buffer(-0.8).buffer(0.8)), key=lambda p: p.area)
# zemin: kartın bütün hattı (USB kanalı hariç), çerçevenin altında kapalı plaka
zemin = max(parcalar_(dis.difference(USB_ACIK).buffer(-0.8).buffer(0.8)), key=lambda p: p.area)
# çerçevenin üstüne denk gelen parçalar ve CN başlıklarının ağzı: üstten açılan cep (tabanı delmez, çerçeve kopmaz)
CEP_TABAN = 0.6      # cebin altında kalan en az et
cepler = []
for bb in KART['alt_parcalar']:
    g = box(bb[0], bb[1], bb[3], bb[4]).buffer(PARCA_PAY, join_style=2)
    if g.intersects(plaka):
        cepler.append((g, min(TABAN - CEP_TABAN, -bb[2] + 0.5)))
# BOOT ve RESET: kartın arkasında, başın iki yan kenarında yandan basılan tuşlar (STEP modelinde yok; yerleri kartın
# arka yüz fotoğrafından, çip ve deliklere göre ±1 mm). Gövdeleri tabana oturmasın, yandan kalemle basılabilsin diye
# kenarda zemine kadar inen cep: kenar boyunca TUS_CEP[0], içeri TUS_CEP[1] mm.
TUSLAR = {'BOOT': ((46.0, 97.6), (-1.0, 0.0)), 'RESET': ((90.0, 97.8), (1.0, 0.0))}
TUS_CEP = (8.0, 5.5)


def tus_cebi(p, n):
    p, n = np.array(p), np.array(n)
    t = np.array([-n[1], n[0]])
    L, D = TUS_CEP[0] / 2, TUS_CEP[1]
    return Polygon([tuple(p + n * 3 + t * L), tuple(p - n * D + t * L), tuple(p - n * D - t * L), tuple(p + n * 3 - t * L)])


for p, n in TUSLAR.values():
    cepler.append((tus_cebi(p, n), TABAN - ZEMIN))
for v in JUMPERLAR.values():
    cepler.append((jumper_agzi(*v), min(TABAN - CEP_TABAN, 2.56 + 0.6)))   # Dupont fişi: soketle aynı derinlik


def taban():
    m = prizma(zemin.buffer(-PAH, join_style=1), 0, PAH) + prizma(zemin, PAH, ZEMIN) + prizma(plaka, ZEMIN - 0.01, TABAN)
    for g, derin in cepler:
        m -= prizma(g.intersection(plaka.buffer(1)), TABAN - min(derin, TABAN - ZEMIN), TABAN + 1)
    for p in PEDLER.values():
        m -= prizma(daire(p, PED_VIDA['delik'] / 2), -1, TABAN + 1)
    for p in MONTAJ:
        m -= prizma(daire(p, MONTAJ_DELIK / 2), -1, TABAN + 1)
    return m


Z_KART = TABAN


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
    """Üstten ölçülü şema: kartın hattı, taban, açıklıklar, vida delikleri."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.lines import Line2D
    fig, ax = plt.subplots(figsize=(8, 9))
    ax.set_aspect('equal'); ax.axis('off')
    ax.fill(*kart.exterior.xy, fc='#e6f0dc', ec='#5e9b3f', lw=1.4, ls='--')
    for p in parcalar_(plaka):
        ax.fill(*p.exterior.xy, fc='#f2e6c9', ec='#7a5520', lw=1.4)
        for h in p.interiors:
            ax.fill(*h.xy, fc='#ffffff', ec='#7a5520', lw=0.9)
    for p in MONTAJ:
        ax.add_patch(plt.Circle(p, MONTAJ_DELIK / 2, fc='white', ec='#555', lw=1.2))
    for ad, p in PEDLER.items():
        ax.add_patch(plt.Circle(p, OTURMA_R, fc='none', ec='#c4432b', lw=1, ls=':'))
        ax.add_patch(plt.Circle(p, PED_VIDA['delik'] / 2, fc='#c4432b', ec='none'))
        mx = 33.0 if p[0] < 68 else 103.0                 # kolun merkezi: etiket dışarıya doğru
        u_ = np.array([p[0] - mx, p[1] - 74.0]); u_ /= np.linalg.norm(u_)
        ax.text(p[0] + u_[0] * 8.5, p[1] + u_[1] * 8.5, ad.replace('_S', '').replace('_D', ''), ha='center', va='center', fontsize=7.5, color='#7a2a1a')
    ax.text(68, 135, 'USB-C', ha='center', fontsize=10, color='#555')
    for ad, (p, n) in TUSLAR.items():
        ax.fill(*tus_cebi(p, n).intersection(kart).exterior.xy, fc='#cfe3f5', ec='#1d5fa8', lw=1.2)
        ax.text(p[0] + n[0] * 5, p[1], ad, ha='right' if n[0] < 0 else 'left', va='center', fontsize=9, color='#1d5fa8', fontweight='bold')
    ax.legend(handles=[
        Line2D([], [], marker='s', ls='', ms=12, mfc='#f2e6c9', mec='#7a5520', label=f'taban ({TABAN:.1f} mm)'.replace('.', ',')),
        Line2D([], [], marker='s', ls='', ms=12, mfc='#ffffff', mec='#7a5520', label='boşluk (parçalar buraya girer)'),
        Line2D([], [], marker='o', ls='', ms=8, mfc='#c4432b', mec='none', label=f'ped vidası {PED_VIDA["ad"]} (Ø{PED_VIDA["delik"]})'),
        Line2D([], [], marker='o', ls='', ms=8, mfc='white', mec='#555', label=f'montaj deliği (isteğe bağlı, Ø{MONTAJ_DELIK})'),
    ], loc='lower center', bbox_to_anchor=(0.5, -0.07), ncol=2, frameon=False, fontsize=9.5)
    ax.set_xlim(2, 134); ax.set_ylim(2, 140)
    plt.savefig(yol, dpi=160, bbox_inches='tight', facecolor='white')


if __name__ == '__main__':
    for k in ('stl', 'gorsel'):
        os.makedirs(os.path.join(KLASOR, k), exist_ok=True)
    print(f'kartın arkasındaki en derin parça {en_derin:.2f} mm; taban {TABAN} mm')
    for f in ('patara-taban-vida-deneme.stl', 'patara-taban-vida-deneme.3mf', 'patara-taban-ve-deneme.3mf'):
        if os.path.exists(os.path.join(KLASOR, 'stl', f)):
            os.remove(os.path.join(KLASOR, 'stl', f))
    T = taban()
    yaz(T, 'patara-taban.stl')
    yaz_3mf([('patara-taban', T, ortala(T, 128, 128))], 'patara-taban.3mf')
    yaz(kart_modeli(), 'kart-onizleme.stl', 'gorsel')
    sema(os.path.join(KLASOR, 'gorsel', 'taban-sema.png'))
