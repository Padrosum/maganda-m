"""PMG şehir pisti -> assets/city.glb + assets/track.json

Kapalı şehir içi pist (~1,3 km): asfalt, şerit çizgileri, virajlarda
kırmızı-beyaz kerb, kaldırım, beton bariyer, start/finiş kapısı. Çevresinde
bloklar: kodla üretilmiş pencere dokulu binalar (akşam ışıkları yanık),
sokak lambaları, ağaçlar, neon tabelalar, park.

Mobil için: her tür tek ağda birleşir, malzeme sayısı az (~20 çizim çağrısı).

track.json (three.js koordinatları, metre):
  points     orta çizgi, 2 m aralıklı [x, z] (kapalı döngü, artan yön = sürüş yönü)
  half_width yol yarı genişliği (beyaz kenar çizgisi)
  barrier    bariyerin orta çizgiye uzaklığı
  length     tur uzunluğu
  spawn      {position: [x,y,z], yaw}  (yaw: Y etrafında, motor -Z'ye bakar)
"""

import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.kdtree import KDTree  # noqa: E402

import lib  # noqa: E402
from lib import V, Builder, empty, mat  # noqa: E402

lib.reset()
rng = random.Random(7)

# ---------------- Pist çizgisi ----------------
CTRL = [(0, -150), (120, -150), (175, -125), (190, -65), (155, -25), (160, 30),
        (205, 70), (205, 135), (155, 168), (60, 155), (0, 115), (-60, 150),
        (-150, 155), (-195, 105), (-195, 0), (-160, -60), (-175, -120), (-120, -150)]


def catmull_closed(pts, sub=24):
    p = [V((x, y, 0)) for x, y in pts]
    n = len(p)
    out = []
    for i in range(n):
        p0, p1, p2, p3 = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
        for k in range(sub):
            t = k / sub
            t2, t3 = t * t, t * t * t
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out


