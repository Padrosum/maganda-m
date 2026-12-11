"""PMG Chopper: motor + sürücü + animasyonlar -> assets/chopper.glb

Hiyerarşi (oyun kodu adlarla bulur):

  PMG_Chopper (kök, yerde, dingil mesafesinin ortası)
  ├─ Body            gövde: şasi, depo, motor, egzoz, sele, arka çamurluk
  │  ├─ Taillight    stop lambası (boş nesne)
  │  └─ Exhaust_1/2  egzoz uçları (boş; duman/alev için)
  ├─ Wheel_Rear      arka tekerlek; orijin aksta, yerel X etrafında döner
  ├─ Steer           ön çatal + gidon; orijin alt maşada, yerel Z = eğik
  │  │               direksiyon ekseni (yatırma 35°). Pozitif açı = sola
  │  ├─ Wheel_Front  ön tekerlek; orijin aksta, yerel X etrafında döner
  │  ├─ Grip_L/R     elcik merkezleri (boş)
  │  └─ Headlight    far (boş; spot ışık için, ileri bakar)
  ├─ Rider_Armature  sürücü iskeleti (kemikler aşağıda)
  │  └─ Rider        sürücü gövdesi (deri ceket, kot, bot, kask)
  ├─ Seat            sele noktası (boş)
  └─ Peg_L/R         ayak basamakları (boş)

Animasyonlar (sürücü, Rider_Armature):
  Ride          2 sn döngü: nefes, baş hareketi. Temel katman
  Steer_L/R     gidon ±30° iken kollar elciklerde (eklemeli katman)
  Lean_L/R      virajda gövde içe sarkar (eklemeli)
  Tuck          gaz: öne eğilir (eklemeli)
  FootDown_L    dururken sol ayak yere (eklemeli)
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import lib  # noqa: E402
from lib import V, Builder, empty, look, mat, parent_keep, scale  # noqa: E402

lib.reset()

# --- Malzemeler ---
PAINT = mat("Paint_CandyRed", (0.42, 0.012, 0.02), metal=0.55, rough=0.22)
CHROME = mat("Chrome", (0.92, 0.92, 0.94), metal=1.0, rough=0.08)
FRAME = mat("Frame_Black", (0.015, 0.015, 0.017), metal=0.4, rough=0.35)
RUBBER = mat("Rubber", (0.025, 0.025, 0.025), rough=0.9)
LEATHER = mat("Leather_Brown", (0.11, 0.05, 0.025), rough=0.55)
ALU = mat("Engine_Alu", (0.55, 0.55, 0.57), metal=0.9, rough=0.32)
STEEL = mat("Steel_Dark", (0.2, 0.2, 0.21), metal=0.9, rough=0.4)
HEADLAMP = mat("Lamp_Head", (1, 0.96, 0.85), emit=(1, 0.93, 0.78), strength=6)
TAILLAMP = mat("Lamp_Tail", (0.5, 0.0, 0.0), emit=(1, 0.05, 0.02), strength=4)

JACKET = mat("Rider_Jacket", (0.035, 0.03, 0.028), rough=0.5)
JEANS = mat("Rider_Jeans", (0.05, 0.08, 0.16), rough=0.85)
GLOVE = mat("Rider_Glove", (0.02, 0.02, 0.02), rough=0.6)
BOOT = mat("Rider_Boot", (0.07, 0.04, 0.02), rough=0.5)
HELMET = mat("Rider_Helmet", (0.01, 0.01, 0.012), metal=0.3, rough=0.12)
VISOR = mat("Rider_Visor", (0.03, 0.03, 0.04), metal=0.8, rough=0.04)
SKIN = mat("Rider_Skin", (0.62, 0.42, 0.31), rough=0.6)

# --- Ölçüler (metre) ---
RAKE = math.radians(35)
UP = V((0, -math.sin(RAKE), math.cos(RAKE)))  # direksiyon ekseni, yukarı
HB = V((0, 0.462, 1.056))  # alt maşa (direksiyon pivotu)
HT = HB + UP * 0.2  # üst maşa
FA = V((0, 0.95, 0.36))  # ön aks
RA = V((0, -0.95, 0.33))  # arka aks
STEER_M = Matrix.Translation(HB) @ Matrix.Rotation(RAKE, 4, "X")

root = empty("PMG_Chopper", size=0.5)

# ============ Tekerlekler ============


def wheel(name, c, R, tire_rx, tire_rz, spokes, front, parent):
    b = Builder()
    rim_r = R - 2 * tire_rz
    b.torus((0, 0, 0), R - tire_rz, tire_rx, tire_rz, RUBBER, seg=36, mseg=10)
    # Diş izi: dönüşü gözle görmek için hafif kabarık bloklar.
    for i in range(28):
        a = 2 * math.pi * (i + 0.5) / 28
        rot = Matrix.Rotation(a, 4, "X")
        b.box(rot @ V((0, 0, R - 0.006)), (tire_rx * 1.3, 0.02, 0.008), RUBBER, rot=rot)
    b.torus((0, 0, 0), rim_r, 0.018 if front else 0.05, 0.012, CHROME, seg=36, mseg=6)
    b.cyl((-0.07, 0, 0), (0.07, 0, 0), 0.045, m=CHROME, seg=14)
    if front:
        # Telli jant: 24 tel, göbek flanşlarından janta çapraz.
        for i in range(24):
            a = 2 * math.pi * i / 24
            side = 0.04 if i % 2 else -0.04
            hub = V((side, 0.045 * math.cos(a + 0.5), 0.045 * math.sin(a + 0.5)))
            rim = V((side * 0.25, rim_r * math.cos(a), rim_r * math.sin(a)))
            b.cyl(hub, rim, 0.0035, m=CHROME, seg=4, caps=False)
        # Fren diski (solda).
        b.cyl((-0.075, 0, 0), (-0.068, 0, 0), 0.15, m=STEEL, seg=24)
    else:
        # Kalın arka jant: 6 kollu döküm.
        for i in range(6):
            a = 2 * math.pi * i / 6
            p = V((0, rim_r * 0.95 * math.cos(a), rim_r * 0.95 * math.sin(a)))
            b.cyl((0, 0, 0), p, 0.018, m=CHROME, seg=6, squash=(2.2, 1))
        # Kayış dişlisi (solda).
        b.cyl((-0.14, 0, 0), (-0.115, 0, 0), 0.15, m=CHROME, seg=28)
    # Parçalar aks merkezinde kuruldu; önce dünyadaki yerine taşı.
    import bmesh
    bmesh.ops.transform(b.bm, matrix=Matrix.Translation(c), verts=list(b.bm.verts))
    return b.build(name, pivot=Matrix.Translation(c), parent=parent)


# ============ Gövde ============
body = Builder()
# Direksiyon borusu
body.cyl(HB - UP * 0.02, HT + UP * 0.02, 0.035, m=FRAME, seg=12)
# Omurga: üst maşadan seleye
spine = lib.smooth_path([HT + V((0, -0.02, -0.01)), (0, 0.05, 1.0), (0, -0.3, 0.76), (0, -0.55, 0.72)], 3)
body.sweep(spine, 0.026, FRAME)
for sx in (-1, 1):
    # İniş boruları: direksiyon borusundan motorun altına, oradan arka aksa
    down = lib.smooth_path([HB + V((0, -0.01, -0.02)), (sx * 0.08, 0.40, 0.88),
                            (sx * 0.10, 0.31, 0.30), (sx * 0.10, 0.18, 0.15),
                            (sx * 0.10, -0.55, 0.15), (sx * 0.17, -0.93, 0.31)], 3)
    body.sweep(down, 0.022, FRAME)
    # Sele payandaları
    body.sweep(lib.smooth_path([(sx * 0.08, -0.55, 0.72), (sx * 0.15, -0.78, 0.55),
                                (sx * 0.17, -0.93, 0.35)], 3), 0.02, FRAME)
    # Arka aks plakası
    body.box((sx * 0.17, -0.95, 0.33), (0.012, 0.09, 0.07), FRAME)
    # İleri basamak kolları
    body.sweep([(sx * 0.10, 0.31, 0.30), (sx * 0.22, 0.40, 0.35), (sx * 0.29, 0.48, 0.38)], 0.011, CHROME)
body.cyl((-0.09, -0.55, 0.72), (0.09, -0.55, 0.72), 0.02, m=FRAME, seg=8)

# Depo (gözyaşı)
tank_rot = Matrix.Rotation(math.radians(24), 4, "X")
body.sphere((0, 0.06, 1.075), 1.0, PAINT, seg=20, rings=12, rot=tank_rot, sc=(0.15, 0.34, 0.12))
body.cyl((0, 0.13, 1.18), (0, 0.13, 1.205), 0.035, m=CHROME, seg=12)
# Sele
body.sphere((0, -0.39, 0.765), 1.0, LEATHER, seg=16, rings=8, rot=Matrix.Rotation(math.radians(-6), 4, "X"), sc=(0.17, 0.25, 0.055))

# V-twin motor
body.box((0, -0.02, 0.31), (0.19, 0.36, 0.22), ALU)
body.sphere((0, -0.02, 0.24), 1.0, ALU, seg=14, rings=8, sc=(0.1, 0.19, 0.09))
body.box((0, -0.29, 0.32), (0.17, 0.2, 0.17), ALU)  # şanzıman
for tilt, base in ((22.5, (0, 0.06, 0.40)), (-22.5, (0, -0.10, 0.40))):
    t = math.radians(tilt)
    ax = V((0, math.sin(t), math.cos(t)))
    b0 = V(base)
    body.cyl(b0, b0 + ax * 0.24, 0.055, m=ALU, seg=14)
    for k in range(7):  # soğutma kanatçıkları
        c = b0 + ax * (0.04 + k * 0.03)
        body.cyl(c - ax * 0.006, c + ax * 0.006, 0.08, m=ALU, seg=16)
    head = b0 + ax * 0.27
    body.box(head, (0.13, 0.12, 0.06), CHROME, rot=Matrix.Rotation(-t, 4, "X"))
# Hava filtresi (sağ) ve primer kapak (sol)
body.cyl((0.10, 0.0, 0.56), (0.16, 0.0, 0.56), 0.095, m=CHROME, seg=20)
body.sphere((-0.115, -0.16, 0.30), 1.0, CHROME, seg=16, rings=8, sc=(0.03, 0.2, 0.12))

# Egzoz: iki düz "drag pipe" (sağ)
ex1 = lib.smooth_path([(0.05, 0.17, 0.60), (0.14, 0.25, 0.52), (0.18, 0.18, 0.36),
                       (0.20, -0.25, 0.30), (0.205, -0.85, 0.36), (0.205, -1.15, 0.50)], 4)
ex2 = lib.smooth_path([(0.05, -0.19, 0.60), (0.15, -0.26, 0.55), (0.215, -0.42, 0.45),
                       (0.225, -0.95, 0.50), (0.225, -1.16, 0.60)], 4)
body.sweep(ex1, 0.023, CHROME, seg=10)
body.sweep(ex2, 0.023, CHROME, seg=10)

# Arka çamurluk, payandalar, sissy bar, stop
body.band(RA, 0.395, 62, 172, 0.30, 0.006, PAINT, n=16)
for sx in (-1, 1):
    body.sweep([(sx * 0.17, -0.95, 0.33), (sx * 0.155, -1.12, 0.52), (sx * 0.15, -1.18, 0.62)], 0.012, CHROME)
    body.sweep(lib.smooth_path([(sx * 0.15, -1.18, 0.62), (sx * 0.14, -1.14, 0.95), (sx * 0.12, -1.12, 1.18)], 3), 0.012, CHROME)
body.sweep(lib.smooth_path([(-0.12, -1.12, 1.18), (0, -1.12, 1.24), (0.12, -1.12, 1.18)], 4), 0.012, CHROME, caps=False)
tail_a = math.radians(152)
tail_p = RA + V((0, math.cos(tail_a), math.sin(tail_a))) * 0.405
body.box(tail_p, (0.08, 0.03, 0.035), TAILLAMP, rot=Matrix.Rotation(tail_a - math.pi / 2, 4, "X"))

body_ob = body.build("Body", pivot=Matrix.Identity(4), parent=root)
empty("Taillight", tail_p, parent=body_ob, size=0.05)
empty("Exhaust_1", ex1[-1], rot=look(V(ex1[-1]) - V(ex1[-2])), parent=body_ob, size=0.05)
empty("Exhaust_2", ex2[-1], rot=look(V(ex2[-1]) - V(ex2[-2])), parent=body_ob, size=0.05)

# ============ Direksiyon (çatal + gidon) ============
st = Builder()
R35 = Matrix.Rotation(RAKE, 4, "X")
for sx in (-1, 1):
    top = HT + UP * 0.07 + V((sx * 0.1, 0, 0))
    mid = HB - UP * 0.42 + V((sx * 0.1, 0, 0))
    bot = FA + UP * 0.02 + V((sx * 0.1, 0, 0))
    st.cyl(top, mid, 0.021, m=CHROME, seg=12)
    st.cyl(mid + UP * 0.02, bot, 0.03, m=ALU, seg=12)
    st.cyl(bot, FA + V((sx * 0.1, 0, 0)) - UP * 0.03, 0.03, m=ALU, seg=12)
for c in (HT + UP * 0.03, HB - UP * 0.02):
    st.box(c, (0.27, 0.07, 0.035), CHROME, rot=R35)
st.cyl(FA + V((-0.1, 0, 0)), FA + V((0.1, 0, 0)), 0.012, m=CHROME, seg=8)
# Ape hanger: tek parça bükük boru; elcikler arkaya ve aşağı bakar.
right = [(0.0, 0.37, 1.25), (0.08, 0.37, 1.25), (0.17, 0.35, 1.29), (0.22, 0.31, 1.40),
         (0.26, 0.27, 1.46), (0.33, 0.22, 1.41), (0.37, 0.19, 1.36)]
left = [(-x, y, z) for x, y, z in reversed(right[1:])]
st.sweep(lib.smooth_path(left + right, 4), 0.013, CHROME, seg=10)
GRIP = {}
for sx, side in ((1, "R"), (-1, "L")):
    g0, g1 = V((sx * 0.37, 0.19, 1.36)), V((sx * 0.48, 0.15, 1.345))
    st.cyl(g0, g1, 0.019, m=RUBBER, seg=10)
    GRIP[side] = (g0 + g1) / 2
    st.box(V((sx * 0.345, 0.225, 1.385)), (0.03, 0.035, 0.03), CHROME)  # kol yuvası
    st.sweep([V((sx * 0.345, 0.225, 1.385)), V((sx * 0.41, 0.27, 1.375)), V((sx * 0.47, 0.25, 1.365))], 0.006, CHROME)
    # Ayna
    st.sweep([V((sx * 0.32, 0.235, 1.43)), V((sx * 0.35, 0.27, 1.56))], 0.006, CHROME)
    st.cyl(V((sx * 0.35, 0.265, 1.58)), V((sx * 0.35, 0.285, 1.585)), 0.04, m=CHROME, seg=14)
# Far
lamp_c = V((0, 0.56, 1.07))
st.sphere(lamp_c, 1.0, CHROME, seg=16, rings=10, sc=(0.085, 0.07, 0.085))
st.cyl(lamp_c + V((0, 0.05, 0)), lamp_c + V((0, 0.072, 0)), 0.072, m=HEADLAMP, seg=16)
st.sweep([lamp_c + V((0.07, 0, 0)), V((0.1, 0.5, 1.06))], 0.01, CHROME)
st.sweep([lamp_c + V((-0.07, 0, 0)), V((-0.1, 0.5, 1.06))], 0.01, CHROME)
# Kısa ön çamurluk
st.band(FA, 0.40, 30, 128, 0.11, 0.005, PAINT, n=12)

steer = st.build("Steer", pivot=STEER_M, parent=root)
for side, g in GRIP.items():
    empty(f"Grip_{side}", g, parent=steer, size=0.04)
empty("Headlight", lamp_c + V((0, 0.08, 0)), rot=look((0, 1, -0.08)), parent=steer, size=0.05)

wheel("Wheel_Front", FA, 0.36, 0.045, 0.045, 24, True, steer)
wheel("Wheel_Rear", RA, 0.33, 0.12, 0.075, 6, False, root)

empty("Seat", (0, -0.39, 0.81), parent=root, size=0.05)
for sx, side in ((1, "R"), (-1, "L")):
    empty(f"Peg_{side}", (sx * 0.30, 0.48, 0.38), parent=root, size=0.04)

# ============ Sürücü ============
# Eklem noktaları (sağ taraf +X; .L karakterin solu, -X).


def two_bone(a, la, lb, target, pole):
    """İki kemikli IK: a'dan target'a, orta eklem pole yönünde."""
    d = target - a
    dist = min(d.length, la + lb - 1e-4)
    dirn = d.normalized()
    x = (la * la - lb * lb + dist * dist) / (2 * dist)
    h = math.sqrt(max(la * la - x * x, 0))
    p = pole - a
    p = (p - dirn * p.dot(dirn)).normalized()
    return a + dirn * x + p * h


J = {}
J["hips"] = (V((0, -0.36, 0.80)), V((0, -0.37, 0.96)))
J["spine"] = (V((0, -0.37, 0.96)), V((0, -0.39, 1.12)))
J["chest"] = (V((0, -0.39, 1.12)), V((0, -0.40, 1.30)))
J["neck"] = (V((0, -0.40, 1.30)), V((0, -0.39, 1.40)))
J["head"] = (V((0, -0.39, 1.40)), V((0, -0.37, 1.62)))
UA, FO = 0.30, 0.285  # üst kol, ön kol
TH, SH = 0.42, 0.45  # uyluk, baldır


def wrist_for(shoulder, grip):
    return grip - (grip - shoulder).normalized() * 0.065


for sx, s in ((-1, "L"), (1, "R")):
    sh = V((sx * 0.19, -0.40, 1.27))
    J[f"shoulder.{s}"] = (V((sx * 0.03, -0.39, 1.26)), sh)
    w = wrist_for(sh, GRIP[s])
    el = two_bone(sh, UA, FO, w, sh + V((sx * 0.5, 0.1, -0.5)))
    J[f"upper_arm.{s}"] = (sh, el)
    J[f"forearm.{s}"] = (el, w)
    J[f"hand.{s}"] = (w, w + (GRIP[s] - w).normalized() * 0.12)
    hip = V((sx * 0.10, -0.34, 0.80))
    ank = V((sx * 0.30, 0.40, 0.45))
    kn = two_bone(hip, TH, SH, ank, hip + V((sx * 0.4, 0.5, 0.5)))
    J[f"thigh.{s}"] = (hip, kn)
    J[f"shin.{s}"] = (kn, ank)
    J[f"foot.{s}"] = (ank, V((sx * 0.31, 0.59, 0.40)))

PARENT = {"spine": "hips", "chest": "spine", "neck": "chest", "head": "neck"}
for s in "LR":
    PARENT.update({f"shoulder.{s}": "chest", f"upper_arm.{s}": f"shoulder.{s}",
                   f"forearm.{s}": f"upper_arm.{s}", f"hand.{s}": f"forearm.{s}",
                   f"thigh.{s}": "hips", f"shin.{s}": f"thigh.{s}", f"foot.{s}": f"shin.{s}"})

arm_data = bpy.data.armatures.new("Rider_Armature")
arm = bpy.data.objects.new("Rider_Armature", arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, (h, t) in J.items():
    eb = arm_data.edit_bones.new(name)
    eb.head, eb.tail = h, t
    eb.roll = 0
for name, p in PARENT.items():
    arm_data.edit_bones[name].parent = arm_data.edit_bones[p]
    arm_data.edit_bones[name].use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")
parent_keep(arm, root)

# Gövde parçaları, her biri bir kemiğe bağlı (eklem küreleri iki kemiğe yarı yarıya).
rb = Builder()
hb, ht = J["hips"]
rb.cyl(hb + V((0, 0.01, -0.06)), ht, 0.165, 0.15, m=JEANS, seg=14, squash=(1, 0.72), group="hips")
rb.cyl(J["spine"][0] - V((0, 0, 0.03)), J["spine"][1], 0.15, 0.16, m=JACKET, seg=14, squash=(1, 0.7), group="spine")
rb.cyl(J["chest"][0] - V((0, 0, 0.02)), J["chest"][1] + V((0, 0, 0.01)), 0.165, 0.185, m=JACKET, seg=14, squash=(1, 0.66), group="chest")
rb.cyl(J["neck"][0], J["neck"][1] + V((0, 0, 0.03)), 0.05, m=SKIN, seg=10, group="neck")
hc = V((0, -0.385, 1.50))
rb.sphere(hc, 1.0, HELMET, seg=18, rings=12, sc=(0.135, 0.15, 0.145), group="head")
rb.sphere(hc + V((0, 0.085, -0.005)), 1.0, VISOR, seg=16, rings=8, sc=(0.11, 0.075, 0.06), group="head")
rb.cyl(hc + V((0, 0.06, -0.11)), hc + V((0, 0.12, -0.08)), 0.05, 0.035, m=HELMET, seg=10, group="head")  # çene
for s in "LR":
    sh0, sh1 = J[f"shoulder.{s}"]
    rb.sphere(sh1, 0.07, JACKET, seg=10, rings=6, group={f"shoulder.{s}": 0.5, f"upper_arm.{s}": 0.5})
    a, e = J[f"upper_arm.{s}"]
    rb.cyl(a, e, 0.058, 0.05, m=JACKET, seg=10, group=f"upper_arm.{s}")
    rb.sphere(e, 0.05, JACKET, seg=10, rings=6, group={f"upper_arm.{s}": 0.5, f"forearm.{s}": 0.5})
    e, w = J[f"forearm.{s}"]
    rb.cyl(e, w, 0.048, 0.04, m=JACKET, seg=10, group=f"forearm.{s}")
    w, ht2 = J[f"hand.{s}"]
    rb.cyl(w - (ht2 - w) * 0.1, ht2, 0.042, 0.036, m=GLOVE, seg=8, squash=(1, 0.75), group=f"hand.{s}")
    h, k = J[f"thigh.{s}"]
    rb.sphere(h, 0.09, JEANS, seg=10, rings=6, group={"hips": 0.5, f"thigh.{s}": 0.5})
    rb.cyl(h, k, 0.088, 0.066, m=JEANS, seg=10, group=f"thigh.{s}")
    rb.sphere(k, 0.066, JEANS, seg=10, rings=6, group={f"thigh.{s}": 0.5, f"shin.{s}": 0.5})
    k, an = J[f"shin.{s}"]
    rb.cyl(k, an, 0.06, 0.052, m=JEANS, seg=10, group=f"shin.{s}")
    rb.cyl(an - (an - k).normalized() * 0.16, an + V((0, 0, -0.03)), 0.056, m=BOOT, seg=10, group=f"shin.{s}")
    an, toe = J[f"foot.{s}"]
    fd = (toe - an)
    rb.box((an + toe) / 2 + V((0, -0.01, -0.035)), (0.095, fd.length + 0.07, 0.085), BOOT,
           rot=fd.to_track_quat("Y", "Z").to_matrix().to_4x4(), group=f"foot.{s}")
rider = rb.build("Rider", pivot=Matrix.Identity(4))
mod = rider.modifiers.new("Armature", "ARMATURE")
mod.object = arm
parent_keep(rider, arm)

# ============ Pozlar ve animasyonlar ============
bpy.context.view_layer.update()
pose = arm.pose
for pb in pose.bones:
    pb.rotation_mode = "QUATERNION"


def upd():
    bpy.context.view_layer.update()


def rest():
    for pb in pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    upd()


def set_bone(name, head, tail):
    pb = pose.bones[name]
    b = pb.bone
    R = (b.tail_local - b.head_local).normalized().rotation_difference((tail - head).normalized())
    M = (R.to_matrix() @ b.matrix_local.to_3x3()).to_4x4()
    M.translation = head
    pb.matrix = M
    upd()


def rot_world(name, axis, deg, pivot=None):
    pb = pose.bones[name]
    p = pb.head.copy() if pivot is None else V(pivot)
    R = Matrix.Rotation(math.radians(deg), 4, axis)
    pb.matrix = Matrix.Translation(p) @ R @ Matrix.Translation(-p) @ pb.matrix
    upd()


def move_world(name, delta):
    pb = pose.bones[name]
    M = pb.matrix.copy()
    M.translation += V(delta)
    pb.matrix = M
    upd()


def steer_point(p, deg):
    """Direksiyon deg derece dönünce p noktasının yeni yeri."""
    R = Matrix.Rotation(math.radians(deg), 4, UP)
    return HB + (R @ (V(p) - HB))


def solve_arms(steer_deg=0.0):
    for sx, s in ((-1, "L"), (1, "R")):
        g = steer_point(GRIP[s], steer_deg)
        sh = pose.bones[f"upper_arm.{s}"].head.copy()
        w = wrist_for(sh, g)
        el = two_bone(sh, UA, FO, w, sh + V((sx * 0.5, 0.1, -0.5)))
        set_bone(f"upper_arm.{s}", sh, el)
        set_bone(f"forearm.{s}", el, w)
        set_bone(f"hand.{s}", w, w + (g - w).normalized() * 0.12)


def solve_leg(s, ankle, toe, pole_off):
    sx = -1 if s == "L" else 1
    hip = pose.bones[f"thigh.{s}"].head.copy()
    kn = two_bone(hip, TH, SH, V(ankle), hip + V(pole_off) * V((sx, 1, 1)))
    set_bone(f"thigh.{s}", hip, kn)
    set_bone(f"shin.{s}", kn, V(ankle))
    set_bone(f"foot.{s}", V(ankle), V(toe))


def solve_legs():
    for sx, s in ((-1, "L"), (1, "R")):
        solve_leg(s, (sx * 0.30, 0.40, 0.45), (sx * 0.31, 0.59, 0.40), (0.4, 0.5, 0.5))


def key(frame):
    for pb in pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)


def action(name, frames):
    """frames: [(kare, poz_işlevi)]; her kare dinlenme pozundan kurulur."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    for f, fn in frames:
        rest()
        fn()
        key(f)
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    track.mute = True
    arm.animation_data.action = None
    rest()


