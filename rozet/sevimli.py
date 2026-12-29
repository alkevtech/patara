"""Sevimli Patara: rozet için baştan çizilmiş, büyük başlı ve iri gözlü hâli (kartın baskısından kopya değil).
Aynı parçalar: şapka, piyanolu kabuk, kollarda beşer ped; sağ kolu el sallar. Ölçüler mm, y yukarı.
kaplumbaga.py buradan bölgeleri alır (TARZ = 'sevimli')."""
import math

from fontTools.ttLib import TTFont
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import os

import uret as u

EN = 60.0            # rozetin genişliği
KENAR = 1.3          # kabuğun siyah kenarı
PIYANO = 4.6         # piyanonun yüksekliği
FONT = os.path.join(u.KLASOR, 'veri', 'baloo2-extrabold.ttf')      # Baloo 2 (SIL OFL): yuvarlak hatlı, Türkçe


def el(x, y, rx, ry=None, aci=0):
    g = affinity.scale(Point(0, 0).buffer(1, resolution=48), rx, ry or rx)
    return affinity.translate(affinity.rotate(g, aci, origin=(0, 0)), x, y)


def zincir(noktalar):
    """Yarıçapları verilen daireleri birbirine bağlayan yumuşak uzuv."""
    c = [el(x, y, r) for x, y, r in noktalar]
    return unary_union([unary_union([a, b]).convex_hull for a, b in zip(c, c[1:])]).buffer(-2.2, resolution=24).buffer(2.2, resolution=24).buffer(5, resolution=24).buffer(-5, resolution=24)


def yazi_tipi():
    f = TTFont(FONT)
    u._FONTLAR.clear()
    u._FONTLAR.update({False: f, True: f})


