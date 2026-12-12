"""PMG şehri -> assets/city.glb + assets/city.json (+ assets/track.json)

Izgara sokak ağı: farklı aralıklı caddeler, iki dört şeritli refüjlü bulvar,
T kavşaklar (bazı sokak parçaları kaldırılıp adalar birleşir). Adalar 15 cm
yüksek, bordürlü kaldırım; içinde binalar, park ya da yol kenarında BOŞ
ARSA (kaldırımı kesen araç girişiyle, yol seviyesinde). Kavşaklarda yaya
geçidi, dur çizgisi, trafik ışığı direkleri; sokak lambaları, ağaçlar,
neon tabelalar. Tur rotası sokaklardan geçen kapalı bir döngüdür.

city.json (three.js koordinatları: x doğu, z = -kuzey; metre):
  solids    [[x0,z0,x1,z1]] motorun geçemediği bordürlü alanlar (ada, refüj)
  walls     [[x0,z0,x1,z1]] bina tabanları (kamera için)
  roads     [{a:[x,z], b:[x,z], hw, boulevard}] harita çizimi
  segs      trafik şeritleri ve kavşak bağlantıları:
            {pts:[[x,z]...], len, next:[dizin...], speed, node?, approach?, turn?}
            node/approach yalnız kavşağa varan şeritte (ışık için)
  nodes     [{id, p:[x,z], approaches:[0..3], lit, offset}]  0 K, 1 D, 2 G, 3 B
  signals   [{node, approach, p:[x,y,z], yaw}] ışık başlıkları
  lots      [{id, rect:[x0,z0,x1,z1], center:[x,z], entry:[x,z], yaw}] boş arsalar
track.json  tur rotası (eski biçim): points, length, spawn, half_width, asphalt, barrier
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
from mathutils import Matrix  # noqa: E402

import lib  # noqa: E402
from lib import V, Builder, empty, mat  # noqa: E402

lib.reset()
rng = random.Random(11)

# ---------------- Yerleşim ----------------
XS = [-320, -220, -130, -40, 50, 150, 240, 330]  # kuzey-güney caddeleri (x)
YS = [-250, -160, -70, 20, 110, 200, 290]  # doğu-batı caddeleri (y)
BLVD_X, BLVD_Y = 50, 20  # bulvarlar
LANE = 3.6
ST_HW, BV_HW = 5.0, 9.4  # asfalt yarı genişliği (sokak, bulvar)
MEDIAN = 1.2  # bulvar refüjü yarı genişliği
SW = 4.0  # kaldırım genişliği
CROSS = 3.0  # yaya geçidi genişliği
STOP_GAP = 1.0  # yaya geçidi ile dur çizgisi arası
CURB = 0.15
# Kaldırılan parçalar: (eksen, sabit koordinat, uç1, uç2) -> T kavşaklar
REMOVED = {("ns", -130, -70, 20), ("ew", 200, -220, -130), ("ns", 240, 110, 200), ("ew", -160, 150, 240),
           ("ns", -220, -250, -160)}
ROUTE = [(-220, 20), (240, 20), (240, 110), (150, 110), (150, 290), (-40, 290), (-40, 110), (-220, 110)]
STREET_KMH, BLVD_KMH = 50, 70


def hw_x(x):  # x'teki kuzey-güney caddesinin yarı genişliği
    return BV_HW if x == BLVD_X else ST_HW


def hw_y(y):
    return BV_HW if y == BLVD_Y else ST_HW


def is_blvd(ax, c):
    return (ax == "ns" and c == BLVD_X) or (ax == "ew" and c == BLVD_Y)


def lanes_of(ax, c):
    """Yön başına şerit merkez ofsetleri (içten dışa)."""
    if is_blvd(ax, c):
        return [MEDIAN + LANE / 2, MEDIAN + LANE * 1.5]
    return [LANE / 2]


# Kenarlar (komşu kavşaklar arası)
EDGES = []
for x in XS:
    for y0, y1 in zip(YS, YS[1:]):
        if ("ns", x, y0, y1) not in REMOVED:
            EDGES.append(("ns", x, y0, y1))
for y in YS:
    for x0, x1 in zip(XS, XS[1:]):
        if ("ew", y, x0, x1) not in REMOVED:
            EDGES.append(("ew", y, x0, x1))


def edge_nodes(e):
    ax, c, a, b = e
    return ((c, a), (c, b)) if ax == "ns" else ((a, c), (b, c))


# Kavşaklar ve bağlı yönler: 0 kuzey, 1 doğu, 2 güney, 3 batı
DIRS = [V((0, 1, 0)), V((1, 0, 0)), V((0, -1, 0)), V((-1, 0, 0))]


def dir_index(d):
    return DIRS.index(V((round(d.x), round(d.y), 0)))


NODES = {}
for e in EDGES:
    na, nb = edge_nodes(e)
    d = (V((*nb, 0)) - V((*na, 0))).normalized()
    NODES.setdefault(na, set()).add(dir_index(d))
    NODES.setdefault(nb, set()).add(dir_index(-d))


def box_half(node, d):
    """Kavşak kutusunun d yönündeki yarı uzunluğu (karşı caddenin genişliği)."""
    x, y = node
    return hw_x(x) if d in (1, 3) else hw_y(y)


def stop_dist(node, d):
    return box_half(node, d) + CROSS + STOP_GAP


def lane_line(node_a, node_b, k):
    """a'dan b'ye giden yöndeki k. şeridin (dur çizgisinden dur çizgisine) uçları."""
    a, b = V((*node_a, 0)), V((*node_b, 0))
    d = (b - a).normalized()
    di = dir_index(d)
    right = V((d.y, -d.x, 0))
    ax = "ns" if di in (0, 2) else "ew"
    c = node_a[0] if ax == "ns" else node_a[1]
    off = lanes_of(ax, c)[k]
    start = a + d * stop_dist(node_a, di) + right * off
    end = b - d * stop_dist(node_b, (di + 2) % 4) + right * off
    return start, end, d, di


def neighbor(node, di):
    """node'dan di yönündeki komşu kavşak (kenar varsa)."""
    if di not in NODES.get(node, ()):
        return None
    x, y = node
    if di in (0, 2):
        return (x, YS[YS.index(y) + (1 if di == 0 else -1)])
    return (XS[XS.index(x) + (1 if di == 1 else -1)], y)


