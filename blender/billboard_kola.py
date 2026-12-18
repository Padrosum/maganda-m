"""Kolaçekirdek reklam panosu -> assets/billboard_kola.glb

Alihan'ın isteği: birkaç yeni reklam panosu; üzerinde Adrian ve Ablası
"kolaçekirdek" yapmayı seviyor yazsın. Kola ve çekirdek görseli yok,
yalnız yazı. Abla panosundan ayrı görünsün diye: tek kalın direkli
(unipole), gece mavisi zemin, turkuaz neon çerçeve, üç satır 3B harf.

Kök Billboard_Kola: orijin taban ortasında yerde, +Y ön yüz (three'de -Z),
iki yüzü de yazılı.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402

import lib  # noqa: E402
from lib import V, Builder, empty, mat  # noqa: E402

lib.reset()
FONT = os.path.join(lib.ROOT, "web", "fonts", "BarlowCondensed-SemiBold.ttf")

CONCRETE = mat("KB_Concrete", (0.30, 0.29, 0.28), rough=0.92)
STEEL = mat("KB_Steel", (0.16, 0.17, 0.19), metal=0.8, rough=0.4)
STEEL_L = mat("KB_Steel_Light", (0.42, 0.44, 0.46), metal=0.85, rough=0.35)
CABINET = mat("KB_Cabinet", (0.03, 0.03, 0.04), metal=0.5, rough=0.5)
PANEL = mat("KB_Panel", (0.02, 0.04, 0.13), rough=0.6, emit=(0.025, 0.05, 0.16), strength=0.5)
STRIPE = mat("KB_Stripe", (0.05, 0.10, 0.28), rough=0.6, emit=(0.05, 0.11, 0.30), strength=0.45)
NEON = mat("KB_Neon", (0.1, 0.95, 0.9), emit=(0.15, 1.0, 0.92), strength=3.2)
WHITE_E = mat("KB_White", (1.0, 0.97, 0.92), emit=(1.0, 0.96, 0.9), strength=2.4)
ORANGE_E = mat("KB_Orange", (1.0, 0.55, 0.08), emit=(1.0, 0.5, 0.06), strength=2.8)
PINK_E = mat("KB_Pink", (1.0, 0.25, 0.6), emit=(1.0, 0.22, 0.58), strength=2.4)
FLOOD = mat("KB_Flood", (1.0, 0.96, 0.86), emit=(1.0, 0.94, 0.8), strength=5.0)


def slab2d(b, pts, thick, m, M):
    t = bmesh.new()
    f = t.faces.new([t.verts.new((u, 0.0, v)) for u, v in pts])
    f.normal_update()
    if f.normal.y < 0:
        f.normal_flip()
    ext = bmesh.ops.extrude_face_region(t, geom=[f])
    nv = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(t, verts=nv, vec=(0, thick, 0))
    bmesh.ops.triangulate(t, faces=list(t.faces))
    bmesh.ops.recalc_face_normals(t, faces=list(t.faces))
    b._add_bm(t, m, smooth=False, M=M)


def star_pts(r_out, r_in, n=4):
    return [((r_out if i % 2 == 0 else r_in) * math.cos(math.pi / 2 + i * math.pi / n),
             (r_out if i % 2 == 0 else r_in) * math.sin(math.pi / 2 + i * math.pi / n)) for i in range(n * 2)]


def text_mesh(b, text, size, M, m, extrude=0.045):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = text
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.size = size
    cu.extrude = extrude
    cu.resolution_u = 3
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    ob = bpy.data.objects.new("txt", cu)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    t = bmesh.new()
    t.from_mesh(me)
    bmesh.ops.triangulate(t, faces=list(t.faces))
    R = Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
    b._add_bm(t, m, smooth=False, M=M @ R)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)


PW, PH, PD = 10.0, 4.6, 0.5
CZ = 7.2
BOT_Z, TOP_Z = CZ - PH / 2, CZ + PH / 2

root = empty("Billboard_Kola")
root["width"], root["height"] = PW, TOP_Z + 0.7
struct = Builder()
face = Builder()

# 1) Kaide ve tek kalın direk (konik flanşlı)
struct.rbox((0, 0, 0.3), (2.2, 2.2, 0.6), CONCRETE, bevel=0.08, segs=2)
struct.cyl((0, 0, 0.6), (0, 0, 1.0), 0.78, 0.5, m=STEEL_L, seg=20)
struct.cyl((0, 0, 1.0), (0, 0, BOT_Z + 0.3), 0.46, 0.42, m=STEEL, seg=20)
for z in (1.6, 3.2):
    struct.cyl((0, 0, z), (0, 0, z + 0.08), 0.5, m=STEEL_L, seg=20)  # kaynak bileziği
# direk başı T kirişi
struct.rbox((0, 0, BOT_Z - 0.35), (PW * 0.7, 0.5, 0.36), STEEL, bevel=0.03, segs=1)
for sx in (-1, 1):
    struct.cyl((0, 0, BOT_Z - 1.6), (sx * PW * 0.33, 0, BOT_Z - 0.4), 0.09, m=STEEL_L, seg=10)

# 2) Kabin ve turkuaz neon çerçeve (iki yüz)
struct.rbox((0, 0, CZ), (PW + 0.3, PD, PH + 0.3), CABINET, bevel=0.06, segs=2)
WALK_Z = BOT_Z - 0.62
for sy in (-1, 1):
    y = sy * (PD / 2 + 0.03)
    struct.box((0, y, TOP_Z + 0.08), (PW + 0.3, 0.07, 0.09), NEON)
    struct.box((0, y, BOT_Z - 0.08), (PW + 0.3, 0.07, 0.09), NEON)
    for sx in (-1, 1):
        struct.box((sx * (PW / 2 + 0.11), y, CZ), (0.09, 0.07, PH + 0.25), NEON)
    # bakım iskelesi + korkuluk
    wy = sy * (PD / 2 + 0.4)
    struct.box((0, wy, WALK_Z), (PW - 0.6, 0.55, 0.05), STEEL)
    for kx in (-4.2, -2.1, 0.0, 2.1, 4.2):
        struct.box((kx, sy * (PD / 2 + 0.28), WALK_Z - 0.06), (0.06, 0.7, 0.08), STEEL_L)
        struct.cyl((kx, sy * (PD / 2 + 0.65), WALK_Z), (kx, sy * (PD / 2 + 0.65), WALK_Z + 0.5), 0.02, m=STEEL_L, seg=6)
    struct.cyl((-(PW / 2 - 0.3), sy * (PD / 2 + 0.65), WALK_Z + 0.5),
               (PW / 2 - 0.3, sy * (PD / 2 + 0.65), WALK_Z + 0.5), 0.022, m=STEEL_L, seg=6)
    # alttan yukarı vuran projektörler
    for lx in (-3.6, -1.2, 1.2, 3.6):
        p = V((lx, sy * (PD / 2 + 0.62), WALK_Z + 0.1))
        rot = Matrix.Rotation(math.radians(-sy * 40), 4, "X")
        struct.rbox(p, (0.36, 0.16, 0.14), CABINET, rot=rot, bevel=0.02, segs=1)
        struct.box(p + V((0, -sy * 0.04, 0.06)), (0.3, 0.1, 0.02), FLOOD, rot=rot)

# 3) Yüzler: çapraz şeritli zemin, üç satır 3B yazı, köşelerde parıltı yıldızları
for sy in (1, -1):
    Rs = Matrix.Identity(4) if sy > 0 else Matrix.Rotation(math.pi, 4, "Z")
    ys = PD / 2 + 0.015
    face.box((0, sy * ys, CZ), (PW, 0.03, PH), PANEL)
    # eğik şeritler (yazının arkasında, hareketli görüntü hissi)
    for i in range(7):
        x = -PW / 2 + 0.9 + i * 1.45
        sh = [(x - 0.25, -PH / 2 + 0.05), (x + 0.3, -PH / 2 + 0.05), (x + 1.25, PH / 2 - 0.05), (x + 0.7, PH / 2 - 0.05)]
        sh = [(max(-PW / 2 + 0.05, min(PW / 2 - 0.05, u)), v) for u, v in sh]
        slab2d(face, sh, 0.008, STRIPE, Rs @ Matrix.Translation((0, ys + 0.016, CZ)))
    # üst satır
    text_mesh(face, "ADRIAN VE ABLASI", 0.98, Rs @ Matrix.Translation((0, ys + 0.05, CZ + 1.42)), WHITE_E)
    # ana kelime, tırnak içinde, büyük ve turuncu
    text_mesh(face, "“KOLAÇEKİRDEK”", 1.55, Rs @ Matrix.Translation((0, ys + 0.06, CZ + 0.12)), ORANGE_E, extrude=0.06)
    # alt satır
    text_mesh(face, "YAPMAYI SEVİYOR!", 0.98, Rs @ Matrix.Translation((0, ys + 0.05, CZ - 1.42)), WHITE_E)
    # ince neon çizgiler ve köşe parıltıları
    for v in (0.78, -0.62):
        face.box((0, sy * (ys + 0.03), CZ + v), (PW - 2.4, 0.02, 0.035), NEON)
    for sx, sv in ((-1, 1), (1, -1), (-1, -1), (1, 1)):
        slab2d(face, star_pts(0.3 if sv > 0 else 0.22, 0.07), 0.04, PINK_E,
               Rs @ Matrix.Translation((sx * (PW / 2 - 0.55), ys + 0.02, CZ + sv * (PH / 2 - 0.5))))

struct.build("Billboard_Frame", parent=root)
face.build("Billboard_Face", parent=root)

out = os.path.join(lib.ASSETS, "billboard_kola.glb")
lib.export_glb(root, out, animations=False, draco=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", "billboard_kola.blend"))
tris = sum(len(p.vertices) - 2 for o in lib.descendants(root) if o.type == "MESH" for p in o.data.polygons)
print("UCGEN billboard_kola", tris)