def ciz(unvan, takim, satir):
    """unvan: siperdeki yazı · takim: şapkanın tepesindeki yazı · satir(yazı, boy): tek satırın çokgeni, tabanı y=0, ortalı"""
    yazi_tipi()
    govde = el(0, -16.0, 24.0, 20.4)
    bas = unary_union([el(0, 12.0, 18.6, 14.2), el(0, 7.2, 19.0, 10.6)]).buffer(4).buffer(-4)
    # şapka: hafif yana yatık; kubbe, kuşak ve kenar
    don = lambda g: affinity.rotate(g, 7, origin=(0, 22))
    kubbe = don(el(0, 23.0, 14.6, 13.6).intersection(box(-30, 21, 30, 50)).buffer(0.8).buffer(-0.8))
    kenar = don(el(0, 21.6, 21.8, 5.2))
    dugme = don(el(0, 36.7, 1.9, 1.3))
    sapka = unary_union([kubbe, kenar, dugme])
    # kollar: sol (bakana göre) yanda, sağ yukarıda el sallıyor; ayaklar
    sol = [(-18.0, -7.0, 5.0), (-24.2, -8.0, 5.0), (-28.0, -11.5, 4.8), (-29.8, -17.0, 4.0)]
    sag = [(18.0, -7.5, 5.0), (24.0, -4.6, 5.0), (27.8, 0.6, 4.9), (29.2, 8.0, 4.6)]
    kollar = [zincir(sol), zincir(sag)]
    ayaklar = [el(-14.0, -34.0, 6.6, 4.9, 28), el(14.0, -34.0, 6.6, 4.9, -28)]
    omuz = box(-13.0, -4.0, 13.0, 3.0).buffer(5.0, resolution=24)         # boyun: arkadaki iğnenin (31 mm) sığacağı genişlik
    govde_bas = unary_union([bas, omuz]).buffer(9, resolution=32).buffer(-9, resolution=32)      # baştan omuza yumuşak geçiş
    siluet = unary_union([govde, govde_bas, sapka, *kollar, *ayaklar]).buffer(1.6, resolution=24).buffer(-1.6, resolution=24)
    siluet = Polygon(siluet.exterior)
    # pedler: kolların dış yanında beşer nokta (kartta olduğu gibi)
    def noktalar(ks, isaret):
        hat = LineString([(x, y) for x, y, _ in ks][1:]).offset_curve(isaret * 1.5)
        (x1, y1), (x2, y2) = hat.coords[-2], hat.coords[-1]              # ucun biraz ötesine uzat
        k = 1.6 / math.hypot(x2 - x1, y2 - y1)
        hat = LineString([*hat.coords, (x2 + (x2 - x1) * k, y2 + (y2 - y1) * k)])
        return [hat.interpolate(t, normalized=True) for t in (0.0, 0.25, 0.5, 0.75, 1.0)]
    ped = unary_union([p.buffer(1.0, resolution=20) for p in noktalar(sol, -1) + noktalar(sag, 1)])
    # yüz: iri gözler, iki parlaklık, açık gülümseme, yanaklar
    siyah, beyaz = [], []
    for s in (-1, 1):
        x, y = s * 7.1, 10.2
        beyaz.append(el(x, y, 5.3, 6.5))
        siyah.append(el(x - s * 0.5, y - 0.6, 4.1, 5.1).difference(unary_union([el(x - s * 0.5 - 1.3, y + 1.7, 1.55, 1.75), el(x - s * 0.5 + 1.5, y - 2.7, 0.8)])))
        siyah.append(el(s * 1.25, 5.6, 0.42, 0.55))
    agiz = el(0, 3.6, 5.0, 4.6).intersection(box(-9, -9, 9, 3.6)).buffer(0.6).buffer(-0.3)
    dil = el(0, -0.9, 2.7, 1.9).intersection(agiz.buffer(-0.55))
    siyah.append(agiz.difference(dil))
    yanak = unary_union([el(-13.7, 5.0, 2.7, 1.8), el(13.7, 5.0, 2.7, 1.8)])
    bas_tum = unary_union([bas, sapka])
    goz = unary_union(beyaz).difference(sapka)
    yuz = {'siyah': unary_union(siyah).difference(sapka), 'bej': unary_union([sapka, dil, yanak])}
    # şapkadaki yazılar, şapkayla birlikte eğik: siperde unvan, tepede takım (numara üstte, ad altta)
    no, ad_ = takim.split(' ', 1)
    d0 = lambda g: affinity.rotate(g, -7, origin=(0, 22))            # şapkayı düz hâline çevir
    def yaz(t, alan, boy, y0, y1):
        """alana sığan en büyük boy; y0–y1 arasında ortalı"""
        while boy > 2.3:
            g = satir(t, boy)
            uyan = [y for y in [y0 + n * 0.1 for n in range(int((y1 - y0) * 10))] if affinity.translate(g, 0, y).within(alan)]
            if uyan:
                return affinity.translate(g, 0, (uyan[0] + uyan[-1]) / 2)
            boy -= 0.05
        raise ValueError(t + ' şapkaya sığmıyor')
    sip = yaz(unvan, d0(kenar).buffer(-0.55), 3.6, 16, 26)
    tepe = d0(kubbe).difference(d0(kenar).buffer(0.1)).buffer(-0.6)
    alt_ = yaz(ad_, tepe.intersection(box(-30, 0, 30, 31.5)), 2.75, 24, 34)
    ust_ = yaz(no, tepe.intersection(box(-30, alt_.bounds[3] + 0.5, 30, 60)), 2.75, 26, 40)
    siper = don(unary_union([sip, alt_, ust_]))
    yuz['siyah'] = yuz['siyah'].union(siper)
    yuz['bej'] = yuz['bej'].difference(siper)
    yuz['beyaz'] = goz.difference(yuz['siyah'])
    kalan = yuz['beyaz'].buffer(-0.26).buffer(0.25).intersection(yuz['beyaz'])
    yuz['beyaz'] = kalan.difference(yuz['siyah'])            # basılamayacak ince beyaz şeritler yeşil kalır
    # kabuk: çenenin altında kalır; siyah kenar, bej ad levhası, altta sekiz tuşlu piyano
    kabuk = govde.buffer(-1.0, resolution=48).difference(bas_tum.buffer(1.0))
    ic = kabuk.buffer(-KENAR, resolution=32).buffer(-0.7).buffer(0.7, resolution=24)
    x0, y0, x1, _ = ic.bounds
    py = y0 + PIYANO
    levha = ic.intersection(box(x0, py + 0.35, x1, 99))
    tus = ic.intersection(box(x0, y0, x1, py - 0.35))
    tx0, _, tx1, _ = tus.bounds
    ad = (tx1 - tx0) / 8
    cizgi = unary_union([box(tx0 + k * ad - 0.27, y0, tx0 + k * ad + 0.27, py) for k in range(1, 8)])
    kara = unary_union([box(tx0 + k * ad - 0.95, py - PIYANO * 0.52, tx0 + k * ad + 0.95, py) for k in (1, 2, 4, 5, 6)])
    piyano = tus.difference(cizgi).difference(kara).buffer(-0.25).buffer(0.25)
    piyano = unary_union([p for p in u.parcalar_(piyano) if p.area > 0.8])
    ped = ped.difference(kabuk.buffer(0.5))
    # EN genişliğine ölçekle
    x0, y0, x1, y1 = siluet.bounds
    k = EN / (x1 - x0)
    olc = lambda g: affinity.scale(affinity.translate(g, -(x0 + x1) / 2, -(y0 + y1) / 2), k, k, origin=(0, 0))
    return dict(siluet=olc(siluet), bas={a: olc(v) for a, v in yuz.items()}, bas_tum=olc(bas_tum), kabuk=olc(kabuk), levha=olc(levha), beyaz=olc(piyano), ped=olc(ped), siper=olc(siper))
