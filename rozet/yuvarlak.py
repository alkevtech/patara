#!/usr/bin/env python3
"""Patara Elçisi rozeti, yuvarlak ve isim bantlı: yeşil çemberde beyaz yazılar, ortada kartın ön yüzündeki Patara,
altında boydan boya bej isim bandı. Dört renk (beyaz gövde, yeşil, bej, siyah), ön yüz tablada (model aynalı),
arkası dümdüz: yapışkanlı iğne yapıştırılır.

Kullanım:  python3 yuvarlak.py     adı boş rozet + isimler.txt'teki her öğrenciye bir rozet (stl/yuvarlak/, gorsel/)
Satırı kendin bölmek için: Ad Ad2/Soyad. Öğrenci adlı çıktılar herkese açık depoya konmaz.
"""
import os
from functools import reduce

import numpy as np
from shapely import affinity
from shapely.geometry import Point, box
from shapely.ops import unary_union

import kaplumbaga as k
import uret as u

k.TARZ = 'kart'                 # ortak yazı yardımcıları Instrument Sans ile çalışsın
R = 30.0                        # rozetin yarıçapı
KENAR = 1.1                     # en dışta, bandın da kesmediği yeşil halka
CEMBER_IC = 22.4                # yeşil çemberin iç yarıçapı
HALKA = 0.8                     # çemberin iç kenarındaki bej halka
UST = dict(yazi='PATARA ELÇİSİ', boy=3.45, aralik=0.85)
ALT = dict(yazi='#24230 AG ROBOTİK', boy=2.8, aralik=0.38)
BANT = dict(y0=-15.4, y1=-5.0, cizgi=0.8)
BAS = dict(alt=-4.9, ust=20.8)
KONTUR = 0.6                    # Patara'nın çevresindeki ve şapkanın altındaki siyah çizgi  # başın oturduğu yükseklik aralığı
PERCIN = False                  # True: arkada ısıl perçin pimleri (IGNE_Y yüksekliğinde); False: dümdüz, yapışkanlı iğne için
IGNE_Y = 8.0
PLAKA = dict(sutun=4, satir=3, adim=62.0)
_O = None


def ortak():
    """Bütün rozetlerde aynı olan bölgeler."""
    global _O
    if _O is not None:
        return _O
    daire = lambda r: Point(0, 0).buffer(r, resolution=128)
    olcek = (BAS['ust'] - BAS['alt']) / 27.2                       # başın 34 mm'lik çizimde yüksekliği 27,2 mm
    u.BAS_EN = 34.0 * olcek
    bas = u.bas_bolgeleri()
    x0, y0, x1, y1 = unary_union(list(bas.values())).bounds
    bas = {a: affinity.translate(g, -(x0 + x1) / 2, BAS['alt'] - y0) for a, g in bas.items()}
    bant = box(-R, BANT['y0'], R, BANT['y1']).intersection(daire(R - KENAR))
    cizgi = bant.difference(box(-R, BANT['y0'] + BANT['cizgi'], R, BANT['y1'] - BANT['cizgi']))
    orta = (R - 0.9 + CEMBER_IC + HALKA) / 2                       # çemberdeki yazıların orta çizgisi
    harf = u.harf                                                 # ince kuyruk ve noktalar döndürülmeden önce düzeltilir
    def harf_(ch, boy, dar=False):
        p, w = harf(ch, boy, dar)
        return k.kalinlastir(p), w
    u.harf = harf_
    ust = u.yay_yazi(UST['yazi'], UST['boy'], orta - UST['boy'] / 2 + 0.36, UST['aralik'], ust=True, delik=0.12, yumusak=0.05)
    alt = u.yay_yazi(ALT['yazi'], ALT['boy'], orta + ALT['boy'] / 2, ALT['aralik'], ust=False, delik=0.12, yumusak=0.05)
    u.harf = harf
    # unvanın iki ucunda birer yıldız
    yildiz = lambda th: affinity.translate(_yildiz(1.7), orta * np.cos(th), orta * np.sin(th))
    aci = max(np.degrees(np.arctan2(abs(ust.bounds[0]), ust.bounds[1])), 0)
    yildizlar = unary_union([yildiz(np.pi / 2 + s * np.radians(aci + 11)) for s in (-1, 1)])
    yazi = unary_union([ust, alt, yildizlar])
    cember = daire(R).difference(daire(CEMBER_IC + HALKA)).difference(yazi)
    halka = daire(CEMBER_IC + HALKA).difference(daire(CEMBER_IC))
    # Patara'nın konturu ve şapkanın kenar çizgisi
    tum = unary_union(list(bas.values())).buffer(0.05).buffer(-0.05)
    kontur = tum.buffer(KONTUR, resolution=16).difference(tum)
    kontur = kontur.union(bas['bej'].buffer(-0.7, resolution=16).buffer(1.4, resolution=16).buffer(-0.7, resolution=16).boundary.intersection(tum.buffer(-0.4)).buffer(KONTUR * 0.42))
    # bandın altında kartın piyanosu
    py0, py1 = -CEMBER_IC, BANT['y0']
    ic = daire(CEMBER_IC - 0.05).intersection(box(-R, py0, R, py1))
    en = 2 * np.sqrt(CEMBER_IC ** 2 - py1 ** 2); adim = en / 8
    piyano = unary_union([box(-en / 2 + i * adim - 0.27, py0, -en / 2 + i * adim + 0.27, py1) for i in range(1, 8)]
                         + [box(-en / 2 + i * adim - 0.95, py1 - 3.3, -en / 2 + i * adim + 0.95, py1) for i in (1, 2, 4, 5, 6)]).intersection(ic)
    _O = dict(kontur=kontur, piyano=piyano, disk=daire(R), bas=bas, bant=bant, cizgi=cizgi, yazi=yazi, cember=cember, halka=halka, ust=ust, alt=alt, yildizlar=yildizlar)
    return _O