def ride(t):
    def fn():
        ph = 2 * math.pi * t
        rot_world("chest", "X", -1.2 * math.sin(ph))
        rot_world("head", "Z", 4 * math.sin(ph * 0.5 + 0.6))
        rot_world("head", "X", 1.5 * math.sin(ph + 1.0))
        solve_arms()
        solve_legs()
    return fn


def steer_pose(deg):
    def fn():
        sgn = 1 if deg > 0 else -1
        rot_world("chest", "Z", 6 * sgn)
        rot_world("head", "Z", 12 * sgn)
        solve_arms(deg)
        solve_legs()
    return fn


def lean_pose(sgn):  # sgn: -1 sol, +1 sağ
    def fn():
        move_world("hips", (0.035 * sgn, 0, -0.005))
        rot_world("hips", "Y", 9 * sgn)
        rot_world("chest", "Y", -3 * sgn)
        rot_world("head", "Y", -7 * sgn)
        rot_world("head", "Z", 8 * -sgn)
        solve_arms()
        solve_legs()
    return fn


def tuck():
    rot_world("spine", "X", -9)
    rot_world("chest", "X", -10)
    rot_world("head", "X", 14)
    solve_arms()
    solve_legs()


def foot_down():
    move_world("hips", (-0.02, 0, 0))
    rot_world("head", "Z", 8)
    solve_arms()
    solve_leg("R", (0.30, 0.40, 0.45), (0.31, 0.59, 0.40), (0.4, 0.5, 0.5))
    solve_leg("L", (-0.40, -0.12, 0.12), (-0.41, 0.07, 0.07), (0.5, 0.6, 0.2))


