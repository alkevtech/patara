#!/usr/bin/env python3
"""Patara Elçisi rozeti, kaplumbağa biçimli: rozetin dış hattı Patara'nın silueti, kabuğundaki sarı levha ad alanı.

Dört renk (yuvarlak rozetle aynı filamentler): yeşil gövde; bej şapka, ad levhası ve pedler; beyaz gözler ve
piyano; siyah yüz çizgileri, kabuk kenarı ve yazılar. Ön yüz tablada basılır (model aynalı), renkler KAKMA mm
derinlikte. Arkada yuvarlak rozetle aynı ısıl perçin yuvası.

Kullanım:  python3 kaplumbaga.py     isimler.txt'teki her öğrenciye bir rozet + adı boş bırakılmış rozet
           (stl/kaplumbaga/ ve gorsel/ klasörlerine yazar). Yardımcılar uret.py'den gelir.
"""
import os
from functools import reduce

import cv2
import numpy as np
from PIL import Image
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import uret as u

TARZ = 'sevimli'                # 'sevimli': büyük başlı, iri gözlü çizim (sevimli.py) · 'kart': kartın ön yüzünün kopyası
EN = 58.0                       # rozetin genişliği (kol ucundan kol ucuna)
PX = (55, 1992, 45, 2304)       # görüntüde kartın sınırları (x0, x1, y0, y1)
S = EN / (PX[1] - PX[0])        # mm / piksel
KABUK_KENAR = 1.2               # kabuğun siyah kenarı
PIYANO = 0.26                   # kabuğun alttaki bu oranı piyano
PED_R = 1.25                    # kollardaki ped noktaları
# levhadaki yazılar: üstte unvan, ortada ad (boş rozette yok), altta takım
UNVAN = dict(yazi='PATARA ELÇİSİ', boy=2.9, dar=True, ara=0.14)
TAKIM = dict(yazi='#24230 AG ROBOTİK', boy=2.6, dar=True, ara=0.17)
AD = dict(boy=7.5, en_kucuk=3.2, pay=1.0, ara=0.7)
IGNE_Y = 4.0                    # iğnenin yüksekliği (kabuk merkezinin üstünde, dar boyna gelmeden)
PLAKA = dict(sutun=4, satir=3, dx=61.0, dy=70.0)
# kartın pedleri (STEP, mm) → görüntü
PEDLER = [(39.0, 87.4), (29.9, 86.1), (22.9, 79.3), (20.5, 71.4), (21.6, 62.6), (97.2, 87.4), (106.3, 86.1), (113.3, 79.3), (115.7, 71.4), (114.8, 62.6)]


def mm(px, py):
    """Görüntü pikseli → mm; başlangıç noktası kartın ortası, y yukarı."""
    return ((px - (PX[0] + PX[1]) / 2) * S, ((PX[2] + PX[3]) / 2 - py) * S)


def maske_cokgen(m):
    kont, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    k = max(kont, key=cv2.contourArea)[:, 0, :].astype(float)
    return Polygon([mm(x, y) for x, y in k]).buffer(0)


def yumusat(g, r):
    return g.buffer(r, resolution=16).buffer(-2 * r, resolution=16).buffer(r, resolution=16)


NOKTA = 0.47        # harf noktalarının gövdeye ve birbirine en az uzaklığı


def kalinlastir(g, w=0.44):
    """Memenin basamayacağı kadar ince yerleri (Ç ve Ş'nin kuyruğu gibi) w mm'ye yaklaştırır."""
    for _ in range(4):
        ince = unary_union([p for p in u.parcalar_(g.difference(g.buffer(-w / 2).buffer(w / 2 + 0.02))) if p.area > 0.05])
        if ince.is_empty:
            break
        g = g.union(ince.buffer(0.05))
    # İ, i, ö, ü noktaları harfin gövdesine yapışmasın: arada en az NOKTA mm
    p = sorted(u.parcalar_(g), key=lambda q: -q.area)
    out = []
    for q in p:
        alt = [h for h in out if h.bounds[0] - 0.1 < q.centroid.x < h.bounds[2] + 0.1 and h.centroid.y < q.centroid.y and q.distance(h) < NOKTA]
        out.append(affinity.translate(q, 0, NOKTA - min(q.distance(h) for h in alt)) if alt else q)
    # ö, ü'nün iki noktası birbirine yapışmasın
    for n, q in enumerate(out):
        for m in range(n):
            h = out[m]
            if q.area < 0.12 * p[0].area + 0.4 and h.area < 0.12 * p[0].area + 0.4 and abs(q.centroid.y - h.centroid.y) < 0.2 and q.distance(h) < NOKTA:
                k = (NOKTA - q.distance(h)) / 2 * (1 if q.centroid.x > h.centroid.x else -1)
                out[n], out[m] = affinity.translate(q, k, 0), affinity.translate(h, -k, 0)
                q = out[n]
    return unary_union(out)