# ---------------- Malzemeler ----------------
def noise_tex(name, size, base, var, seed):
    r = np.random.default_rng(seed)
    acc = r.random((size, size)).astype(np.float32) * 0.4
    for s in (4, 16, 64):
        small = r.random((size // s + 1, size // s + 1)).astype(np.float32)
        acc += np.kron(small, np.ones((s, s), np.float32))[:size, :size] * (0.6 / 3)
    img = np.zeros((size, size, 4), np.float32)
    for i in range(3):
        img[..., i] = base[i] * (1 - var + 2 * var * acc)
    img[..., 3] = 1
    im = bpy.data.images.new(name, size, size, alpha=False)
    im.pixels.foreach_set(img.ravel())
    im.pack()
    return im


def tex_mat(name, img, rough=0.9):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    return m


ASPHALT = tex_mat("Asphalt", noise_tex("asphalt_tex", 256, (0.05, 0.05, 0.055), 0.45, 1), 0.93)
PAVE = tex_mat("Sidewalk", noise_tex("pave_tex", 256, (0.36, 0.34, 0.31), 0.25, 2), 0.9)
LOT = tex_mat("Lot_Gravel", noise_tex("gravel_tex", 256, (0.27, 0.25, 0.22), 0.55, 3), 0.95)
PAINT_W = mat("Line_White", (0.8, 0.8, 0.77), rough=0.7)
CURB_M = mat("Curb", (0.5, 0.49, 0.46), rough=0.85)
GROUND = mat("City_Ground", (0.07, 0.07, 0.075), rough=0.95)
GRASS = mat("Grass", (0.06, 0.14, 0.045), rough=0.95)
ROOF = mat("Roof", (0.11, 0.11, 0.12), rough=0.9)
POLE = mat("Pole_Metal", (0.08, 0.085, 0.09), metal=0.7, rough=0.45)
LAMP = mat("Lamp_Street", (1, 0.85, 0.6), emit=(1, 0.78, 0.45), strength=1.8)
TRUNK = mat("Tree_Trunk", (0.1, 0.06, 0.035), rough=0.9)
LEAF = mat("Tree_Leaf", (0.06, 0.15, 0.05), rough=0.85)
CHECK_B = mat("Check_Black", (0.02, 0.02, 0.02), rough=0.7)
GANTRY = mat("Gantry", (0.05, 0.05, 0.055), metal=0.6, rough=0.4)
SIGN = mat("Sign_PMG", (1, 0.3, 0.05), emit=(1, 0.32, 0.06), strength=3)
FENCE = mat("Fence", (0.2, 0.21, 0.22), metal=0.6, rough=0.5)
SIGBOX = mat("Signal_Box", (0.03, 0.03, 0.03), rough=0.6)
from mathutils import noise as mnoise  # noqa: E402

PAD = mat("Wash_Pad", (0.42, 0.42, 0.4), rough=0.6)
CANOPY = mat("Wash_Canopy", (0.75, 0.76, 0.78), metal=0.3, rough=0.4)
WASH_SIGN = mat("Wash_Sign", (0.1, 0.5, 1.0), emit=(0.15, 0.55, 1.0), strength=1.4)
MACHINE = mat("Wash_Machine", (0.05, 0.25, 0.6), metal=0.2, rough=0.45, coat=0.6)
HOSE = mat("Wash_Hose", (0.03, 0.03, 0.03), rough=0.6)
BENCH = mat("Bench_Wood", (0.25, 0.14, 0.07), rough=0.8)
RAIL = mat("Railing", (0.12, 0.13, 0.14), metal=0.8, rough=0.35)
KIOSK = mat("Kiosk_Wall", (0.62, 0.48, 0.3), rough=0.7)
AWN_R = mat("Awning_Red", (0.6, 0.06, 0.05), rough=0.6)
AWN_W = mat("Awning_White", (0.8, 0.78, 0.74), rough=0.6)
SOIL = mat("Planter_Soil", (0.09, 0.05, 0.03), rough=0.95)
FLOWERS = [mat("Flower_Red", (0.7, 0.05, 0.08), rough=0.6), mat("Flower_Yellow", (0.85, 0.65, 0.05), rough=0.6),
           mat("Flower_Pink", (0.8, 0.25, 0.5), rough=0.6), mat("Flower_White", (0.85, 0.85, 0.82), rough=0.6)]
T_GRASS = mat("Terrain_Grass", (0.075, 0.13, 0.045), rough=0.95)
T_DRY = mat("Terrain_Dry", (0.19, 0.17, 0.09), rough=0.95)
T_ROCK = mat("Terrain_Rock", (0.17, 0.155, 0.14), rough=0.9)
T_SNOW = mat("Terrain_Snow", (0.78, 0.8, 0.84), rough=0.7)
T_SAND = mat("Terrain_Shore", (0.3, 0.27, 0.2), rough=0.95)
WATER = mat("Lake_Water", (0.015, 0.04, 0.06), metal=0.0, rough=0.05)
NEONS = [mat(f"Neon_{n}", c, emit=c, strength=2.2) for n, c in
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
            base[y0:y1, x0:x1, :3] = np.array(glass) * (0.8 + 0.4 * r.random())
            if lit:
                warm = np.array((1.0, 0.72 + 0.2 * r.random(), 0.38 + 0.2 * r.random()))
                level = 0.5 + 0.5 * r.random()
                base[y0:y1, x0:x1, :3] = warm * 0.6
                emis[y0:y1, x0:x1, :3] = warm * level
                emis[y0:y0 + (y1 - y0) // 4, x0:x1, :3] *= 0.55
            if mullion:
                mx = (x0 + x1) // 2
                base[y0:y1, mx:mx + 2, :3] = wall
                emis[y0:y1, mx:mx + 2, :3] = 0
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
    b.inputs["Emission Strength"].default_value = 1.0
    b.inputs["Roughness"].default_value = 0.7
    return m


FACADES = [
    facade("Facade_Glass", (0.16, 0.18, 0.2), (0.05, 0.09, 0.13), 0.86, 0.66, 0.30, mullion=True, seed=1),
    facade("Facade_Brick", (0.30, 0.12, 0.08), (0.04, 0.05, 0.06), 0.42, 0.52, 0.38, seed=2),
    facade("Facade_Concrete", (0.48, 0.44, 0.38), (0.05, 0.06, 0.07), 0.58, 0.55, 0.34, seed=3),
    facade("Facade_Plaster", (0.55, 0.47, 0.36), (0.05, 0.05, 0.06), 0.40, 0.55, 0.42, seed=4),
]
TILE_U, TILE_V = 12.0, 12.8  # doku 4 pencere (12 m) × 4 kat (3,2 m)

root = empty("PMG_City", size=5)

# ---------------- Zemin ve asfalt ----------------
X0, X1 = XS[0] - ST_HW, XS[-1] + ST_HW
Y0, Y1 = YS[0] - ST_HW, YS[-1] + ST_HW
OUTER = 70  # dış halka ada derinliği


def uv_quad(b, pts, m, z, scale=8.0):
    """Düz dörtgen; dünya koordinatından UV (doku tekrarı)."""
    bm = b.bm
    uv = bm.loops.layers.uv.verify()
    vs = [bm.verts.new((x, y, z)) for x, y in pts]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
    f.material_index = b._mi(m)
    for loop in f.loops:
        loop[uv].uv = (loop.vert.co.x / scale, loop.vert.co.y / scale)
    return f



road = Builder()
# Asfaltı ızgaraya böl (dev tek dörtgende doku/derinlik hassasiyeti bozulmasın)
for i in range(8):
    for j in range(8):
        ax0 = X0 - SW + (X1 - X0 + 2 * SW) * i / 8
        ax1 = X0 - SW + (X1 - X0 + 2 * SW) * (i + 1) / 8
        ay0 = Y0 - SW + (Y1 - Y0 + 2 * SW) * j / 8
        ay1 = Y0 - SW + (Y1 - Y0 + 2 * SW) * (j + 1) / 8
        uv_quad(road, [(ax0, ay0), (ax1, ay0), (ax1, ay1), (ax0, ay1)], ASPHALT, 0.0)
road.build("Road", parent=root, weighted=False)


# ---------------- Adalar (bloklar) ----------------
def rect_minus(R, L):
    """R dikdörtgeninden (x0,y0,x1,y1) L'yi çıkarır; en çok 4 dikdörtgen."""
    x0, y0, x1, y1 = R
    a0, b0, a1, b1 = max(L[0], x0), max(L[1], y0), min(L[2], x1), min(L[3], y1)
    if a0 >= a1 or b0 >= b1:
        return [R]
    out = []
    if b0 > y0:
        out.append((x0, y0, x1, b0))
    if b1 < y1:
        out.append((x0, b1, x1, y1))
    if a0 > x0:
        out.append((x0, b0, a0, b1))
    if a1 < x1:
        out.append((a1, b0, x1, b1))
    return [r for r in out if r[2] - r[0] > 0.01 and r[3] - r[1] > 0.01]


# Hücreleri birleştir: kaldırılan parça iki hücreyi tek adaya çevirir
cells = {(i, j): (i, j) for i in range(len(XS) - 1) for j in range(len(YS) - 1)}


def find(c):
    while cells[c] != c:
        cells[c] = cells[cells[c]]
        c = cells[c]
    return c


for ax, c, a, b in REMOVED:
    if ax == "ns":
        i, j = XS.index(c), YS.index(a)
        if 0 < i < len(XS) - 1:
            cells[find((i - 1, j))] = find((i, j))
    else:
        j, i = YS.index(c), XS.index(a)
        if 0 < j < len(YS) - 1:
            cells[find((i, j - 1))] = find((i, j))
groups = {}
for c in list(cells):
    groups.setdefault(find(c), []).append(c)

BLOCKS = []  # (x0, y0, x1, y1, kind)
for g in groups.values():
    i0, i1 = min(c[0] for c in g), max(c[0] for c in g)
    j0, j1 = min(c[1] for c in g), max(c[1] for c in g)
    BLOCKS.append([XS[i0] + hw_x(XS[i0]), YS[j0] + hw_y(YS[j0]), XS[i1 + 1] - hw_x(XS[i1 + 1]),
                   YS[j1 + 1] - hw_y(YS[j1 + 1]), "inner"])
# Kenar parçası kaldırılmış dış caddeler (ör. x=-220 güneyi): o boşluğu dış halka kapatır
BLOCKS += [[X0 - OUTER, Y0 - OUTER, X1 + OUTER, Y0, "outer_s"], [X0 - OUTER, Y1, X1 + OUTER, Y1 + OUTER, "outer_n"],
           [X0 - OUTER, Y0, X0, Y1, "outer_w"], [X1, Y0, X1 + OUTER, Y1, "outer_e"]]


# ---------------- Seyir terasları ----------------
# Kenardaki bir kavşaktan dışarı uzanan yol, dış halkayı keser ve şehrin
# kenarındaki (uçurum üstü) terasa varır. Trafik buraya girmez.
VIEW_DEFS = [((-40, 290), (0, 1), "Göl Terası"), ((330, 200), (1, 0), "Doğu Yamacı"),
             ((-130, -250), (0, -1), "Dağ Terası")]
PW, PD = 56.0, 30.0  # teras eni, derinliği
VIEWS = []
for (nx, ny), (dx, dy), name in VIEW_DEFS:
    assert (nx, ny) in NODES, (nx, ny)
    if dy == 1:
        corr = (nx - ST_HW, Y1, nx + ST_HW, Y1 + OUTER)
        plaza = (nx - PW / 2, Y1 + OUTER, nx + PW / 2, Y1 + OUTER + PD)
    elif dy == -1:
        corr = (nx - ST_HW, Y0 - OUTER, nx + ST_HW, Y0)
        plaza = (nx - PW / 2, Y0 - OUTER - PD, nx + PW / 2, Y0 - OUTER)
    else:
        corr = (X1, ny - ST_HW, X1 + OUTER, ny + ST_HW)
        plaza = (X1 + OUTER, ny - PW / 2, X1 + OUTER + PD, ny + PW / 2)
    VIEWS.append({"name": name, "node": (nx, ny), "dir": V((dx, dy, 0)), "corr": corr, "plaza": plaza})
    nb = []
    for bk in BLOCKS:
        if bk[4] == "inner":
            nb.append(bk)
            continue
        nb += [[*r, bk[4]] for r in rect_minus(tuple(bk[:4]), corr)]
    BLOCKS[:] = nb
PLAZAS = [v["plaza"] for v in VIEWS]

OUTER_RECTS = [tuple(bk[:4]) for bk in BLOCKS if bk[4] != "inner"]


def near_route(x0, y0, x1, y1):
    for (ax, ay), (bx, by) in zip(ROUTE, ROUTE[1:] + ROUTE[:1]):
        if ax == bx:
            if min(ay, by) < (y0 + y1) / 2 < max(ay, by) and min(abs(x0 - ax), abs(x1 - ax)) < 15:
                return True
        elif min(ax, bx) < (x0 + x1) / 2 < max(ax, bx) and min(abs(y0 - ay), abs(y1 - ay)) < 15:
            return True
    return False


slab = Builder()
grass = Builder()
lotb = Builder()
bld = Builder()
buv = bld.bm.loops.layers.uv.verify()
trees = Builder()
neon = Builder()
lamps = Builder()
SOLIDS, WALLS, LOTS = [], [], []


CORNER_R = 5.0


def outline(r, radii, n=6):
    """Köşeleri yuvarlatılmış dikdörtgen çevresi (saat yönü tersine).
    radii: (sol-alt, sağ-alt, sağ-üst, sol-üst) Blender köşeleri."""
    x0, y0, x1, y1 = r
    pts = []
    for (cx, cy, sx, sy, a0), rc in zip(((x0, y0, 1, 1, 180), (x1, y0, -1, 1, 270), (x1, y1, -1, -1, 0),
                                         (x0, y1, 1, -1, 90)), radii):
        if rc <= 0:
            pts.append((cx, cy))
            continue
        ox, oy = cx + sx * rc, cy + sy * rc
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((ox + rc * math.cos(a), oy + rc * math.sin(a)))
    return pts


def corner_radii(r, pieces):
    """Parçanın yalnız dışa açık (dışbükey) köşeleri yuvarlanır; komşu
    parçaya değen köşede boşluk kalmasın."""
    x0, y0, x1, y1 = r
    out = []
    for cx, cy in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
        inside = 0
        for dx in (-0.3, 0.3):
            for dy in (-0.3, 0.3):
                px, py = cx + dx, cy + dy
                if any(q[0] < px < q[2] and q[1] < py < q[3] for q in pieces):
                    inside += 1
        out.append(min(CORNER_R, (x1 - x0) / 2 - 0.01, (y1 - y0) / 2 - 0.01) if inside == 1 else 0.0)
    return out


def slab_box(b, r, m_top, h=CURB, radii=(0, 0, 0, 0)):
    pts = outline(r, radii)
    uv_quad(b, pts, m_top, h, 4.0)
    bm = b.bm
    cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        if abs(ax - bx) + abs(ay - by) < 1e-4:
            continue
        vs = [bm.verts.new(p) for p in ((ax, ay, 0), (bx, by, 0), (bx, by, h), (ax, ay, h))]
        f = bm.faces.new(vs)
        f.material_index = b._mi(CURB_M)
        f.normal_update()
        if f.normal.dot(V(((ax + bx) / 2 - cx, (ay + by) / 2 - cy, 0))) < 0:
            f.normal_flip()


def building(x0, y0, x1, y1, h, fm, z0=CURB):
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
            loop[buv].uv = ((u + ox) / TILE_U, (v + 1.0) / TILE_V)
        run += w
    top = bm.faces.new(hi)
    top.material_index = bld._mi(ROOF)
    for loop in top.loops:
        loop[buv].uv = (0, 0)


def tree(x, y, s=1.0, z=CURB):
    trees.cyl((x, y, z), (x, y, z + 2.4 * s), 0.14 * s, 0.1 * s, m=TRUNK, seg=6)
    for dz, r in ((3.0, 1.6), (4.1, 1.15)):
        res = bmesh.ops.create_icosphere(trees.bm, subdivisions=1, radius=r * s)
        trees._fin(res["verts"], LEAF, False, Matrix.Translation((x + rng.uniform(-0.2, 0.2), y, z + dz * s)))


def height_at(cx, cy):
    tall = max(0.0, 1 - math.hypot(cx, cy - 60) / 260)  # merkez: bulvarların kesişimi
    h = rng.uniform(9, 20) + tall * rng.uniform(20, 85)
    return round(h / 3.2) * 3.2


lot_budget = 8
for x0, y0, x1, y1, kind in BLOCKS:
    R = (x0, y0, x1, y1)
    W, H = x1 - x0, y1 - y0
    inner = (x0 + SW, y0 + SW, x1 - SW, y1 - SW)
    outer = kind != "inner"
    lot = None
    if (not outer and len(LOTS) < lot_budget and W > 50 and H > 50
            and (near_route(*R) or rng.random() < 0.35) and rng.random() < 0.75):
        side = rng.choice(("s", "n", "w", "e"))
        lw = rng.uniform(26, 34)  # cepheye paralel
        ld = rng.uniform(22, 28)  # derinlik (kaldırım dahil)
        if side in ("s", "n"):
            cx = rng.uniform(x0 + lw / 2 + 8, x1 - lw / 2 - 8)
            lot = (cx - lw / 2, y0, cx + lw / 2, y0 + ld) if side == "s" else (cx - lw / 2, y1 - ld, cx + lw / 2, y1)
            entry = V((cx, y0 if side == "s" else y1, 0))
            ydir = V((0, -1 if side == "s" else 1, 0))
        else:
            cy = rng.uniform(y0 + lw / 2 + 8, y1 - lw / 2 - 8)
            lot = (x0, cy - lw / 2, x0 + ld, cy + lw / 2) if side == "w" else (x1 - ld, cy - lw / 2, x1, cy + lw / 2)
            entry = V((x0 if side == "w" else x1, cy, 0))
            ydir = V((-1 if side == "w" else 1, 0, 0))
    pieces = rect_minus(R, lot) if lot else [R]
    for r in pieces:
        rad = corner_radii(r, pieces + (OUTER_RECTS if outer else []))
        slab_box(slab, r, PAVE, radii=rad)
        SOLIDS.append((r, rad))
    if lot:
        lx0, ly0, lx1, ly1 = lot
        uv_quad(lotb, [(lx0, ly0), (lx1, ly0), (lx1, ly1), (lx0, ly1)], LOT, 0.015, 6.0)
        c = V(((lx0 + lx1) / 2, (ly0 + ly1) / 2, 0))
        for (ax, ay), (bx, by) in (((lx0, ly0), (lx1, ly0)), ((lx1, ly0), (lx1, ly1)), ((lx1, ly1), (lx0, ly1)),
                                   ((lx0, ly1), (lx0, ly0))):
            mid = V(((ax + bx) / 2, (ay + by) / 2, 0))
            if (mid - c).normalized().dot(ydir) > 0.9:
                continue  # yola bakan kenar açık
            n = max(2, int((V((bx, by, 0)) - V((ax, ay, 0))).length / 2.5))
            for k in range(n + 1):
                p = V((ax, ay, 0)).lerp(V((bx, by, 0)), k / n)
                lotb.cyl(p + V((0, 0, CURB)), p + V((0, 0, CURB + 1.2)), 0.04, m=FENCE, seg=6)
            for z in (0.5, 1.1):
                lotb.cyl(V((ax, ay, CURB + z)), V((bx, by, CURB + z)), 0.025, m=FENCE, seg=6)
        # Yıkama yeri: beton zemin, tente, makine, tabela
        side = V((ydir.y, -ydir.x, 0))
        rot = Matrix.Rotation(math.atan2(ydir.y, ydir.x), 4, "Z")
        lotb.box(c + V((0, 0, 0.03)), (8.0, 5.6, 0.04), PAD, rot=rot)
        lotb.box(c + V((0, 0, 0.055)) - ydir * 1.5, (0.3, 4.0, 0.01), HOSE, rot=rot)  # gider ızgarası
        for a in (-1, 1):
            for b2 in (-1, 1):
                p = c + ydir * (3.6 * a) + side * (2.6 * b2)
                lotb.cyl(p + V((0, 0, 0.05)), p + V((0, 0, 3.6)), 0.08, m=CANOPY, seg=10)
        lotb.box(c + V((0, 0, 3.72)), (8.6, 6.2, 0.24), CANOPY, rot=rot)
        for b2 in (-1, 1):
            lotb.box(c + side * (3.12 * b2) + V((0, 0, 3.72)), (8.6, 0.04, 0.16), WASH_SIGN, rot=rot)
        mpos = c - side * 3.6 - ydir * 1.2
        lotb.box(mpos + V((0, 0, 0.75)), (0.7, 0.9, 1.4), MACHINE, rot=rot)
        lotb.box(mpos + V((0, 0, 1.1)) + side * 0.36, (0.4, 0.02, 0.3), WASH_SIGN, rot=rot)
        lotb.cyl(mpos + V((0, 0, 0.9)) + side * 0.4 - ydir * 0.25, mpos + V((0, 0, 0.9)) + side * 0.52 - ydir * 0.25,
                 0.22, m=HOSE, seg=14)
        sp_ = entry - ydir * 1.5 + side * 6
        lotb.cyl(sp_, sp_ + V((0, 0, 3.2)), 0.06, m=POLE, seg=8)
        lotb.box(sp_ + V((0, 0, 3.4)), (0.12, 1.6, 0.7), WASH_SIGN, rot=rot)
        LOTS.append({"rect": lot, "entry": entry, "dir": ydir, "machine": mpos})
    if (not outer) and not lot and rng.random() < 0.12:  # park
        grass.box(((inner[0] + inner[2]) / 2, (inner[1] + inner[3]) / 2, CURB + 0.03),
                  (inner[2] - inner[0], inner[3] - inner[1], 0.06), GRASS)
        for _ in range(int(W * H / 260)):
            tree(rng.uniform(inner[0] + 3, inner[2] - 3), rng.uniform(inner[1] + 3, inner[3] - 3),
                 rng.uniform(0.9, 1.4), CURB + 0.06)
        continue
    ix0, iy0, ix1, iy1 = inner
    if outer:  # dış halka: yalnız şehre bakan şerit
        depth = 26
        if kind == "outer_s":
            iy0, iy1 = y1 - SW - depth, y1 - SW
        elif kind == "outer_n":
            iy0, iy1 = y0 + SW, y0 + SW + depth
        elif kind == "outer_w":
            ix0, ix1 = x1 - SW - depth, x1 - SW
        else:
            ix0, ix1 = x0 + SW, x0 + SW + depth
    nx = max(1, round((ix1 - ix0) / rng.uniform(24, 34)))
    ny = max(1, round((iy1 - iy0) / rng.uniform(24, 34)))
    for i in range(nx):
        for j in range(ny):
            px0 = ix0 + i * (ix1 - ix0) / nx + 1.2
            py0 = iy0 + j * (iy1 - iy0) / ny + 1.2
            px1 = ix0 + (i + 1) * (ix1 - ix0) / nx - 1.2
            py1 = iy0 + (j + 1) * (iy1 - iy0) / ny - 1.2
            if lot and not (px1 < lot[0] - 2 or px0 > lot[2] + 2 or py1 < lot[1] - 2 or py0 > lot[3] + 2):
                continue
            if min(px0 - x0, x1 - px1, py0 - y0, y1 - py1) > 40:
                continue  # ada içinin derini avlu
            cx, cy = (px0 + px1) / 2, (py0 + py1) / 2
            h = max(6.4, round(height_at(cx, cy) * (0.6 if outer else 1.0) / 3.2) * 3.2)
            fm = rng.choice(FACADES) if h < 40 else (FACADES[0] if rng.random() < 0.7 else FACADES[2])
            building(px0, py0, px1, py1, h, fm)
            WALLS.append((px0, py0, px1, py1))
            if h > 45 and rng.random() < 0.6:  # kademeli kule
                ins = min(px1 - px0, py1 - py0) * 0.18
                building(px0 + ins, py0 + ins, px1 - ins, py1 - ins, round(rng.uniform(10, 30) / 3.2) * 3.2, fm,
                         z0=CURB + h)
            if rng.random() < 0.35:  # neon tabela
                side = rng.choice(("s", "n", "w", "e"))
                if side in ("s", "n"):
                    y = py0 - 0.15 if side == "s" else py1 + 0.15
                    neon.box((rng.uniform(px0 + 3, px1 - 3), y, rng.uniform(4.5, 8)),
                             (rng.uniform(3, 6), 0.25, rng.uniform(0.8, 1.6)), rng.choice(NEONS))
                else:
                    x = px0 - 0.15 if side == "w" else px1 + 0.15
                    neon.box((x, rng.uniform(py0 + 3, py1 - 3), rng.uniform(4.5, 8)),
                             (0.25, rng.uniform(3, 6), rng.uniform(0.8, 1.6)), rng.choice(NEONS))
print("ADA", len(BLOCKS), "ARSA", len(LOTS), "BINA", len(WALLS))

# Bulvar refüjü (kavşaklarda kesik), üstünde ağaçlar
for e in EDGES:
    ax, c, a, b = e
    if not is_blvd(ax, c):
        continue
    na, nb = edge_nodes(e)
    d = (V((*nb, 0)) - V((*na, 0))).normalized()
    di = dir_index(d)
    p0 = V((*na, 0)) + d * (stop_dist(na, di) + 1)
    p1 = V((*nb, 0)) - d * (stop_dist(nb, (di + 2) % 4) + 1)
    if ax == "ns":
        r = (c - MEDIAN, min(p0.y, p1.y), c + MEDIAN, max(p0.y, p1.y))
    else:
        r = (min(p0.x, p1.x), c - MEDIAN, max(p0.x, p1.x), c + MEDIAN)
    rad = [min(MEDIAN - 0.01, CORNER_R)] * 4
    slab_box(slab, r, PAVE, radii=rad)
    grass.box(((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, CURB + 0.03), (r[2] - r[0] - 0.4, r[3] - r[1] - 0.4, 0.06), GRASS)
    SOLIDS.append((r, rad))
    nt = int((p1 - p0).length / 14)
    for k in range(nt):
        p = p0.lerp(p1, (k + 0.5) / nt)
        tree(p.x, p.y, rng.uniform(0.75, 0.95), CURB + 0.06)

# ---------------- Yol çizgileri ----------------
marks = Builder()


def strip(p0, p1, w, m, z=0.012):
    d = p1 - p0
    if d.length < 1e-3:
        return
    n = V((-d.y, d.x, 0)).normalized() * (w / 2)
    uv_quad(marks, [(p0 - n).to_2d(), (p1 - n).to_2d(), (p1 + n).to_2d(), (p0 + n).to_2d()], m, z)


def dashed(p0, p1, w, dash, gap, m):
    L = (p1 - p0).length
    u = (p1 - p0) / L
    t = 0.0
    while t < L:
        strip(p0 + u * t, p0 + u * min(L, t + dash), w, m)
        t += dash + gap


for e in EDGES:
    ax, c, a, b = e
    na, nb = edge_nodes(e)
    d = (V((*nb, 0)) - V((*na, 0))).normalized()
    di = dir_index(d)
    right = V((d.y, -d.x, 0))
    ctr0 = V((*na, 0)) + d * stop_dist(na, di)
    ctr1 = V((*nb, 0)) - d * stop_dist(nb, (di + 2) % 4)
    blvd = is_blvd(ax, c)
    hw = BV_HW if blvd else ST_HW
    if blvd:
        for sgn in (-1, 1):
            dashed(ctr0 + right * sgn * (MEDIAN + LANE), ctr1 + right * sgn * (MEDIAN + LANE), 0.15, 3, 6, PAINT_W)
    else:
        dashed(ctr0, ctr1, 0.15, 3, 5, PAINT_W)
    for sgn in (-1, 1):
        strip(ctr0 + right * sgn * (hw - 0.6), ctr1 + right * sgn * (hw - 0.6), 0.12, PAINT_W)
    # Her uçta yaya geçidi (zebra) ve kavşağa varan şeritlerde dur çizgisi
    for node, out_dir in ((na, d), (nb, -d)):
        bh = box_half(node, dir_index(out_dir))
        base = V((*node, 0)) + out_dir * (bh + 0.2)
        r2 = V((out_dir.y, -out_dir.x, 0))
        o = -hw + 0.6
        while o < hw - 0.6:
            if not (blvd and abs(o + 0.25) < MEDIAN):
                strip(base + r2 * (o + 0.25), base + r2 * (o + 0.25) + out_dir * CROSS, 0.5, PAINT_W)
            o += 1.0
        sl = base + out_dir * (CROSS + STOP_GAP * 0.5)
        strip(sl - r2 * (MEDIAN if blvd else 0.0), sl - r2 * (hw - 0.6), 0.4, PAINT_W)
marks.build("Markings", parent=root, weighted=False)

# ---------------- Trafik şeritleri ----------------
SEGS = []


def add_seg(pts, speed, node=None, approach=None):
    pts = [V(p) for p in pts]
    L = sum((b - a).length for a, b in zip(pts, pts[1:]))
    SEGS.append({"pts": pts, "len": L, "next": [], "node": node, "approach": approach, "speed": speed})
    return len(SEGS) - 1


def resample(pts, step=3.0):
    out = [pts[0]]
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        L = (b - a).length
        if L < 1e-6:
            continue
        t = step - acc
        while t < L:
            out.append(a.lerp(b, t / L))
            t += step
        acc = (acc + L) % step
    if (out[-1] - pts[-1]).length > 0.3:
        out.append(pts[-1])
    else:
        out[-1] = pts[-1]
    return out


LANES = {}  # (node_a, node_b, k) -> seg dizini
NLANES = {}
for e in EDGES:
    ax, c, a, b = e
    na, nb = edge_nodes(e)
    spd = (BLVD_KMH if is_blvd(ax, c) else STREET_KMH) / 3.6
    for p, q in ((na, nb), (nb, na)):
        NLANES[(p, q)] = len(lanes_of(ax, c))
        for k in range(NLANES[(p, q)]):
            s, e_, d, di = lane_line(p, q, k)
            LANES[(p, q, k)] = add_seg(resample([s, e_]), spd, q, (di + 2) % 4)


def bezier(p0, p1, p2, p3, n=10):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append(p0 * u ** 3 + p1 * 3 * u * u * t + p2 * 3 * u * t * t + p3 * t ** 3)
    return out


CONN = {}  # (giriş şeridi, çıkış şeridi) -> bağlantı
for (p, q, k), sid in list(LANES.items()):
    d_in = (V((*q, 0)) - V((*p, 0))).normalized()
    di_in = dir_index(d_in)
    for di_out in NODES[q]:
        if di_out == (di_in + 2) % 4:
            continue  # U dönüşü yok
        r = neighbor(q, di_out)
        turn = (di_out - di_in) % 4  # 0 düz, 1 sağ, 3 sol
        nk_in, nk_out = NLANES[(p, q)], NLANES[(q, r)]
        if turn == 0:
            ko = min(k, nk_out - 1)
        elif turn == 1:
            if k != nk_in - 1:
                continue
            ko = nk_out - 1
        else:
            if k != 0:
                continue
            ko = 0
        tid = LANES[(q, r, ko)]
        P0, P3 = SEGS[sid]["pts"][-1], SEGS[tid]["pts"][0]
        Lc = (P3 - P0).length
        pts = bezier(P0, P0 + d_in * Lc * 0.45, P3 - DIRS[di_out] * Lc * 0.45, P3, max(4, int(Lc / 2.5)))
        spd = min(SEGS[sid]["speed"], 14 if turn == 0 else (6.5 if turn == 1 else 8.5))
        cid = add_seg(pts, spd)
        SEGS[cid]["next"] = [tid]
        SEGS[cid]["turn"] = turn
        SEGS[sid]["next"].append(cid)
        CONN[(sid, tid)] = cid
print("SERIT", len(LANES), "BAGLANTI", len(CONN))

# ---------------- Kavşak ışıkları, sokak lambaları ----------------
NODE_LIST = sorted(NODES)
NODE_ID = {n: i for i, n in enumerate(NODE_LIST)}
SIGNALS = []
poles = Builder()
for n in NODE_LIST:
    if len(NODES[n]) < 3:
        continue
    for di in NODES[n]:  # bu koldan kavşağa gelen trafik için ışık
        out_dir = DIRS[di]
        r2 = V((out_dir.y, -out_dir.x, 0))
        hw = hw_x(n[0]) if di in (0, 2) else hw_y(n[1])
        # Gelen trafiğin sağı = out_dir'e göre sol (-r2): direk kaldırım köşesinde
        base = V((*n, 0)) + out_dir * (stop_dist(n, di) + 0.6) - r2 * (hw + 1.0)
        top = base + V((0, 0, 4.6))
        poles.cyl(base + V((0, 0, CURB)), top, 0.09, 0.07, m=POLE, seg=8)
        arm_end = top + r2 * 2.6
        poles.cyl(top - V((0, 0, 0.2)), arm_end - V((0, 0, 0.2)), 0.05, m=POLE, seg=6)
        head = arm_end - V((0, 0, 0.75))
        poles.box(head, (0.36, 0.3, 1.05), SIGBOX,
                  rot=Matrix.Rotation(math.atan2(out_dir.y, out_dir.x) - math.pi / 2, 4, "Z"))
        SIGNALS.append({"node": NODE_ID[n], "approach": di, "p": head + out_dir * 0.16, "dir": out_dir})
for e in EDGES:
    ax, c, a, b = e
    na, nb = edge_nodes(e)
    A, B = V((*na, 0)), V((*nb, 0))
    d = (B - A).normalized()
    right = V((d.y, -d.x, 0))
    hw = BV_HW if is_blvd(ax, c) else ST_HW
    L = (B - A).length
    n = max(1, int((L - 30) / 32))
    for k in range(n):
        t = 15 + (L - 30) * (k + 0.5) / n
        side = 1 if k % 2 else -1
        base = A + d * t + right * side * (hw + 0.8)
        top = base + V((0, 0, 7.2))
        lamps.cyl(base + V((0, 0, CURB)), top, 0.11, 0.07, m=POLE, seg=8)
        arm_end = top - right * side * 2.2 + V((0, 0, 0.2))
        lamps.sweep(lib.smooth_path([top - V((0, 0, 0.3)), top + V((0, 0, 0.1)), arm_end], 3), 0.05, POLE, seg=6)
        rot = Matrix.Rotation(math.atan2(right.y, right.x), 4, "Z")
        lamps.box(arm_end - V((0, 0, 0.12)), (0.5, 0.5, 0.12), POLE, rot=rot)
        lamps.box(arm_end - V((0, 0, 0.2)), (0.4, 0.4, 0.04), LAMP, rot=rot)
        tp = A + d * (t + 16) + right * side * (hw + 2.2)
        if (tp - B).length > 20:
            tree(tp.x, tp.y, rng.uniform(0.8, 1.05))

# Seyir yolları ve teraslar
vroad = Builder()
vprop = Builder()
for v in VIEWS:
    x0, y0, x1, y1 = v["corr"]
    d = v["dir"]
    # ızgara asfaltının bittiği yerden başla (üst üste binmesin)
    if d.y == 1:
        y0 = Y1 + SW
    elif d.y == -1:
        y1 = Y0 - SW
    else:
        x0 = X1 + SW
    uv_quad(vroad, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], ASPHALT, 0.0)
    px0, py0, px1, py1 = v["plaza"]
    uv_quad(vroad, [(px0, py0), (px1, py0), (px1, py1), (px0, py1)], PAVE, 0.0, 4.0)
    c = V(((px0 + px1) / 2, (py0 + py1) / 2, 0))
    side = V((d.y, -d.x, 0))
    corners = [V((px0, py0, 0)), V((px1, py0, 0)), V((px1, py1, 0)), V((px0, py1, 0))]
    for a, b in zip(corners, corners[1:] + corners[:1]):
        mid = (a + b) / 2
        if (mid - c).normalized().dot(d) < -0.9:
            continue  # şehre bakan kenar (giriş)
        # alçak duvar + korkuluk
        vprop.box(mid + V((0, 0, 0.14)), (abs(b.x - a.x) + 0.5, abs(b.y - a.y) + 0.5, 0.28), CURB_M)
        n = max(2, int((b - a).length / 2.2))
        for k in range(n + 1):
            p = a.lerp(b, k / n)
            vprop.cyl(p + V((0, 0, 0.28)), p + V((0, 0, 1.0)), 0.035, m=RAIL, seg=6)
        for z in (0.65, 1.0):
            vprop.cyl(a + V((0, 0, z)), b + V((0, 0, z)), 0.03, m=RAIL, seg=6)
        # çarpışma: kenar boyunca ince duvar (dışa 0,5, içe 0,3 m)
        o = (mid - c).normalized()
        if o.x < -0.5:
            r = (px0 - 0.5, py0, px0 + 0.3, py1)
        elif o.x > 0.5:
            r = (px1 - 0.3, py0, px1 + 0.5, py1)
        elif o.y < -0.5:
            r = (px0, py0 - 0.5, px1, py0 + 0.3)
        else:
            r = (px0, py1 - 0.3, px1, py1 + 0.5)
        SOLIDS.append((r, [0, 0, 0, 0]))
    # banklar, dürbün, lambalar, ağaçlar: manzaraya bakan kenar boyunca
    far = c + d * (PD / 2 - 2.5)
    for k in (-2, -1, 1, 2):
        bp = far + side * (k * 9.0)
        brot = Matrix.Rotation(math.atan2(d.y, d.x), 4, "Z")
        vprop.box(bp + V((0, 0, 0.45)), (0.45, 1.9, 0.08), BENCH, rot=brot)
        vprop.box(bp + V((0, 0, 0.75)) - d * 0.22, (0.06, 1.9, 0.35), BENCH, rot=brot)
        for e2 in (-0.8, 0.8):
            vprop.box(bp + side * e2 + V((0, 0, 0.22)), (0.4, 0.06, 0.44), RAIL, rot=brot)
    tel = far + d * 1.0
    vprop.cyl(tel, tel + V((0, 0, 1.1)), 0.06, m=RAIL, seg=8)
    vprop.cyl(tel + V((0, 0, 1.25)) - d * 0.25, tel + V((0, 0, 1.3)) + d * 0.25, 0.11, 0.08, m=MACHINE, seg=12)
    for k in (-1, 1):
        lp = c + side * (k * (PW / 2 - 2)) - d * (PD / 2 - 3)
        lamps.cyl(lp, lp + V((0, 0, 4.5)), 0.08, 0.06, m=POLE, seg=8)
        lamps.sphere(lp + V((0, 0, 4.7)), 0.25, LAMP, seg=10, rings=6)
        tree(lp.x - d.x * 4, lp.y - d.y * 4, 1.1, 0.0)
    # Çay ocağı: girişin yanında, tenteli kulübe
    kc = c - d * (PD / 2 - 4.5) + side * (PW / 2 - 5)
    krot = Matrix.Rotation(math.atan2(d.y, d.x), 4, "Z")
    vprop.box(kc + V((0, 0, 1.3)), (3.2, 3.6, 2.6), KIOSK, rot=krot)
    vprop.box(kc + V((0, 0, 2.7)), (3.8, 4.2, 0.18), CURB_M, rot=krot)
    vprop.box(kc + d * 1.7 + V((0, 0, 0.55)), (0.3, 3.0, 1.1), BENCH, rot=krot)  # tezgâh
    for k in range(8):  # kırmızı-beyaz tente, plazaya doğru
        o = (k - 3.5) * 0.45
        vprop.box(kc + d * 2.25 + side * o + V((0, 0, 2.35)), (1.0, 0.45, 0.06), AWN_R if k % 2 else AWN_W,
                  rot=krot @ Matrix.Rotation(-0.35, 4, "Y"))
    ka, kb = kc - V((2.0, 2.0, 0)), kc + V((2.0, 2.0, 0))
    SOLIDS.append(((ka.x, ka.y, kb.x, kb.y), [0, 0, 0, 0]))
    v["kiosk"] = kc + d * 1.0
    v["kiosk_yaw_dir"] = d
    # çay masaları: tabure + küçük masa
    for k in (-1, 1):
        tp = kc + d * 4.5 + side * (k * 2.2)
        vprop.cyl(tp, tp + V((0, 0, 0.7)), 0.05, m=RAIL, seg=6)
        vprop.cyl(tp + V((0, 0, 0.7)), tp + V((0, 0, 0.74)), 0.4, m=BENCH, seg=12)
        for e in (0, 2.1, 4.2):
            sp = tp + V((math.cos(e) * 0.75, math.sin(e) * 0.75, 0))
            vprop.cyl(sp, sp + V((0, 0, 0.42)), 0.17, 0.15, m=AWN_R, seg=8)
    # piknik masaları, karşı tarafta
    for k in (0, 1):
        pp = c - side * (PW / 2 - 6) + d * (k * 8 - 6)
        vprop.box(pp + V((0, 0, 0.74)), (0.85, 1.9, 0.06), BENCH, rot=krot)
        for e in (-0.75, 0.75):
            vprop.box(pp + side * 0 + d * e + V((0, 0, 0.44)), (0.3, 1.9, 0.05), BENCH, rot=krot)
            vprop.box(pp + d * e * 0.5 + V((0, 0, 0.36)), (0.06, 1.6, 0.72), RAIL, rot=krot)
        pa, pb = pp - V((1.3, 1.3, 0)), pp + V((1.3, 1.3, 0))
        SOLIDS.append(((pa.x, pa.y, pb.x, pb.y), [0, 0, 0, 0]))
    # çiçeklikler: yan kenarlar boyunca
    for k in (-1, 1):
        for j in range(3):
            fp = c + side * (k * (PW / 2 - 1.4)) + d * (j * 7 - 4)
            frot = Matrix.Rotation(math.atan2(side.y, side.x), 4, "Z")
            vprop.box(fp + V((0, 0, 0.25)), (0.9, 2.6, 0.5), CURB_M, rot=frot)
            vprop.box(fp + V((0, 0, 0.51)), (0.75, 2.45, 0.04), SOIL, rot=frot)
            for f in range(7):
                q = fp + d * ((f - 3) * 0.33) + side * (0.18 if f % 2 else -0.18) + V((0, 0, 0.62))
                vprop.sphere(q, 0.13, FLOWERS[(f + j + (k > 0)) % 4], seg=6, rings=4)
            fa, fb = fp - V((1.4, 1.4, 0)), fp + V((1.4, 1.4, 0))
            SOLIDS.append(((min(fa.x, fb.x), min(fa.y, fb.y), max(fa.x, fb.x), max(fa.y, fb.y)), [0, 0, 0, 0]))
    # daha çok ağaç: plazanın iki yanında
    for k in (-1, 1):
        for j in (0.25, 0.6):
            tp = c + side * (k * (PW / 2 + 3)) + d * (PD * (j - 0.5))
            tree(tp.x, tp.y, 1.25, 0.0)
    v["center"] = c
print("TERAS", len(VIEWS))
vroad.build("ViewRoads", parent=root, weighted=False)
vprop.build("ViewProps", parent=root, weighted=False)

# ---------------- Arazi: vadi, göl, dağlar ----------------
CR = (X0 - OUTER, Y0 - OUTER, X1 + OUTER, Y1 + OUTER)
LAKE = (-40.0, 600.0, 430.0, 205.0)  # merkez x, y, yarıçaplar
WATER_Z = -2.6


def rect_dist(x, y, r):
    return math.hypot(max(r[0] - x, 0, x - r[2]), max(r[1] - y, 0, y - r[3]))


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def terrain_h(x, y):
    d = rect_dist(x, y, CR)
    if d <= 0.5 or any(rect_dist(x, y, P) <= 1.0 for P in PLAZAS):
        return -0.05
    n = mnoise.fractal(V((x / 520, y / 520, 0.3)), 0.55, 2.1, 5)
    ridge = 1 - abs(mnoise.noise(V((x / 280, y / 280, 1.7))))
    mount = smoothstep(80, 560, d) * (70 + 160 * (n * 0.5 + 0.5) + 170 * ridge ** 3)
    e = ((x - LAKE[0]) / LAKE[2]) ** 2 + ((y - LAKE[1]) / LAKE[3]) ** 2
    mount *= 0.15 + 0.85 * smoothstep(1.2, 4.5, e)  # göl kıyısı alçak, dağlar geride
    h = -1.8 * smoothstep(0, 40, d) + mount + 3 * (n * 0.5 + 0.5)
    k = smoothstep(0.7, 1.25, e)
    return h * k - 12.0 * (1 - k)


def axis(lo, hi, step, far):
    a = [lo]
    while a[-1] < hi:
        a.append(min(hi, a[-1] + step))
    left, right = [], []
    st = step
    x = lo
    while x > -far:
        st *= 1.18
        x -= st
        left.append(x)
    st = step
    x = hi
    while x < far:
        st *= 1.18
        x += st
        right.append(x)
    return left[::-1] + a + right


AX = axis(CR[0] - 70, CR[2] + 70, 12.0, 2600)
AY = axis(CR[1] - 70, CR[3] + 70, 12.0, 2600)
terr = Builder()
tb = terr.bm
H = [[terrain_h(x, y) for x in AX] for y in AY]
VG = [[tb.verts.new((x, y, H[j][i])) for i, x in enumerate(AX)] for j, y in enumerate(AY)]
tree_spots = []
for j in range(len(AY) - 1):
    for i in range(len(AX) - 1):
        xs, ys = (AX[i], AX[i + 1]), (AY[j], AY[j + 1])
        if xs[0] >= CR[0] + 1 and xs[1] <= CR[2] - 1 and ys[0] >= CR[1] + 1 and ys[1] <= CR[3] - 1:
            continue  # şehrin altı görünmez
        hs = (H[j][i], H[j][i + 1], H[j + 1][i + 1], H[j + 1][i])
        hm = sum(hs) / 4
        slope = (max(hs) - min(hs)) / max(xs[1] - xs[0], ys[1] - ys[0])
        cx, cy = (xs[0] + xs[1]) / 2, (ys[0] + ys[1]) / 2
        jit = mnoise.noise(V((cx / 90, cy / 90, 4.2))) * 40
        if hm < WATER_Z + 1.2 and hm > -9:
            m = T_SAND
        elif hm > 235 + jit:
            m = T_SNOW
        elif slope > 0.85 or hm > 150 + jit:
            m = T_ROCK
        elif mnoise.noise(V((cx / 160, cy / 160, 8.0))) > 0.42:
            m = T_DRY
        else:
            m = T_GRASS
        f = tb.faces.new((VG[j][i], VG[j][i + 1], VG[j + 1][i + 1], VG[j + 1][i]))
        f.material_index = terr._mi(m)
        f.smooth = True
        d = rect_dist(cx, cy, CR)
        if (m is T_GRASS and 15 < d < 700 and slope < 0.6 and hm > WATER_Z + 2
                and not any(rect_dist(cx, cy, P) < 6 for P in PLAZAS)):
            tree_spots.append((cx, cy, hm))
rng2 = random.Random(5)
rng2.shuffle(tree_spots)
for x, y, hm in tree_spots[:300]:
    x += rng2.uniform(-4, 4)
    y += rng2.uniform(-4, 4)
    tree(x, y, rng2.uniform(1.1, 1.9), terrain_h(x, y) - 0.3)
terr.build("Terrain", parent=root, weighted=False)
wat = Builder()
wat.poly([(LAKE[0] - LAKE[2] * 1.4, LAKE[1] - LAKE[3] * 1.4, WATER_Z), (LAKE[0] + LAKE[2] * 1.4, LAKE[1] - LAKE[3] * 1.4,
                                                                          WATER_Z),
          (LAKE[0] + LAKE[2] * 1.4, LAKE[1] + LAKE[3] * 1.4, WATER_Z),
          (LAKE[0] - LAKE[2] * 1.4, LAKE[1] + LAKE[3] * 1.4, WATER_Z)], [(0, 1, 2, 3)], WATER)
wat.build("Lake", parent=root, weighted=False)
print("ARAZI", len(AX), "x", len(AY), "AGAC", min(300, len(tree_spots)))

slab.build("Sidewalk", parent=root, weighted=False)
grass.build("Grass", parent=root, weighted=False)
lotb.build("Lots", parent=root, weighted=False)
bld.build("Buildings", parent=root, weighted=False)
trees.build("Trees", parent=root, weighted=False)
neon.build("Neon", parent=root, weighted=False)
lamps.build("Streetlights", parent=root, weighted=False)
poles.build("Signals", parent=root, weighted=False)

# ---------------- Tur rotası ----------------
chain = []  # rota boyunca kavşaklar (aradakiler düz geçilir)
for i in range(len(ROUTE)):
    a, b = ROUTE[i], ROUTE[(i + 1) % len(ROUTE)]
    di = dir_index((V((*b, 0)) - V((*a, 0))).normalized())
    n = a
    while n != b:
        chain.append(n)
        n = neighbor(n, di)
        assert n is not None, f"rota kenarı yok: {a} -> {b}"
pts = []
M = len(chain)
for i in range(M):
    p, q, r = chain[i], chain[(i + 1) % M], chain[(i + 2) % M]
    sid = LANES[(p, q, 0)]
    pts += SEGS[sid]["pts"][:-1]
    cid = None
    for ko in range(NLANES[(q, r)]):
        cid = CONN.get((sid, LANES[(q, r, ko)])) or cid
    assert cid is not None, f"rota dönüşü yok: {p} {q} {r}"
    pts += SEGS[cid]["pts"][:-1]
P = resample(pts + [pts[0]], 2.0)[:-1]
LENGTH = sum((P[(i + 1) % len(P)] - P[i]).length for i in range(len(P)))
print(f"ROTA {LENGTH:.0f} m, {len(P)} nokta")

# Start kapısı ve dama çizgisi: rotanın başında (bulvarda, doğuya)
T0 = (P[3] - P[0]).normalized()
NL0 = V((-T0.y, T0.x, 0))
g0 = V((P[0].x, BLVD_Y, 0))
gt = Builder()
span = BV_HW + 1.0
for side in (-1, 1):
    gt.box(g0 + NL0 * side * span + V((0, 0, 4.2)), (0.6, 0.6, 8.4), GANTRY)
gt.box(g0 + V((0, 0, 7.6)), (1.0, 2 * span + 1, 1.6), GANTRY)
gantry = gt.build("Gantry", parent=root, weighted=False)
chk = Builder()
w = (BV_HW - MEDIAN - 0.6) / 8
for row in range(2):
    for col in range(8):
        base = V((P[0].x, BLVD_Y, 0)) + T0 * (row - 1.0) - NL0 * (MEDIAN + col * w)
        uv_quad(chk, [base.to_2d(), (base - NL0 * w).to_2d(), (base - NL0 * w + T0).to_2d(), (base + T0).to_2d()],
                CHECK_B if (row + col) % 2 else PAINT_W, 0.016)
chk.build("StartLine", parent=root, weighted=False)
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
for face_dir in (-1, 1):
    tb = Builder()
    tb.bm.from_mesh(tm)
    verts = list(tb.bm.verts)
    yaw = math.atan2(T0.y, T0.x) + (-math.pi / 2 if face_dir > 0 else math.pi / 2)
    Mx = (Matrix.Translation(g0 - T0 * face_dir * 0.53 + V((0, 0, 7.6)))
          @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X"))
    tb._fin(verts, SIGN, False, Mx)
    tb.build(f"Sign_{'Front' if face_dir > 0 else 'Back'}", parent=gantry, weighted=False)

# ---------------- Dışa aktar ----------------
lib.export_glb(root, os.path.join(lib.ASSETS, "city.glb"), draco=True)


def t3(v):
    return [round(v[0], 2), round(-v[1], 2)]


def rect3(r):
    x0, y0, x1, y1 = r
    return [round(x0, 2), round(-y1, 2), round(x1, 2), round(-y0, 2)]


# Harita için kaba yükselti ızgarası (three koordinatları, satır = z)
TG_N, TG_PAD = 72, 260
tgx0, tgx1 = CR[0] - TG_PAD, CR[2] + TG_PAD
tgy0, tgy1 = CR[1] - TG_PAD, CR[3] + TG_PAD
terrain_json = {"x0": round(tgx0, 1), "z0": round(-tgy1, 1), "dx": round((tgx1 - tgx0) / (TG_N - 1), 3),
                "dz": round((tgy1 - tgy0) / (TG_N - 1), 3), "n": TG_N, "water": WATER_Z,
                "h": [round(terrain_h(tgx0 + (tgx1 - tgx0) * i / (TG_N - 1), tgy1 - (tgy1 - tgy0) * j / (TG_N - 1)))
                      for j in range(TG_N) for i in range(TG_N)]}

segs_json = []
for s in SEGS:
    e = {"pts": [t3(p) for p in s["pts"]], "len": round(s["len"], 2), "next": s["next"],
         "speed": round(s["speed"], 2)}
    if s["node"] is not None:
        e["node"] = NODE_ID[s["node"]]
        e["approach"] = s["approach"]
    if "turn" in s:
        e["turn"] = s["turn"]
    segs_json.append(e)
city = {
    # [x0, z0, x1, z1, r00, r10, r11, r01]: köşe yarıçapları three köşe sırasıyla
    "solids": [rect3(r) + [round(rad[3], 2), round(rad[2], 2), round(rad[1], 2), round(rad[0], 2)]
               for r, rad in SOLIDS],
    "walls": [rect3(r) for r in WALLS],
    "roads": [{"a": t3(edge_nodes(e)[0]), "b": t3(edge_nodes(e)[1]),
               "hw": BV_HW if is_blvd(e[0], e[1]) else ST_HW, "boulevard": is_blvd(e[0], e[1])} for e in EDGES],
    "segs": segs_json,
    "nodes": [{"id": NODE_ID[n], "p": t3(n), "approaches": sorted(NODES[n]), "lit": len(NODES[n]) >= 3,
               "offset": round(rng.uniform(0, 40), 2)} for n in NODE_LIST],
    # yaw: başlığın baktığı yön, three'de Y etrafında (0 = +Z'ye bakar)
    "signals": [{"node": s["node"], "approach": s["approach"],
                 "p": [round(s["p"].x, 2), 3.85, round(-s["p"].y, 2)],
                 "yaw": round(math.atan2(s["dir"].x, -s["dir"].y), 4)} for s in SIGNALS],
    "lots": [{"id": i, "rect": rect3(L["rect"]),
              "center": t3(((L["rect"][0] + L["rect"][2]) / 2, (L["rect"][1] + L["rect"][3]) / 2)),
              "entry": t3(L["entry"]), "yaw": round(math.atan2(L["dir"].x, -L["dir"].y), 4),
              "machine": t3(L["machine"])}
             for i, L in enumerate(LOTS)],
    # Seyir terasları: yaw = manzaraya bakış yönü (three)
    "views": [{"id": i, "name": v["name"], "rect": rect3(v["plaza"]), "center": t3(v["center"]),
               "yaw": round(math.atan2(-v["dir"].x, v["dir"].y), 4),
               "road": {"a": t3(v["node"]), "b": t3(v["center"])},
               "kiosk": t3(v["kiosk"])} for i, v in enumerate(VIEWS)],
    "lake": {"c": t3((LAKE[0], LAKE[1])), "rx": LAKE[2], "rz": LAKE[3]},
    "terrain": terrain_json,
    "bounds": [X0 - SW, -(Y1 + SW), X1 + SW, -(Y0 - SW)],
    "map_bounds": [round(min(X0 - SW, *(P[0] for P in PLAZAS)) - 10, 1), round(-max(Y1 + SW, *(P[3] for P in PLAZAS)) - 10, 1),
                   round(max(X1 + SW, *(P[2] for P in PLAZAS)) + 10, 1), round(-min(Y0 - SW, *(P[1] for P in PLAZAS)) + 10, 1)],
}
with open(os.path.join(lib.ASSETS, "city.json"), "w") as f:
    json.dump(city, f, separators=(",", ":"))

sp = P[0] - T0 * 6
track = {
    "points": [t3(p) for p in P],
    "half_width": LANE,
    "asphalt": BV_HW,
    "barrier": BV_HW,
    "length": round(LENGTH, 2),
    "spawn": {"position": [round(sp.x, 3), 0.02, round(-sp.y, 3)], "yaw": round(math.atan2(-T0.x, T0.y), 5)},
}
with open(os.path.join(lib.ASSETS, "track.json"), "w") as f:
    json.dump(track, f, separators=(",", ":"))
tris = sum(len(p.vertices) - 2 for o in lib.descendants(root) if o.type == "MESH" for p in o.data.polygons)
print("UCGEN", tris, "MALZEME", len({m for o in lib.descendants(root) if o.type == "MESH" for m in o.data.materials}))
print("JSON KB", os.path.getsize(os.path.join(lib.ASSETS, "city.json")) // 1024)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", "city.blend"))
