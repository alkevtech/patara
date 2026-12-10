#!/usr/bin/env python3
"""Rozet baskı öncesi kontrol (önce uret.py çalıştırılmış olmalı)."""
import os
import re
import zipfile

import numpy as np
import trimesh
from shapely.geometry import Point, box

import uret as u

KLASOR = os.path.dirname(os.path.abspath(__file__))
NOZUL = 0.4
sorun = []


def tamam(kosul, mesaj):
    print(('  ✓ ' if kosul else '  ✗ ') + mesaj)
    if not kosul:
        sorun.append(mesaj)


def oku_3mf(ad):
    xml = zipfile.ZipFile(os.path.join(KLASOR, 'stl', ad)).read('3D/3dmodel.model').decode()
    out = {}
    for isim, g in re.findall(r'<object id="\d+" name="([^"]+)" type="model"><mesh>(.*?)</mesh>', xml, flags=re.S):
        v = np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/>', g), dtype=float)
        f = np.array(re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/>', g), dtype=int)
        out[isim] = trimesh.Trimesh(v, f, process=False)
    return out


print('1. Dosyalar')
tek = oku_3mf('patara-elcisi-rozet.3mf')
for ad, t in tek.items():
    tamam(t.is_watertight and t.is_winding_consistent and t.volume > 0, f'{ad}: kapalı, hacim {t.volume / 1000:.2f} cm3')
b = np.vstack([t.vertices for t in tek.values()])
tamam(abs(b[:, 2].min()) < 1e-6, f'tabanı z=0, yükseklik {b[:, 2].max():.1f} mm, çap {np.ptp(b[:, 0]):.1f} mm')
parcalar, bas, yazi, igne = u.rozet()
ortak = sum((parcalar[a] ^ parcalar[b_]).volume() for i, a in enumerate(parcalar) for b_ in list(parcalar)[i + 1:])
tamam(ortak < 0.05, f'renk parçaları üst üste binmiyor (ortak hacim {ortak:.3f} mm3)')

print('\n2. Basılabilirlik (0,4 mm meme)')
on = {'yesil': bas['yesil'], 'bej': bas['bej'], 'siyah': bas['siyah'].union(yazi), 'beyaz (göz)': bas['beyaz']}
for ad, g in on.items():
    # 0,4 mm'den dar kısım: 0,2 mm içe kaydırınca kaybolan alan
    kayip = g.difference(g.buffer(-NOZUL / 2).buffer(NOZUL / 2 + 0.01))
    buyuk = [p for p in (kayip.geoms if hasattr(kayip, 'geoms') else [kayip]) if p.area > 0.15]
    tamam(not buyuk, f'{ad}: {NOZUL} mm\'den dar kayda değer bölge yok'
          + ('' if not buyuk else ' — ' + ', '.join(f'({p.centroid.x:.1f},{p.centroid.y:.1f}) {p.area:.2f} mm2' for p in buyuk[:6])))
    kucuk = [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.area < 0.3]
    tamam(not kucuk, f'{ad}: 0,3 mm2\'den küçük ada yok ({len(kucuk)})')
tamam(u.KABARTMA >= 3 * 0.2, f'kabartma {u.KABARTMA} mm = {u.KABARTMA / 0.2:.0f} katman (0,2 mm katmanla)')
R = u.CAP / 2
icerik = bas['yesil'].union(bas['bej']).union(bas['siyah']).union(bas['beyaz']).union(yazi)
tamam(icerik.within(Point(0, 0).buffer(R - u.CERCEVE - 0.6)), 'baş ve yazılar çerçevenin içinde, araya en az 0,6 mm boşluk')
tamam(yazi.distance(bas['yesil'].union(bas['bej'])) > 0.8, f'yazı ile baş arasında {yazi.distance(bas["yesil"].union(bas["bej"])):.1f} mm boşluk')

print('\n3. Arka yüz')
kalan = u.ZEMIN - u.IGNE['derin']
tamam(kalan >= 1.2, f'iğne yuvasının üstünde {kalan:.1f} mm malzeme kalır')
tamam(igne.within(Point(0, 0).buffer(R - 3)), 'iğne yuvası diskin içinde, kenara en az 3 mm')
tamam(u.IGNE['y'] > 0, f'iğne merkezin {u.IGNE["y"]:.0f} mm üstünde: takılınca rozet öne devrilmez')

print('\n4. A1 tablası')
plaka = oku_3mf(f'patara-elcisi-rozet-x{u.PLAKA["sutun"] * u.PLAKA["satir"]}-a1.3mf')
v = np.vstack([t.vertices for t in plaka.values()])
tamam(v[:, 0].min() >= 5 and v[:, 0].max() <= 251 and v[:, 1].min() >= 5 and v[:, 1].max() <= 251,
      f'{u.PLAKA["sutun"] * u.PLAKA["satir"]} rozet tablada: x {v[:, 0].min():.0f}–{v[:, 0].max():.0f}, y {v[:, 1].min():.0f}–{v[:, 1].max():.0f} mm')
bos_ust = 256 - v[:, 1].max()
tamam(bos_ust >= 40, f'üstte {bos_ust:.0f} mm boş şerit: temizleme kulesi (35 mm) sığar')

print('\nSorun yok.' if not sorun else f'\n{len(sorun)} sorun:\n' + '\n'.join('  - ' + s for s in sorun))
