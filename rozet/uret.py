#!/usr/bin/env python3
"""Patara Elçisi rozeti: çok renkli 3B baskı (Bambu A1 + AMS lite, 4 renk).

Ön yüz: şapkalı Patara kaplumbağasının başı (kartın ön yüz görüntüsünden renklere ayrılarak), altta yay üzerinde
"PATARA ELÇİSİ", üstte takım adı, kenarda çerçeve. Arka yüz: yapıştırmalı rozet iğnesi için yuva.

Renk parçaları (3MF içinde tek nesnenin parçaları; dilimleyicide her birine bir filament ata):
  beyaz : disk (zemin) + göz akları   yesil : baş + çerçeve   bej : şapka   siyah : göz bebekleri, ağız, çizgiler, yazılar

Kullanım:  python3 uret.py     (gereken: numpy shapely manifold3d trimesh fonttools pillow opencv-python-headless)
"""
import math
import os
import zipfile
from functools import reduce

import cv2
import numpy as np
import trimesh
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from manifold3d import CrossSection, Manifold
from PIL import Image
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

KLASOR = os.path.dirname(os.path.abspath(__file__))
KOK = os.path.join(KLASOR, '..')
GORSEL = os.path.join(KOK, 'assets', 'board-front.webp')
FONT = os.path.join(KOK, 'assets', 'fonts', 'InstrumentSans-Variable.ttf')

# ---------------------------------------------------------------- ölçüler (mm)
CAP = 56.0                 # rozet çapı
CERCEVE = 2.0              # kenardaki yeşil çerçevenin genişliği
ZEMIN = 2.4                # disk kalınlığı
KABARTMA = 0.8             # baş, yazılar ve çerçeve diskin bu kadar üstünde (4 katman)
BAS_EN = 34.0              # kaplumbağa başının (şapka dahil) genişliği
BAS_MERKEZ = (0.0, 2.0)
YAZI_ALT = dict(yazi='PATARA ELÇİSİ', boy=4.6, taban_r=23.8, aralik=0.55)
YAZI_UST = dict(yazi='#24230 AG ROBOTİK', boy=3.2, taban_r=21.0, aralik=0.45)
IGNE = dict(boy=27.0, en=6.4, derin=1.0, y=8.0)   # 25 mm yapıştırmalı rozet iğnesi (plaka ~25 x 5 mm) için yuva
EN_INCE = 0.5              # bundan ince renk ayrıntısı basılmaz, komşu renge katılır
PLAKA = dict(sutun=4, satir=3, adim=60.0)        # A1 tablasına 12 rozet + temizleme kulesi

RENKLER = {'beyaz': (245, 245, 240), 'yesil': (61, 138, 58), 'bej': (226, 190, 120), 'siyah': (25, 25, 25)}


# ---------------------------------------------------------------- yardımcılar
def parcalar_(g):
    if g.is_empty:
        return []
    return list(g.geoms) if hasattr(g, 'geoms') else [g]


def cs(geom):
    loops = []
    for p in parcalar_(geom):
        if not isinstance(p, Polygon) or p.area < 1e-4:
            continue
        ext = np.array(p.exterior.coords[:-1])
        if not p.exterior.is_ccw:
            ext = ext[::-1]
        loops.append(ext)
        for r in p.interiors:
            it = np.array(r.coords[:-1])
            if Polygon(it).exterior.is_ccw:
                it = it[::-1]
            loops.append(it)
    return CrossSection(loops)


def prizma(geom, z0, z1):
    if geom.is_empty or z1 <= z0:
        return Manifold()
    return cs(geom).extrude(z1 - z0).translate((0, 0, z0))


