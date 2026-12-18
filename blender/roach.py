"""Lülülü: iki ayağı üzerinde yürüyen çizgi film hamam böceği -> assets/roach.glb

Alihan'ın isteği: hamam böcekleri insan gibi iki ayak üzerinde yürüsün.
Arka bacak çifti yürür, orta çift kol olur, ön küçük çift göğüste el
kol sallar. Parlak kanat kabukları sırtta, solgun halkalı kalkan
(pronotum), kocaman gözler ve uzun antenler.

İskelet: hips > spine > chest > head > ant.*, chest > arm/fore, mini,
wing; hips > thigh > shin > foot. Her parça tek kemiğe bağlı (sert kabuk).
Animasyonlar (30 fps, döngülü): Idle, Walk, Run, Talk.

Kök Roach: orijin iki ayak arasında yerde, +Y ileri (three'de -Z).
Boy ~1.15 m (antenler hariç); oyun ölçeği JS'de.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402

import lib  # noqa: E402
from lib import V, Builder, empty, mat, parent_keep  # noqa: E402

lib.reset()

# ---------- Malzemeler (az: her biri bir çizim çağrısı) ----------
SHELL = mat("RC_Shell", (0.30, 0.10, 0.03), rough=0.28, coat=0.9, coat_rough=0.08)
DARK = mat("RC_Dark", (0.075, 0.032, 0.012), rough=0.45, coat=0.4)
TAN = mat("RC_Tan", (0.68, 0.44, 0.19), rough=0.5, coat=0.3)
EYE = mat("RC_Eye", (0.97, 0.97, 0.95), rough=0.15, coat=1.0)
PUPIL = mat("RC_Pupil", (0.01, 0.01, 0.01), rough=0.1, coat=1.0)

# ---------- Eklemler ----------
J = {
    "hips": (V((0, 0, 0.42)), V((0, 0, 0.56))),
    "spine": (V((0, 0, 0.56)), V((0, 0, 0.76))),
    "chest": (V((0, 0, 0.76)), V((0, 0.01, 0.93))),
    "head": (V((0, 0.02, 0.93)), V((0, 0.05, 1.10))),
}
PARENT = {"spine": "hips", "chest": "spine", "head": "chest"}
for sx, s in ((-1, "L"), (1, "R")):
    J[f"thigh.{s}"] = (V((sx * 0.09, 0, 0.44)), V((sx * 0.105, 0.03, 0.25)))
    J[f"shin.{s}"] = (V((sx * 0.105, 0.03, 0.25)), V((sx * 0.105, -0.02, 0.06)))
    J[f"foot.{s}"] = (V((sx * 0.105, -0.02, 0.06)), V((sx * 0.11, 0.13, 0.02)))
    J[f"arm.{s}"] = (V((sx * 0.13, 0.02, 0.80)), V((sx * 0.25, 0.05, 0.64)))
    J[f"fore.{s}"] = (V((sx * 0.25, 0.05, 0.64)), V((sx * 0.29, 0.14, 0.49)))
    J[f"mini.{s}"] = (V((sx * 0.09, 0.10, 0.87)), V((sx * 0.18, 0.19, 0.79)))
    J[f"wing.{s}"] = (V((sx * 0.045, -0.11, 0.90)), V((sx * 0.06, -0.15, 0.44)))
    J[f"ant.{s}"] = (V((sx * 0.035, 0.13, 1.05)), V((sx * 0.10, 0.22, 1.30)))
    PARENT.update({f"thigh.{s}": "hips", f"shin.{s}": f"thigh.{s}", f"foot.{s}": f"shin.{s}",
                   f"arm.{s}": "chest", f"fore.{s}": f"arm.{s}", f"mini.{s}": "chest",
                   f"wing.{s}": "chest", f"ant.{s}": "head"})

root = empty("Roach")
arm_data = bpy.data.armatures.new("Roach_Armature")
arm = bpy.data.objects.new("Roach_Armature", arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, (h, t) in J.items():
    eb = arm_data.edit_bones.new(name)
    eb.head, eb.tail = h, t
    eb.roll = 0
for name, pp in PARENT.items():
    arm_data.edit_bones[name].parent = arm_data.edit_bones[pp]
    arm_data.edit_bones[name].use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")
parent_keep(arm, root)

# ---------- Gövde ----------
b = Builder()


def look_rot(d, up=(0, 0, 1)):
    return d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()


# Karın: halkalı, aşağı doğru sivrilen (alt yarı hips, üst yarı spine)
ABD = [(0.40, 0.10, 0.085, "hips"), (0.46, 0.145, 0.12, "hips"), (0.53, 0.165, 0.135, "hips"),
       (0.60, 0.17, 0.14, "spine"), (0.67, 0.165, 0.135, "spine"), (0.74, 0.15, 0.12, "spine")]
for i, (z, rx, ry, g) in enumerate(ABD):
    # her halka ayrı yassı elips: arası koyu çizgi gibi görünür
    b.sphere((0, -0.02, z), 1.0, SHELL if i % 2 else DARK, seg=20, rings=10, sc=(rx, ry, 0.052), group=g)
    # karın önü açık renk segment plakası
    b.sphere((0, 0.035 + ry * 0.62, z), 1.0, TAN, seg=14, rings=8, sc=(rx * 0.62, 0.05, 0.036), group=g)
b.sphere((0, -0.02, 0.36), 1.0, DARK, seg=14, rings=8, sc=(0.06, 0.05, 0.05), group="hips")
# kuyruk uçları (cerci)
for sx in (-1, 1):
    b.cyl((sx * 0.04, -0.06, 0.37), (sx * 0.08, -0.16, 0.30), 0.016, 0.004, m=DARK, seg=6, group="hips")
# Göğüs (thorax)
b.sphere((0, 0, 0.83), 1.0, SHELL, seg=20, rings=12, sc=(0.15, 0.125, 0.10), group="chest")
b.sphere((0, 0.06, 0.82), 1.0, TAN, seg=14, rings=8, sc=(0.10, 0.08, 0.07), group="chest")
# Kalkan (pronotum): solgun kenarlı, koyu çift lekeli parlak kubbe; başın üstüne taşar
b.sphere((0, 0.0, 0.925), 1.0, TAN, seg=24, rings=10, sc=(0.19, 0.16, 0.045), group="chest")
b.sphere((0, -0.005, 0.94), 1.0, SHELL, seg=22, rings=10, sc=(0.145, 0.12, 0.04), group="chest")
for sx in (-1, 1):
    b.sphere((sx * 0.045, 0.0, 0.972), 1.0, DARK, seg=12, rings=6, sc=(0.04, 0.07, 0.012), group="chest")

# Kanat kabukları (elytra): sırtta, uca doğru incelen parlak yapraklar
for sx, s in ((-1, "L"), (1, "R")):
    rings = []
    for k in range(9):
        t = k / 8
        z = 0.90 - t * 0.50
        w = 0.105 * math.sin(math.pi * (0.12 + 0.88 * t)) ** 0.7 + 0.01
        th = 0.022 * (1 - 0.6 * t) + 0.006
        cx = sx * (0.055 + 0.01 * t)
        cy = -0.135 - 0.03 * math.sin(math.pi * t) - 0.02 * t
        ring = []
        for j in range(12):
            a = 2 * math.pi * j / 12
            ring.append((cx + sx * w * math.cos(a), cy - th * math.sin(a), z))
        rings.append(ring)
    b.loft(rings, SHELL, group=f"wing.{s}")
    # orta damar
    b.sweep([V((sx * 0.06, -0.165, 0.88)), V((sx * 0.065, -0.185, 0.66)), V((sx * 0.07, -0.17, 0.45))],
            0.006, DARK, seg=5, group=f"wing.{s}")

# Baş: aşağı-ileri eğik, kocaman çizgi film gözleri
b.sphere((0, 0.07, 1.0), 1.0, DARK, seg=20, rings=12, sc=(0.105, 0.09, 0.095), group="head")
b.sphere((0, 0.13, 0.955), 1.0, TAN, seg=14, rings=8, sc=(0.06, 0.04, 0.04), group="head")  # dudak plakası
for sx in (-1, 1):
    b.sphere((sx * 0.052, 0.125, 1.045), 0.05, EYE, seg=16, rings=10, sc=(1, 0.85, 1.15), group="head")
    b.sphere((sx * 0.047, 0.165, 1.04), 0.022, PUPIL, seg=12, rings=8, group="head")
    b.sphere((sx * 0.040, 0.178, 1.052), 0.007, EYE, seg=6, rings=4, group="head")  # parıltı
    # kaş (ifade)
    b.cyl((sx * 0.025, 0.15, 1.1), (sx * 0.085, 0.14, 1.09), 0.008, m=DARK, seg=6, group="head")
    # çene parçaları ve dokunaçlar (palp)
    b.cyl((sx * 0.025, 0.15, 0.94), (sx * 0.012, 0.175, 0.905), 0.012, 0.006, m=DARK, seg=6, group="head")
    b.sweep([V((sx * 0.05, 0.13, 0.94)), V((sx * 0.07, 0.17, 0.90)), V((sx * 0.06, 0.19, 0.86))],
            0.008, DARK, seg=5, group="head")
# gülümseme
b.sweep(lib.smooth_path([V((-0.035, 0.158, 0.975)), V((0, 0.168, 0.962)), V((0.035, 0.158, 0.975))], 3),
        0.006, DARK, seg=5, group="head")

# Antenler: uzun, kavisli, uca doğru ince
for sx, s in ((-1, "L"), (1, "R")):
    pts = lib.smooth_path([V((sx * 0.035, 0.13, 1.05)), V((sx * 0.08, 0.2, 1.22)), V((sx * 0.13, 0.17, 1.40)),
                           V((sx * 0.22, 0.05, 1.52)), V((sx * 0.32, -0.1, 1.50))], 4)
    for i in range(len(pts) - 1):
        r = 0.011 * (1 - i / len(pts)) + 0.003
        b.cyl(pts[i], pts[i + 1], r, r * 0.92, m=DARK, seg=6, caps=False, group=f"ant.{s}")
        if i % 2 == 0:
            b.sphere(pts[i], r * 1.15, DARK, seg=6, rings=4, group=f"ant.{s}")  # boğum


def spiny(p0, p1, r0, r1, g, spines=2, side=1):
    """Dikenli bacak parçası."""
    p0, p1 = V(p0), V(p1)
    b.cyl(p0, p1, r0, r1, m=SHELL, seg=8, group=g)
    b.sphere(p0, r0 * 1.15, DARK, seg=8, rings=6, group=g)
    d = (p1 - p0)
    out = V((side, 0, 0)).cross(d).normalized() if abs(d.normalized().x) < 0.9 else V((0, 0, 1))
    for k in range(spines):
        t = (k + 1) / (spines + 1)
        q = p0.lerp(p1, t)
        tip = q + (V((side * 0.6, 0, 0)) - out * 0.8).normalized() * 0.04 + d.normalized() * 0.02
        b.cyl(q, tip, r1 * 0.45, 0.002, m=DARK, seg=4, group=g)


for sx, s in ((-1, "L"), (1, "R")):
    th, sh, ft = J[f"thigh.{s}"], J[f"shin.{s}"], J[f"foot.{s}"]
    # kalça eklemi (coxa)
    b.sphere(th[0], 0.05, SHELL, seg=10, rings=8, sc=(1, 1.2, 1), group="hips")
    b.cyl(th[0], th[1], 0.042, 0.03, m=SHELL, seg=10, group=f"thigh.{s}", squash=(1.25, 1))
    spiny(sh[0], sh[1], 0.028, 0.018, f"shin.{s}", spines=3, side=sx)
    # ayak: segmentli tarsus, iki tırnak; yere basan geniş taban
    a, toe = ft
    b.sphere(a, 0.024, DARK, seg=8, rings=6, group=f"foot.{s}")
    segs = [a.lerp(toe, t) for t in (0, 0.3, 0.55, 0.8, 1.0)]
    for i in range(4):
        b.sphere(segs[i].lerp(segs[i + 1], 0.5), 1.0, SHELL if i % 2 else DARK, seg=8, rings=6,
                 sc=(0.03, 0.035, 0.018), group=f"foot.{s}")
    for cx in (-1, 1):
        b.cyl(toe, toe + V((cx * 0.03, 0.04, -0.01)), 0.008, 0.002, m=DARK, seg=4, group=f"foot.{s}")
    # kollar (orta bacak çifti)
    ua, fo = J[f"arm.{s}"], J[f"fore.{s}"]
    b.sphere(ua[0], 0.04, SHELL, seg=10, rings=8, group="chest")
    b.cyl(ua[0], ua[1], 0.032, 0.024, m=SHELL, seg=8, group=f"arm.{s}", squash=(1.2, 1))
    spiny(fo[0], fo[1], 0.022, 0.015, f"fore.{s}", spines=2, side=sx)
    hand = fo[1]
    b.sphere(hand, 0.022, DARK, seg=8, rings=6, group=f"fore.{s}")
    for k, (dx, dy, dz) in enumerate(((0.02, 0.05, -0.02), (-0.015, 0.05, -0.025), (sx * 0.03, 0.02, 0.02))):
        b.cyl(hand, hand + V((sx * dx, dy, dz)), 0.008, 0.003, m=DARK, seg=4, group=f"fore.{s}")
    # ön küçük kollar
    mn = J[f"mini.{s}"]
    b.cyl(mn[0], mn[1], 0.018, 0.012, m=SHELL, seg=6, group=f"mini.{s}")
    b.cyl(mn[1], mn[1] + V((sx * 0.03, 0.05, -0.05)), 0.012, 0.004, m=DARK, seg=5, group=f"mini.{s}")

body = b.build("Roach_Body", pivot=Matrix.Identity(4), weighted=False)
# Uzak sürüm (LOD): aynı iskelet, sadeleştirilmiş gövde (oyunda ~22 m ötesi)
lod = body.copy()
lod.data = body.data.copy()
lod.name = lod.data.name = "Roach_Body_LOD"
bpy.context.scene.collection.objects.link(lod)
dec = lod.modifiers.new("Decimate", "DECIMATE")
dec.ratio = 0.26
bpy.context.view_layer.objects.active = lod
with bpy.context.temp_override(object=lod, active_object=lod):
    bpy.ops.object.modifier_apply(modifier="Decimate")
for ob in (body, lod):
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    parent_keep(ob, arm)

# ============ Animasyonlar ============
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


def rot(name, axis, deg):
    """Kemiği kendi başı çevresinde dünya ekseninde döndürür (çocuklar izler)."""
    pb = pose.bones[name]
    pv = pb.head.copy()
    R = Matrix.Rotation(math.radians(deg), 4, axis)
    pb.matrix = Matrix.Translation(pv) @ R @ Matrix.Translation(-pv) @ pb.matrix
    upd()


def move(name, delta):
    pb = pose.bones[name]
    Mx = pb.matrix.copy()
    Mx.translation += V(delta)
    pb.matrix = Mx
    upd()


def key(frame):
    for pb in pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)


def action(name, n, fn, step=2):
    """n karelik döngü: fn(faz 0..1) pozu kurar. Son kare ilkiyle aynı."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    for f in list(range(0, n, step)) + [n]:
        rest()
        fn((f % n) / n)
        key(f + 1)
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    track.mute = True
    arm.animation_data.action = None
    rest()


