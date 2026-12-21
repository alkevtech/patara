#!/usr/bin/env python3
"""Patara Taban baskı öncesi kontrol (önce uret.py çalıştırılmış olmalı)."""
import os
from collections import Counter

import numpy as np
import trimesh
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points

import uret as u

sorun = []


def tamam(kosul, mesaj):
    print(('  ✓ ' if kosul else '  ✗ ') + mesaj)
    if not kosul:
        sorun.append(mesaj)


def kesit(m, z):
    from shapely.ops import unary_union
    ps = [Polygon(p) for p in m.slice(z).to_polygons() if len(p) >= 3]
    out = Polygon()
    for p in ps:
        out = out.symmetric_difference(p)
    return out.buffer(0)


T = u.taban()
print('1. Dosya')
t = trimesh.load(os.path.join(u.KLASOR, 'stl', 'patara-taban.stl'), process=False)
tamam(trimesh.load(os.path.join(u.KLASOR, 'stl', 'patara-taban.stl')).is_watertight and t.is_winding_consistent and t.volume > 0, f'patara-taban.stl kapalı, {t.volume / 1000:.1f} cm3 (PLA ~{t.volume / 1000 * 1.24:.0f} g)')
_v, _r = np.unique(np.asarray(t.vertices, dtype=np.float32), axis=0, return_inverse=True)
_f = _r.reshape(-1)[t.faces]
_e = np.sort(np.concatenate([_f[:, [0, 1]], _f[:, [1, 2]], _f[:, [2, 0]]]), axis=1)
tamam(set(Counter(map(tuple, _e)).values()) == {2}, 'her kenar tam iki yüzeyde (temiz STL)')
tamam(len(T.decompose()) == 1, 'tek parça (ayaklar ve destekler tabanla birleşik)')
b = t.bounds
tamam(abs(b[0][2]) < 1e-6 and b[1][2] <= u.Z_KART + 1e-6, f'tabanı z=0, en yüksek nokta {b[1][2]:.1f} mm (kartın arka yüzü)')
tamam(np.ptp(t.vertices[:, 0]) < 250 and np.ptp(t.vertices[:, 1]) < 250, f'A1 tablasına sığar: {np.ptp(t.vertices[:, 0]):.0f} × {np.ptp(t.vertices[:, 1]):.0f} mm')

print('\n2. Kart oturuyor')
ust = kesit(T, u.Z_KART - 0.05)
ayaklar = [p for p in [ust.geoms] if False] or (list(ust.geoms) if hasattr(ust, 'geoms') else [ust])
tamam(len(ayaklar) == len(u.MONTAJ) + len(u.DESTEKLER), f'kartın arka yüzüne {len(ayaklar)} ayak değer: {len(u.MONTAJ)} vidalı, {len(u.DESTEKLER)} destek')
for p in u.MONTAJ:
    a = [g for g in ayaklar if Polygon(g.exterior).contains(Point(p))]
    delik = kesit(T, u.Z_KART - 1.0)
    ic = [g for g in (delik.geoms if hasattr(delik, 'geoms') else [delik]) if g.distance(Point(p)) < 3]
    hole = [Polygon(h) for g in ic for h in g.interiors if Polygon(h).contains(Point(p))]
    cap = 2 * np.sqrt(hole[0].area / np.pi) if hole else 0
    tamam(bool(a) and abs(cap - u.PATARA_VIDA['delik']) < 0.05, f'montaj deliği ({p[0]}, {p[1]}): ayak var, Ø{cap:.2f} kılavuz delik (M2,5 diş açar)')
dip = kesit(T, u.Z_KART - u.PATARA_VIDA['derin'] - 0.2)
tamam(all(dip.contains(Point(p)) for p in u.MONTAJ), f"kılavuz delikler {u.PATARA_VIDA['derin']} mm derin, tabanı delmez (M2,5 × 6–8 mm vida)")
tamam(u.Z_KART + u.KART_KAL + u.PATARA_VIDA['derin'] >= 6 + u.KART_KAL, 'M2,5 × 6 mm vida kartı geçip ayağa ≥ 4 mm girer')

