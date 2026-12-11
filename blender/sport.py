"""PMG spor motorlar: ZX-6R, ZX-4RR, MT-25, Panigale V4, Hayabusa.

Her motor aynı hiyerarşiyle (chopper.py'deki gibi) assets/<id>.glb olarak
çıkar; oyun kodu parçaları adla bulur:

  PMG_<id> (kök, yerde, dingil mesafesinin ortası)
  ├─ Body            şasi, motor, kaporta, depo, sele, salıncak, egzoz
  │  ├─ Taillight, Headlight, Exhaust_1/2 (boş)
  ├─ Wheel_Rear      orijin aksta, yerel X etrafında döner
  ├─ Steer           ön maşa + elcikler + ön çamurluk; yerel Z = eğik eksen
  │  ├─ Wheel_Front
  │  └─ Grip_L/R
  ├─ Rider_Armature → Rider (blender/rider.py)
  └─ Seat, Peg_L/R

Kullanım: blender -b -P blender/sport.py [-- zx6r mt25 ...]
Kaporta "istasyon" kesitleriyle kurulur: (y, z_merkez, yarı_genişlik,
üst_yükseklik, alt_yükseklik, köşelilik). Logo ya da marka yazısı yok.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import lib  # noqa: E402
from lib import V, Builder, empty, look, mat  # noqa: E402
from rider import build_rider, rider_mats  # noqa: E402


def lin(hex_):
    """sRGB onaltılık -> doğrusal renk."""
    h = hex_.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ---------------- Motor tanımları ----------------
# Ölçüler metre. y değerleri 1,40 m dingil mesafesine göre yazıldı, k ile ölçeklenir.

# Ön kaporta tek parça: burun ucu alçak, ön cam altında en yüksek, ardından
# elciklere yer açmak için düşer; yan paneller motoru örter.
ZX_FAIR = [(0.86, .70, .02, .02, .02, 2), (0.80, .70, .09, .07, .07, 2.4), (0.70, .66, .17, .17, .16, 2.6),
           (0.58, .60, .23, .27, .28, 2.8), (0.46, .57, .27, .33, .33, 2.9), (0.32, .50, .28, .20, .28, 3),
           (0.15, .46, .27, .18, .26, 3), (0.00, .47, .21, .13, .24, 3), (-0.08, .50, .14, .07, .17, 2.6)]
ZX_TANK = [(0.38, 0.78, .11, .06, .07, 2.4), (0.30, 0.81, .17, .12, .10, 2.8), (0.12, 0.82, .19, .13, .12, 3),
           (-0.04, 0.79, .17, .08, .10, 2.8), (-0.14, 0.77, .13, .04, .08, 2.5)]
ZX_TAIL = [(-0.06, 0.76, .15, .05, .10, 2.6), (-0.30, 0.80, .15, .06, .10, 2.8), (-0.50, 0.86, .12, .06, .09, 2.8),
           (-0.68, 0.92, .08, .05, .07, 2.6), (-0.83, 0.96, .035, .03, .035, 2.2), (-0.87, 0.965, .012, .012, .012, 2)]
ZX_SCREEN = [(0.69, 0.835, .08, .01, .01, 2.2), (0.57, 0.895, .14, .01, .01, 2.2), (0.47, 0.93, .13, .01, .01, 2.2)]


def scaled(st, wx=1.0, hz=1.0, dz=0.0, zc_shift=0.0):
    return [(y, zc + dz + zc_shift, w * wx, ht * hz, hb * hz, n) for (y, zc, w, ht, hb, n) in st]


BIKES = {
    "zx6r": dict(
        title="ZX-6R", wb=1.40, rF=0.30, rR=0.315, rake=24, style="sport", body="zx",
        exhaust="side", swingarm="double", spokes=(5, True),
        p1="#62b51f", p2="#121416", p3="#2b2f33", wheel="#16181a", fork="#c8a25a", frame="#1b1d20",
        seat="#141414", rider=("#16181b", "#16181b", "#62b51f"),
        fair=ZX_FAIR, tank=ZX_TANK, tail=ZX_TAIL, screen=ZX_SCREEN, split=0.40,
    ),
    "zx4rr": dict(
        title="ZX-4RR", wb=1.38, rF=0.29, rR=0.305, rake=23.5, style="sport", body="zx",
        exhaust="side", swingarm="double", spokes=(5, True),
        p1="#62b51f", p2="#e8e9ec", p3="#121416", wheel="#62b51f", fork="#b9bcc2", frame="#121416",
        seat="#141414", rider=("#e8e9ec", "#121416", "#62b51f"),
        fair=scaled(ZX_FAIR, 0.95, 0.96), tank=scaled(ZX_TANK, 0.96),
        tail=scaled(ZX_TAIL, 0.95, dz=-0.01), screen=ZX_SCREEN, split=0.50, tank_color="p3",
    ),
    "mt25": dict(
        title="MT-25", wb=1.38, rF=0.29, rR=0.30, rake=25, style="naked", body="mt",
        exhaust="stubby", swingarm="double", spokes=(5, False),
        p1="#1f3fbf", p2="#2a2d33", p3="#0f1012", wheel="#1f3fbf", fork="#c8a25a", frame="#2a2d33",
        seat="#161616", rider=("#16181b", "#1c2638", "#1f3fbf"),
        tank=[(0.42, 0.80, .10, .06, .08, 2.4), (0.33, 0.84, .19, .12, .14, 3), (0.14, 0.86, .21, .12, .15, 3.2),
              (-0.02, 0.82, .18, .07, .11, 2.8), (-0.12, 0.78, .13, .04, .08, 2.5)],
        tail=[(-0.06, 0.75, .14, .05, .09, 2.6), (-0.30, 0.79, .14, .06, .09, 2.8), (-0.52, 0.85, .11, .06, .08, 2.6),
              (-0.70, 0.90, .06, .04, .05, 2.4), (-0.76, 0.91, .02, .02, .02, 2)],
    ),
    "panigale": dict(
        title="Panigale V4", wb=1.47, rF=0.30, rR=0.32, rake=24.5, style="sport", body="pani",
        exhaust="under", swingarm="single", spokes=(3, True),
        p1="#c8102e", p2="#c8102e", p3="#1a1a1c", wheel="#1c1d20", fork="#d4a83a", frame="#c8102e",
        seat="#151515", rider=("#c8102e", "#f2f2f2", "#c8102e"),
        fair=[(0.88, .68, .02, .02, .02, 2), (0.82, .69, .08, .055, .06, 2.6), (0.72, .66, .16, .15, .15, 2.8),
              (0.60, .60, .21, .25, .27, 3), (0.48, .57, .24, .31, .32, 3), (0.34, .50, .24, .19, .27, 3),
              (0.16, .46, .23, .17, .25, 3), (0.00, .47, .18, .12, .23, 3), (-0.08, .50, .12, .06, .16, 2.6)],
        tank=scaled(ZX_TANK, 0.92, 0.95),
        tail=[(-0.06, 0.77, .14, .05, .09, 2.6), (-0.32, 0.82, .13, .05, .08, 2.8), (-0.55, 0.90, .10, .05, .06, 2.8),
              (-0.76, 0.98, .05, .035, .04, 2.4), (-0.92, 1.03, .012, .012, .012, 2)],
        screen=[(0.70, 0.815, .07, .01, .01, 2.2), (0.59, 0.865, .12, .01, .01, 2.2), (0.49, 0.89, .11, .01, .01, 2.2)],
        split=0.0,
    ),
    "hayabusa": dict(
        title="Hayabusa", wb=1.48, rF=0.31, rR=0.32, rake=24.5, style="sport", body="busa",
        exhaust="twin", swingarm="double", spokes=(6, False),
        p1="#e9e7e2", p2="#7d0a12", p3="#1a1b1e", wheel="#2a2b2e", fork="#c8a25a", frame="#2a2b2e",
        seat="#141414", rider=("#16171a", "#16171a", "#e9e7e2"),
        fair=[(0.92, .70, .05, .05, .05, 2.2), (0.87, .70, .13, .10, .11, 2.3), (0.76, .66, .22, .19, .19, 2.5),
              (0.62, .61, .28, .28, .30, 2.7), (0.48, .58, .31, .34, .35, 2.8), (0.34, .51, .31, .22, .30, 2.9),
              (0.16, .47, .30, .19, .28, 3), (0.00, .48, .24, .14, .25, 3), (-0.08, .51, .16, .07, .18, 2.6)],
        tank=[(0.38, 0.80, .13, .07, .08, 2.3), (0.30, 0.84, .20, .14, .12, 2.6), (0.12, 0.85, .22, .14, .13, 2.8),
              (-0.04, 0.81, .19, .08, .10, 2.6), (-0.14, 0.78, .14, .04, .08, 2.4)],
        tail=[(-0.06, 0.77, .16, .05, .10, 2.4), (-0.30, 0.80, .17, .06, .11, 2.6), (-0.52, 0.86, .17, .11, .12, 2.4),
              (-0.72, 0.90, .14, .11, .10, 2.3), (-0.88, 0.92, .08, .07, .07, 2.2), (-0.93, 0.92, .03, .03, .03, 2)],
        screen=[(0.77, 0.86, .12, .012, .012, 2.2), (0.62, 0.90, .16, .012, .012, 2.2), (0.49, 0.935, .14, .01, .01, 2.2)],
        split=0.50,
    ),
}


def ring(y, zc, w, ht, hb, n=2.5, seg=20):
    pts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        c, s = math.cos(a), math.sin(a)
        x = w * math.copysign(abs(c) ** (2 / n), c)
        z = zc + (ht if s > 0 else hb) * math.copysign(abs(s) ** (2 / n), s)
        pts.append((x, y, z))
    return pts


def build(bid):
    S = BIKES[bid]
    lib.reset()
    k = S["wb"] / 1.40
    ky = lambda y: y * k  # noqa: E731

    P1 = mat(f"{bid}_Paint", lin(S["p1"]), metal=0.35, rough=0.25)
    P2 = mat(f"{bid}_Paint2", lin(S["p2"]), metal=0.3, rough=0.3)
    P3 = mat(f"{bid}_Paint3", lin(S["p3"]), metal=0.2, rough=0.35)
    DARK = mat("Plastic_Dark", (0.012, 0.012, 0.014), rough=0.55)
    FRAME = mat(f"{bid}_Frame", lin(S["frame"]), metal=0.7, rough=0.35)
    WHEEL = mat(f"{bid}_Wheel", lin(S["wheel"]), metal=0.5, rough=0.3)
    FORK = mat(f"{bid}_Fork", lin(S["fork"]), metal=0.9, rough=0.2)
    CHROME = mat("Chrome", (0.92, 0.92, 0.94), metal=1.0, rough=0.08)
    STEEL = mat("Steel_Disc", (0.42, 0.42, 0.44), metal=0.95, rough=0.28)
    ALU = mat("Engine_Alu", (0.4, 0.4, 0.42), metal=0.9, rough=0.35)
    RUBBER = mat("Rubber", (0.025, 0.025, 0.025), rough=0.9)
    SEATM = mat(f"{bid}_Seat", lin(S["seat"]), rough=0.7)
    SMOKE = mat("Screen_Smoke", (0.02, 0.025, 0.03), metal=0.6, rough=0.05)
    HEAD = mat("Lamp_LED", (1, 1, 1), emit=(0.85, 0.92, 1.0), strength=8)
    TAIL = mat("Lamp_Tail", (0.5, 0.0, 0.0), emit=(1, 0.04, 0.02), strength=5)
    EXH = mat("Exhaust_Ti", (0.25, 0.24, 0.26), metal=0.95, rough=0.3)
    tank_m = {"p1": P1, "p2": P2, "p3": P3}[S.get("tank_color", "p1")]

    RAKE = math.radians(S["rake"])
    UP = V((0, -math.sin(RAKE), math.cos(RAKE)))
    rF, rR = S["rF"], S["rR"]
    FA = V((0, S["wb"] / 2, rF))
    RA = V((0, -S["wb"] / 2, rR))
    HB = FA + UP * ((0.72 - rF) / math.cos(RAKE))
    HT = HB + UP * 0.14
    STEER_M = Matrix.Translation(HB) @ Matrix.Rotation(RAKE, 4, "X")
    SP = V((0, RA.y + 0.58 * k, 0.44))  # salıncak pivotu
    naked = S["body"] == "mt"

    root = empty(f"PMG_{bid}", size=0.5)

    # ============ Tekerlekler ============
    def wheel(name, c, R, tw, th, front, parent):
        b = Builder()
        n, split = S["spokes"]
        rim_r = R - 2 * th + 0.004
        b.torus((0, 0, 0), R - th, tw, th, RUBBER, seg=36, mseg=12)
        b.torus((0, 0, 0), rim_r, tw * 0.8, 0.012, WHEEL, seg=36, mseg=6)
        b.cyl((-0.06, 0, 0), (0.06, 0, 0), 0.05, m=WHEEL, seg=14)
        for i in range(n):
            a0 = 2 * math.pi * i / n
            for da in ((-0.09, 0.09) if split else (0.0,)):
                a = a0 + da
                p_in = V((0, 0.05 * math.cos(a0), 0.05 * math.sin(a0)))
                p_out = V((0, rim_r * 0.98 * math.cos(a), rim_r * 0.98 * math.sin(a)))
                b.cyl(p_in, p_out, 0.014 if split else 0.02, m=WHEEL, seg=6, squash=(2.0, 1))
        if front:
            for sx in (-1, 1):
                b.cyl((sx * 0.072, 0, 0), (sx * 0.078, 0, 0), 0.155, m=STEEL, seg=28)
                b.cyl((sx * 0.07, 0, 0), (sx * 0.075, 0, 0), 0.10, m=ALU, seg=16)
        else:
            b.cyl((0.08, 0, 0), (0.085, 0, 0), 0.11, m=STEEL, seg=22)
            b.cyl((-0.09, 0, 0), (-0.082, 0, 0), 0.10, m=DARK, seg=24)  # dişli
        bmesh.ops.transform(b.bm, matrix=Matrix.Translation(c), verts=list(b.bm.verts))
        return b.build(name, pivot=Matrix.Translation(c), parent=parent)

    # ============ Gövde ============
    body = Builder()
    # Çift kiriş şasi: direksiyon kafasından salıncak pivotuna
    for sx in (-1, 1):
        spar = lib.smooth_path([HB + UP * 0.07 + V((sx * 0.05, 0, 0)), (sx * 0.15, ky(0.28), 0.66),
                                (sx * 0.15, SP.y + 0.10, 0.56), (sx * 0.12, SP.y, SP.z)], 3)
        body.sweep(spar, 0.035, FRAME, seg=8)
        # Arka alt şasi (sele taşıyıcı)
        body.sweep([(sx * 0.12, SP.y + 0.08, 0.62), (sx * 0.10, ky(-0.45), 0.80), (sx * 0.07, ky(-0.70), 0.86)],
                   0.012, FRAME)
    body.cyl(HB - UP * 0.02, HT + UP * 0.02, 0.04, m=FRAME, seg=12)
    # Motor: sıralı dört, silindirler öne yatık
    eb = SP + V((0, 0.26, -0.10))
    body.box(eb, (0.34, 0.40, 0.24), ALU)
    body.box(eb + V((0, 0.02, -0.15)), (0.28, 0.30, 0.08), DARK)  # karter
    cyl_rot = Matrix.Rotation(math.radians(-32), 4, "X")
    cb = eb + V((0, 0.16, 0.18))
    body.box(cb, (0.36 if not naked else 0.28, 0.16, 0.24), ALU, rot=cyl_rot)
    body.box(cb + V((0, 0.07, 0.12)), (0.34 if not naked else 0.26, 0.15, 0.06), DARK, rot=cyl_rot)
    for sx in (-1, 1):
        body.cyl((sx * 0.17, eb.y - 0.05, eb.z + 0.02), (sx * 0.20, eb.y - 0.05, eb.z + 0.02), 0.09, m=ALU, seg=16)
    # Radyatör
    body.box((0, cb.y + 0.17, 0.52), (0.38 if not naked else 0.30, 0.05, 0.30), DARK,
             rot=Matrix.Rotation(math.radians(-12), 4, "X"))
    # Salıncak
    if S["swingarm"] == "single":
        body.cyl((-0.13, SP.y, SP.z), (-0.13, RA.y, RA.z), 0.05, 0.035, m=FRAME, seg=10, squash=(0.7, 1.5))
        body.cyl((-0.13, RA.y, RA.z), (0.02, RA.y, RA.z), 0.065, m=FRAME, seg=14)
        body.cyl((-0.06, SP.y, SP.z), (0.12, SP.y, SP.z), 0.03, m=FRAME, seg=10)
    else:
        for sx in (-1, 1):
            body.cyl((sx * 0.12, SP.y, SP.z), (sx * 0.12, RA.y, RA.z), 0.04, 0.03, m=FRAME, seg=8, squash=(0.6, 1.6))
        body.cyl((-0.12, SP.y + 0.02, SP.z), (0.12, SP.y + 0.02, SP.z), 0.03, m=FRAME, seg=10)
        body.cyl((-0.13, RA.y, RA.z), (0.13, RA.y, RA.z), 0.014, m=CHROME, seg=8)
    # Zincir (sol)
    for dz in (0.05, -0.05):
        body.cyl((-0.09, eb.y - 0.10, eb.z + dz * 0.7), (-0.09, RA.y, RA.z + dz * 2), 0.008, m=DARK, seg=4)
    # Amortisör
    body.cyl((0, SP.y - 0.03, SP.z + 0.05), (0, SP.y - 0.10, SP.z + 0.30), 0.03, m=FORK, seg=10)
    # Arka çamurluk (hugger)
    body.band(RA, rR + 0.03, 60, 140, 0.16, 0.005, DARK, n=10)

    # --- Egzoz ---
    ex_tips = []
    hdr0 = cb + V((0, 0.10, 0.02))
    collector = V((0.05, eb.y + 0.05, 0.13))
    for i, x in enumerate((-0.11, -0.04, 0.04, 0.11) if not naked else (-0.05, 0.05)):
        p = lib.smooth_path([hdr0 + V((x, 0, 0)), hdr0 + V((x * 0.9, 0.08, -0.18)), (x * 0.6, cb.y + 0.12, 0.22),
                             (x * 0.3, eb.y + 0.15, 0.14), collector], 3)
        body.sweep(p, 0.02, EXH, seg=8)
    if S["exhaust"] == "side":
        m0, m1 = V((0.17, SP.y + 0.02, 0.30)), V((0.21, SP.y - 0.34 * k, 0.44))
        body.sweep([collector, (0.12, eb.y - 0.12, 0.18), m0], 0.035, EXH)
        body.cyl(m0, m1, 0.075, 0.065, m=DARK, seg=6)
        body.cyl(m1, m1 + (m1 - m0).normalized() * 0.03, 0.05, m=EXH, seg=10)
        ex_tips.append((m1, m1 - m0))
    elif S["exhaust"] == "stubby":
        m0, m1 = V((0.12, eb.y - 0.10, 0.20)), V((0.18, SP.y - 0.06, 0.28))
        body.sweep([collector, m0], 0.03, EXH)
        body.cyl(m0, m1, 0.09, 0.08, m=DARK, seg=8, squash=(0.8, 1))
        ex_tips.append((m1, m1 - m0))
    elif S["exhaust"] == "under":
        body.box((0, eb.y - 0.06, 0.13), (0.24, 0.30, 0.10), EXH)
        for sx in (0.08, 0.13):
            t = V((sx, SP.y - 0.06, 0.15))
            body.cyl(t - V((0, -0.05, 0)), t, 0.025, m=DARK, seg=8)
            ex_tips.append((t, V((0.3, -1, 0.1))))
    else:  # twin: iki yanda uzun susturucu
        for sx in (-1, 1):
            m0, m1 = V((sx * 0.17, SP.y + 0.0, 0.30)), V((sx * 0.21, SP.y - 0.46 * k, 0.50))
            body.sweep([collector * V((sx, 1, 1)), (sx * 0.13, eb.y - 0.10, 0.18), m0], 0.035, EXH)
            body.cyl(m0, m1, 0.07, 0.07, m=EXH, seg=14, squash=(0.85, 1.1))
            body.cyl(m1, m1 + (m1 - m0).normalized() * 0.02, 0.05, m=DARK, seg=12)
            ex_tips.append((m1, m1 - m0))

    # --- Kaporta ---
    def loft(st, m, caps=(True, True)):
        rings = [ring(ky(y), zc, w, ht, hb, n) for (y, zc, w, ht, hb, n) in st]
        return body.loft(rings, m, caps)

    def repaint(verts, m, pred, cut=None):
        """pred'e uyan yüzleri m ile boyar. cut=z verilirse önce o yükseklikte
        temiz bir ayrım çizgisi keser (yüz basamakları görünmesin)."""
        faces = list({f for v in verts for f in v.link_faces})
        if cut is not None:
            geom = faces + list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts})
            res = bmesh.ops.bisect_plane(body.bm, geom=geom, plane_co=(0, 0, cut), plane_no=(0, 0, 1))
            faces = [g for g in res["geom"] if isinstance(g, bmesh.types.BMFace)]
        i = body._mi(m)
        for f in faces:
            if pred(f.calc_center_median()):
                f.material_index = i

    split = S.get("split", 0.6)
    if not naked:
        lv = loft(S["fair"], P1)
        if S["p2"] != S["p1"]:
            repaint(lv, P2, lambda c: c.z < split, cut=split)  # alt kaporta ikinci renk
            lv = [v for v in body.bm.verts if v.is_valid and v.link_faces and v.co.y > ky(-0.1) and v.co.z < 1.0
                  and any(f.material_index in (body._mi(P1), body._mi(P2)) for f in v.link_faces)]
        repaint(lv, DARK, lambda c: c.z < 0.27 and c.y < ky(0.6), cut=0.27)  # karın altı
        loft(S["screen"], SMOKE)
        # Aynalar
        for sx in (-1, 1):
            ms = V((sx * 0.22, ky(0.50), 0.86))
            body.sweep([ms, ms + V((sx * 0.07, -0.02, 0.05))], 0.007, DARK)
            body.sphere(ms + V((sx * 0.11, -0.025, 0.06)), 1.0, P3, seg=10, rings=6, sc=(0.06, 0.018, 0.033))
    tv = loft(S["tank"], tank_m)
    tl = loft(S["tail"], P1)
    if bid == "hayabusa":
        repaint(tl, P2, lambda c: c.z < 0.83, cut=0.83)
    if bid == "zx4rr":
        repaint(tl, P2, lambda c: c.z < 0.80, cut=0.80)
    # Sele: arkanın üstünde ince pad
    seat_st = []
    for (y, zc, w, ht, hb, n) in S["tail"][:3]:
        seat_st.append((y, zc + ht - 0.005, w * 0.88, 0.028, 0.012, 2.6))
    loft(seat_st, SEATM)
    tail_tip = S["tail"][-1]
    tip = V((0, ky(tail_tip[0]), tail_tip[1]))
    # Stop lambası ve plaka askısı
    tail_p = tip + V((0, 0.06, -0.035))
    body.box(tail_p, (0.07, 0.03, 0.02), TAIL)
    hang = [tip + V((0, 0.15, -0.06)), tip + V((0, 0.10, -0.22)), tip + V((0, 0.08, -0.30))]
    body.sweep(hang, 0.012, DARK)
    body.box(hang[-1] + V((0, -0.01, -0.04)), (0.16, 0.012, 0.10), DARK,
             rot=Matrix.Rotation(math.radians(-20), 4, "X"))
    # Farlar
    head_c = V((0, ky(0.84), 0.72))
    if S["body"] == "zx":
        for sx in (-1, 1):
            body.box((sx * 0.075, ky(0.75), 0.765), (0.09, 0.05, 0.026), HEAD,
                     rot=Matrix.Rotation(math.radians(sx * -18), 4, "Z") @ Matrix.Rotation(math.radians(-20), 4, "X"))
        body.box((0, ky(0.835), 0.685), (0.06, 0.03, 0.035), DARK)  # hava girişi
    elif S["body"] == "pani":
        for sx in (-1, 1):
            body.box((sx * 0.085, ky(0.735), 0.75), (0.10, 0.04, 0.012), HEAD,
                     rot=Matrix.Rotation(math.radians(sx * -24), 4, "Z") @ Matrix.Rotation(math.radians(-22), 4, "X"))
            body.box((sx * 0.06, ky(0.81), 0.655), (0.05, 0.04, 0.04), DARK)
            # Kanatçıklar
            body.box((sx * 0.245, ky(0.56), 0.66), (0.10, 0.13, 0.01), P1,
                     rot=Matrix.Rotation(math.radians(sx * 8), 4, "Y"))
    elif S["body"] == "busa":
        body.box((0, ky(0.915), 0.73), (0.07, 0.03, 0.05), HEAD)
        body.box((0, ky(0.90), 0.665), (0.06, 0.03, 0.03), HEAD)
        for sx in (-1, 1):
            body.box((sx * 0.13, ky(0.84), 0.76), (0.05, 0.03, 0.015), HEAD,
                     rot=Matrix.Rotation(math.radians(sx * -30), 4, "Z"))
    else:  # MT: çıplak; far ünitesi, depo kulakları, kısa çamurluk
        head_c = V((0, ky(0.64), 0.86))
        hv = body.loft([ring(head_c.y + 0.04, head_c.z, 0.06, 0.04, 0.05, 2.4),
                        ring(head_c.y - 0.02, head_c.z + 0.01, 0.12, 0.07, 0.09, 2.8),
                        ring(head_c.y - 0.10, head_c.z + 0.01, 0.10, 0.05, 0.07, 2.6)], DARK)
        for sx in (-1, 1):
            body.box((sx * 0.05, head_c.y + 0.035, head_c.z - 0.01), (0.04, 0.02, 0.03), HEAD)
            body.box((sx * 0.075, head_c.y + 0.02, head_c.z + 0.045), (0.07, 0.02, 0.01), HEAD,
                     rot=Matrix.Rotation(math.radians(sx * 15), 4, "Y"))
            body.box((sx * 0.205, ky(0.34), 0.70), (0.025, 0.30, 0.20), P1,
                     rot=Matrix.Rotation(math.radians(sx * 12), 4, "Z") @ Matrix.Rotation(math.radians(-18), 4, "X"))
            body.box((sx * 0.20, ky(0.24), 0.60), (0.02, 0.18, 0.12), P2,
                     rot=Matrix.Rotation(math.radians(sx * 10), 4, "Z"))
        # Gösterge
        body.box(head_c + V((0, -0.14, 0.09)), (0.12, 0.03, 0.07), DARK, rot=Matrix.Rotation(math.radians(-30), 4, "X"))

    body_ob = body.build("Body", pivot=Matrix.Identity(4), parent=root)
    empty("Taillight", tail_p, parent=body_ob, size=0.05)
    empty("Headlight", head_c + V((0, 0.05, 0)), rot=look((0, 1, -0.08)), parent=body_ob, size=0.05)
    for i, (p, d) in enumerate((ex_tips * 2)[:2]):
        empty(f"Exhaust_{i + 1}", p, rot=look(V(d)), parent=body_ob, size=0.05)

    # ============ Direksiyon ============
    st = Builder()
    R_ = Matrix.Rotation(RAKE, 4, "X")
    for sx in (-1, 1):
        x = V((sx * 0.105, 0, 0))
        st.cyl(HT + UP * 0.04 + x, HB - UP * 0.26 + x, 0.03, m=FORK if not naked else ALU, seg=12)
        st.cyl(HB - UP * 0.26 + x, FA + x - UP * 0.04, 0.022, m=CHROME if not naked else FORK, seg=12)
        st.box(FA + x + V((0, 0, -0.02)), (0.045, 0.07, 0.06), DARK)  # aks ayağı
        # Kaliper (diskin arka-üstünde)
        st.box(FA + V((sx * 0.09, -0.10, 0.10)), (0.035, 0.07, 0.11), DARK if bid != "panigale" else FORK,
               rot=Matrix.Rotation(math.radians(-45), 4, "X"))
    for c in (HT + UP * 0.02, HB - UP * 0.01):
        st.box(c, (0.27, 0.08, 0.035), DARK, rot=R_)
    st.cyl(FA + V((-0.12, 0, 0)), FA + V((0.12, 0, 0)), 0.012, m=CHROME, seg=8)
    GRIP = {}
    if naked:
        g_y, g_z = HT.y - 0.16, HT.z + 0.13
        right = [(0.0, HT.y - 0.02, HT.z + 0.06), (0.12, HT.y - 0.04, HT.z + 0.08), (0.26, g_y + 0.04, g_z),
                 (0.30, g_y + 0.01, g_z)]
        left = [(-x, y, z) for x, y, z in reversed(right[1:])]
        st.sweep(lib.smooth_path(left + right, 3), 0.011, DARK, seg=8)
        for sx in (-1, 1):
            st.cyl((sx * 0.04, HT.y, HT.z + 0.02), (sx * 0.04, HT.y - 0.02, HT.z + 0.07), 0.016, m=ALU, seg=8)
            g0, g1 = V((sx * 0.30, g_y + 0.01, g_z)), V((sx * 0.40, g_y - 0.02, g_z - 0.005))
            st.cyl(g0, g1, 0.018, m=RUBBER, seg=10)
            GRIP["R" if sx > 0 else "L"] = (g0 + g1) / 2
            ms = V((sx * 0.27, g_y + 0.02, g_z + 0.01))
            st.sweep([ms, ms + V((sx * 0.04, -0.02, 0.14))], 0.006, DARK)
            st.box(ms + V((sx * 0.06, -0.02, 0.16)), (0.10, 0.015, 0.06), DARK)
        st.band(FA, rF + 0.03, 40, 125, 0.13, 0.005, P1, n=10)
    else:
        for sx in (-1, 1):
            c0 = HT - UP * 0.035 + V((sx * 0.105, 0, 0))
            g0 = V((sx * 0.20, HT.y - 0.07, HT.z - 0.045))
            g1 = V((sx * 0.31, HT.y - 0.12, HT.z - 0.06))
            st.cyl(c0, g0, 0.016, m=ALU, seg=8)
            st.cyl(g0, g1, 0.018, m=RUBBER, seg=10)
            GRIP["R" if sx > 0 else "L"] = (g0 + g1) / 2
            st.sweep([g0 + V((0, 0.02, 0.0)), g0 + V((sx * 0.08, 0.06, -0.01)), g0 + V((sx * 0.15, 0.03, -0.02))],
                     0.005, ALU)  # fren/debriyaj kolu
        st.band(FA, rF + 0.025, 45, 130, 0.13, 0.005, P1 if bid != "zx4rr" else P3, n=10)
    steer = st.build("Steer", pivot=STEER_M, parent=root)
    for side, g in GRIP.items():
        empty(f"Grip_{side}", g, parent=steer, size=0.04)

    wheel("Wheel_Front", FA, rF, 0.06, 0.042, True, steer)
    wheel("Wheel_Rear", RA, rR, 0.09 if bid != "mt25" else 0.075, 0.05, False, root)

    # ============ Sürücü ============
    sport = S["style"] == "sport"
    hip = V((0, SP.y - (0.12 if sport else 0.16), 0.86 if sport else 0.83))
    seat_y = hip.y
    PEG = {}
    for sx, s in ((-1, "L"), (1, "R")):
        P = V((sx * 0.17, SP.y + (0.0 if sport else 0.06), 0.40 if sport else 0.36))
        empty(f"Peg_{s}", P, parent=root, size=0.04)
        PEG[s] = (P + V((sx * 0.03, -0.10, 0.07)), P + V((sx * 0.02, 0.08, 0.01)))
    empty("Seat", (0, seat_y, hip.z), parent=root, size=0.05)
    top, bottom, helmet = (lin(c) for c in S["rider"])
    build_rider(root, {
        "grip": GRIP, "steer_pivot": HB, "steer_axis": UP, "hip": hip,
        "lean": None, "reach": 0.78 if sport else 0.9, "peg": PEG,
        "foot_down": ((-0.38, hip.y + 0.15, 0.12), (-0.39, hip.y + 0.33, 0.07)),
        "knee_pole": (0.35, 0.6, 0.3), "style": "sport" if sport else "naked",
        "mats": rider_mats(bid, top, bottom, helmet), "steer_max": 24.0 if sport else 30.0,
    })

    root["pmg"] = 1
    root["bike_id"] = bid
    root["title"] = S["title"]
    root["wheelbase"] = float((FA - RA).length)
    root["wheel_radius_front"] = rF
    root["wheel_radius_rear"] = rR
    root["rake_deg"] = float(S["rake"])
    root["steer_max_deg"] = 24.0 if sport else 30.0

    out = os.path.join(lib.ASSETS, f"{bid}.glb")
    lib.export_glb(root, out, animations=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", f"{bid}.blend"))
    tris = sum(len(p.vertices) - 2 for o in lib.descendants(root) if o.type == "MESH" for p in o.data.polygons)
    print("UCGEN", bid, tris)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for bid in argv or list(BIKES):
        build(bid)
