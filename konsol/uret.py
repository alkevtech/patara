#!/usr/bin/env python3
"""Patara Konsol: 3B baskı parçalarını üretir (STL, çok renkli baskı için gövde ve aksan parçaları).

Kart verisi `veri/patara-kart.json` dosyasında; Patara'nın STEP modelinden
(EasyEDA Pro) çıkarıldı: kartın dış hattı, delikleri ve arka yüzdeki
parçaların sınır kutuları. Bütün ölçüler mm, koordinatlar STEP'teki kart
koordinatları (x sağa, y yukarı, kartın ön yüzü yukarı bakar).

Tuşlar: her tuşta yan yana iki M4 bombe başlı vida (ISO 7380) vardır: biri tuşun kendisi (sinyal), öbürü toprak
(GND). Merkezleri CIFT mm aralıklı, başların arası ~2 mm: tek parmak ikisine birden değer, devre parmak ucunda
kapanır. Avucun ya da öteki elin toprağa değmesi gerekmez. Yön haçında toprak vidaları içte, sinyal vidaları dıştadır:
yan tuşun sinyali uzakta kaldığı için başparmak yanlış tuşa basmaz. SPACE üç vidadır (toprak, SPACE, toprak):
parmak ortanın hangi yanına gelse çalışır.

Kablolar alt yüzdeki kanallardan geçer, üstten görünmez:
  * Patara tarafı: soyulmuş uç vidanın çevresine "J" kıvrılır, pul ve somun sıkar.
  * Tuş tarafı: kablo alttaki somun yuvasına çıkar, ucu M4 vidanın gövdesine "J" kıvrılır; somun teli doğrudan
    plastiğe bastırır (pul yok: iki vida arasında Ø9 pula yer yoktur; somun yuvada dönmediği için tel ezilmez).
  * Toprak: her yanda Patara'nın GND pedinden gelen tek tel, derin oluklardan geçerek o yandaki bütün toprak
    vidalarını sırayla dolaşır.

Kullanım:  python3 uret.py            (stl/ klasörüne yazar)
Gerekenler: pip install manifold3d shapely numpy trimesh fonttools
"""
import heapq
import itertools
import json
import math
import os
from functools import reduce

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

KLASOR = os.path.dirname(os.path.abspath(__file__))
KART = json.load(open(os.path.join(KLASOR, 'veri', 'patara-kart.json')))
FONT = os.path.join(KLASOR, '..', 'assets', 'fonts', 'InstrumentSans-Variable.ttf')

# ---------------------------------------------------------------- ayarlar
UST = 9.1            # konsolun üst yüzeyi (kartın ön yüzüyle aynı hizada)
KART_KAL = 1.6
OTURMA = UST - KART_KAL   # kartın arka yüzünün oturduğu düzlem (7.5)
CEP_TABAN = 3.6      # kartın altındaki boşluğun tabanı: en yüksek parça (buzzer 3.0 mm) ile arada 0.9 mm
BOSLUK = 0.4         # kart yuvasının kenar boşluğu
PARCA_PAY = 1.2
ORTA_X = 68.1        # iki yarı burada birleşir
UST_YUVARLAK = 1.6   # üst kenar yarıçapı
ALT_PAH = 0.6

# Patara tarafı: Patara'yı tutan topuz vidaları. 'M2': M2 x 8 yıldız silindir başlı (DIN 7985),
# 'M2.5': M2.5 x 8 imbus (DIN 912). Somun yuvası, pul çukuru ve topuz buna göre değişir.
PATARA_VIDA = 'M2'
_PV = {
    #         somun AA+pay, delik, pul (Ø, kalınlık), somun yük., baş (Ø, yük.)
    'M2':   dict(somun_aa=4.5, delik=2.4, pul=(5.0, 0.3), somun_h=1.6, bas=(4.0, 1.6)),
    'M2.5': dict(somun_aa=5.3, delik=2.8, pul=(6.0, 0.5), somun_h=2.0, bas=(4.5, 2.5)),
}[PATARA_VIDA]
SOMUN_AA = _PV['somun_aa']
VIDA_DELIK = _PV['delik']
# Patara tarafı bağlantı alttan: kablo kanaldan somun yuvasına girer, ucu vidaya "J" kıvrılır, pul + somun sıkar.
# Vida başı (topuzun içinde) Patara'nın ön yüzündeki ped halkasına basar; akım vida ve somun üzerinden tele geçer.
PATARA_SOMUN_TAVAN = 3.5                         # somun yuvasının tavanı: alt tabanın (3.6 mm) içinde
PATARA_PUL_R = _PV['pul'][0] / 2 + 0.4           # pul + tel halkası için yuvarlak kısım
PATARA_PUL_KAT = round(_PV['pul'][1] + 0.5 + 0.1, 2)   # pul + 0.5 mm tel
OTURMA_R = 3.1                                   # her ped deliğinin çevresinde kartın oturduğu en küçük düz alan
PUL_CUKUR_R = OTURMA_R                           # (eski ad; kontrol betiği için)

# Tuş vidaları (M4 x 10 bombe başlı, ISO 7380) ve M4 fiberli somun (DIN 985, 5 mm): vida ucu z=0.3'te,
# naylon halkanın içinden geçer ama alttan taşmaz
M4_DELIK = 4.4
M4_SOMUN_AA = 7.2    # M4 somun (anahtar ağzı 7) + 0.2 pay. 7.5'te fiberli somun döndü: köşeleri yuvarlak, köşeden köşeye ~7.5.
                     # Yazıcıya göre ayarla: somun-deneme parçası 7.0–7.4 arası beş yuva sunar
CIFT = 9.6           # bir tuşun iki vidasının merkezleri arası: başlar Ø7.6, araları 2.0 mm; somun yuvaları arası 2.4 mm duvar
M4_TAVAN = 6.4       # somun yuvasının tavanı: üstte tel 0.5-0.7, altında 5.7 mm somun yeri (fiberli somun 5.0)
M4_PUL_R = 4.15      # somunun üstünde tel halkası için yuvarlak kısım (pul yok)
M4_PUL_KAT = 0.7     # yuvarlak kısmın yüksekliği
ADA_YUKSEK = 1.2     # hap adacığı yüzeyden bu kadar yükselir
ADA_GOMME = 0.4
ADA_R = 7.5          # hap adacığının yarı genişliği

