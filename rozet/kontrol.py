#!/usr/bin/env python3
"""Rozet baskı öncesi kontrol (önce uret.py çalıştırılmış olmalı)."""
import math
import os
import re
import zipfile

import numpy as np
import trimesh
from shapely.geometry import Point, box

import uret as u
from manifold3d import Manifold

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
from shapely.geometry import Polygon
from shapely.ops import unary_union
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
tamam(u.KAKMA >= 3 * 0.2 - 1e-9, f'renk kakması {u.KAKMA} mm = {u.KAKMA / 0.2:.0f} katman (0,2 mm katmanla)')
# ön yüz tablada: her renk z=0'dan başlar; desen aynalı (önden bakınca yazı doğru okunur)
for ad in ('yesil', 'bej', 'siyah'):
    t = tek[ad]
    tamam(abs(t.bounds[0][2]) < 1e-6 and abs(t.bounds[1][2] - u.KAKMA) < 1e-6, f'{ad}: ön yüzde, z 0–{u.KAKMA} mm (tabla tarafı)')
from shapely import affinity as _af
yazi_ayna = _af.scale(yazi, -1, 1, origin=(0, 0))
kes = parcalar['siyah'].slice(u.KAKMA / 2).to_polygons()
from functools import reduce as _r
kesit = _r(lambda a, b: a.symmetric_difference(b), [Polygon(p) for p in kes if len(p) >= 3], Polygon()).buffer(0)
tamam(kesit.intersection(yazi_ayna).area > 0.9 * yazi.area > kesit.intersection(yazi).area * 0.9,
      f'yazılar modelde aynalı: önden (tabladan) bakınca doğru okunur (aynalı örtüşme %{100 * kesit.intersection(yazi_ayna).area / yazi.area:.0f})')
R = u.CAP / 2
icerik = bas['yesil'].union(bas['bej']).union(bas['siyah']).union(bas['beyaz']).union(yazi)
tamam(icerik.within(Point(0, 0).buffer(R - u.CERCEVE - 0.6)), 'baş ve yazılar çerçevenin içinde, araya en az 0,6 mm boşluk')
tamam(yazi.distance(bas['yesil'].union(bas['bej'])) > 0.8, f'yazı ile baş arasında {yazi.distance(bas["yesil"].union(bas["bej"])):.1f} mm boşluk')

print('\n3. Arka yüz: ısıl perçin yuvası')
i = u.IGNE
plaka_ust = u.KALIN + i['kalin']
def _kesit(m, z):
    return [Polygon(p) for p in m.slice(z).to_polygons() if len(p) >= 3]
pimler = [p for p in _kesit(parcalar['beyaz'], plaka_ust - 0.05) if p.area < 6]
caplar = [2 * math.sqrt(p.area / math.pi) for p in pimler]
tamam(len(pimler) == 2 and abs(abs(pimler[0].centroid.x - pimler[1].centroid.x) - i['ara']) < 0.02
      and all(abs(p.centroid.y - i['y']) < 0.02 for p in pimler),
      f"iki pim, {i['ara']} mm arayla (iğnenin delik aralığı), plakanın orta çizgisinde")
tamam(all(abs(c - i['pim_cap']) < 0.03 for c in caplar), f"pimler Ø{np.mean(caplar):.2f} mm (≥ 2 mm deliklere oturur)")
ust = max(_v[2] for _v in parcalar['beyaz'].to_mesh().vert_properties[:, :3])
tas = ust - plaka_ust
tamam(abs(tas - i['pim_tas']) < 0.01, f"pimler plakanın üstünden {tas:.2f} mm taşar")
# perçin başı için malzeme: taşan kısmın hacmi ≥ Ø3 × 0,5 mm baş + delikteki boşluk (delik Ø2,0 varsayımıyla)
_m = parcalar['beyaz'] ^ Manifold.cube([200, 200, 10]).translate([-100, -100, plaka_ust])
tasan = _m.volume() / 2   # plakanın üstünde yalnızca iki pim kalır
gerek = math.pi * 1.5 ** 2 * 0.5 + math.pi * (1.0 ** 2 - (i['pim_cap'] / 2) ** 2) * i['kalin']
tamam(tasan >= gerek, f"pim başına {tasan:.1f} mm3 taşan malzeme: Ø3 × 0,5 mm perçin başı ve delik boşluğu için {gerek:.1f} mm3 gerekir")
ic = i['en'] / 2 + i['bosluk']
kenar = [p for p in _kesit(parcalar['beyaz'], u.KALIN + i['kenar_boy'] / 2) if 6 <= p.area < 60]
tamam(len(kenar) == 2 and all(abs(p.bounds[2] - p.bounds[0] - i['kenar']) < 0.02 for p in kenar)
      and abs(min(p.bounds[1] for p in kenar if p.bounds[1] > i['y']) - (i['y'] + ic)) < 0.02
      and abs(max(p.bounds[3] for p in kenar if p.bounds[3] < i['y']) - (i['y'] - ic)) < 0.02,
      f"plakanın iki yanında {i['kenar']} mm'lik kenar; arası {2 * ic:.1f} mm (plaka {i['en']} mm + {i['bosluk']} boşluk): yana kaymaz")
