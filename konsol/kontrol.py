#!/usr/bin/env python3
"""Baskıdan önce kontrol: STL'lerin sağlamlığı, parçaların çakışması, ince duvarlar, ölçüler.

Kullanım:  python3 kontrol.py      (önce uret.py çalıştırılmış olmalı)
"""
import itertools
import math
import os

import numpy as np
import trimesh
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

import uret as u

KLASOR = os.path.dirname(os.path.abspath(__file__))
TABLA = 220.0
NOZUL = 0.4
sorun = []


def tamam(kosul, mesaj):
    print(('  ✓ ' if kosul else '  ✗ ') + mesaj)
    if not kosul:
        sorun.append(mesaj)


def yukle(ad):
    """STL'i dilimleyicinin yaptığı gibi okur: köşeler yalnızca tam aynı koordinattaysa birleşir."""
    ham = trimesh.load(os.path.join(KLASOR, 'stl', ad), process=False)
    v = np.asarray(ham.vertices, dtype=np.float32)
    tek, ters = np.unique(v, axis=0, return_inverse=True)
    return trimesh.Trimesh(vertices=tek.astype(np.float64), faces=ters.reshape(-1)[ham.faces], process=False)


print('1. Baskı dosyaları')
from collections import Counter


def kenar_sayim(t):
    e = np.sort(np.concatenate([t.faces[:, [0, 1]], t.faces[:, [1, 2]], t.faces[:, [2, 0]]]), axis=1)
    return Counter(Counter(map(tuple, e)).values())


for ad in sorted(f for f in os.listdir(os.path.join(KLASOR, 'stl')) if f.endswith('.stl')):
    t = yukle(ad)
    b = t.bounds
    olcu = b[1] - b[0]
    ks = kenar_sayim(t)
    tamam(ks.get(1, 0) == 0 and t.volume > 0,
          f'{ad}: açık kenar yok, hacim {t.volume / 1000:.1f} cm3, {olcu[0]:.1f} x {olcu[1]:.1f} x {olcu[2]:.1f} mm'
          + (f' (bilgi: {ks[4]} kenarda iki boşluk birbirine değiyor; dilimleyici onarır)' if ks.get(4) else ''))
    tamam(abs(b[0][2]) < 1e-6 or 'aksan' in ad, f'   {ad}: tabanı z=0 düzleminde')
    if 'tek-parca' not in ad:
        tamam(olcu[0] <= TABLA and olcu[1] <= TABLA, f'   {ad}: {TABLA:.0f} mm tablaya sığar')

# Tek parça: Bambu A1 (256 x 256) tablasına çapraz yatırılınca sığmalı
from shapely.geometry import MultiPoint
from shapely import affinity
A1 = 256.0
tp = np.vstack([yukle(f).vertices for f in ('patara-konsol-tek-parca-govde.stl', 'patara-konsol-tek-parca-aksan.stl')])
kabuk = MultiPoint(tp[:, :2]).convex_hull
olcu45 = max(np.ptp(np.array(affinity.rotate(kabuk, 45).exterior.coords), axis=0))
en_iyi = min((max(np.ptp(np.array(affinity.rotate(kabuk, d).exterior.coords), axis=0)), d) for d in np.arange(30, 60.01, 0.5))
tamam(olcu45 <= A1 - 6, f'tek parça 45° döndürülünce {olcu45:.1f} mm karenin içinde: A1 tablasına ({A1:.0f} mm) her kenarda '
      f'{(A1 - olcu45) / 2:.1f} mm payla sığar (en iyi açı {en_iyi[1]:.1f}°: {en_iyi[0]:.1f} mm)')
d45 = affinity.rotate(kabuk, 45)
d45 = affinity.translate(d45, A1 / 2 - (d45.bounds[0] + d45.bounds[2]) / 2, A1 / 2 - (d45.bounds[1] + d45.bounds[3]) / 2)
KULE = 40.0   # AMS temizleme kulesi (Bambu Studio'da genişlik 35 mm) + pay
kuleler = [box(x, y, x + KULE, y + KULE) for x in (5, A1 - 5 - KULE) for y in (5, A1 - 5 - KULE)]
bos = [k for k in kuleler if k.distance(d45) >= 5]
tamam(len(bos) >= 1, f'   tablanın boş köşelerinden {len(bos)} tanesinde {KULE:.0f} x {KULE:.0f} mm temizleme kulesine yer var (çok renkli baskı)')