KABLO_EN = 1.5       # 24 AWG tek damarlı kablo
KABLO_DERIN = 1.6    # alt yüz kanalı
CIKIS_R = 1.0        # kablonun yukarı çıktığı delik (Ø2)
AKSAN_GOMME = 0.6

# Patara'nın vidalanan pedleri: tam deliğin merkezi (STEP)
PEDLER = {
    'UP':    (39.0, 87.4),
    'LEFT':  (29.9, 86.1),
    'RIGHT': (22.9, 79.3),
    'DOWN':  (20.5, 71.4),
    'GND_S': (21.6, 62.6),
    'SPACE': (97.2, 87.4),
    'ENTER': (115.7, 71.4),
    'GND_D': (114.8, 62.6),
    # kablosuz: yalnızca kolu tutar; ileride sol/sağ tıklama tuşu eklenirse yeri hazır
    'LCLICK': (106.3, 86.1),
    'RCLICK': (113.3, 79.3),
}

ART = (-36.0, 74.0)  # yön haçının merkezi: kanadın kenarından 44 mm, başparmağın rahat eriştiği yer
IC_R = 11.5          # haçta toprak vidalarının merkezden uzaklığı; sinyal vidası IC_R + CIFT'te
SAG = (2 * ORTA_X - ART[0], ART[1])     # sağ kanatta haçın simetriği


def _yon(dx, dy):
    r = lambda k: (ART[0] + dx * k, ART[1] + dy * k)
    return dict(s=r(IC_R + CIFT), g=[r(IC_R)], ok=(dx, dy))


# s: sinyal vidası, g: toprak vidaları
TUSLAR = {
    'UP': _yon(0, 1), 'LEFT': _yon(-1, 0), 'RIGHT': _yon(1, 0), 'DOWN': _yon(0, -1),
    'SPACE': dict(s=(SAG[0], SAG[1] + 16), g=[(SAG[0] - CIFT, SAG[1] + 16), (SAG[0] + CIFT, SAG[1] + 16)], ok=None),
    'ENTER': dict(s=(SAG[0] - CIFT / 2, SAG[1] - 16), g=[(SAG[0] + CIFT / 2, SAG[1] - 16)], ok=None),
}
for _t in TUSLAR.values():
    _t['vidalar'] = sorted([_t['s']] + _t['g'], key=lambda q: math.dist(q, _t['g'][0]))
_sol, _sag, _bos = TUSLAR['SPACE']['g'][0], TUSLAR['SPACE']['g'][1], TUSLAR['SPACE']['s']
# Toprak telinin derin olukları (tel boyunca): solda haçın dört toprak vidası, sağda SPACE'in iki toprak vidası
TOPRAK = {
    'GND_S': [TUSLAR[k]['g'][0] for k in ('LEFT', 'DOWN', 'RIGHT', 'UP')],
    'GND_D': [_sag, (_bos[0] + 5.5, _bos[1] - 8.2), (_bos[0] - 5.5, _bos[1] - 8.2), _sol],
}
YAZILAR = {'SPACE': (SAG[0], SAG[1] + 29.5), 'ENTER': (SAG[0], SAG[1] - 2.5), '#24230 AG ROBOTİK': (-6.0, 124.0)}
AYAKLAR = [(-66, 58), (-66, 95), (202.2, 58), (202.2, 95), (48, 4.5), (88.2, 4.5), (30, 133), (106, 133)]
MONTAJ = [(56.4, 115.0), (79.7, 115.0), (56.2, 14.3), (80.0, 14.3)]   # Patara'nın 4 montaj deliği (STEP)
KAMA = dict(uzun=10.0, en=4.4, z0=2.0, z1=5.5, pay=0.2)

# USB kablosu gerilme önleyici: konsolun üst ortasında bir dil. Fiş (gövdesi 15-25 mm) dilin üstündeki
# kanala yatar, fişin bittiği yerde kablo bir oluğa geçer ve iki yarıktan geçen kablo bağıyla dile bağlanır.
DIL = (53.0, 83.0, 174.0)          # x0, x1, uç (y)
FIS_SON = 160.0                     # fiş kanalı buraya kadar (kartın kenarı y=131.3: 29 mm fiş yeri)
KABLO_OLUK = dict(en=5.0, taban=4.6)   # Ø3–4.5 USB kablosu; taban fişin eksen yüksekliğine göre
BAG_YARIK = dict(y=166.0, boy=5.4, en=2.2, ic=3.6)   # kablo bağı (en çok 4.8 mm) için iki yarık; oluğun iki yanında
ALT_KAPAK = dict(derin=1.3, kalin=1.2, pay=0.2)      # birleşim çizgisinin altına yapışan plaka

M4_VIDALAR = [v for t in TUSLAR.values() for v in t['vidalar']]
TOPRAK_VIDALARI = [v for t in TUSLAR.values() for v in t['g']]
# somun yuvalarının açısı: çiftin iki yuvası düz yüzleriyle karşı karşıya (aradaki duvar en kalın)
M4_ACI = {v: 90 + math.degrees(math.atan2(t['vidalar'][-1][1] - t['vidalar'][0][1], t['vidalar'][-1][0] - t['vidalar'][0][0]))
          for t in TUSLAR.values() for v in t['vidalar']}


def yuvarlak_dikd(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, resolution=24)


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


def altigen(p, aa, aci=90):
    r = aa / math.sqrt(3)
    return Polygon([(p[0] + r * math.cos(math.radians(aci + 60 * i)), p[1] + r * math.sin(math.radians(aci + 60 * i))) for i in range(6)])


def daire(p, r):
    return Point(p).buffer(r, resolution=32)


def yaz(m, ad):
    mesh = m.to_mesh()
    t = trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts, process=False)
    t.export(os.path.join(KLASOR, 'stl', ad))
    b = t.bounds
    print(f'{ad}: {b[1][0]-b[0][0]:.1f} x {b[1][1]-b[0][1]:.1f} x {b[1][2]-b[0][2]:.1f} mm, {t.volume/1000:.1f} cm3, su gecirmez={t.is_watertight}')