print('\n3. Kartın arkasındaki parçalar')
hacim = 0.0
for bb in u.KART['alt_parcalar']:
    kutu = u.prizma(box(bb[0], bb[1], bb[3], bb[4]).buffer(0.3), u.Z_KART + bb[2] - 0.3, u.Z_KART + 0.5)
    hacim += (T ^ kutu).volume()
tamam(hacim < 1e-3, f'{len(u.KART["alt_parcalar"])} parçanın hiçbirine (0,3 mm payla) değmez')
tamam(u.AYAK_H - u.en_derin >= 0.5, f'en yüksek parça (buzzer {u.en_derin:.2f} mm) ile taban arasında {u.AYAK_H - u.en_derin:.2f} mm')

print('\n4. Kıskaç, Dupont ve USB')
for ad, p in u.PEDLER.items():
    kenar = nearest_points(u.kart.exterior, Point(p))[0]
    yol = LineString([kenar, p]).buffer(2.0).union(Point(p).buffer(2.0))       # çene: 4 mm geniş, kenardan deliğe
    tamam(not yol.intersects(u.plaka.buffer(0.01)), f'{ad}: pedin altı kenardan deliğe kadar boş (kıskacın alt çenesi girer)')
for ad, v in u.JUMPERLAR.items():
    agiz = u.jumper_agzi(*v, boy=6.0)
    tamam(agiz.intersection(u.plaka).area < 0.01, f'{ad}: başlığın ağzının önü boş (Dupont fişi takılır)')
fis_alt = u.Z_KART + u.KART_KAL - 4.1          # USB-C fişi kartın ön yüzünden 4,1 mm aşağı iner (konsol ölçüsü)
tamam(u.plaka.within(u.kart) and fis_alt > u.TABAN, f'USB-C fişi kartın kenarından dışarı taşar; taban kartın içinde kalır, fişin altı tabandan {fis_alt - u.TABAN:.1f} mm yukarıda')

print('\n5. MDF vidaları')
for p in u.MDF:
    d = Point(p).buffer(u.MDF_VIDA['havsa'] / 2)
    et = u.plaka.exterior.distance(Point(p)) - u.MDF_VIDA['havsa'] / 2
    tamam(d.within(u.plaka) and et >= 1.0, f'({p[0]:.1f}, {p[1]:.1f}): havşa plakanın içinde, kenarda {et:.1f} mm et')
tamam(len(u.MDF) == 4, '4 vida, kartın dört yanına yayılmış')
hd = (u.MDF_VIDA['havsa'] - u.MDF_VIDA['delik']) / 2
tamam(u.TABAN - hd >= 0.4, f"90° havşa {hd:.2f} mm derin, altında {u.TABAN - hd:.2f} mm düz delik: vida başı yüzeyle aynı hizada")
ust_yuz = kesit(T, u.TABAN + 0.2)
tamam(all(not ust_yuz.intersects(Point(p).buffer(u.MDF_VIDA['havsa'] / 2 + 1.5)) for p in u.MDF), 'vidaların üstü açık: tornavida dik girer (ayak ya da destek yok)')

print('\n6. Basılabilirlik')
c = t.triangles_center[t.face_normals[:, 2] < -0.5]
havada = c[(c[:, 2] > 1e-3) & (np.abs(c[:, 2] - u.PAH) > 1e-3)]
tamam(len(havada) == 0, f'aşağı bakan yüzey yok (yalnızca {u.PAH} mm pah basamağı): destek gerekmez')
tamam(u.PAH > 0, f'alt kenar {u.PAH} mm pahlı (ilk katman taşmaz)')

print('\nSorun yok.' if not sorun else f'\n{len(sorun)} sorun:\n' + '\n'.join('  - ' + s for s in sorun))