N = 60  # Ride: 2 sn, 30 kare/sn
action("Ride", [(1 + i * 6, ride(i * 6 / N)) for i in range(N // 6 + 1)])
action("Steer_L", [(1, steer_pose(30)), (2, steer_pose(30))])
action("Steer_R", [(1, steer_pose(-30)), (2, steer_pose(-30))])
action("Lean_L", [(1, lean_pose(-1)), (2, lean_pose(-1))])
action("Lean_R", [(1, lean_pose(1)), (2, lean_pose(1))])
action("Tuck", [(1, tuck), (2, tuck)])
action("FootDown_L", [(1, foot_down), (2, foot_down)])
bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, N + 1

# Oyun koduna yardımcı bilgiler (glTF extras -> three.js userData)
root["pmg"] = 1
root["wheelbase"] = float((FA - RA).length)
root["wheel_radius_front"] = 0.36
root["wheel_radius_rear"] = 0.33
root["rake_deg"] = 35.0
root["steer_max_deg"] = 30.0

out = os.path.join(lib.ASSETS, "chopper.glb")
lib.export_glb(root, out, animations=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", "chopper.blend"))

tris = sum(len(p.vertices) - 2 for o in lib.descendants(root) if o.type == "MESH" for p in o.data.polygons)
print("UCGEN", tris)