def metin(yazi, merkez, boy=4.6, aralik=0.55):
    """Yazıyı font çizgilerinden çokgene çevirir (Instrument Sans, kalın)."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    f = instantiateVariableFont(TTFont(FONT), {'wght': 700, 'wdth': 100}, inplace=False) if 'fvar' in TTFont(FONT) else TTFont(FONT)
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
    cap = f['OS/2'].sCapHeight or upm * 0.7
    olcek = boy / cap
    harfler, x = [], 0.0
    for ch in yazi:
        g = cmap[ord(ch)]
        pen = DecomposingRecordingPen(gs)
        gs[g].draw(pen)
        konturlar, cur = [], []
        for op, args in pen.value:
            if op == 'moveTo':
                cur = [args[0]]
            elif op == 'lineTo':
                cur.append(args[0])
            elif op in ('qCurveTo', 'curveTo'):
                p0 = cur[-1]
                pts = list(args)
                if op == 'qCurveTo':      # TrueType: ardışık kontrol noktaları, aralarında örtük noktalar
                    ctrl, son = pts[:-1], pts[-1]
                    seq = [p0]
                    for i, c in enumerate(ctrl):
                        nxt = son if i == len(ctrl) - 1 else ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2)
                        a = seq[-1]
                        for t in np.linspace(0, 1, 7)[1:]:
                            seq.append(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * nxt[0],
                                        (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * nxt[1]))
                    cur.extend(seq[1:])
                else:
                    c1, c2, e = pts
                    for t in np.linspace(0, 1, 9)[1:]:
                        cur.append(tuple((1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * e[i] for i in range(2)))
            elif op in ('closePath', 'endPath'):
                if len(cur) > 2:
                    konturlar.append(Polygon([(x + px * olcek, py * olcek) for px, py in cur]).buffer(0))
                cur = []
        if konturlar:
            harfler.append(reduce(lambda a, b: a.symmetric_difference(b), konturlar))
        x += f['hmtx'][g][0] * olcek + aralik
    g = unary_union(harfler).buffer(0.42, resolution=8).buffer(-0.42, resolution=8)   # 0.8 mm'den dar girintiler dolsun
    # 1.5 mm2'den küçük iç boşlukları doldur: gövde renginde basılamayacak kadar küçük adacık kalmasın
    g = unary_union([Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area >= 1.5]) for p in parcalar_(g)])
    minx, miny, maxx, maxy = g.bounds
    return affinity.translate(g, merkez[0] - (minx + maxx) / 2, merkez[1] - (miny + maxy) / 2)


# ---------------------------------------------------------------- yerleşim
kart = Polygon(KART['dis'])
yuva = kart.buffer(BOSLUK, resolution=16)
# Kartın arkasındaki üç yatay dişi başlık (CN1, CN2, CN3; 4 pin, 2,54 mm). Patara konsoldayken de Dupont kabloyla
# kullanılabilsinler diye konsolun kenarı her başlığın ağzına kadar geri çekilir: ağzın önünde tam boy (tabanı da açık)
# bir oyuk; ağızda başlık genişliğinde, dışa doğru 45° açılarak parmakların sığacağı genişliğe varır.
# (STEP'ten: ağız yüzünün iki ucu ve dışa bakan yönü; soket kartın arka yüzünden 2,56 mm aşağı iner)
JUMPERLAR = {
    'CN1': ((38.58, 12.27), (32.05, 20.06), (-0.766, -0.643)),
    'CN2': ((73.19, 10.15), (63.02, 10.15), (0.0, -1.0)),
    'CN3': ((103.89, 19.26), (96.69, 12.06), (0.708, -0.707)),
}
JUMPER_OYUK = dict(agiz=14.0, duz=2.0, en=24.0, geri=0.4, boy=60.0)   # ağızdaki genişlik, düz kısım, en geniş, ağızın arkası


def jumper_oyugu(a, b, n):
    a, b, n = np.array(a), np.array(b), np.array(n)
    t = (b - a) / np.linalg.norm(b - a)
    o = (a + b) / 2
    J = JUMPER_OYUK
    w0, w1 = J['agiz'] / 2, J['en'] / 2
    d1 = J['duz'] + (w1 - w0)                          # 45° açılma burada biter
    noktalar = [(-J['geri'], w0), (J['duz'], w0), (d1, w1), (J['boy'], w1)]
    sag = [tuple(o + n * d + t * w) for d, w in noktalar]
    sol = [tuple(o + n * d - t * w) for d, w in noktalar[::-1]]
    return Polygon(sag + sol)


jumper_kanallari = unary_union([jumper_oyugu(*v) for v in JUMPERLAR.values()])

# Bambu A1 (256 x 256) tablasına çapraz (45°) yatırıldığında tek parça sığsın diye kanatların dış köşeleri
# 45° pahlı ve geniş yarıçapla yuvarlatılmış: gövde, merkezi ELMAS_MERKEZ olan bir eşkenar dörtgenin içinde kalır.
CAPRAZ_KARE = 248.0                       # 45° döndürülmüş gövdenin sığacağı kare (A1: 256, kenarlarda 4'er mm pay)
ELMAS_MERKEZ = (ORTA_X, 77.0)
ELMAS_R = CAPRAZ_KARE / math.sqrt(2)      # |x - cx| + |y - cy| <= ELMAS_R
_ex, _ey = ELMAS_MERKEZ
elmas = Polygon([(_ex + ELMAS_R, _ey), (_ex, _ey + ELMAS_R), (_ex - ELMAS_R, _ey), (_ex, _ey - ELMAS_R)])
KANAT_KOSE_R = 16.0
kanatlar = unary_union([box(-80.0, 18.0, 22.0, 136.0), box(114.2, 18.0, 216.2, 136.0)]).intersection(elmas.buffer(-1.0, join_style=2))
kanatlar = kanatlar.buffer(-KANAT_KOSE_R, resolution=24).buffer(KANAT_KOSE_R, resolution=24)
govde = unary_union([
    yuvarlak_dikd(4.0, 0.0, 132.2, 141.0, 10),
    kanatlar,
    yuvarlak_dikd(DIL[0], 130.0, DIL[1], DIL[2], 8),      # USB kablosunun bağlandığı dil
]).buffer(-8, resolution=24).buffer(8, resolution=24).buffer(10, resolution=24).buffer(-10, resolution=24)
govde = govde.difference(jumper_kanallari).buffer(-2.0, resolution=24).buffer(2.0, resolution=24)   # başlık oyukları, köşeleri yuvarlak
govde = govde.difference(govde.difference(govde.buffer(-6.0, resolution=24).buffer(6.0, resolution=24)).intersection(jumper_kanallari.buffer(9.0)))   # oyuk kenarındaki sivri uçlar

parcalar = unary_union([box(b[0], b[1], b[3], b[4]).buffer(PARCA_PAY, join_style=2) for b in KART['alt_parcalar']])
parcalar = parcalar.buffer(2.0, join_style=2).buffer(-2.0, join_style=2)
usb_kanal = box(57.0, 117.0, 78.0, FIS_SON)   # USB-C fişi: kartın kenarından dilin üstüne kadar, üstü açık
kablo_olugu = box(ORTA_X - KABLO_OLUK['en'] / 2, FIS_SON - 1.0, ORTA_X + KABLO_OLUK['en'] / 2, DIL[2] + 5)
bag_yariklari = unary_union([box(ORTA_X + i * BAG_YARIK['ic'], BAG_YARIK['y'] - BAG_YARIK['boy'] / 2,
                                 ORTA_X + i * (BAG_YARIK['ic'] + BAG_YARIK['en']), BAG_YARIK['y'] + BAG_YARIK['boy'] / 2)
                             for i in (-1, 1)])
# alt kapak: birleşim çizgisinin altında, kartın ortasından dilin ucuna kadar
alt_kapak_yuva = unary_union([yuvarlak_dikd(ORTA_X - 22, 14.0, ORTA_X + 22, 128.0, 6),
                              yuvarlak_dikd(DIL[0] + 3, 120.0, DIL[1] - 3, DIL[2] - 3, 6)])
# Kartın altı tamamen boş: arka yüzdeki hiçbir parça konsola değmez. Kart yalnızca desteklere oturur:
#   * 8 ped noktası (vidanın geçtiği yer), * 4 montaj deliğinin çevresi, * birleşim çizgisi boyunca orta kaburga.
destek_ped = unary_union([daire(p, 5.5) for p in PEDLER.values()]).difference(parcalar.buffer(0.6)) \
    .union(unary_union([daire(p, OTURMA_R) for p in PEDLER.values()]))
destek_montaj = unary_union([daire(p, 3.0) for p in MONTAJ]).difference(parcalar.buffer(0.6))
orta_kaburga = box(ORTA_X - 6.0, -10, ORTA_X + 6.0, 200).intersection(yuva).difference(parcalar.buffer(1.0)).difference(usb_kanal.buffer(1.0))
orta_kaburga = unary_union([p for p in parcalar_(orta_kaburga.buffer(-0.5).buffer(0.5)) if p.area > 20])
destekler = unary_union([destek_ped, destek_montaj, orta_kaburga])
cep = yuva.difference(destekler)
tasan = parcalar.difference(yuva).buffer(0.6, join_style=2).intersection(govde.buffer(-1.5).union(jumper_kanallari.buffer(4.0)))   # kenardan taşan ayak soketleri
_kalan = govde.difference(yuva).difference(tasan)        # başlık oyuklarının yanında, kart yuvasıyla arada kalan ince şeritler: üstü açık
tasan = tasan.union(_kalan.difference(_kalan.buffer(-1.4).buffer(1.4)).intersection(jumper_kanallari.buffer(6.0)).buffer(0.05))

def kama_yerleri():
    """İki yarıyı hizalayan kama yuvalarının y konumları: birleşim çizgisinin dolu olduğu her parçada bir tane."""
    dolu = govde.buffer(-1.0).difference(yuva).union(orta_kaburga).difference(usb_kanal.buffer(1.0)).difference(jumper_kanallari.buffer(1.0))
    hat = LineString([(ORTA_X, -5), (ORTA_X, 150)]).intersection(dolu)
    yerler = []
    for parca in parcalar_(hat):
        y0, y1 = parca.bounds[1], parca.bounds[3]
        n = max(1, int((y1 - y0) // 25))                  # uzun parçalarda her ~25 mm'de bir kama
        for i in range(n):
            yc = y0 + (y1 - y0) * (i + 0.5) / n
            oyuk = box(ORTA_X - KAMA['uzun'] / 2, yc - KAMA['en'] / 2, ORTA_X + KAMA['uzun'] / 2, yc + KAMA['en'] / 2)
            if oyuk.buffer(0.8).within(dolu):
                yerler.append(round(yc, 2))
    return yerler


KAMA_YERLERI = kama_yerleri()


def kama_oyugu(yc, pay=0.0):
    return box(ORTA_X - KAMA['uzun'] / 2 - pay, yc - KAMA['en'] / 2 - pay, ORTA_X + KAMA['uzun'] / 2 + pay, yc + KAMA['en'] / 2 + pay)


def ada(vidalar, ok=None):
    """Aksan adacığı: vidaların çevresinde yuvarlak ya da hap; yön tuşlarında okun baktığı yönde sivri uç."""
    g = LineString([vidalar[0], vidalar[-1]]).buffer(ADA_R, resolution=24)
    if ok:
        (x, y), (dx, dy) = vidalar[-1], ok           # en dıştaki (sinyal) vidadan dışarı
        kenar = (x + dx * (ADA_R - 0.8), y + dy * (ADA_R - 0.8))
        nx, ny = -dy, dx
        uc = Point(x + dx * (ADA_R + 6.0), y + dy * (ADA_R + 6.0))
        g = g.union(unary_union([Point(x, y).buffer(ADA_R, resolution=24), uc.buffer(1.0, resolution=12)]).convex_hull)     # ucu sivri işaretçi
    return g


adalar = unary_union([ada(t['vidalar'], t['ok']) for t in TUSLAR.values()])
yuva_cizgisi = yuva.buffer(3.4, resolution=24).difference(yuva.buffer(2.6, resolution=24)).difference(usb_kanal.buffer(1.0)).difference(jumper_kanallari.buffer(1.0)).difference(tasan.buffer(0.8))
yuva_cizgisi = unary_union([p for p in parcalar_(yuva_cizgisi) if p.area > 1.0])   # kesilmeden kalan minik parçalar basılmaz
yazilar = unary_union([metin(t, p) for t, p in YAZILAR.items()])
gomme_aksan = unary_union([yuva_cizgisi, yazilar])

kart_ici = kart.buffer(-0.8)


# Her vidanın somun yuvası ayrıdır (yan yana iki vida farklı uçlara bağlı, birbirine değmemeli).
GRUPLAR = [[v] for v in M4_VIDALAR]


def m4_oluk(vidalar):
    return altigen(vidalar[0], M4_SOMUN_AA, M4_ACI[vidalar[0]])


def m4_yuva(vidalar):
    return m4_oluk(vidalar).union(daire(vidalar[0], M4_PUL_R))


toprak_oluk = unary_union([LineString(p) for p in TOPRAK.values()]).buffer(KABLO_EN / 2 + 0.1)

# ---- bağlantılar: (ad, Patara pedi ('P', ad) ya da vida ('V', nokta), vida)
BAGLANTILAR = [(k, ('P', k), ('V', t['s'])) for k, t in TUSLAR.items()] + [
    ('GND_S', ('P', 'GND_S'), ('V', TOPRAK['GND_S'][0])),
    ('GND_D', ('P', 'GND_D'), ('V', TUSLAR['ENTER']['g'][0])),
    ('GND_D2', ('V', TUSLAR['ENTER']['g'][0]), ('V', TOPRAK['GND_D'][0])),
]


def cikis_noktasi(merkez, r, uygun, tercih):
    en_iyi = None
    for derece in range(0, 360, 5):
        a = math.radians(derece)
        p = (merkez[0] + r * math.cos(a), merkez[1] + r * math.sin(a))
        if not uygun(Point(p)):
            continue
        puan = math.cos(a - math.atan2(tercih[1], tercih[0]))
        if en_iyi is None or puan > en_iyi[0]:
            en_iyi = (puan, p)
    assert en_iyi, f'çıkış yeri bulunamadı: {merkez}'
    return en_iyi[1]


tum_somun = [altigen(p, SOMUN_AA) for p in PEDLER.values()] + [m4_yuva(g) for g in GRUPLAR]
tum_somun_nokta = [[p] for p in PEDLER.values()] + GRUPLAR
somun_engel = unary_union([g.buffer(0.9) for g in tum_somun])
_toprak_uclar = {TOPRAK['GND_S'][0], TOPRAK['GND_D'][0]}
CIKIS_YONU = {('GND_D', 1): (-0.3, -1.0)}   # sağdaki toprak teli ENTER'ın altından gelsin, yukarı giden devamıyla kesişmesin
CIKIS = {}                # (ad, uç 0/1) -> delik merkezi
secilen = []


def uc_nokta(uc):
    tur, x = uc
    return PEDLER[x] if tur == 'P' else x


for ad, a, b in BAGLANTILAR:
    for i, uc in enumerate((a, b)):
        diger = uc_nokta(b if i == 0 else a)
        merkez = uc_nokta(uc)
        tercih = (diger[0] - merkez[0], diger[1] - merkez[1] + 1e-4)
        tercih = CIKIS_YONU.get((ad, i), tercih)
        mevcut = unary_union([daire(q, 2 * CIKIS_R + 1.6) for q in secilen]) if secilen else Polygon()   # delikler arası en az 1.6 mm duvar
        if uc[0] == 'P':
            diger_pul = unary_union([daire(q, PATARA_PUL_R + 0.8) for n, q in PEDLER.items() if n != uc[1]] + [mevcut])
            diger_somun = unary_union([g for g, q in zip(tum_somun, tum_somun_nokta) if merkez not in q])
            ok = lambda pt: (pt.buffer(CIKIS_R).within(govde.buffer(-3)) and not pt.buffer(CIKIS_R).intersects(diger_pul)
                             and not pt.buffer(CIKIS_R + 0.75).intersects(diger_somun)
                             and not LineString([pt, merkez]).buffer(KABLO_EN / 2 + 0.1).intersects(diger_pul))
            p = cikis_noktasi(merkez, PATARA_PUL_R + 1.0, ok, tercih)
        else:
            diger_somun = unary_union([g.buffer(0.9) for g, q in zip(tum_somun, tum_somun_nokta) if merkez not in q])
            kendi = unary_union([g for g, q in zip(tum_somun, tum_somun_nokta) if merkez in q])
            ok = lambda pt: (pt.buffer(CIKIS_R).within(govde.buffer(-4)) and not pt.buffer(CIKIS_R).intersects(diger_somun)
                             and pt.distance(kendi) > 0.7
                             and pt.distance(toprak_oluk) > CIKIS_R + 1.0
                             and not pt.buffer(CIKIS_R).intersects(mevcut) and not pt.buffer(CIKIS_R).intersects(yuva.buffer(1)))
            p = cikis_noktasi(merkez, 6.1, ok, tercih)
        CIKIS[(ad, i)] = p
        secilen.append(p)


# ---------------------------------------------------------------- alt yüz kablo yolları (A*)
IZGARA = 0.5
X0, Y0, X1, Y1 = -82.0, -2.0, 218.0, 143.0
NX, NY = int((X1 - X0) / IZGARA) + 1, int((Y1 - Y0) / IZGARA) + 1


def rasterla(geom):
    from shapely import contains_xy
    xs = X0 + np.arange(NX) * IZGARA
    ys = Y0 + np.arange(NY) * IZGARA
    gx, gy = np.meshgrid(xs, ys, indexing='ij')
    return contains_xy(geom, gx, gy)


def a_yildiz(maliyet, bas, son):
    def h(i, j):
        return math.hypot(i - son[0], j - son[1])
    acik = [(h(*bas), 0.0, bas, None)]
    gel, g = {}, {bas: 0.0}
    komsu = [(1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)]
    while acik:
        f, gc, u, ata = heapq.heappop(acik)
        if u in gel:
            continue
        gel[u] = ata
        if u == son:
            break
        for di, dj, d in komsu:
            v = (u[0] + di, u[1] + dj)
            if not (0 <= v[0] < NX and 0 <= v[1] < NY) or v in gel:
                continue
            c = maliyet[v]
            if not np.isfinite(c):
                continue
            ng = gc + d * c + (0.6 if (ata and (u[0] - ata[0], u[1] - ata[1]) != (di, dj)) else 0)   # gereksiz dönüş olmasın
            if ng < g.get(v, 1e18):
                g[v] = ng
                heapq.heappush(acik, (ng + h(*v), ng, v, u))
    yol, u = [], son
    while u is not None:
        yol.append((X0 + u[0] * IZGARA, Y0 + u[1] * IZGARA))
        u = gel.get(u)
    return yol[::-1]


def ij(p):
    return (int(round((p[0] - X0) / IZGARA)), int(round((p[1] - Y0) / IZGARA)))


def papyon(x, y, pay=0.0):
    return Polygon([(x - 9 - pay, y - 7 - pay), (x - 9 - pay, y + 7 + pay), (x, y + 3.5 + pay), (x + 9 + pay, y + 7 + pay),
                    (x + 9 + pay, y - 7 - pay), (x, y - 3.5 - pay)])


def kablo_yollari():
    yari = KABLO_EN / 2 + 0.6
    sabit = unary_union([
        somun_engel.buffer(yari - 0.6),
        unary_union([daire(p, 5.2) for p in AYAKLAR]).buffer(yari),
        unary_union([kama_oyugu(y) for y in KAMA_YERLERI]).buffer(yari),
        govde.exterior.buffer(3.0 + yari),
        box(ORTA_X - 1.2 - yari, -10, ORTA_X + 1.2 + yari, 200),
    ]).union(Polygon(govde.exterior).buffer(0).symmetric_difference(box(X0, Y0, X1, Y1)))
    temel = np.where(rasterla(sabit), np.inf, 1.0)
    temel[rasterla(toprak_oluk.buffer(yari)) & np.isfinite(temel)] = 6.0      # derin toprak oluğunu dik kesebilir, boyunca gitmesin
    yollar, kesisim = {}, []
    for ad, _, _ in BAGLANTILAR:
        m = temel.copy()
        for n, p in yollar.items():
            m[rasterla(LineString(p).buffer(KABLO_EN + 0.6)) & np.isfinite(m)] += 400.0
        for (n, i), q in CIKIS.items():
            if n != ad:
                m[rasterla(daire(q, CIKIS_R + yari + 0.5))] = np.inf
        bas, son = CIKIS[(ad, 1)], CIKIS[(ad, 0)]
        for q in (bas, son):
            m[rasterla(daire(q, CIKIS_R + 0.3))] = 1.0
        ham = a_yildiz(m, ij(bas), ij(son))
        yol = list(LineString([bas] + ham[1:-1] + [son]).simplify(0.15).coords)
        for n, p in yollar.items():
            for pt in parcalar_(LineString(yol).intersection(LineString(p))):
                if isinstance(pt, Point):
                    kesisim.append((round(pt.x, 2), round(pt.y, 2), n, ad))
        yollar[ad] = yol
    return yollar, kesisim


ALT_YOL, KESISIM = kablo_yollari()


def alt_isaretler():
    """Alt yüzde her toprak somununun yanına, alttan okunan küçük bir "T": hangi vidaya siyah tel gideceği görünür."""
    dolu = unary_union([toprak_oluk] + tum_somun + [LineString(p).buffer(KABLO_EN / 2) for p in ALT_YOL.values()]
                       + [daire(q, CIKIS_R) for q in CIKIS.values()] + [daire(p, 5.2) for p in AYAKLAR])
    out, harf_t = [], affinity.scale(metin('T', (0, 0), boy=3.4), -1, 1, origin=(0, 0))
    for v in TOPRAK_VIDALARI:
        for r, derece in itertools.product((7.0, 7.6, 8.2, 9.0), range(0, 360, 15)):
            q = (v[0] + r * math.cos(math.radians(derece)), v[1] + r * math.sin(math.radians(derece)))
            g = affinity.translate(harf_t, *q)
            if g.distance(dolu) > 0.9 and all(g.distance(o) > 1.5 for o in out):
                out.append(g)
                break
    return unary_union(out)


alt_isaret = alt_isaretler()


# ---------------------------------------------------------------- gövde
def yumusak_govde():
    """Üst kenarı yuvarlatılmış, alt kenarı pahlı gövde (katman katman)."""
    m = prizma(govde.buffer(-ALT_PAH * 0.5), 0, ALT_PAH * 0.5) + prizma(govde.buffer(-ALT_PAH * 0.25), ALT_PAH * 0.5, ALT_PAH)
    m += prizma(govde, ALT_PAH, UST - UST_YUVARLAK)
    n = 6
    for i in range(n):
        z0 = UST - UST_YUVARLAK + UST_YUVARLAK * i / n
        z1 = UST - UST_YUVARLAK + UST_YUVARLAK * (i + 1) / n
        h = z1 - (UST - UST_YUVARLAK)
        iceri = UST_YUVARLAK - math.sqrt(max(UST_YUVARLAK ** 2 - h ** 2, 0))
        m += prizma(govde.buffer(-iceri, resolution=24), z0, z1)
    return m


def konsol(kapak_yuvasi=True):
    m = yumusak_govde()
    m -= prizma(yuva, OTURMA, UST + 1)
    m -= prizma(cep, CEP_TABAN, OTURMA)       # üst kısmı zaten kart yuvası; duvarlar üst üste binmesin
    m -= prizma(tasan, CEP_TABAN, UST + 1)     # kenardan taşan soketler: kart dikey inerken takılmasın, üstü açık
    m -= prizma(usb_kanal.intersection(govde.buffer(5)), 3.0, UST + 1)   # USB fişi: üstü açık kanal (fiş kartın 4.1 mm altına iner)
    m -= prizma(kablo_olugu, KABLO_OLUK['taban'], UST + 1)                 # fişin arkasında kablo oluğu
    m -= prizma(bag_yariklari, -1, UST + 1)                                 # kablo bağı yarıkları
    if kapak_yuvasi:                                                         # yalnızca iki yarılı baskıda gerekir
        m -= prizma(alt_kapak_yuva, -1, ALT_KAPAK['derin'])                 # alt kapağın yuvası
    m -= prizma(gomme_aksan, UST - AKSAN_GOMME, UST + 1)
    m -= prizma(adalar, UST - ADA_GOMME, UST + 1)
    # Patara tarafı: vida, alttan somun + pul yuvası (destek sütununun içinde)
    for s in PEDLER.values():
        m -= prizma(altigen(s, SOMUN_AA), -1, PATARA_SOMUN_TAVAN)
        m -= prizma(daire(s, PATARA_PUL_R), PATARA_SOMUN_TAVAN - PATARA_PUL_KAT, PATARA_SOMUN_TAVAN)
        m -= prizma(daire(s, VIDA_DELIK / 2), -1, UST + 1)
    # tuş vidaları: M4 delik, alttan somun + pul yuvası
    for g in GRUPLAR:
        m -= prizma(m4_oluk(g), -1, M4_TAVAN)
        for p in g:
            m -= prizma(daire(p, M4_DELIK / 2), -1, UST + 3)
            m -= prizma(daire(p, M4_PUL_R), M4_TAVAN - M4_PUL_KAT, M4_TAVAN)
    m -= prizma(toprak_oluk, -1, M4_TAVAN - 0.1)            # toprak telinin derin olukları
    m -= prizma(alt_isaret, -1, 0.4)                        # toprak somunlarının yanında "T"
    for ad, a, b in BAGLANTILAR:
        m -= prizma(LineString(ALT_YOL[ad]).buffer(KABLO_EN / 2, resolution=8), -1, KABLO_DERIN)
        for i, uc in enumerate((a, b)):
            q, merkez = CIKIS[(ad, i)], uc_nokta(uc)
            if uc[0] == 'P':      # alttan açık yarık: kablo kanaldan doğrudan Patara vidasının pulunun altına girer
                m -= prizma(daire(q, CIKIS_R), -1, CEP_TABAN - 0.6)          # üstte en az 0.6 mm taban kalsın
                m -= prizma(LineString([q, merkez]).buffer(KABLO_EN / 2 + 0.1), -1, CEP_TABAN - 0.6)
            else:                 # alttan açık yarık: kablo alttan bastırılır, doğrudan pulun altına girer
                m -= prizma(daire(q, CIKIS_R), -1, M4_TAVAN - 0.1)
                m -= prizma(LineString([q, merkez]).buffer(KABLO_EN / 2 + 0.1), -1, M4_TAVAN - 0.1)
    for x, y, _, _ in KESISIM:
        m -= prizma(daire((x, y), 1.8), -1, 3.0)
    for p in AYAKLAR:
        m -= prizma(daire(p, 5.2), -1, 0.6)
    return m


def aksan():
    """İkinci renk: hap adacıkları (kabartma), yuva çizgisi ve yazılar (gömme)."""
    ada_m = prizma(adalar, UST - ADA_GOMME, UST + ADA_YUKSEK)
    for p in M4_VIDALAR:
        ada_m -= prizma(daire(p, M4_DELIK / 2), UST - 2, UST + 3)
    return ada_m + prizma(gomme_aksan, UST - AKSAN_GOMME, UST)


def yarilar(m, kamali=True):
    sol = m ^ prizma(box(-200, -50, ORTA_X, 200), -5, 20)
    sag = m ^ prizma(box(ORTA_X, -50, 300, 200), -5, 20)
    if kamali:
        for y in KAMA_YERLERI:
            oyuk = prizma(kama_oyugu(y, KAMA['pay'] / 2), KAMA['z0'], KAMA['z1'])
            sol -= oyuk
            sag -= oyuk
    return sol, sag


def kama():
    """Hizalama kaması: iki yarının karşılıklı yuvalarına girer, yapıştırılır. Düz yatırılarak basılır."""
    k = KAMA
    return prizma(box(0, 0, k['uzun'] - k['pay'], k['en'] - k['pay']), 0, (k['z1'] - k['z0']) - k['pay'])


def topuz():
    """M2.5x8 imbus vidanın başına geçen tırtıllı topuz. Ø8: ped delikleri arası 8.3–9.8 mm."""
    dis = Point(0, 0).buffer(3.8, resolution=48)       # Ø7.6: en yakın iki ped 8.26 mm, arada ~0.66 mm
    tirtil = unary_union([Point(3.8 * math.cos(a), 3.8 * math.sin(a)).buffer(0.45, resolution=12)
                          for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
    m = prizma(dis.difference(tirtil), 0, 8.4) + prizma(dis.difference(tirtil).buffer(-0.5), 8.4, 9.0)
    bas_r, bas_h = _PV['bas'][0] / 2 + 0.05, _PV['bas'][1] - 0.2      # baş 0.2 mm dışarı taşar: ped halkasına basar
    m -= prizma(Point(0, 0).buffer(bas_r, resolution=32), -1, bas_h)          # vida başı alttan girer, yapıştırılır
    m -= prizma(Point(0, 0).buffer(_PV['delik'] / 2 - 0.1, resolution=24), -1, 10)
    return m


def alt_kapak():
    """Birleşim çizgisinin altına yapışan plaka: iki yarıyı geniş alandan bağlar. Düz yatırılarak basılır."""
    k = ALT_KAPAK
    m = prizma(alt_kapak_yuva.buffer(-k['pay'], resolution=16), 0, k['kalin'])
    return m - prizma(bag_yariklari.buffer(k['pay']), -1, 5)


def somun_deneme():
    """M4 somun yuvası ölçü denemesi: 7.0–7.4 anahtar ağzı, gerçek yuvayla aynı derinlik. Fiberli somunun
    elle bastırınca girip dönmediği yuvanın ölçüsünü M4_SOMUN_AA'ya yaz."""
    olculer = [7.0, 7.1, 7.2, 7.3, 7.4]
    m = prizma(yuvarlak_dikd(0, 0, 14 * len(olculer) + 2, 22, 3), 0, UST)
    for i, aa in enumerate(olculer):
        p = (8 + 14 * i, 8)
        m -= prizma(altigen(p, aa), -1, M4_TAVAN - M4_PUL_KAT)
        m -= prizma(daire(p, M4_PUL_R), M4_TAVAN - M4_PUL_KAT, M4_TAVAN)
        m -= prizma(daire(p, M4_DELIK / 2), -1, UST + 1)
        m -= prizma(metin(f'{aa:.1f}', (p[0], 17.5), boy=3.6), UST - 0.6, UST + 1)
    return m