# ---------------------------------------------------------------- kaplumbağa başı: görüntüden renk bölgeleri
def bas_bolgeleri(hata_ayikla=False):
    """Kartın ön yüz görüntüsünden şapkalı başı keser, her pikseli dört renkten birine atar, çok ince ayrıntıları
    komşu renge katar ve her rengin çokgenini mm cinsinden döndürür (renkler birbirine değer, üst üste binmez)."""
    im = np.asarray(Image.open(GORSEL).convert('RGBA')).astype(float)[0:830, 520:1500]
    r, g, b, a = (im[..., i] for i in range(4))
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    mx, mn = im[..., :3].max(-1), im[..., :3].min(-1)
    sat = (mx - mn) / (mx + 1e-6)
    ic = a > 128
    # yalnızca baş + şapka: en büyük bağlı parça (köşelerdeki kol uçları ve kabuk dışarıda kalır)
    n, etiket, ist, _ = cv2.connectedComponentsWithStats(ic.astype(np.uint8), 8)
    ic = etiket == (1 + np.argmax(ist[1:, cv2.CC_STAT_AREA]))
    ic = cv2.morphologyEx(ic.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(bool)

    # her piksel en yakın örnek renge: yeşil, siyah, beyaz, şapka bejı (kahverengi kayış şapkaya, kırmızı yanak yeşile)
    ornek = np.array([[250, 250, 248], [62, 140, 40], [225, 192, 135], [25, 25, 25], [110, 70, 40], [215, 60, 60]], float)
    karsilik = np.array([0, 1, 2, 3, 2, 1])   # kayış rozet boyunda seçilmez: şapkayla aynı renk
    d = ((im[..., None, :3] - ornek[None, None]) ** 2).sum(-1)
    sinif = np.where(ic, karsilik[np.argmin(d, axis=-1)], -1)
    sinif[ic & (lum < 72) & ~(r > g + 15)] = 3                                    # koyu (ağız, burun ~66) -> siyah; başın kenarı (~85) yeşil, kahverengi kayış şapka kalır
    # şapkanın altına kadar her sütunda yeşil görünen pikseller (kayışın kenar yumuşatması) şapkaya katılır
    n, et, ist, _ = cv2.connectedComponentsWithStats((sinif == 2).astype(np.uint8), 8)
    sapka = et == 1 + np.argmax(ist[1:, cv2.CC_STAT_AREA])                       # yalnızca şapkanın kendisi
    alt = np.where(sapka.any(0), sapka.shape[0] - 1 - np.argmax(sapka[::-1], axis=0), -1)
    satir = np.arange(sinif.shape[0])[:, None]
    sinif[(sinif == 1) & (satir < alt[None, :])] = 2
    # şapkanın dış zarfının içi tamamen şapka rengi (kayışın koyu kenarları, perçinler rozet boyunda basılamaz)
    kont, _ = cv2.findContours(sapka.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    zarf = np.zeros(sapka.shape, np.uint8)
    cv2.fillPoly(zarf, [cv2.convexHull(max(kont, key=cv2.contourArea))], 1)
    sinif[ic & (zarf > 0) & (sinif != 0)] = 2
    yanak = (r > 190) & (r - g > 90) & (b < 130)                                   # pembe-kırmızı yanak (kahverengi kayış değil)
    yanak = cv2.dilate(yanak.astype(np.uint8), np.ones((25, 25), np.uint8)).astype(bool)
    sinif[ic & yanak & (sinif != 0)] = 1                                         # yanaklar ve çevresindeki halka -> yeşil

    mm_px = BAS_EN / im.shape[1]
    ince_px = max(3, int(round(EN_INCE / mm_px)))
    # çok ince çizgileri ve minik lekeleri temizle, boşalan pikselleri en yakın renge ver
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (ince_px, ince_px))
    temiz = []
    for c in range(4):
        m = cv2.morphologyEx((sinif == c).astype(np.uint8), cv2.MORPH_OPEN, k)
        n, et, ist, _ = cv2.connectedComponentsWithStats(m, 8)
        for i in range(1, n):
            if ist[i, cv2.CC_STAT_AREA] * mm_px ** 2 < 0.35:
                m[et == i] = 0
        temiz.append(m)
    # yeşil yalnızca başın kendisi (şapkadaki kayışın çevresindeki yeşil kırıntılar şapkaya katılır)
    n, et, ist, _ = cv2.connectedComponentsWithStats(temiz[1], 8)
    if n > 1:
        temiz[1] = (et == 1 + np.argmax(ist[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    # beyaz yalnızca gözlerde: şapkaya değen beyaz lekeler (parlaklık) şapkaya katılır
    sapka_yakin = cv2.dilate(temiz[2], np.ones((7, 7), np.uint8))
    n, et, ist, _ = cv2.connectedComponentsWithStats(temiz[0], 8)
    for i in range(1, n):
        if (sapka_yakin[et == i] > 0).any() and ist[i, cv2.CC_STAT_AREA] * mm_px ** 2 < 3.0:
            temiz[0][et == i] = 0
    uzak = np.stack([cv2.distanceTransform(1 - m, cv2.DIST_L2, 5) for m in temiz])
    son = np.where(ic, np.argmin(uzak, axis=0), -1)

    if hata_ayikla:
        return sinif, son
    h = im.shape[0]
    adlar = ['beyaz', 'yesil', 'bej', 'siyah']
    cokgen = {}
    for c, ad in enumerate(adlar):
        m = (son == c).astype(np.uint8)
        kont, hiy = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        polys = []
        if hiy is not None:
            for i, kk in enumerate(kont):
                if hiy[0][i][3] != -1 or len(kk) < 3:
                    continue
                delikler = [kont[j][:, 0, :] for j in range(len(kont)) if hiy[0][j][3] == i and len(kont[j]) >= 3]
                polys.append(Polygon(kk[:, 0, :], delikler).buffer(0))
        p = unary_union(polys)
        p = affinity.scale(p, mm_px, -mm_px, origin=(0, 0))
        cokgen[ad] = p
    tum = unary_union(list(cokgen.values()))
    minx, miny, maxx, maxy = tum.bounds
    # görüntüde baş kabuğa karışır, kesim düz kalır: alt köşeleri çene gibi yuvarlat
    yesil_b = cokgen['yesil'].bounds
    yari = (yesil_b[2] - yesil_b[0]) / 2
    cene = affinity.scale(Point(0, 0).buffer(1, resolution=64), yari * 1.02, (maxy - miny) * 0.36)
    cene = affinity.translate(cene, (yesil_b[0] + yesil_b[2]) / 2, miny + (maxy - miny) * 0.36)
    kes = unary_union([box(minx - 1, miny + (maxy - miny) * 0.36, maxx + 1, maxy + 1), cene])
    cokgen = {k: v.intersection(kes) for k, v in cokgen.items()}
    tum = unary_union(list(cokgen.values()))
    minx, miny, maxx, maxy = tum.bounds
    dx, dy = BAS_MERKEZ[0] - (minx + maxx) / 2, BAS_MERKEZ[1] - (miny + maxy) / 2
    # piksel sınırlarındaki ince boşlukları kapat; öncelik sırasıyla üst üste binmeyi kaldır
    sonuc, alinan = {}, Polygon()
    for ad in ['siyah', 'beyaz', 'bej', 'yesil']:
        p = affinity.translate(cokgen[ad], dx, dy).buffer(0.03, join_style=2).simplify(0.03)
        p = p.difference(alinan).buffer(0)
        p = unary_union([q for q in parcalar_(p) if q.area > 0.05])
        sonuc[ad] = p
        alinan = alinan.union(p)
    return sonuc


# ---------------------------------------------------------------- yay üzerinde yazı
_FONT = None


def harf(ch, boy):
    """Bir harfin çokgeni: taban çizgisi y=0, sol kenar x=0. Döner: (çokgen, ilerleme)."""
    global _FONT
    if _FONT is None:
        f = TTFont(FONT)
        _FONT = instantiateVariableFont(f, {'wght': 700, 'wdth': 100}, inplace=False) if 'fvar' in f else f
    f = _FONT
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    olcek = boy / (f['OS/2'].sCapHeight or f['head'].unitsPerEm * 0.7)
    g = cmap[ord(ch)]
    pen = DecomposingRecordingPen(gs)
    gs[g].draw(pen)
    konturlar, cur = [], []
    for op, args in pen.value:
        if op == 'moveTo':
            cur = [args[0]]
        elif op == 'lineTo':
            cur.append(args[0])
        elif op == 'qCurveTo':
            ctrl, son = list(args[:-1]), args[-1]
            seq = [cur[-1]]
            for i, c in enumerate(ctrl):
                nxt = son if i == len(ctrl) - 1 else ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2)
                a0 = seq[-1]
                for t in np.linspace(0, 1, 7)[1:]:
                    seq.append(((1 - t) ** 2 * a0[0] + 2 * (1 - t) * t * c[0] + t * t * nxt[0],
                                (1 - t) ** 2 * a0[1] + 2 * (1 - t) * t * c[1] + t * t * nxt[1]))
            cur.extend(seq[1:])
        elif op == 'curveTo':
            p0 = cur[-1]
            c1, c2, e = args
            for t in np.linspace(0, 1, 9)[1:]:
                cur.append(tuple((1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * e[i] for i in range(2)))
        elif op in ('closePath', 'endPath'):
            if len(cur) > 2:
                konturlar.append([(px * olcek, py * olcek) for px, py in cur])
            cur = []
    # sarma yönü kuralı: yazı tipi harfleri üst üste binen parçalardan kurabilir (E, L, İ); aynı yöndekiler
    # birleşir, ters yöndekiler (A'nın, 4'ün iç boşluğu) çıkarılır
    if not konturlar:
        return Polygon(), f['hmtx'][g][0] * olcek
    alan = [Polygon(k).exterior.is_ccw for k in konturlar]
    buyuk = max(range(len(konturlar)), key=lambda i: abs(Polygon(konturlar[i]).area))
    dis = unary_union([Polygon(k).buffer(0) for k, y in zip(konturlar, alan) if y == alan[buyuk]])
    ic = unary_union([Polygon(k).buffer(0) for k, y in zip(konturlar, alan) if y != alan[buyuk]])
    return dis.difference(ic), f['hmtx'][g][0] * olcek


def yay_yazi(yazi, boy, taban_r, aralik, ust):
    """Yazıyı çemberin üstüne (ust=True: soldan sağa saat yönünde, harflerin tepesi dışa) ya da altına
    (harflerin tepesi merkeze, soldan sağa saatin tersine) dizer."""
    harfler = [harf(ch, boy) for ch in yazi]
    r_orta = taban_r + boy / 2 if ust else taban_r - boy / 2         # harflerin ortasından geçen çember
    toplam = sum(w for _, w in harfler) + aralik * (len(harfler) - 1)
    aci = (toplam / r_orta)                                           # radyan
    parca, s = [], 0.0
    for (p, w) in harfler:
        orta = s + w / 2
        if ust:
            th = math.pi / 2 + aci / 2 - orta / r_orta
            q = affinity.translate(p, -w / 2, 0)
            q = affinity.rotate(q, math.degrees(th) - 90, origin=(0, 0))
            q = affinity.translate(q, taban_r * math.cos(th), taban_r * math.sin(th))
        else:
            th = -math.pi / 2 - aci / 2 + orta / r_orta
            q = affinity.translate(p, -w / 2, 0)
            q = affinity.rotate(q, math.degrees(th) + 90, origin=(0, 0))
            q = affinity.translate(q, taban_r * math.cos(th), taban_r * math.sin(th))
        parca.append(q)
        s += w + aralik
    g = unary_union(parca).buffer(0.2, resolution=8).buffer(-0.2, resolution=8)
    return unary_union([Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area >= 0.3]) for q in parcalar_(g)])


# ---------------------------------------------------------------- rozet
def rozet():
    R = CAP / 2
    disk = Point(0, 0).buffer(R, resolution=128)
    cerceve = disk.difference(Point(0, 0).buffer(R - CERCEVE, resolution=128))
    bas = bas_bolgeleri()
    yazi = unary_union([yay_yazi(**YAZI_ALT, ust=False), yay_yazi(**YAZI_UST, ust=True)])
    i = IGNE
    igne = box(-i['boy'] / 2, i['y'] - i['en'] / 2, i['boy'] / 2, i['y'] + i['en'] / 2).buffer(0.8).buffer(-0.8)
    z0, z1 = ZEMIN, ZEMIN + KABARTMA
    # alt kenar 0,4 mm pahlı (ilk katman taşmasın), iğne yuvası alttan
    zemin = prizma(disk.buffer(-0.4), 0, 0.4) + prizma(disk, 0.4, z0)
    zemin -= prizma(igne, -1, i['derin'])
    parcalar = {
        'beyaz': zemin + prizma(bas['beyaz'], z0, z1),
        'yesil': prizma(cerceve, z0, z1) + prizma(bas['yesil'], z0, z1),
        'bej': prizma(bas['bej'], z0, z1),
        'siyah': prizma(unary_union([bas['siyah'], yazi.difference(unary_union(list(bas.values())))]), z0, z1),
    }
    return parcalar, bas, yazi, igne


def yaz_3mf(parcalar, ad):
    nesneler, bilesen = [], []
    for i, (parca_ad, m) in enumerate(parcalar, start=1):
        mesh = m.to_mesh()
        v, f = mesh.vert_properties[:, :3], mesh.tri_verts
        vs = ''.join(f'<vertex x="{x:.5f}" y="{y:.5f}" z="{z:.5f}"/>' for x, y, z in v)
        ts = ''.join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in f)
        nesneler.append(f'<object id="{i}" name="{parca_ad}" type="model"><mesh><vertices>{vs}</vertices>'
                        f'<triangles>{ts}</triangles></mesh></object>')
        bilesen.append(f'<component objectid="{i}"/>')
    kok = len(parcalar) + 1
    model = ('<?xml version="1.0" encoding="UTF-8"?>\n'
             '<model unit="millimeter" xml:lang="tr" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
             f'<resources>{"".join(nesneler)}<object id="{kok}" name="{ad[:-4]}" type="model"><components>{"".join(bilesen)}</components></object></resources>'
             f'<build><item objectid="{kok}"/></build></model>')
    tur = ('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
           '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
           '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    with zipfile.ZipFile(os.path.join(KLASOR, 'stl', ad), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', tur)
        z.writestr('_rels/.rels', rels)
        z.writestr('3D/3dmodel.model', model)
    print(f'{ad}: {len(parcalar)} parça')


def yaz_stl(m, ad):
    mesh = m.to_mesh()
    trimesh.Trimesh(mesh.vert_properties[:, :3], mesh.tri_verts, process=False).export(os.path.join(KLASOR, 'stl', ad))


def onizleme(bas, yazi, igne, yol):
    """Önden ve arkadan düz görünüş (renkler dilimleyicide atanacak filamentlerin yaklaşığı)."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    R = CAP / 2
    fig, axs = plt.subplots(1, 2, figsize=(10, 5.2))
    renk = {k: tuple(c / 255 for c in v) for k, v in RENKLER.items()}

    def ciz(ax, g, c):
        for p in parcalar_(g):
            ax.fill(*p.exterior.xy, fc=c, ec='none')
            for h in p.interiors:
                ax.fill(*h.xy, fc=renk['beyaz'], ec='none')
    for ax in axs:
        ax.set_aspect('equal'); ax.axis('off'); ax.set_xlim(-R - 2, R + 2); ax.set_ylim(-R - 2, R + 2)
    on = axs[0]
    on.add_patch(plt.Circle((0, 0), R, fc=renk['beyaz'], ec='#bbb', lw=0.5))
    on.add_patch(plt.Circle((0, 0), R - CERCEVE / 2, fc='none', ec=renk['yesil'], lw=CERCEVE * 4.6))
    for ad in ['yesil', 'bej', 'beyaz', 'siyah']:
        ciz(on, bas[ad], renk[ad])
    ciz(on, yazi, renk['siyah'])
    on.set_title('ön', fontsize=11)
    arka = axs[1]
    arka.add_patch(plt.Circle((0, 0), R, fc=renk['beyaz'], ec='#bbb', lw=0.5))
    p = affinity.scale(igne, -1, 1, origin=(0, 0))
    arka.fill(*p.exterior.xy, fc='#ddd', ec='#888', lw=0.8)
    arka.text(0, IGNE['y'] - 7, f'rozet iğnesi yuvası\n{IGNE["boy"]:.0f} × {IGNE["en"]:.1f} × {IGNE["derin"]:.1f} mm',
              ha='center', va='top', fontsize=9, color='#555')
    arka.set_title('arka', fontsize=11)
    plt.savefig(yol, dpi=170, bbox_inches='tight', facecolor='white')


if __name__ == '__main__':
    os.makedirs(os.path.join(KLASOR, 'stl'), exist_ok=True)
    os.makedirs(os.path.join(KLASOR, 'gorsel'), exist_ok=True)
    parcalar, bas, yazi, igne = rozet()
    for ad, m in parcalar.items():
        yaz_stl(m, f'patara-elcisi-rozet-{ad}.stl')
    yaz_3mf(list(parcalar.items()), 'patara-elcisi-rozet.3mf')
    # A1 tablası: 4 x 3 = 12 rozet, tablanın ortasında; temizleme kulesi için üstte boşluk kalır
    P = PLAKA
    kopya = [((c - (P['sutun'] - 1) / 2) * P['adim'] + 128, (s - (P['satir'] - 1) / 2) * P['adim'] + 108)
             for c in range(P['sutun']) for s in range(P['satir'])]
    plaka = [(ad, reduce(lambda a, b: a + b, [m.translate([x, y, 0]) for x, y in kopya])) for ad, m in parcalar.items()]
    yaz_3mf(plaka, f'patara-elcisi-rozet-x{len(kopya)}-a1.3mf')
    onizleme(bas, yazi, igne, os.path.join(KLASOR, 'gorsel', 'rozet-onizleme.png'))
    for ad, m in parcalar.items():
        print(f'  {ad}: {m.volume() / 1000:.2f} cm3, tek parça={len(m.decompose())}')