TAU = 2 * math.pi


def legs(ph, swing, lift, flex):
    """İki ayak yürüyüşü: ph faz (radyan). Sol ve sağ yarım tur kaydırmalı."""
    for s, o in (("L", 0.0), ("R", math.pi)):
        p = ph + o
        a = swing * math.sin(p)                     # kalça: + ileri
        knee = flex + lift * max(0.0, math.sin(p + math.pi / 2)) ** 1.5  # öne salınırken diz kırılır
        rot(f"thigh.{s}", "X", a + knee * 0.35)
        rot(f"shin.{s}", "X", -knee)
        # ayak yere paralel kalsın; taban basışında hafif yuvarlanma
        rot(f"foot.{s}", "X", -(a + knee * 0.35 - knee) - 6 * math.cos(p))


def arms(ph, swing, out=0.0, up=0.0):
    for s, o, sx in (("L", math.pi, -1), ("R", 0.0, 1)):
        p = ph + o
        rot(f"arm.{s}", "X", swing * math.sin(p) + up)
        rot(f"arm.{s}", "Y", -sx * out)
        rot(f"fore.{s}", "X", 25 + 10 * math.sin(p + 0.8))


def antennae(t, amp, back=0.0):
    for s, o, sx in (("L", 0.0, -1), ("R", 1.7, 1)):
        rot(f"ant.{s}", "X", -back + amp * math.sin(TAU * t * 2 + o))
        rot(f"ant.{s}", "Y", sx * amp * 0.6 * math.sin(TAU * t + o))