def cift_deneme():
    """Büyük parçayı basmadan parmakla dene: üç tuş, vida aralıkları 9.0 / 9.6 / 10.4 mm. 4 mm levha; vidaların ucu ve
    somunu altta açıkta kalır, timsah kıskaç doğrudan vidaya takılır. En rahat tetiklenen aralık CIFT'e yazılır."""
    T, m, ust_ = 4.0, prizma(yuvarlak_dikd(0, 0, 93, 30, 4), 0, 4.0), Manifold()
    for i, c in enumerate([9.0, 9.6, 10.4]):
        x, y = 16.5 + 30 * i, 11.0
        cift = [(x - c / 2, y), (x + c / 2, y)]
        m += prizma(ada(cift), T, T + ADA_YUKSEK)
        for q in cift:
            m -= prizma(daire(q, M4_DELIK / 2), -1, 10)
        m -= prizma(metin(f'{c:.1f}', (x, 24.0), boy=4.0), T - 0.6, T + 1)
    return m


def deneme(m):
    return m ^ prizma(box(8.0, 52.0, 46.0, 98.0), -5, 20)


# ---------------------------------------------------------------- önizleme verisi
def kablo_3b(ad, a, b):
    z_alt, pts = KABLO_DERIN - 0.7, []
    q, merkez = CIKIS[(ad, 1)], uc_nokta(b)
    pts += [[*merkez, M4_TAVAN - 0.35], [*q, M4_TAVAN - 0.35], [*q, z_alt]]
    pts += [[x, y, z_alt] for x, y in ALT_YOL[ad][1:-1]]
    q, merkez = CIKIS[(ad, 0)], uc_nokta(a)
    tavan = PATARA_SOMUN_TAVAN if a[0] == 'P' else M4_TAVAN
    pts += [[*q, z_alt], [*q, tavan - 0.35], [*merkez, tavan - 0.35]]
    return [[round(v, 2) for v in p] for p in pts]