_K = None


def kaplumbaga():
    """Bütün rozetlerde ortak bölgeler: siluet, baş renkleri, kabuk, levha, piyano, pedler."""
    global _K
    if _K is not None:
        return _K
    if TARZ == 'sevimli':
        import sevimli
        sevimli.yazi_tipi()
        _K = sevimli.ciz(UNVAN['yazi'], TAKIM['yazi'], lambda t, boy: satir_ciz(t, boy, True, 0.125))
        return _K
    im = np.asarray(Image.open(u.GORSEL).convert('RGBA')).astype(float)
    r, g, b, a = (im[..., i] for i in range(4))
    siluet = yumusat(maske_cokgen(a > 128), 0.7).buffer(0.35, resolution=16).simplify(0.02)    # testere dişleri gider, kollar biraz kalınlaşır
    # baş: yuvarlak rozetin renk ayırıcısı, bu rozetin ölçeğinde; şapkanın üstü ve iki yanı görüntüyle hizalanır
    u.BAS_EN = 980 * S
    bas = u.bas_bolgeleri()
    xs = np.where((a[:480] > 128).any(0))[0]
    hx0, hy1 = mm(xs.min(), PX[2]); hx1, _ = mm(xs.max(), PX[2])
    x0, _, x1, y1 = bas['bej'].bounds
    dx, dy = (hx0 + hx1) / 2 - (x0 + x1) / 2, hy1 - y1
    bas = {k: affinity.translate(v, dx, dy) for k, v in bas.items()}
    bas_tum = unary_union(list(bas.values()))
    # kabuk: başın altında, yeşil olmayan en büyük bölge
    yesil = (g > r + 12) & (g > b + 25)
    kab = (a > 128) & ~yesil
    kab[:830] = False
    kab = cv2.morphologyEx(kab.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    kab = cv2.morphologyEx(kab, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 81)))
    kabuk = yumusat(maske_cokgen(kab).convex_hull, 1.5).buffer(-0.8, resolution=24)
    kabuk = kabuk.intersection(siluet.buffer(-0.9)).difference(bas_tum.buffer(0.9))              # çenenin altında ince yeşil şerit kalsın
    kabuk = max(u.parcalar_(kabuk.buffer(-0.5).buffer(0.5)), key=lambda p: p.area)
    kabuk = yumusat(kabuk, 1.2).intersection(kabuk.buffer(0.3))                               # kenardaki küçük kırıklar gider
    ic = kabuk.buffer(-KABUK_KENAR, resolution=16)
    ic = max(u.parcalar_(ic.buffer(-0.6).buffer(0.6)), key=lambda p: p.area)
    ix0, iy0, ix1, iy1 = ic.bounds
    py = iy0 + (iy1 - iy0) * PIYANO
    levha = ic.intersection(box(ix0, py + 0.35, ix1, iy1))
    # piyano: sekiz beyaz tuş, aralarında siyah çizgi; siyah tuşlar do-re, re-mi, fa-sol, sol-la, la-si arasında
    tuslar = ic.intersection(box(ix0, iy0, ix1, py - 0.35))
    adim = (ix1 - ix0) / 8
    cizgi = unary_union([box(ix0 + k * adim - 0.27, iy0, ix0 + k * adim + 0.27, py) for k in range(1, 8)])
    kara = unary_union([box(ix0 + k * adim - 1.15, py - (py - iy0) * 0.5, ix0 + k * adim + 1.15, py) for k in (1, 2, 4, 5, 6)])
    beyaz = tuslar.difference(cizgi).difference(kara)
    beyaz = unary_union([p for p in u.parcalar_(beyaz.buffer(-0.25).buffer(0.25)) if p.area > 0.6])
    ped = unary_union([Point(mm(PX[0] + (x - 15.16) / 105.88 * (PX[1] - PX[0]), PX[3] - (y - 7.86) / 123.44 * (PX[3] - PX[2]))).buffer(PED_R, resolution=24) for x, y in PEDLER])
    _K = dict(siluet=siluet, bas=bas, bas_tum=bas_tum, kabuk=kabuk, levha=levha, beyaz=beyaz, ped=ped)
    return _K


