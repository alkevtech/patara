#!/usr/bin/env python3
"""Kaplumbağa biçimli rozetin baskı kontrolü (önce kaplumbaga.py çalıştırılmış olmalı)."""
import os
import re
import zipfile

import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import Point, box
from shapely.ops import unary_union

import kaplumbaga as k
import uret as u

sorun = []


def tamam(kosul, mesaj):
    print(('  ✓ ' if kosul else '  ✗ ') + mesaj)
    if not kosul:
        sorun.append(mesaj)


def oku(ad):
    xml = zipfile.ZipFile(os.path.join(u.KLASOR, 'stl', 'kaplumbaga', ad)).read('3D/3dmodel.model').decode()
    out = {}
    for isim, g in re.findall(r'<object id="\d+" name="([^"]+)" type="model"><mesh>(.*?)</mesh>', xml, flags=re.S):
        v = np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/>', g), dtype=float)
        out[isim] = trimesh.Trimesh(v, np.array(re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/>', g), dtype=int), process=False)
    return out


def ince(g, w):
    """w mm'den dar kalan kayda değer alanlar"""
    return [p for p in u.parcalar_(g.difference(g.buffer(-w / 2).buffer(w / 2 + 0.02))) if p.area > 0.15]


K = k.kaplumbaga()
print('1. Dosyalar')
for ad in sorted(os.listdir(os.path.join(u.KLASOR, 'stl', 'kaplumbaga'))):
    p = oku(ad)
    v = np.vstack([t.vertices for t in p.values()])
    tamam(all(t.is_watertight and t.is_winding_consistent and t.volume > 0 for t in p.values()) and abs(v[:, 2].min()) < 1e-6,
          f'{ad}: {len(p)} renk, kapalı, {np.ptp(v[:, 0]):.0f} x {np.ptp(v[:, 1]):.0f} mm')
    if 'a1' in ad:
        tamam(v[:, :2].min() >= 4 and v[:, 0].max() <= 252 and 256 - v[:, 1].max() >= 38, f'   A1 tablasında: x {v[:, 0].min():.0f}–{v[:, 0].max():.0f}, arkada {256 - v[:, 1].max():.0f} mm (temizleme kulesi 35 mm)')

print('\n2. Biçim')
d = K['siluet']
tamam(d.geom_type == 'Polygon' and not d.interiors, 'siluet tek parça')
tamam(d.buffer(-2.2).geom_type == 'Polygon', 'kollar ve ayaklar gövdeye en az 4,4 mm genişlikte bağlı (kolay kırılmaz)')
govde = k.rozet()[0]['yesil']
tamam(len(govde.decompose()) == 1, 'gövde tek parça, iğne pimleri dahil')

ornekler = [None, 'Ali', 'Zeynep', 'Muhammed Emir', 'Abdurrahman Yusuf'] + u.isim_oku()
print('\n3. Renkler ve yazılar')
for isim in ornekler:
    renk, ad, aciklama, alan = k.bolgeler(isim)
    ortak = sum(renk[a].intersection(renk[b]).area for a, b in (('siyah', 'beyaz'), ('siyah', 'bej'), ('beyaz', 'bej')))
    if isim is None:
        tamam(ortak < 0.05, 'renkler üst üste binmiyor')
        for r in ('beyaz', 'bej', 'siyah'):
            q = ince(renk[r] if r != 'bej' else unary_union([renk[r], k.levha_yazisi()[0], K.get('siper', Point())]), 0.4)     # harflerin içi ve arası ayrıca bakılır
            tamam(not q, f"{r}: 0,4 mm'den dar bölge yok" + ('' if not q else ' — ' + ', '.join(f'({p.centroid.x:.1f},{p.centroid.y:.1f}) {p.area:.2f} mm2' for p in q[:5])))
        yesil = d.difference(unary_union(list(renk.values())))
        harfler = u.parcalar_(k.levha_yazisi()[0])
        ara = min(p.distance(q) for hs in (harfler, u.parcalar_(K['siper']) if 'siper' in K else []) for n, p in enumerate(hs) for q in hs[:n])
        tamam(ara >= 0.4, f'küçük yazılarda harfler arası en az {ara:.2f} mm (birbirine yapışmaz)')
        a = alan.bounds
        tamam(alan.difference(unary_union([renk['bej']])).area < 0.01, f'ad alanı boş: {a[2] - a[0]:.0f} x {a[3] - a[1]:.0f} mm (kalemle yazılır ya da etiket yapıştırılır)')
    else:
        q = ince(ad, 0.42)
        tamam(ortak < 0.05 and not q and ad.within(K['levha'].buffer(-0.8)), f'{isim}: {aciklama}, levhanın içinde, en ince çizgi ≥ 0,42 mm')
ay = affinity.scale(k.bolgeler('Ali')[1], -1, 1, origin=(0, 0))
from shapely.geometry import Polygon
kes = Polygon()
for p in k.rozet('Ali')[0]['siyah'].slice(0.3).to_polygons():
    kes = kes.symmetric_difference(Polygon(p))
tamam(kes.intersection(ay).area > 0.98 * ay.area, 'yazı modelde aynalı: önden bakınca doğru okunur')

print('\n4. İğne')
i = u.IGNE
yer = box(-i['boy'] / 2, k.IGNE_Y - i['en'] / 2 - 1.5, i['boy'] / 2, k.IGNE_Y + i['en'] / 2 + 1.5)
tamam(yer.within(d), f"iğne ({i['boy']:.0f} mm) siluetin içinde, önden görünmez")
tamam(k.IGNE_Y > d.centroid.y + 4, f'iğne ağırlık merkezinin {k.IGNE_Y - d.centroid.y:.1f} mm üstünde: rozet dik durur')
print('\nSorun yok.' if not sorun else f'\n{len(sorun)} sorun:\n' + '\n'.join('  - ' + s for s in sorun))