def _yildiz(r):
    from shapely.geometry import Polygon
    a = [np.pi / 2 + i * np.pi / 5 for i in range(10)]
    return Polygon([((r if i % 2 == 0 else r * 0.5) * np.cos(t), (r if i % 2 == 0 else r * 0.5) * np.sin(t)) for i, t in enumerate(a)])


def isim_yazisi(isim):
    """Ad banda sığan en büyük boyda, tek satır; normal yazı küçük kalırsa dar yazı. Çok uzun adda ya da "Ad/Soyad"
    yazılırsa iki satır."""
    y0, y1 = BANT['y0'] + BANT['cizgi'] + 0.7, BANT['y1'] - BANT['cizgi'] - 0.7
    alan = Point(0, 0).buffer(R - KENAR - 1.2, resolution=128).intersection(box(-R, y0, R, y1))
    en_iyi = None
    if '/' not in isim:
        for dar, ceza in ((False, 0.0), (True, 0.6)):               # dar yazı ancak belirgin büyütüyorsa
            g, boy = k.yazi_sigdir([isim], alan, y1, y0, 6.6, 3.6, dar)
            if g is not None and (en_iyi is None or boy - ceza > en_iyi[0]):
                en_iyi = (boy - ceza, g, f"1 satır, {'dar' if dar else 'normal'} yazı, {boy:.1f} mm")
    if en_iyi is None:
        w = isim.replace('/', ' ').split()
        satir = [t.strip() for t in isim.split('/')] if '/' in isim else [' '.join(w[:-1]), w[-1]]
        g, b = k.iki_satir(satir, alan, tavan=4.6)
        if g is None or min(b) < 2.8:
            raise ValueError(f'"{isim}" banda sığmıyor; daha kısa yaz')
        en_iyi = (0, g, f'2 satır, {b[0]:.1f} / {b[1]:.1f} mm')
    # büyük harfler bandın ortasına gelsin (kuyruklu harfler satırı yukarı itmesin)
    return en_iyi[1], en_iyi[2]