def satir_ciz(t, boy, dar, ara=None):
    """Tek satır; harflerin tabanı y=0, yatayda ortalı."""
    parca, x = [], 0.0
    for ch in t:
        if ch == ' ':
            x += boy * 0.32
            continue
        p, w = u.harf(ch, boy, dar)
        parca.append(affinity.translate(p, x, 0))
        x += w + (ara if ara is not None else 0.09 if TARZ == 'sevimli' else 0.11) * boy
    g = unary_union(parca)
    if dar and TARZ == 'sevimli':                    # bu yazı tipinin dar sürümü yok: yatayda %86
        g = affinity.scale(g, 0.86, 1, origin=(0, 0))
    g = kalinlastir(g)
    return affinity.translate(g, -(g.bounds[0] + g.bounds[2]) / 2, 0)


def yazi_sigdir(satirlar, alan, y_ust, y_alt, boy, en_kucuk, dar):
    """Satırları y_alt–y_ust arasına ortalar; alana sığan en büyük boyu bulur. Satırlar arasında en az AD['ara'] mm kalır
    (üst satırın kuyrukları ile alt satırın noktaları birbirine değmez)."""
    cx = (alan.bounds[0] + alan.bounds[2]) / 2
    while boy >= en_kucuk - 1e-9:
        g = satir_ciz(satirlar[0], boy, dar)
        for t in satirlar[1:]:
            alt = satir_ciz(t, boy, dar)
            y = -boy * 1.2
            while affinity.translate(alt, 0, y).distance(g) < AD['ara']:
                y -= 0.05
            g = g.union(affinity.translate(alt, 0, y))
        orta = (y_ust + y_alt) / 2 - (g.bounds[1] + g.bounds[3]) / 2
        uyan = [dy for dy in np.arange(-8, 8.01, 0.2) if (q := affinity.translate(g, cx, orta + dy)).within(alan) and q.bounds[3] <= y_ust and q.bounds[1] >= y_alt]
        if uyan:                                      # sığdığı aralığın ortasına
            return affinity.translate(g, cx, orta + (uyan[0] + uyan[-1]) / 2), boy
        boy -= 0.1
    return None, 0


def iki_satir(satirlar, alan, tavan=6.2):
    """Sevimli rozet: her satır kendi genişliğine göre büyür (kısa ad büyük kalır), sonra ikisi birlikte alana sığana kadar küçülür."""
    en = (alan.bounds[2] - alan.bounds[0]) * 0.97
    secim = []
    for t in satirlar:
        for dar in (False, True):
            g = satir_ciz(t, 5.0, dar)
            b = min(tavan, 5.0 * en / (g.bounds[2] - g.bounds[0]))
            if b >= 5.2 or dar:
                break
        secim.append((t, b, dar))
    cx, cy = (alan.bounds[0] + alan.bounds[2]) / 2, (alan.bounds[1] + alan.bounds[3]) / 2
    for n in range(60):
        k = 0.985 ** n
        (t1, b1, d1), (t2, b2, d2) = secim
        g, alt = satir_ciz(t1, b1 * k, d1), satir_ciz(t2, b2 * k, d2)
        y = -b2 * k * 1.12
        while affinity.translate(alt, 0, y).distance(g) < AD['ara'] + 0.1:
            y -= 0.05
        g = g.union(affinity.translate(alt, 0, y))
        g = affinity.translate(g, cx, cy - (g.bounds[1] + g.bounds[3]) / 2)
        for dy in sorted(np.arange(-6, 6.01, 0.2), key=abs):          # ortaya en yakın yer
            q = affinity.translate(g, 0, dy)
            if q.within(alan):
                return q, (b1 * k, b2 * k)
    return None, 0