def resample(pts, step):
    n = len(pts)
    seg = [(pts[(i + 1) % n] - pts[i]).length for i in range(n)]
    total = sum(seg)
    count = int(total // step)
    step = total / count
    out, i, acc = [], 0, 0.0
    for k in range(count):
        d = k * step
        while acc + seg[i] < d:
            acc += seg[i]
            i += 1
        t = (d - acc) / seg[i]
        out.append(pts[i].lerp(pts[(i + 1) % n], t))
    return out, total


P, LENGTH = resample(catmull_closed(CTRL), 2.0)
N = len(P)
T = [(P[(i + 1) % N] - P[i - 1]).normalized() for i in range(N)]
NL = [V((-t.y, t.x, 0)) for t in T]  # sol normal
CURV = []
for i in range(N):
    a = T[i - 1].to_2d().angle_signed(T[(i + 1) % N].to_2d(), 0.0)
    CURV.append(abs(a) / 4.0)  # 1/yarıçap (2 aralık = 4 m)
min_r = 1 / max(CURV)
print(f"PIST uzunluk {LENGTH:.0f} m, {N} nokta, en dar yarıçap {min_r:.1f} m")

HALF = 6.0  # beyaz çizgiye kadar
ASPH = 7.2  # asfalt kenarı
WALK = 11.0  # kaldırım dış kenarı
BAR = 11.35  # bariyer ekseni

# ---------------- Malzemeler ----------------
ASPHALT = mat("Asphalt", (0.055, 0.055, 0.06), rough=0.92)
PAINT_W = mat("Line_White", (0.85, 0.85, 0.82), rough=0.7)
KERB_R = mat("Kerb_Red", (0.6, 0.04, 0.03), rough=0.6)
KERB_W = mat("Kerb_White", (0.85, 0.85, 0.85), rough=0.6)
CONCRETE = mat("Sidewalk", (0.42, 0.40, 0.37), rough=0.9)
BARRIER = mat("Barrier", (0.62, 0.6, 0.56), rough=0.85)
GROUND = mat("City_Ground", (0.09, 0.09, 0.095), rough=0.95)
BLOCK = mat("Block_Pavement", (0.32, 0.3, 0.28), rough=0.9)
GRASS = mat("Grass", (0.07, 0.16, 0.05), rough=0.95)
ROOF = mat("Roof", (0.11, 0.11, 0.12), rough=0.9)
POLE = mat("Pole_Metal", (0.08, 0.085, 0.09), metal=0.7, rough=0.45)
LAMP = mat("Lamp_Street", (1, 0.85, 0.6), emit=(1, 0.78, 0.45), strength=5)
TRUNK = mat("Tree_Trunk", (0.1, 0.06, 0.035), rough=0.9)
LEAF = mat("Tree_Leaf", (0.06, 0.15, 0.05), rough=0.85)
CHECK_B = mat("Check_Black", (0.02, 0.02, 0.02), rough=0.7)
GANTRY = mat("Gantry", (0.05, 0.05, 0.055), metal=0.6, rough=0.4)
SIGN = mat("Sign_PMG", (1, 0.3, 0.05), emit=(1, 0.32, 0.06), strength=8)
NEONS = [mat(f"Neon_{n}", c, emit=c, strength=6) for n, c in
         (("Pink", (1, 0.1, 0.5)), ("Cyan", (0.1, 0.8, 1)), ("Amber", (1, 0.6, 0.1)), ("Green", (0.2, 1, 0.4)))]


# ---------------- Bina dokuları ----------------
def facade(name, wall, glass, win_w, win_h, lit_ratio, mullion=False, seed=0):
    """256 px = 4 pencere × 4 kat. Taban rengi + ışıma dokusu."""
    r = random.Random(seed)
    S = 256
    base = np.zeros((S, S, 4), np.float32)
    emis = np.zeros((S, S, 4), np.float32)
    base[..., :3] = wall
    base[..., 3] = emis[..., 3] = 1
    cell = S // 4
    for fy in range(4):
        for fx in range(4):
            x0 = fx * cell + (cell - int(cell * win_w)) // 2
            y0 = fy * cell + int(cell * 0.18)
            x1 = x0 + int(cell * win_w)
            y1 = y0 + int(cell * win_h)
            lit = r.random() < lit_ratio
            g = np.array(glass) * (0.8 + 0.4 * r.random())
            base[y0:y1, x0:x1, :3] = g
            if lit:
                warm = np.array((1.0, 0.72 + 0.2 * r.random(), 0.38 + 0.2 * r.random()))
                level = 0.5 + 0.5 * r.random()
                base[y0:y1, x0:x1, :3] = warm * 0.6
                emis[y0:y1, x0:x1, :3] = warm * level
                # perde/oda derinliği: pencerenin altı biraz koyu
                emis[y0:y0 + (y1 - y0) // 4, x0:x1, :3] *= 0.55
            if mullion:
                mx = (x0 + x1) // 2
                base[y0:y1, mx:mx + 2, :3] = wall
                emis[y0:y1, mx:mx + 2, :3] = 0
            # pervaz
            base[y0 - 2:y0, x0 - 2:x1 + 2, :3] = np.array(wall) * 0.7
    imgs = []
    for suffix, px in (("", base), ("_emit", emis)):
        im = bpy.data.images.new(name + suffix, S, S, alpha=False)
        im.pixels.foreach_set(px.ravel())
        im.file_format = "PNG"
        im.pack()
        imgs.append(im)
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    t0 = nt.nodes.new("ShaderNodeTexImage")
    t0.image = imgs[0]
    t1 = nt.nodes.new("ShaderNodeTexImage")
    t1.image = imgs[1]
    nt.links.new(t0.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(t1.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 2.5
    b.inputs["Roughness"].default_value = 0.7
    return m


FACADES = [
    facade("Facade_Glass", (0.16, 0.18, 0.2), (0.05, 0.09, 0.13), 0.86, 0.66, 0.30, mullion=True, seed=1),
    facade("Facade_Brick", (0.30, 0.12, 0.08), (0.04, 0.05, 0.06), 0.42, 0.52, 0.38, seed=2),
    facade("Facade_Concrete", (0.48, 0.44, 0.38), (0.05, 0.06, 0.07), 0.58, 0.55, 0.34, seed=3),
]
TILE_U, TILE_V = 12.0, 12.8  # doku 4 pencere (12 m) × 4 kat (3,2 m)

root = empty("PMG_City", size=5)


def ring_strip(b, prof, mats, closed=True, idx=None):
    """Orta çizgi boyunca profil (ofset, yükseklik) listesi şeritleri."""
    bm = b.bm
    rows = []
    for i in range(N):
        rows.append([bm.verts.new(P[i] + NL[i] * o + V((0, 0, z))) for o, z in prof])
    allv = [v for r in rows for v in r]
    faces = []
    for i in range(N):
        r0, r1 = rows[i], rows[(i + 1) % N]
        for j in range(len(prof) - 1):
            f = bm.faces.new((r0[j], r0[j + 1], r1[j + 1], r1[j]))
            f.material_index = b._mi(mats[j])
            faces.append(f)
    return allv, faces


# ---------------- Yol, çizgiler, kerb, kaldırım, bariyer ----------------
road = Builder()
_, fs = ring_strip(road, [(-ASPH, 0.02), (ASPH, 0.02)], [ASPHALT])
for f in fs:
    f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
road_ob = road.build("Road", parent=root)

lines = Builder()


def quad_along(b, i0, i1, o0, o1, z, m):
    bm = b.bm
    vs = [bm.verts.new(P[i % N] + NL[i % N] * o + V((0, 0, z))) for i, o in
          ((i0, o0), (i0, o1), (i1, o1), (i1, o0))]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
    f.material_index = b._mi(m)


for side in (-1, 1):  # kenar çizgileri
    for i in range(N):
        quad_along(lines, i, i + 1, side * (HALF - 0.1), side * (HALF + 0.1), 0.03, PAINT_W)
for i in range(0, N, 5):  # kesik orta çizgi: 4 m çizgi, 6 m boşluk
    quad_along(lines, i, i + 2, -0.08, 0.08, 0.03, PAINT_W)
# Start/finiş: dama tahtası
for row in range(2):
    for col in range(12):
        o0 = -HALF + col
        m = CHECK_B if (row + col) % 2 else PAINT_W
        bm = lines.bm
        base = P[0] + T[0] * (row * 1.0 - 1.0)
        vs = [bm.verts.new(base + T[0] * dt + NL[0] * o + V((0, 0, 0.035)))
              for dt, o in ((0, o0), (0, o0 + 1), (1, o0 + 1), (1, o0))]
        f = bm.faces.new(vs)
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
        f.material_index = lines._mi(m)
lines.build("Markings", parent=root)

kerb = Builder()
for i in range(N):
    if max(CURV[i - 2:i + 3] or [CURV[i]]) < 1 / 90:
        continue
    m = KERB_R if (i // 1) % 2 else KERB_W
    for side in (-1, 1):
        quad_along(kerb, i, i + 1, side * HALF, side * ASPH, 0.045, m)
kerb.build("Kerbs", parent=root)

walk = Builder()
for side in (-1, 1):
    prof = [(side * ASPH, 0.02), (side * ASPH, 0.17), (side * WALK, 0.17), (side * WALK, 0.0)]
    _, fs = ring_strip(walk, prof, [CONCRETE] * 3)
walk_ob = walk.build("Sidewalk", parent=root)
# yüz yönlerini dışarı çevir
bm = bmesh.new()
bm.from_mesh(walk_ob.data)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(walk_ob.data)
bm.free()

bar = Builder()
for side in (-1, 1):
    s = side
    prof = [(s * (BAR - 0.35), 0.17), (s * (BAR - 0.2), 0.45), (s * (BAR - 0.12), 1.0),
            (s * (BAR + 0.12), 1.0), (s * (BAR + 0.2), 0.45), (s * (BAR + 0.35), 0.17)]
    ring_strip(bar, prof, [BARRIER] * 5)
bar_ob = bar.build("Barriers", parent=root)
bm = bmesh.new()
bm.from_mesh(bar_ob.data)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(bar_ob.data)
bm.free()

# ---------------- Zemin ----------------
gb = Builder()
gb.poly([(-900, -900, 0), (900, -900, 0), (900, 900, 0), (-900, 900, 0)], [(0, 1, 2, 3)], GROUND)
gb.build("Ground", parent=root)

# ---------------- Binalar ----------------
kd = KDTree(N)
for i, p in enumerate(P):
    kd.insert(p, i)
kd.balance()


def clear_of_track(x0, y0, x1, y1, margin):
    for fx in (0, 0.25, 0.5, 0.75, 1):
        for fy in (0, 0.25, 0.5, 0.75, 1):
            p = V((x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy, 0))
            if kd.find(p)[2] < margin:
                return False
    return True


def inside_loop(p):
    """Nokta pist döngüsünün içinde mi (ışın sayımı)."""
    c = False
    for i in range(N):
        a, b = P[i], P[(i + 1) % N]
        if (a.y > p.y) != (b.y > p.y):
            x = a.x + (p.y - a.y) / (b.y - a.y) * (b.x - a.x)
            if x > p.x:
                c = not c
    return c


bld = Builder()
uv = bld.bm.loops.layers.uv.verify()
blocks = Builder()
trees = Builder()
neon = Builder()


def building(x0, y0, x1, y1, h, fm, z0=0.17):
    bm = bld.bm
    ox = rng.randrange(4) * 3.0
    corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    lo = [bm.verts.new((x, y, z0)) for x, y in corners]
    hi = [bm.verts.new((x, y, z0 + h)) for x, y in corners]
    run = 0.0
    fi = bld._mi(fm)
    for k in range(4):
        a, b = k, (k + 1) % 4
        w = (V(corners[b]) - V(corners[a])).length
        f = bm.faces.new((lo[a], lo[b], hi[b], hi[a]))
        f.material_index = fi
        for loop, (u, v) in zip(f.loops, ((run, 0), (run + w, 0), (run + w, h), (run, h))):
            loop[uv].uv = ((u + ox) / TILE_U, (v + 1.0) / TILE_V)
        run += w
    top = bm.faces.new(hi)
    top.material_index = bld._mi(ROOF)
    for loop in top.loops:
        loop[uv].uv = (0, 0)


def tree(x, y, s=1.0):
    trees.cyl((x, y, 0.15), (x, y, 2.4 * s), 0.14 * s, 0.1 * s, m=TRUNK, seg=6)
    for dz, r in ((3.0, 1.6), (4.1, 1.15)):
        res = bmesh.ops.create_icosphere(trees.bm, subdivisions=1, radius=r * s)
        trees._fin(res["verts"], LEAF, False, Matrix.Translation((x + rng.uniform(-0.2, 0.2), y, dz * s)))


BLOCK_SIZE, STREET = 58.0, 14.0
PITCH = BLOCK_SIZE + STREET
count = 0
for gx in range(-9, 10):
    for gy in range(-9, 10):
        bx0 = gx * PITCH - BLOCK_SIZE / 2
        by0 = gy * PITCH - BLOCK_SIZE / 2
        bx1, by1 = bx0 + BLOCK_SIZE, by0 + BLOCK_SIZE
        cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
        dist_c = math.hypot(cx, cy)
        block_clear = clear_of_track(bx0, by0, bx1, by1, WALK + 3)
        park = rng.random() < 0.1 and block_clear and dist_c < 500
        if block_clear:
            blocks.box((cx, cy, 0.075), (BLOCK_SIZE, BLOCK_SIZE, 0.15), GRASS if park else BLOCK)
        if park:
            for _ in range(14):
                tree(rng.uniform(bx0 + 4, bx1 - 4), rng.uniform(by0 + 4, by1 - 4), rng.uniform(0.9, 1.4))
            continue
        # Bloğu 2x2'ye kadar parsellere böl
        nx, ny = rng.choice((1, 2, 2)), rng.choice((1, 2, 2))
        for i in range(nx):
            for j in range(ny):
                px0 = bx0 + i * BLOCK_SIZE / nx + 2
                py0 = by0 + j * BLOCK_SIZE / ny + 2
                px1 = bx0 + (i + 1) * BLOCK_SIZE / nx - 2
                py1 = by0 + (j + 1) * BLOCK_SIZE / ny - 2
                if not clear_of_track(px0, py0, px1, py1, WALK + 5):
                    continue
                # Şehir merkezi (kuzeybatı) yüksek, kenarlar alçak
                dt = math.hypot(cx + 260, cy - 300)
                tall = max(0.0, 1 - dt / 380)
                h = rng.uniform(9, 22) + tall * rng.uniform(25, 95)
                if dist_c > 700:
                    h *= 0.6
                h = round(h / 3.2) * 3.2
                fm = rng.choice(FACADES) if h < 40 else FACADES[0] if rng.random() < 0.7 else FACADES[2]
                building(px0, py0, px1, py1, h, fm)
                if h > 45 and rng.random() < 0.6:  # kademeli kule
                    inset = min(px1 - px0, py1 - py0) * 0.18
                    building(px0 + inset, py0 + inset, px1 - inset, py1 - inset,
                             round(rng.uniform(10, 30) / 3.2) * 3.2, fm, z0=0.17 + h)
                count += 1
                # Piste bakan cephelere neon tabela
                d = kd.find(V(((px0 + px1) / 2, (py0 + py1) / 2, 0)))[2]
                if d < 45 and rng.random() < 0.7:
                    q = P[kd.find(V(((px0 + px1) / 2, (py0 + py1) / 2, 0)))[1]]
                    c = V(((px0 + px1) / 2, (py0 + py1) / 2, 0))
                    dx, dy = q.x - c.x, q.y - c.y
                    if abs(dx) > abs(dy):
                        x = px1 + 0.15 if dx > 0 else px0 - 0.15
                        y = rng.uniform(py0 + 3, py1 - 3)
                        size = (0.25, rng.uniform(3, 6), rng.uniform(0.8, 1.6))
                    else:
                        y = py1 + 0.15 if dy > 0 else py0 - 0.15
                        x = rng.uniform(px0 + 3, px1 - 3)
                        size = (rng.uniform(3, 6), 0.25, rng.uniform(0.8, 1.6))
                    neon.box((x, y, rng.uniform(4.5, 8)), size, rng.choice(NEONS))
print("BINA", count)
bld.build("Buildings", parent=root)
blocks.build("Blocks", parent=root)

# ---------------- Sokak lambaları ve kaldırım ağaçları ----------------
lights = Builder()
for k, i in enumerate(range(0, N, 22)):
    side = 1 if k % 2 else -1
    base = P[i] + NL[i] * side * (WALK - 0.8)
    top = base + V((0, 0, 7.2))
    lights.cyl(base + V((0, 0, 0.17)), top, 0.11, 0.07, m=POLE, seg=8)
    arm_end = top - NL[i] * side * 2.2 + V((0, 0, 0.2))
    lights.sweep(lib.smooth_path([top - V((0, 0, 0.3)), top + V((0, 0, 0.1)), arm_end], 3), 0.05, POLE, seg=6)
    lights.box(arm_end - V((0, 0, 0.12)), (0.5, 0.5, 0.12), POLE,
               rot=Matrix.Rotation(math.atan2(NL[i].y, NL[i].x), 4, "Z"))
    lights.box(arm_end - V((0, 0, 0.2)), (0.4, 0.4, 0.04), LAMP,
               rot=Matrix.Rotation(math.atan2(NL[i].y, NL[i].x), 4, "Z"))
    # lambalar arasına kaldırım ağacı (bariyerin arkasında)
    j = (i + 11) % N
    tp = P[j] + NL[j] * side * (WALK + 2.5)
    if kd.find(tp)[2] > WALK + 1.5:
        tree(tp.x, tp.y, rng.uniform(0.8, 1.1))
lights.build("Streetlights", parent=root)
trees.build("Trees", parent=root)
neon.build("Neon", parent=root)

# ---------------- Start kapısı ----------------
gt = Builder()
g0 = P[0] + T[0] * 1.5
for side in (-1, 1):
    b = g0 + NL[0] * side * (BAR + 0.9)
    gt.box(b + V((0, 0, 4.2)), (0.6, 0.6, 8.4), GANTRY, rot=Matrix.Rotation(math.atan2(T[0].y, T[0].x), 4, "Z"))
ang = Matrix.Rotation(math.atan2(NL[0].y, NL[0].x), 4, "Z")
gt.box(g0 + V((0, 0, 7.6)), (2 * BAR + 2.4, 1.0, 1.6), GANTRY, rot=ang)
gantry = gt.build("Gantry", parent=root)

# "PMG" yazısı (font eğrisinden ağ)
cu = bpy.data.curves.new("PMG_Text", "FONT")
cu.body = "PMG"
cu.size = 1.3
cu.extrude = 0.05
cu.align_x = "CENTER"
cu.align_y = "CENTER"
tob = bpy.data.objects.new("PMG_Text", cu)
bpy.context.scene.collection.objects.link(tob)
bpy.context.view_layer.update()
ev = tob.evaluated_get(bpy.context.evaluated_depsgraph_get())
tm = bpy.data.meshes.new_from_object(ev)
bpy.data.objects.remove(tob)
for face_dir in (-1, 1):  # iki yüzde de okunur
    tb = Builder()
    tb.bm.from_mesh(tm)
    verts = list(tb.bm.verts)
    # metin XY düzleminde; dikey yap, kapının yüzüne koy
    # face_dir +1: yaklaşan sürücünün gördüğü yüz (-T tarafı)
    yaw = math.atan2(T[0].y, T[0].x) + (-math.pi / 2 if face_dir > 0 else math.pi / 2)
    M = (Matrix.Translation(g0 + T[0] * face_dir * 0.53 * -1 + V((0, 0, 7.6)))
         @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X"))
    tb._fin(verts, SIGN, False, M)
    tb.build(f"Sign_{'Front' if face_dir > 0 else 'Back'}", parent=gantry)

# Spawn / start bilgisi
empty("Spawn", P[0] - T[0] * 6 + V((0, 0, 0.02)),
      rot=Matrix.Rotation(math.atan2(T[0].y, T[0].x) - math.pi / 2, 4, "Z"), parent=root, size=2)

# ---------------- Dışa aktar ----------------
out = os.path.join(lib.ASSETS, "city.glb")
lib.export_glb(root, out)


def to_three(v):
    return [round(v.x, 3), round(-v.y, 3)]


sp = P[0] - T[0] * 6
fwd3 = (T[0].x, -T[0].y)  # three.js (x, z)
data = {
    "points": [to_three(p) for p in P],
    "half_width": HALF,
    "asphalt": ASPH,
    "barrier": BAR - 0.35,
    "length": round(LENGTH, 2),
    "spawn": {"position": [round(sp.x, 3), 0.02, round(-sp.y, 3)],
              "yaw": round(math.atan2(-fwd3[0], -fwd3[1]), 5)},
}
with open(os.path.join(lib.ASSETS, "track.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"))
tris = sum(len(p.vertices) - 2 for o in lib.descendants(root) if o.type == "MESH" for p in o.data.polygons)
print("UCGEN", tris, "MALZEME", len({m for o in lib.descendants(root) if o.type == "MESH" for m in o.data.materials}))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", "city.blend"))