def kablo_boylari():
    """Kesilecek boylar (cm): uçlardaki kıvrım payı dahil. Toprak telleri her yanda tek parçadır."""
    uz = {ad: LineString(ALT_YOL[ad]).length + 6.1 + (5.1 + PATARA_SOMUN_TAVAN if a[0] == 'P' else 6.1 + M4_TAVAN) + M4_TAVAN + 24 for ad, a, b in BAGLANTILAR}
    uz['GND_S'] += LineString(TOPRAK['GND_S']).length + 4 * 10            # her vidada bir tur
    uz['GND_D'] += uz.pop('GND_D2') + LineString(TOPRAK['GND_D']).length + 3 * 10
    return {ad: math.ceil(v / 10) for ad, v in uz.items()}


def onizleme_verisi():
    return {
        'kart': KART['dis'], 'delikler': KART['delikler'], 'pedler': PEDLER, 'ust': UST, 'oturma': OTURMA,
        'patara_tavan': PATARA_SOMUN_TAVAN, 'tus_vida': {k: t['s'] for k, t in TUSLAR.items()},
        'toprak_vida': TOPRAK_VIDALARI, 'ada_yuksek': ADA_YUKSEK, 'm4_tavan': M4_TAVAN,
        'toprak_tel': [[[round(x, 2), round(y, 2), M4_TAVAN - 0.35] for x, y in p] for p in TOPRAK.values()],
        'kablolar': {ad: dict(nokta=kablo_3b(ad, a, b), gnd=ad.startswith('GND'),
                              uclar=[uc_nokta(a), uc_nokta(b)], patara=a[0] == 'P') for ad, a, b in BAGLANTILAR},
        'kablo_cm': kablo_boylari(), 'kesisim': KESISIM,
    }