def levha_yazisi(isim=None):
    """Unvan ve takım yazısı sabit; aradaki boşluk ad içindir. isim yoksa o alan boş kalır. Döner: (yazı, ad, açıklama, ad alanı)."""
    levha = kaplumbaga()['levha']
    alan = levha.buffer(-0.9)
    cx = (levha.bounds[0] + levha.bounds[2]) / 2
    def sabit(o, ust):          # yazıyı alana sığdığı en üst (ust=True) ya da en alt yere koy
        g = u.yazi_duz(o['yazi'], cx, 0, o['boy'], aralik=o['ara'] * o['boy'], dar=o['dar'])
        ys = np.arange(levha.bounds[3], levha.bounds[1], -0.1) if ust else np.arange(levha.bounds[1], levha.bounds[3], 0.1)
        for y in ys:
            q = affinity.translate(g, 0, y)
            if q.within(alan):
                return q
        raise ValueError(o['yazi'] + ' levhaya sığmıyor')
    if TARZ == 'sevimli':        # unvan ve takım şapkada (sevimli.py); levha yalnızca ad içindir
        unvan = takim = Polygon()
    else:
        unvan, takim = sabit(UNVAN, True), sabit(TAKIM, False)
    y_ust = alan.bounds[3] if unvan.is_empty else unvan.bounds[1] - AD['pay']
    y_alt = (alan.bounds[1] if takim.is_empty else takim.bounds[3]) + (0 if takim.is_empty else AD['pay'])
    ad_alani = alan.intersection(box(-99, y_alt, 99, y_ust))
    if not isim:
        return kalinlastir(unary_union([unvan, takim])), None, 'boş', ad_alani
    elle = [t.strip() for t in isim.split('/')] if '/' in isim else None      # "Ad Ad2/Soyad": satır tam burada bölünür
    isim = isim.replace('/', ' ')
    kelime = isim.split()
    secenek = [([isim], False, 0.0), ([isim], True, 0.1)]
    if elle:
        secenek = [(elle, False, 0.0), (elle, True, 0.1)]
    elif len(kelime) > 1:
        bol = min(range(1, len(kelime)), key=lambda i: abs(len(' '.join(kelime[:i])) - len(' '.join(kelime[i:]))))
        cift = [' '.join(kelime[:bol]), ' '.join(kelime[bol:])]
        secenek += [(cift, False, 0.2), (cift, True, 0.3)]
    en_iyi = None
    for satirlar, dar, ceza in secenek:
        g, boy = yazi_sigdir(satirlar, alan, y_ust, y_alt, AD['boy'], AD['en_kucuk'], dar)
        if g is not None and (en_iyi is None or boy - ceza > en_iyi[0]):
            en_iyi = (boy - ceza, g, f"{len(satirlar)} satır, {'dar' if dar else 'normal'} yazı, {boy:.1f} mm")
    if TARZ == 'sevimli' and (elle or len(kelime) > 1):
        g, b = iki_satir(elle or cift, ad_alani)
        if g is not None and min(b) >= AD['en_kucuk']:
            en_iyi = (0, g, f'2 satır, {b[0]:.1f} / {b[1]:.1f} mm')
    if en_iyi is None:
        raise ValueError(f'"{isim}" sığmıyor; daha kısa yaz')
    ad = en_iyi[1]
    return unary_union([kalinlastir(unary_union([unvan, takim])), ad]), ad, en_iyi[2], ad_alani


def bolgeler(isim=None):
    """Önden görünüş: renk → çokgen (birbirine binmez); kalan her yer yeşil gövde."""
    k = kaplumbaga()
    yazi, ad, aciklama, ad_alani = levha_yazisi(isim)
    dis = k['siluet']
    siyah = unary_union([k['bas']['siyah'], k['kabuk'].difference(k['levha']).difference(k['beyaz']), yazi])
    beyaz = unary_union([k['bas']['beyaz'], k['beyaz']]).difference(siyah)
    bej = unary_union([k['bas']['bej'], k['levha'], k['ped']]).difference(siyah).difference(beyaz)
    tum = unary_union([siyah, beyaz, bej])                       # renkler arasındaki kıl payı boşluklar siyaha katılır
    siyah = siyah.union(tum.buffer(0.04).buffer(-0.04).difference(tum))
    return {'siyah': siyah.intersection(dis), 'beyaz': beyaz.intersection(dis), 'bej': bej.intersection(dis)}, ad, aciklama, ad_alani


def rozet(isim=None):
    renk, ad, aciklama, _ = bolgeler(isim)
    dis = affinity.scale(kaplumbaga()['siluet'], -1, 1, origin=(0, 0))
    ic = dis.buffer(-u.PAH, resolution=16)
    ayna = {k: affinity.scale(v, -1, 1, origin=(0, 0)) for k, v in renk.items()}
    kakma = {k: u.prizma(v.intersection(ic), 0, u.PAH) + u.prizma(v, u.PAH, u.KAKMA) for k, v in ayna.items()}
    govde = u.prizma(ic, 0, u.PAH) + u.prizma(dis, u.PAH, u.KALIN)
    for m in kakma.values():
        govde -= m
    govde += u.percin_yuvasi(IGNE_Y, u.KALIN)
    govde = max(govde.decompose(), key=lambda m: m.volume())     # hacmi olmayan çizgi artıklarını at
    return {'yesil': govde, **kakma}, renk, ad, aciklama