import re, zipfile
_x = zipfile.ZipFile(os.path.join(KLASOR, 'stl', 'patara-konsol-tek-parca.3mf')).read('3D/3dmodel.model').decode()
_v = np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)"', _x), dtype=float)
tamam(_v.min() >= 3 and _v.max() <= A1 - 3, f'patara-konsol-tek-parca.3mf 45° döndürülmüş kaydedildi: x {_v[:, 0].min():.1f}–{_v[:, 0].max():.1f}, '
      f'y {_v[:, 1].min():.1f}–{_v[:, 1].max():.1f} mm, A1 tablasının içinde')
for ad in sorted(f for f in os.listdir(os.path.join(KLASOR, 'stl')) if f.endswith('.3mf')):
    xml = zipfile.ZipFile(os.path.join(KLASOR, 'stl', ad)).read('3D/3dmodel.model').decode()
    for nesne in re.findall(r'<object id="\d+" name="([^"]+)" type="model"><mesh>(.*?)</mesh>', xml, flags=re.S):
        isim, govde_xml = nesne
        v = np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/>', govde_xml), dtype=float)
        f = np.array(re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/>', govde_xml), dtype=int)
        t = trimesh.Trimesh(v, f, process=False)
        tamam(t.is_watertight and t.is_winding_consistent and set(kenar_sayim(t)) == {2},
              f'{ad} / {isim}: su geçirmez, her kenar tam iki yüzeyde, hacim {t.volume / 1000:.1f} cm3')
    tamam('<components>' in xml, f'{ad}: gövde ve aksan tek nesnenin parçaları')

print('\nTek gövde kontrolü (Manifold)')
tum0 = u.konsol()
sol0, sag0 = u.yarilar(tum0)
for isim, m in [('tek parça gövde', u.konsol(kapak_yuvasi=False)), ('sol gövde', sol0), ('sağ gövde', sag0), ('deneme', u.deneme(tum0)), ('kama', u.kama()), ('topuz', u.topuz())]:
    tamam(len(m.decompose()) == 1, f'{isim}: tek parça, kopuk küçük parça yok')

print('\n2. Gövde ve aksan (çok renkli baskı)')
for yan in ('sol', 'sag'):
    gov = yukle(f'patara-konsol-{yan}-govde.stl')
    aks = yukle(f'patara-konsol-{yan}-aksan.stl')
    from manifold3d import Manifold, Mesh
    def mf(t):
        return Manifold(Mesh(vert_properties=np.asarray(t.vertices, dtype=np.float32), tri_verts=np.asarray(t.faces, dtype=np.uint32)))
    kesisim = (mf(gov) ^ mf(aks)).volume()
    tamam(kesisim < 0.5, f'{yan}: gövde ile aksan çakışmıyor (ortak hacim {kesisim:.2f} mm3)')
    dokunma = (mf(gov) ^ mf(aks).translate((0, 0, -0.05))).volume()
    tamam(dokunma > 1.0, f'{yan}: aksan gövdeye oturuyor (temas var)')

# Aksanın her yerinin altında gövde olmalı: havada kalan renk parçası basılamaz
from functools import reduce as _red
def _kesit(m, z):
    ps = [Polygon(p) for p in m.slice(z).to_polygons() if len(p) >= 3]
    return _red(lambda a, b: a.symmetric_difference(b), ps, Polygon()).buffer(0)
_tek, _ak = u.konsol(kapak_yuvasi=False), u.aksan()
_havada = Polygon()
for _z in (u.UST - u.AKSAN_GOMME, u.UST - u.ADA_GOMME):
    _yeni = _kesit(_ak, _z + 0.05).difference(_kesit(_ak, _z - 0.05).buffer(0.01))     # tabanı bu yükseklikte olan aksan
    _havada = _havada.union(_yeni.difference(_kesit(_tek, _z - 0.05).buffer(0.05)))
tamam(_havada.area < 0.2, f'aksanın altı her yerde dolu: havada kalan renk parçası yok ({_havada.area:.2f} mm2)'
      + ('' if _havada.area < 0.2 else ' yerler: ' + ', '.join(f'({g.centroid.x:.0f},{g.centroid.y:.0f})' for g in getattr(_havada, 'geoms', [_havada]) if g.area > 0.05)))

print('\n3. İnce duvar taraması (gövde kesitleri, en az 2 çizgi = 0.8 mm)')
tum = u.konsol()
for z in (0.3, 1.0, 2.0, 2.8, 4.0, 5.0, 6.0, 6.8, 7.3, 8.0, 8.7, 9.0):
    kes = tum.slice(z).to_polygons()
    poly = unary_union([Polygon(p).buffer(0) for p in kes if len(p) > 2])
    # kesit çokgenleri iç içe gelir: tek-çift kuralıyla
    halkalar = [Polygon(p).buffer(0) for p in kes if len(p) > 2]
    alan = Polygon()
    for h in halkalar:
        alan = alan.symmetric_difference(h)
    ince = alan.difference(alan.buffer(-NOZUL).buffer(NOZUL + 0.01))
    ince = [p for p in (ince.geoms if hasattr(ince, 'geoms') else [ince]) if p.area > 0.6]
    yerler = ', '.join(f'({p.centroid.x:.0f},{p.centroid.y:.0f}) {p.area:.1f}mm2' for p in sorted(ince, key=lambda p: -p.area)[:4])
    tamam(not ince, f'z={z}: 0.8 mm\'den ince duvar ' + ('yok' if not ince else f'var: {yerler}'))

print('\n4. Vida, somun ve kablo ölçüleri')
ust_ada = u.UST + u.ADA_YUKSEK
uc = ust_ada - 10.0
tamam(0 < uc < 0.7, f'M4 x 10: baş altı z={ust_ada:.1f}, uç z={uc:.1f} (alttan taşmaz, fiberli somunun naylon halkasından geçer)')
somun_yer = u.M4_TAVAN - u.M4_PUL_KAT
tamam(somun_yer >= 5.0 + 0.5, f'M4 fiberli somun (5.0 mm) yeri: {somun_yer:.1f} mm')
tamam(u.M4_SOMUN_AA > 7.0, f'M4 somun yuvası anahtar ağzı {u.M4_SOMUN_AA} mm (somun 7.0)')
tamam(u.M4_DELIK >= 4.3, f'M4 vida deliği Ø{u.M4_DELIK} mm')
pv, ad_v = u._PV, u.PATARA_VIDA
somun_ust = u.PATARA_SOMUN_TAVAN - u.PATARA_PUL_KAT
somun_alt = somun_ust - pv['somun_h']
for boy in (8, 10):
    uc_z = u.UST + 0.2 - boy          # vida başı topuzdan 0.2 mm taşar, ped halkasına basar
    dis = somun_ust - max(uc_z, somun_alt)
    tamam(dis >= 1.2, f'{ad_v} x {boy} topuz vidası: uç z={uc_z:.1f}, somun {somun_alt:.1f}–{somun_ust:.1f} arası, {dis:.1f} mm diş'
          + (f' (alttan {-uc_z:.1f} mm taşar, lastik ayaklar kapatır)' if uc_z < 0 else ''))
tamam(pv['somun_aa'] - 4.0 * (1 if ad_v == 'M2' else 1.25) > 0.2, f'{ad_v} somun yuvası anahtar ağzı {pv["somun_aa"]} mm, somun dönmez')
tamam(2.0 < u.VIDA_DELIK < 3.0, f'{ad_v} vida deliği Ø{u.VIDA_DELIK} mm (Patara deliği Ø3.0)')
tamam(pv['pul'][0] / 2 < u.PATARA_PUL_R, f'{ad_v} pul Ø{pv["pul"][0]} alttaki pul yerine (Ø{2 * u.PATARA_PUL_R:.1f}) sığar, tel pulun altında')
yuva_dis = max(u.PATARA_PUL_R, u.SOMUN_AA / math.sqrt(3))
tamam(u.PATARA_SOMUN_TAVAN <= u.CEP_TABAN - 0.1, f'Patara somun ve pul yuvası alt tabanın içinde (tavan {u.PATARA_SOMUN_TAVAN}, taban {u.CEP_TABAN})')
tamam(u.OTURMA - u.CEP_TABAN >= 3.02 + 0.8, f'kartın altında {u.OTURMA - u.CEP_TABAN:.1f} mm boşluk (en yüksek parça buzzer 3.0 mm)')
pedler = list(u.PEDLER.values())
en_yakin = min(math.dist(a, b) for a, b in itertools.combinations(pedler, 2))
tamam(en_yakin - 7.6 > 0.5, f'topuzlar Ø7.6: en yakın iki ped {en_yakin:.2f} mm, aralarında {en_yakin - 7.6:.2f} mm')
tamam(en_yakin - pv['pul'][0] > 1.5, f'Patara tarafı pullar Ø{pv["pul"][0]}: komşu pula {en_yakin - pv["pul"][0]:.2f} mm')
m4 = u.M4_VIDALAR
BAS = 7.6                      # ISO 7380 M4 baş çapı
en_az = min(math.dist(a, b) for a, b in itertools.combinations(m4, 2))
tamam(en_az >= u.CIFT - 1e-6 and en_az - BAS - (u.M4_DELIK - 4.0) >= 1.5,
      f'bombe başlar birbirine değmez: arada {en_az - BAS:.1f} mm, vidalar deliklerinde birbirine doğru kaysa bile {en_az - BAS - (u.M4_DELIK - 4.0):.1f} mm')

print('\n4b. Tek parmakla basma (her tuşta sinyal + toprak yan yana)')
sinyal = {k: t['s'] for k, t in u.TUSLAR.items()}
def degen(p, r=6.0):
    """Ø12 parmak ucu p'ye bastığında değdiği vidalar (bombe başın üst kısmı: Ø5.6)"""
    return [v for v in m4 if math.dist(p, v) <= r + 2.8 - 0.8]
for k, t in u.TUSLAR.items():
    tamam(len(t['g']) >= 1 and all(abs(math.dist(t['s'], g) - u.CIFT) < 1e-6 for g in t['g']), f'{k}: sinyal vidasının {len(t["g"])} yanında toprak vidası, {u.CIFT} mm arayla')
    for boy_ad, r in (('yetişkin Ø12', 6.0), ('çocuk Ø9', 4.5)):
        # parmağın tuşun ortasından ne kadar kayabileceği (çift doğrultusunda)
        g = t['g'][0]; orta = ((t['s'][0] + g[0]) / 2, (t['s'][1] + g[1]) / 2)
        e = ((t['s'][0] - g[0]) / u.CIFT, (t['s'][1] - g[1]) / u.CIFT)
        kay = 0
        while kay < 15 and {t['s'], g} <= set(degen((orta[0] + e[0] * kay, orta[1] + e[1] * kay), r)):
            kay += 0.1
        tamam(kay >= 1.5, f'   {boy_ad} mm parmak ucu ikisine birden değer; ortadan ±{kay:.1f} mm kaysa da çalışır')
yanlis = [(k, j) for k, t in u.TUSLAR.items() for j, q in sinyal.items() if j != k
          and any(q in degen((t['s'][0] + dx, t['s'][1] + dy), 8.0) for dx in (-4, 0, 4) for dy in (-4, 0, 4))]
tamam(not yanlis, 'bir tuşa basan başparmak (Ø16, 4 mm kayık) başka tuşun sinyal vidasına değmez' + (f': {yanlis}' if yanlis else ''))

print('\n4c. Sinyal ile toprak alttan da ayrı')
yuvalar = {v: u.m4_yuva([v]) for v in m4}
for (a, b) in itertools.combinations(m4, 2):
    if math.dist(a, b) < 15:
        dv = yuvalar[a].distance(yuvalar[b])
        ikisi_toprak = a in u.TOPRAK_VIDALARI and b in u.TOPRAK_VIDALARI
        if dv < 1.2 and not ikisi_toprak:
            tamam(False, f'somun yuvaları {a} {b}: arada {dv:.2f} mm duvar')
tamam(True, f'yan yana somun yuvaları arasında en az {min(yuvalar[a].distance(yuvalar[b]) for a, b in itertools.combinations(m4, 2)):.2f} mm plastik duvar')
sy = unary_union([yuvalar[v] for v in sinyal.values()] + [u.daire(u.CIKIS[(k, 1)], u.CIKIS_R) for k in sinyal])
tamam(u.toprak_oluk.distance(sy) >= 1.2, f'çıplak toprak telinin oluğu sinyal somunlarından {u.toprak_oluk.distance(sy):.2f} mm uzakta')
for ad, yol in u.TOPRAK.items():
    g = [v for v in u.TOPRAK_VIDALARI if LineString(yol).distance(Point(v)) < 0.1]
    tamam(len(g) == {'GND_S': 4, 'GND_D': 2}[ad], f'{ad}: tek tel {len(g)} toprak vidasını dolaşır')
tamam(set(u.TOPRAK_VIDALARI) == {v for p in u.TOPRAK.values() for v in p if v in m4} | {u.TUSLAR['ENTER']['g'][0]}, 'her toprak vidası GND hattına bağlı')
tamam(len(getattr(u.alt_isaret, 'geoms', [u.alt_isaret])) == len(u.TOPRAK_VIDALARI), f'alt yüzde {len(u.TOPRAK_VIDALARI)} toprak vidasının hepsinin yanında "T" işareti')
tamam(len(m4) == 13, f'toplam {len(m4)} M4 vida ({len(sinyal)} sinyal + {len(u.TOPRAK_VIDALARI)} toprak)')
cikis = list(u.CIKIS.values())
tamam(min(math.dist(a, b) for a, b in itertools.combinations(cikis, 2)) > 2 * u.CIKIS_R + 1.5, 'kablo çıkış delikleri birbirinden ayrı')
tamam(not u.KESISIM, 'kablo kanalları kesişmez')
for ad in u.ALT_YOL:
    n = LineString(u.ALT_YOL[ad]).intersection(unary_union([LineString(p) for p in u.TOPRAK.values()]))
    n = 0 if n.is_empty else len(getattr(n, 'geoms', [n]))
    if n:
        print(f'    bilgi: {ad} kablosu toprak telinin oluğunu {n} yerde, altından geçer (tel {u.M4_TAVAN - 0.5:.1f} mm, kablo {u.KABLO_DERIN - 0.7:.1f} mm yükseklikte)')
for ad, a, b in u.BAGLANTILAR:
    C = LineString(u.ALT_YOL[ad]).buffer(u.KABLO_EN / 2)
    uclar = [u.uc_nokta(a), u.uc_nokta(b)]
    diger = unary_union([g for g, q in zip(u.tum_somun, u.tum_somun_nokta) if not any(e in q for e in uclar)])
    d = C.distance(diger)
    tamam(d >= 0.8, f'{ad}: kanal ile öteki somun yuvaları arası {d:.2f} mm')
    tamam(C.within(u.govde.buffer(-2.0)), f'{ad}: kanal gövdenin kenarından en az 2 mm içeride')

print('\n5. Yerleşim')
tamam(u.adalar.distance(u.yuva) > 3, f'adacıklar Patara yuvasından uzak ({u.adalar.distance(u.yuva):.1f} mm)')
tamam(u.adalar.distance(u.yazilar) > 2, f'adacıklar yazılardan ayrı ({u.adalar.distance(u.yazilar):.1f} mm)')
tamam(u.adalar.distance(u.govde.exterior) > 2, f'adacıklar kenardan içeride ({u.adalar.distance(u.govde.exterior):.1f} mm)')
ayak = unary_union([u.daire(p, 5.2) for p in u.AYAKLAR])
tamam(ayak.distance(unary_union(u.tum_somun)) > 2, 'lastik ayaklar somun yuvalarına denk gelmez')
alt_kanal = unary_union([LineString(u.ALT_YOL[ad]).buffer(u.KABLO_EN / 2) for ad, _, _ in u.BAGLANTILAR])
tamam(alt_kanal.distance(ayak) > 1, 'lastik ayaklar kablo kanallarına denk gelmez')
tamam(alt_kanal.distance(box(u.ORTA_X - 0.01, -10, u.ORTA_X + 0.01, 200)) > 1, 'hiçbir kablo iki yarının birleşim çizgisinden geçmez')
for k, s in u.PEDLER.items():
    tamam(u.cep.distance(Point(s)) >= u.OTURMA_R - 0.05, f'{k}: Patara pedinin altında Ø{2 * u.PUL_CUKUR_R:.1f} düz oturma alanı')

print('\n6. Kartın arka yüzü, USB ve birleşim')
from shapely.geometry import box as kutu
parca_izleri = unary_union([kutu(b[0], b[1], b[3], b[4]) for b in u.KART['alt_parcalar']])
tamam(parca_izleri.distance(u.destekler) >= 0.4,
      f'arka yüzdeki hiçbir parça desteklere değmez (en yakın {parca_izleri.distance(u.destekler):.2f} mm)')
tasma = parca_izleri.difference(u.yuva)
tamam(tasma.difference(u.tasan).intersection(u.govde).area < 0.01, f'kart kenarından taşan soketler ({tasma.area:.1f} mm2) için üstü açık yer var')
usb = (62.83, 122.2, -3.16, 71.77, 130.1, 1.5)   # USB-C (STEP): karta gömülü, arka yüz listesinde yok
kes = tum0.slice(8.5).to_polygons()
ust = Polygon()
for p in kes:
    if len(p) > 2:
        ust = ust.symmetric_difference(Polygon(p).buffer(0))
usb_yol = kutu(usb[0] - 1, usb[4], usb[3] + 1, 141)
tamam(usb_yol.intersection(ust).area < 0.01, 'USB fişinin geçeceği kanal üstten açık (z=8.5 kesitinde malzeme yok)')
tamam(len(u.KAMA_YERLERI) >= 2, f'iki yarıyı hizalayan {len(u.KAMA_YERLERI)} kama yuvası (alt kenardaki birleşim CN2 oyuğuyla açıldı; orta kaburga ve alt kapak tutar)')
# CN1–CN3: ağzın önünde 4 Dupont fişinin geçeceği hacim (10,2 x 2,6 mm kesit) konsolun dışına kadar boş mu?
ak0 = u.aksan()
for ad, (a_, b_, n_) in u.JUMPERLAR.items():
    a_, b_, n_ = np.array(a_), np.array(b_), np.array(n_)
    t_ = (b_ - a_) / np.linalg.norm(b_ - a_)
    o_ = (a_ + b_) / 2
    fis = Polygon([tuple(o_ + t_ * 5.2), tuple(o_ - t_ * 5.2), tuple(o_ - t_ * 5.2 + n_ * 40), tuple(o_ + t_ * 5.2 + n_ * 40)])
    hacim = u.prizma(fis, u.OTURMA - 2.6, u.OTURMA)
    carpan = (tum0 ^ hacim).volume() + (ak0 ^ hacim).volume()
    disari = not Point(o_ + n_ * 40).within(u.govde)
    taban = u.OTURMA - 2.56 - u.CEP_TABAN
    tamam(carpan < 1e-3 and disari, f'{ad}: ağzının önünden konsolun dışına kadar Dupont fişi için yol açık')
    agiz_onu = u.prizma(Polygon([tuple(o_ + t_ * 6 + n_ * 0.6), tuple(o_ - t_ * 6 + n_ * 0.6), tuple(o_ - t_ * 6 + n_ * 40), tuple(o_ + t_ * 6 + n_ * 40)]), -1, u.UST + 1)
    tamam((tum0 ^ agiz_onu).volume() < 1e-3,
          f'   {ad}: konsolun kenarı ağza kadar geri çekilmiş (ağızdan 0,6 mm ötesi boş, tabanı dahil); oyuk ağızda '
          f'{u.JUMPER_OYUK["agiz"]:.0f} mm, dışa doğru {u.JUMPER_OYUK["en"]:.0f} mm\'ye açılır')
for y in u.KAMA_YERLERI:
    oyuk = u.kama_oyugu(y).buffer(0.8, join_style=2)
    tamam(oyuk.within(u.govde.buffer(-1.0).difference(u.yuva).union(u.orta_kaburga)), f'kama yuvası y={y:.1f}: çevresinde en az 0.8 mm malzeme')
tamam(u.orta_kaburga.area > 200, f'orta kaburga kartın ortasını destekler ({u.orta_kaburga.area:.0f} mm2)')

print('\n7. USB kablo bağı ve alt kapak')
dil_kes = kesit_al = None
tum7 = tum0
ust7 = Polygon()
for p in tum7.slice(8.5).to_polygons():
    if len(p) > 2:
        ust7 = ust7.symmetric_difference(Polygon(p).buffer(0))
fis = kutu(57.5, 131.5, 77.5, u.FIS_SON - 0.5)
tamam(fis.intersection(ust7).area < 0.01, f'USB fişi için kanal kartın kenarından dilde y={u.FIS_SON:.0f}\'e kadar açık ({u.FIS_SON - 131.3:.0f} mm fiş yeri)')
tamam(u.kablo_olugu.intersection(ust7).area < 0.01 and u.KABLO_OLUK['taban'] < 6.67 - 1.5, f'kablo oluğu {u.KABLO_OLUK["en"]} mm genişliğinde, dilin ucuna kadar açık')
alt7 = Polygon()
for p in tum7.slice(4.0).to_polygons():
    if len(p) > 2:
        alt7 = alt7.symmetric_difference(Polygon(p).buffer(0))
tamam(u.bag_yariklari.intersection(alt7).area < 0.01, f'kablo bağı yarıkları ({u.BAG_YARIK["boy"]} x {u.BAG_YARIK["en"]} mm) baştan sona açık')
kopru = kutu(u.ORTA_X - u.BAG_YARIK['ic'] + 0.1, u.BAG_YARIK['y'] - 1, u.ORTA_X + u.BAG_YARIK['ic'] - 0.1, u.BAG_YARIK['y'] + 1)
tamam(kopru.within(alt7), f'iki yarık arasındaki köprü dolu ({2 * u.BAG_YARIK["ic"]:.1f} mm): kablo bağı bunun altından geçer')
kapak = yukle('patara-konsol-alt-kapak.stl')
tamam(kapak.is_watertight and abs(kapak.bounds[1][2] - u.ALT_KAPAK['kalin']) < 0.01, f'alt kapak {kapak.bounds[1][0]-kapak.bounds[0][0]:.0f} x {kapak.bounds[1][1]-kapak.bounds[0][1]:.0f} x {u.ALT_KAPAK["kalin"]} mm, tek parça')
tamam(u.ALT_KAPAK['kalin'] < u.ALT_KAPAK['derin'], f'alt kapak yuvasına gömülür ({u.ALT_KAPAK["derin"] - u.ALT_KAPAK["kalin"]:.1f} mm içeride)')
tamam(u.alt_kapak_yuva.distance(unary_union(u.tum_somun)) > 2 and u.alt_kapak_yuva.distance(unary_union([u.daire(q, u.CIKIS_R) for q in u.CIKIS.values()])) > 2,
      'alt kapak somun yuvalarını ve kablo yarıklarını kapatmaz')
tamam(u.CEP_TABAN - u.ALT_KAPAK['derin'] >= 1.6, f'kapak yuvasının üstünde kart altı boşluğa {u.CEP_TABAN - u.ALT_KAPAK["derin"]:.1f} mm taban')

print('\n8. Çift vida deneme parçası')
cd = yukle('patara-konsol-cift-vida-deneme.stl')
tamam(cd.volume > 0 and np.ptp(cd.vertices[:, 0]) < 100, f'{np.ptp(cd.vertices[:, 0]):.0f} x {np.ptp(cd.vertices[:, 1]):.0f} mm: 9.0 / 9.6 / 10.4 mm aralıklı üç tuş')
tamam(10 - (4.0 + u.ADA_YUKSEK) - 3.2 >= 1.5, f'M4 x 10 altta {10 - 4.0 - u.ADA_YUKSEK:.1f} mm çıkar: normal somun ve timsah kıskaç için yer var')

print('\n' + ('Sorun yok.' if not sorun else f'{len(sorun)} sorun:\n  - ' + '\n  - '.join(sorun)))