def bolgeler(isim=None):
    o = ortak()
    bas = o['bas']
    ad, aciklama = isim_yazisi(isim) if isim else (None, 'boş')
    bant = o['bant']
    bas = {a: g.difference(bant) for a, g in bas.items()}
    siyah = unary_union([bas['siyah'], o['cizgi'], o['kontur'].difference(bant), o['piyano']] + ([ad] if ad is not None else []))
    # çene ile bant arasında memenin sığmadığı sivri aralık siyahla dolar
    bos = box(-12, BANT['y1'] - 0.05, 12, BANT['y1'] + 1.5).difference(unary_union([siyah, *bas.values(), bant]))
    siyah = siyah.union(unary_union([p for p in u.parcalar_(bos.difference(bos.buffer(-0.3).buffer(0.32))) if p.area > 0.1]))
    yesil = unary_union([o['cember'].difference(bant), bas['yesil']]).difference(siyah)
    bej = unary_union([o['halka'].difference(bant), bant, bas['bej']]).difference(siyah).difference(yesil)
    return {'yesil': yesil, 'bej': bej, 'siyah': siyah}, ad, aciklama


def rozet(isim=None):
    renk, ad, aciklama = bolgeler(isim)
    ayna = lambda g: affinity.scale(g, -1, 1, origin=(0, 0))
    disk = ortak()['disk']
    ic = disk.buffer(-u.PAH, resolution=128)
    kakma = {a: u.prizma(ayna(g).intersection(ic), 0, u.PAH) + u.prizma(ayna(g), u.PAH, u.KAKMA) for a, g in renk.items()}
    govde = u.prizma(ic, 0, u.PAH) + u.prizma(disk, u.PAH, u.KALIN)
    for m in kakma.values():
        govde -= m
    if PERCIN:
        govde += u.percin_yuvasi(IGNE_Y, u.KALIN)
    govde = reduce(lambda a, b: a + b, [m for m in govde.decompose() if m.volume() > 0.001])
    return {'beyaz': govde, **kakma}, renk, ad, aciklama


def onizleme(liste, yol):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.patches import PathPatch
    from matplotlib.path import Path
    rk = {a: tuple(c / 255 for c in v) for a, v in u.RENKLER.items()}
    sut = min(3, len(liste)); sat = (len(liste) + sut - 1) // sut
    fig, axs = plt.subplots(sat, sut, figsize=(4 * sut, 4 * sat), squeeze=False)
    for ax in axs.flat:
        ax.set_aspect('equal'); ax.axis('off'); ax.set_xlim(-R - 1, R + 1); ax.set_ylim(-R - 1, R + 1)
    for ax, renk in zip(axs.flat, liste):
        for g, c in [(ortak()['disk'], 'beyaz')] + [(renk[a], a) for a in ('yesil', 'bej', 'siyah')]:
            for p in u.parcalar_(g):
                if p.geom_type == 'Polygon' and p.area > 0.01:
                    ax.add_patch(PathPatch(Path.make_compound_path(*[Path(np.asarray(h.coords)) for h in [p.exterior, *p.interiors]]), fc=rk[c], ec='none'))
    plt.tight_layout()
    plt.savefig(yol, dpi=150, bbox_inches='tight', facecolor='white')
    plt.close(fig)


def plaka_yaz(rozetler, ad):
    P = PLAKA
    yer = [(128 + (c - (P['sutun'] - 1) / 2) * P['adim'], 7 + P['adim'] / 2 + s * P['adim']) for s in range(P['satir']) for c in range(P['sutun'])]
    u.yaz_3mf([(a, reduce(lambda x, y: x + y, [r[a].translate([x, y, 0]) for r, (x, y) in zip(rozetler, yer)])) for a in rozetler[0]], ad)


if __name__ == '__main__':
    os.makedirs(os.path.join(u.KLASOR, 'stl', 'yuvarlak'), exist_ok=True)
    bos, renk, _, _ = rozet()
    u.yaz_3mf(list(bos.items()), 'yuvarlak/yuvarlak-bos.3mf')
    plaka_yaz([bos] * 12, 'yuvarlak/yuvarlak-bos-x12-a1.3mf')
    liste, isimli = [renk], []
    for isim in u.isim_oku():
        p, r, _, aciklama = rozet(isim)
        u.yaz_3mf(list(p.items()), f'yuvarlak/yuvarlak-{u.dosya_adi(isim)}.3mf')
        isimli.append(p); liste.append(r); print(f'  {isim}: {aciklama}')
    for n in range(0, len(isimli), 12):
        plaka_yaz(isimli[n:n + 12], f'yuvarlak/yuvarlak-isimli-plaka-{n // 12 + 1}-a1.3mf')
    onizleme(liste, os.path.join(u.KLASOR, 'gorsel', 'yuvarlak-onizleme.png'))