def onizleme(liste, yol, arka=True):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    rk = {k: tuple(c / 255 for c in v) for k, v in u.RENKLER.items()}
    n = len(liste) + (1 if arka else 0); sut = min(4, n); sat = (n + sut - 1) // sut
    fig, axs = plt.subplots(sat, sut, figsize=(3.4 * sut, 4.0 * sat), squeeze=False)
    from matplotlib.path import Path
    from matplotlib.patches import PathPatch
    def ciz(ax, g, c):
        for p in u.parcalar_(g):
            if isinstance(p, Polygon) and p.area > 0.01:
                ax.add_patch(PathPatch(Path.make_compound_path(*[Path(np.asarray(h.coords)) for h in [p.exterior, *p.interiors]]), fc=c, ec='none'))
    dis = kaplumbaga()['siluet']; x0, y0, x1, y1 = dis.bounds
    for ax in axs.flat:
        ax.set_aspect('equal'); ax.axis('off'); ax.set_xlim(x0 - 1, x1 + 1); ax.set_ylim(y0 - 1, y1 + 1)
    for ax, (isim, renk) in zip(axs.flat, liste):
        ciz(ax, dis, rk['yesil'])
        for ad in ('bej', 'beyaz', 'siyah'):
            ciz(ax, renk[ad], rk[ad])
        ax.set_title((isim or 'adı boş').replace('/', ' '), fontsize=11)
    if arka:
        ax = axs.flat[len(liste)]; i = u.IGNE
        ciz(ax, affinity.scale(dis, -1, 1, origin=(0, 0)), rk['yesil'])
        ax.fill(*box(-i['plaka'] / 2, IGNE_Y - i['en'] / 2, i['plaka'] / 2, IGNE_Y + i['en'] / 2).exterior.xy, fc='#cfd3d8', ec='#333', lw=1)
        for sx in (-1, 1):
            ax.add_patch(plt.Circle((sx * i['ara'] / 2, IGNE_Y), 1.5, fc=rk['yesil'], ec='#222', lw=1))
        ax.set_title('arka: iğne plakası', fontsize=11)
    plt.savefig(yol, dpi=170, bbox_inches='tight', facecolor='white')
    plt.close(fig)


def plaka_yaz(rozetler, ad):
    P = PLAKA
    yer = [(128 + (c - (P['sutun'] - 1) / 2) * P['dx'], 8 + P['dy'] / 2 + s * P['dy']) for s in range(P['satir']) for c in range(P['sutun'])]
    u.yaz_3mf([(k, reduce(lambda a, b: a + b, [r[k].translate([x, y, 0]) for r, (x, y) in zip(rozetler, yer)])) for k in rozetler[0]], ad)


if __name__ == '__main__':
    klasor = os.path.join(u.KLASOR, 'stl', 'kaplumbaga')
    os.makedirs(klasor, exist_ok=True)
    for f in os.listdir(klasor):
        if f.endswith('.3mf'):
            os.remove(os.path.join(klasor, f))
    bos, renk, _, _ = rozet()
    u.yaz_3mf(list(bos.items()), 'kaplumbaga/kaplumbaga-bos.3mf')
    plaka_yaz([bos] * 12, 'kaplumbaga/kaplumbaga-bos-x12-a1.3mf')
    liste, isimli = [(None, renk)], []
    for isim in u.isim_oku():
        p, r, _, aciklama = rozet(isim)
        u.yaz_3mf(list(p.items()), f'kaplumbaga/kaplumbaga-{u.dosya_adi(isim)}.3mf')
        isimli.append(p); liste.append((isim, r)); print(f'  {isim}: {aciklama}')
    for k in range(0, len(isimli), 12):
        plaka_yaz(isimli[k:k + 12], f'kaplumbaga/kaplumbaga-isimli-plaka-{k // 12 + 1}-a1.3mf')
    onizleme(liste, os.path.join(u.KLASOR, 'gorsel', 'kaplumbaga-onizleme.png'))