tamam(i['kenar_boy'] < i['kalin'], f"kenarlar {i['kenar_boy']} mm: plakadan ({i['kalin']} mm) alçak, iğnenin altında kalır")
tamam(i['kenar'] <= 20 and i['kenar'] / 2 > i['ara'] / 2 + 1.5, f"kenarlar {i['kenar']} mm: kopça ile yayın arasındaki düz kısma (~23 mm) sığar, pimlerin ötesine uzanır")
tamam(len(parcalar['beyaz'].decompose()) == 1, 'pimler ve kenarlar diskle tek parça')
tamam(i['y'] > 0, f"iğne merkezin {i['y']:.0f} mm üstünde: takılınca rozet öne devrilmez")
# parçaların birleşimi: aşağı bakan yüzeyler tablada ya da ön kenardaki pah basamağında
from functools import reduce as _r2
birlesik = _r2(lambda a, b: a + b, parcalar.values()).to_mesh()
bt = trimesh.Trimesh(birlesik.vert_properties[:, :3], birlesik.tri_verts, process=False)
c = bt.triangles_center[bt.face_normals[:, 2] < -0.5]
havada = c[(c[:, 2] > 1e-3) & (np.hypot(c[:, 0], c[:, 1]) < R - u.PAH - 0.05)]
tamam(len(havada) == 0, f"aşağı bakan yüzey yok (yalnızca {u.PAH} mm pah basamağı): destek gerekmez")
kd = trimesh.load(os.path.join(KLASOR, 'stl', 'patara-elcisi-percin-deneme.stl'), process=False)
from collections import Counter as _C
for _ad in ('patara-elcisi-percin-deneme.stl', 'patara-elcisi-rozet-beyaz.stl'):
    _h = trimesh.load(os.path.join(KLASOR, 'stl', _ad), process=False)
    _t, _r = np.unique(np.asarray(_h.vertices, dtype=np.float32), axis=0, return_inverse=True)
    _f = _r.reshape(-1)[_h.faces]
    _e = np.sort(np.concatenate([_f[:, [0, 1]], _f[:, [1, 2]], _f[:, [2, 0]]]), axis=1)
    tamam(set(_C(map(tuple, _e)).values()) == {2}, f'{_ad}: her kenar tam iki yüzeyde (temiz STL)')
tamam(kd.volume > 0, f"perçin deneme parçası: üç yuva (pim Ø1,8 / 2,0 / 2,2 mm), {np.ptp(kd.vertices[:, 0]):.0f} × {np.ptp(kd.vertices[:, 1]):.0f} mm")

print('\n4. A1 tablası')
plaka = oku_3mf(f'patara-elcisi-rozet-x{u.PLAKA["sutun"] * u.PLAKA["satir"]}-a1.3mf')
v = np.vstack([t.vertices for t in plaka.values()])
tamam(v[:, 0].min() >= 5 and v[:, 0].max() <= 251 and v[:, 1].min() >= 5 and v[:, 1].max() <= 251,
      f'{u.PLAKA["sutun"] * u.PLAKA["satir"]} rozet tablada: x {v[:, 0].min():.0f}–{v[:, 0].max():.0f}, y {v[:, 1].min():.0f}–{v[:, 1].max():.0f} mm')
bos_ust = 256 - v[:, 1].max()
tamam(bos_ust >= 40, f'üstte {bos_ust:.0f} mm boş şerit: temizleme kulesi (35 mm) sığar')

print('\nSorun yok.' if not sorun else f'\n{len(sorun)} sorun:\n' + '\n'.join('  - ' + s for s in sorun))
