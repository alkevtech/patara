#!/usr/bin/env python3
"""İsim bantlı yuvarlak rozetin baskı kontrolü (önce yuvarlak.py çalıştırılmış olmalı)."""
import os
import re
import zipfile

import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import uret as u
import yuvarlak as y

sorun = []


def tamam(kosul, mesaj):
    print(('  ✓ ' if kosul else '  ✗ ') + mesaj)
    if not kosul:
        sorun.append(mesaj)


def oku(yol):
    xml = zipfile.ZipFile(yol).read('3D/3dmodel.model').decode()
    out = {}
    for isim, g in re.findall(r'<object id="\d+" name="([^"]+)" type="model"><mesh>(.*?)</mesh>', xml, flags=re.S):
        v = np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/>', g), dtype=float)
        out[isim] = trimesh.Trimesh(v, np.array(re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/>', g), dtype=int), process=False)
    return out


def dosya_kontrol(yol):
    p = oku(yol)
    v = np.vstack([t.vertices for t in p.values()])
    ad = os.path.basename(yol)
    tamam(all(t.is_watertight and t.is_winding_consistent and t.volume > 0 for t in p.values()) and abs(v[:, 2].min()) < 1e-6,
          f'{ad}: {len(p)} renk, kapalı, {np.ptp(v[:, 0]):.0f} x {np.ptp(v[:, 1]):.0f} mm')
    if 'a1' in ad:
        tamam(v[:, :2].min() >= 4 and v[:, 0].max() <= 252 and 256 - v[:, 1].max() >= 38, f'   A1 tablasında: x {v[:, 0].min():.0f}–{v[:, 0].max():.0f}, arkada {256 - v[:, 1].max():.0f} mm (temizleme kulesi 35 mm)')


def ince(g, w=0.4):
    return [p for p in u.parcalar_(g.difference(g.buffer(-w / 2).buffer(w / 2 + 0.02))) if p.area > 0.15]


def isim_kontrol(isim):
    renk, ad, aciklama = y.bolgeler(isim)
    h = u.parcalar_(ad)
    ara = min((a.distance(b) for i, a in enumerate(h) for b in h[:i]), default=9)
    ic = Point(0, 0).buffer(y.R - y.KENAR - 1.0).intersection(box(-y.R, y.BANT['y0'] + y.BANT['cizgi'] + 0.5, y.R, y.BANT['y1'] - y.BANT['cizgi'] - 0.5))
    tamam(ad.within(ic) and not ince(ad, 0.42) and ara >= 0.4, f'{isim}: {aciklama}; bandın içinde, çizgiler ≥ 0,42 mm, harf arası en az {ara:.2f} mm')


if __name__ == '__main__':
    o = y.ortak()
    print('1. Dosyalar')
    kl = os.path.join(u.KLASOR, 'stl', 'yuvarlak')
    for f in sorted(os.listdir(kl)):
        dosya_kontrol(os.path.join(kl, f))
    print('\n2. Renkler ve sabit yazılar')
    parcalar, renk, _, _ = y.rozet()
    adlar = list(renk)
    tamam(sum(renk[a].intersection(renk[b]).area for i, a in enumerate(adlar) for b in adlar[:i]) < 0.05, 'renkler üst üste binmiyor')
    beyaz = o['disk'].difference(unary_union(list(renk.values())))
    for a, g in [*renk.items(), ('beyaz', beyaz)]:
        q = ince(g.union(o['yazi']) if a == 'yesil' else g)
        tamam(not q, f"{a}: 0,4 mm'den dar bölge yok" + ('' if not q else ' — ' + ', '.join(f'({p.centroid.x:.1f},{p.centroid.y:.1f}) {p.area:.2f} mm2' for p in q[:6])))
    h = u.parcalar_(o['yazi'])
    ara = min(a.distance(b) for i, a in enumerate(h) for b in h[:i])
    tamam(ara >= 0.4, f'çemberdeki harfler arası en az {ara:.2f} mm')
    cevre = min(o['yazi'].distance(o['halka']), o['yazi'].distance(o['disk'].exterior))
    tamam(cevre >= 0.4, f'çemberdeki yazı kenarlardan en az {cevre:.2f} mm içeride')
    tamam(o['alt'].distance(o['bant']) >= 0.4, f"takım yazısı banttan {o['alt'].distance(o['bant']):.2f} mm uzakta")
    print('\n3. Adlar')
    for isim in ['Ali', 'Muhammed Emir', 'Abdurrahman Yusuf'] + u.isim_oku():
        isim_kontrol(isim)
    ay = affinity.scale(y.bolgeler('Ali')[1], -1, 1, origin=(0, 0))
    kes = Polygon()
    for p in y.rozet('Ali')[0]['siyah'].slice(0.3).to_polygons():
        kes = kes.symmetric_difference(Polygon(p))
    tamam(kes.intersection(ay).area > 0.98 * ay.area, 'modelde aynalı: önden bakınca doğru okunur')
    print('\n4. Arka yüz')
    g = parcalar['beyaz']
    tamam(len(g.decompose()) == 1, 'gövde tek parça')
    if y.PERCIN:
        tamam(y.IGNE_Y > 4, f'perçinli iğne merkezin {y.IGNE_Y:.0f} mm üstünde: öne devrilmez')
    else:
        z = g.bounding_box()[5]
        arka = sum(Polygon(p).area for p in g.slice(u.KALIN - 0.01).to_polygons())
        tamam(abs(z - u.KALIN) < 1e-6 and abs(arka - o['disk'].area) < 0.5, f'dümdüz: {u.KALIN:.0f} mm üstünde çıkıntı, yüzeyde çukur yok (yapışkanlı iğne için Ø{2 * y.R:.0f} mm boş alan)')
    print('\nSorun yok.' if not sorun else f'\n{len(sorun)} sorun:\n' + '\n'.join('  - ' + s for s in sorun))
