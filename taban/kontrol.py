#!/usr/bin/env python3
"""Patara Taban baskı öncesi kontrol (önce uret.py çalıştırılmış olmalı)."""
import os
from collections import Counter

import numpy as np
import trimesh
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import uret as u

sorun = []


def tamam(kosul, mesaj):
    print(('  ✓ ' if kosul else '  ✗ ') + mesaj)
    if not kosul:
        sorun.append(mesaj)


def kesit(m, z):
    out = Polygon()
    for p in m.slice(z).to_polygons():
        if len(p) >= 3:
            out = out.symmetric_difference(Polygon(p))
    return out.buffer(0)


T = u.taban()
yol = os.path.join(u.KLASOR, 'stl', 'patara-taban.stl')
t = trimesh.load(yol, process=False)
print('1. Dosya')
tamam(trimesh.load(yol).is_watertight and t.volume > 0, f'patara-taban.stl kapalı, {t.volume / 1000:.1f} cm3 (PLA ~{t.volume / 1000 * 1.24:.0f} g)')
_v, _r = np.unique(np.asarray(t.vertices, dtype=np.float32), axis=0, return_inverse=True)
_f = _r.reshape(-1)[t.faces]
_e = np.sort(np.concatenate([_f[:, [0, 1]], _f[:, [1, 2]], _f[:, [2, 0]]]), axis=1)
tamam(set(Counter(map(tuple, _e)).values()) == {2}, 'her kenar tam iki yüzeyde (temiz STL)')
tamam(len(T.decompose()) == 1, 'tek parça')
tamam(abs(t.bounds[0][2]) < 1e-6 and abs(t.bounds[1][2] - u.TABAN) < 1e-6, f'tabanı z=0, kalınlık {u.TABAN} mm')
tamam(np.ptp(t.vertices[:, 0]) < 250 and np.ptp(t.vertices[:, 1]) < 250, f'A1 tablasına sığar: {np.ptp(t.vertices[:, 0]):.0f} × {np.ptp(t.vertices[:, 1]):.0f} mm')
tamam(u.plaka.within(u.kart), 'taban kartın hattının içinde: kenarda kanat yok, üstten bakınca görünmez')

print('\n2. Ped vidaları (M2, pedden → tabandan → MDF\'den)')
orta = kesit(T, u.TABAN / 2)
for ad, p in u.PEDLER.items():
    halka = Point(p).buffer(u.OTURMA_R).difference(Point(p).buffer(u.PED_VIDA['delik'] / 2 + 0.01))
    delik = [Polygon(h) for g in (orta.geoms if hasattr(orta, 'geoms') else [orta]) for h in g.interiors if Polygon(h).contains(Point(p))]
    cap = 2 * np.sqrt(delik[0].area / np.pi) if delik else 0
    eksik = halka.intersection(u.kart.buffer(-u.KENAR)).difference(orta).area
    tamam(eksik < 0.25 and abs(cap - u.PED_VIDA['delik']) < 0.05,
          f'{ad}: Ø{cap:.2f} delik, çevresinde Ø{2 * u.OTURMA_R:.1f} dolu halka (pedin altında kart tabana basar)')
for p in u.MONTAJ:
    tamam(orta.buffer(0.01).contains(Point(p).buffer(u.MONTAJ_DELIK / 2 + 0.8).difference(Point(p).buffer(u.MONTAJ_DELIK / 2 + 0.01))), f'montaj deliği ({p[0]}, {p[1]}): Ø{u.MONTAJ_DELIK}, çevresi dolu')

print('\n3. Kartın arkasındaki parçalar')
hacim = 0.0
for bb in u.KART['alt_parcalar']:
    kutu = u.prizma(box(bb[0], bb[1], bb[3], bb[4]).buffer(0.3), u.TABAN + bb[2] - 0.05, u.TABAN + 0.5)
    hacim += (T ^ kutu).volume()
tamam(hacim < 1e-3, f'{len(u.KART["alt_parcalar"])} parçanın hiçbirine değmez (ortadaki boşluk ya da üstten cep, 0,3 mm payla); kart düz oturur')
tamam(u.TABAN - u.ZEMIN >= u.en_derin + 0.5, f'zeminin üstünde {u.TABAN - u.ZEMIN:.1f} mm boşluk, en yüksek parça {u.en_derin:.2f} mm: parçalar zemine değmez')
alt = kesit(T, u.ZEMIN / 2)
tamam(alt.buffer(0.01).contains(u.zemin.buffer(-0.5).difference(unary_union([Point(p).buffer(1.5) for p in list(u.PEDLER.values()) + u.MONTAJ]))), f'{u.ZEMIN} mm kapalı zemin: ortadaki boşluğun altı kapalı (yalnızca vida delikleri ve USB kanalı açık)')
dar = u.plaka.difference(u.plaka.buffer(-0.8).buffer(0.8))
tamam(max([g.area for g in u.parcalar_(dar)] or [0]) < 1.0, '0,8 mm\'den ince duvar kalmadı (açıklıklar arası)')

print('\n4. Dupont, USB, BOOT ve RESET')
for ad, v in u.JUMPERLAR.items():
    fis = u.prizma(u.jumper_agzi(*v, boy=6.0).buffer(-0.05), u.TABAN - 2.56 - 0.5, u.TABAN + 1)
    tamam((T ^ fis).volume() < 1e-3, f'{ad}: başlığın ağzının önünde cep (Dupont fişi takılır, cebin altında {u.TABAN - 2.56 - 0.6:.1f} mm et)')
tamam(u.plaka.intersection(u.USB_KANAL).area < 0.01, 'USB-C fişinin altı (kartın üst kenarı, x 57–78, y ≥ 118,5) tabanda boydan boya açık: fiş kartın altına iner')

for ad, (p, n) in u.TUSLAR.items():
    govde = u.prizma(u.tus_cebi(p, n).buffer(-0.6), u.ZEMIN + 0.05, u.TABAN + 1)
    tamam((T ^ govde).volume() < 1e-3, f'{ad}: tuşun altında zemine kadar cep ({u.TUS_CEP[0]:.0f} × {u.TUS_CEP[1]:.1f} mm, kenara açık): tuş tabana basmaz, yandan basılır')

print('\n5. Basılabilirlik')
c = t.triangles_center[t.face_normals[:, 2] < -0.5]
tamam(len(c[(c[:, 2] > 1e-3) & (np.abs(c[:, 2] - u.PAH) > 1e-3)]) == 0, f'aşağı bakan yüzey yok (yalnızca {u.PAH} mm pah basamağı): destek gerekmez')

print('\nSorun yok.' if not sorun else f'\n{len(sorun)} sorun:\n' + '\n'.join('  - ' + s for s in sorun))