def idle(t):
    ph = TAU * t
    move("hips", (0, 0, -0.004 + 0.004 * math.sin(ph * 2)))
    rot("spine", "X", 1.5 * math.sin(ph))
    rot("chest", "X", -1.5 * math.sin(ph))
    rot("head", "Z", 12 * math.sin(ph))
    rot("head", "X", 4 * math.sin(ph * 2 + 1))
    legs(0.0, 0, 0, 6)
    for s, sx in (("L", -1), ("R", 1)):
        rot(f"arm.{s}", "Y", -sx * 6)
        rot(f"arm.{s}", "X", 4 * math.sin(ph + (0 if s == "L" else 1.2)))
        rot(f"fore.{s}", "X", 30)
        rot(f"mini.{s}", "X", 15 * math.sin(ph * 3 + (0 if s == "L" else 2)))
    antennae(t, 14)
    for s, sx in (("L", -1), ("R", 1)):
        rot(f"wing.{s}", "Y", sx * 2 * max(0.0, math.sin(ph * 4)))


def walk(t):
    ph = TAU * t
    move("hips", (0, 0, 0.02 * abs(math.cos(ph)) - 0.015))
    rot("hips", "Z", 8 * math.sin(ph))          # kalça sallantısı
    rot("hips", "Y", 4 * math.sin(ph))
    rot("spine", "Z", -6 * math.sin(ph))
    rot("chest", "X", 5)
    rot("chest", "Z", -4 * math.sin(ph))
    rot("head", "Z", 6 * math.sin(ph))
    rot("head", "X", -3 * math.cos(ph * 2))
    legs(ph, 30, 50, 10)
    arms(ph, 32, out=8)
    for s in "LR":
        rot(f"mini.{s}", "X", 20 * math.sin(ph * 2 + (0 if s == "L" else math.pi)))
    antennae(t, 10, back=6)