def yaz_3mf(parcalar, ad):
    """Tek nesne, çok parça 3MF: köşeler numarayla saklanır, Manifold'un temiz topolojisi aynen korunur.
    Bambu Studio / OrcaSlicer / PrusaSlicer bunu iki parçalı tek nesne olarak açar; aksana ikinci renk atanır."""
    import zipfile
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


if __name__ == '__main__':
    os.makedirs(os.path.join(KLASOR, 'stl'), exist_ok=True)
    for eski in os.listdir(os.path.join(KLASOR, 'stl')):
        os.remove(os.path.join(KLASOR, 'stl', eski))
    tum, ak = konsol(), aksan()
    tek = konsol(kapak_yuvasi=False)    # tek parça: alt kapak yok
    sol, sag = yarilar(tum)
    asol, asag = yarilar(ak, kamali=False)
    yaz(tek, 'patara-konsol-tek-parca-govde.stl')
    yaz(ak, 'patara-konsol-tek-parca-aksan.stl')
    yaz(sol, 'patara-konsol-sol-govde.stl')
    yaz(asol, 'patara-konsol-sol-aksan.stl')
    yaz(sag, 'patara-konsol-sag-govde.stl')
    yaz(asag, 'patara-konsol-sag-aksan.stl')
    yaz(kama(), f'patara-konsol-kama-x{len(KAMA_YERLERI)}.stl')
    yaz(topuz(), f'patara-konsol-topuz-x{len(PEDLER)}.stl')
    yaz(deneme(tum), 'patara-konsol-deneme.stl')
    yaz(somun_deneme(), 'patara-konsol-somun-deneme.stl')
    yaz(cift_deneme(), 'patara-konsol-cift-vida-deneme.stl')
    yaz(alt_kapak(), 'patara-konsol-alt-kapak.stl')
    yaz_3mf([('govde', sol), ('aksan', asol)], 'patara-konsol-sol.3mf')
    yaz_3mf([('govde', sag), ('aksan', asag)], 'patara-konsol-sag.3mf')
    # A1 (256 mm) tablasına hazır: 45° döndürülmüş
    cx, cy = ELMAS_MERKEZ
    don = lambda m: m.translate([-cx, -cy, 0]).rotate([0, 0, 45]).translate([128.0, 128.0, 0])
    yaz_3mf([('govde', don(tek)), ('aksan', don(ak))], 'patara-konsol-tek-parca.3mf')
    json.dump(onizleme_verisi(), open(os.path.join(KLASOR, 'veri', 'yerlesim.json'), 'w'))
    print('baglantilar:', [(a, x, y) for a, x, y in BAGLANTILAR])
    print('kesisimler:', KESISIM)
    print('kablo boylari (cm):', kablo_boylari(), 'toplam', sum(kablo_boylari().values()))