def run(t):
    ph = TAU * t
    move("hips", (0, 0, 0.045 * abs(math.cos(ph)) - 0.03))
    rot("hips", "Z", 10 * math.sin(ph))
    rot("spine", "X", 12)                        # öne eğilip panikle kaçar
    rot("chest", "X", 8)
    rot("head", "X", -12)
    rot("head", "Z", 10 * math.sin(ph * 2))
    legs(ph, 48, 85, 18)
    # kollar havada çırpınır
    for s, sx, o in (("L", -1, 0.0), ("R", 1, math.pi)):
        rot(f"arm.{s}", "Y", -sx * 35)
        rot(f"arm.{s}", "X", 120 + 30 * math.sin(ph * 2 + o))
        rot(f"fore.{s}", "X", 20 + 25 * math.sin(ph * 2 + o + 1))
        rot(f"mini.{s}", "X", -40 + 30 * math.sin(ph * 4 + o))
    antennae(t, 18, back=30)
    for s, sx in (("L", -1), ("R", 1)):
        rot(f"wing.{s}", "Y", sx * (10 + 8 * math.sin(ph * 4)))   # kanatlar kalkar


def talk(t):
    ph = TAU * t
    move("hips", (0, 0, 0.006 * math.sin(ph * 4)))
    rot("chest", "X", -5 + 4 * math.sin(ph * 2))
    rot("head", "X", 10 * math.sin(ph * 4))      # "lü-lü-lü" baş sallaması
    rot("head", "Z", 10 * math.sin(ph))
    legs(0.0, 0, 0, 8)
    # sağ kol el sallar, sol kol kalçada
    rot("arm.R", "Y", -60)
    rot("arm.R", "X", -40 + 15 * math.sin(ph * 2))
    rot("fore.R", "Y", 35 * math.sin(ph * 4))
    rot("arm.L", "Y", 30)
    rot("arm.L", "X", 10)
    rot("fore.L", "Z", -70)
    for s in "LR":
        rot(f"mini.{s}", "X", 25 * math.sin(ph * 4 + (0 if s == "L" else 1.5)))
    antennae(t, 22)


action("Idle", 60, idle)
action("Walk", 24, walk)
action("Run", 14, run, step=1)
action("Talk", 40, talk)

out = os.path.join(lib.ASSETS, "roach.glb")
lib.export_glb(root, out, animations=True, draco=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", "roach.blend"))
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print("UCGEN roach", tris, "LOD", sum(len(p.vertices) - 2 for p in lod.data.polygons))
