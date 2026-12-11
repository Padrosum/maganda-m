"""PMG Blender yardımcıları: bmesh ile kodla model kurma, malzeme, ebeveyn,
glTF dışa aktarma.

Eksenler (Blender): +Y ileri, +Z yukarı, +X sağ. glTF/three.js'e geçişte
(x, y, z) -> (x, z, -y): ileri -Z, yukarı +Y, sağ +X.
"""

import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

V = Vector
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit is not None:
        b.inputs["Emission Color"].default_value = (*emit, 1.0)
        b.inputs["Emission Strength"].default_value = strength
    m.diffuse_color = (*color, 1.0)
    return m


def look(d, up="Y"):
    """+Z'yi d yönüne çeviren dönüş matrisi (4x4)."""
    return V(d).to_track_quat("Z", up).to_matrix().to_4x4()


def scale(sx, sy, sz):
    m = Matrix.Identity(4)
    m[0][0], m[1][1], m[2][2] = sx, sy, sz
    return m


def smooth_path(points, sub=4):
    """Catmull-Rom ile yumuşatılmış çoklu çizgi (uçlar korunur)."""
    p = [V(x) for x in points]
    if len(p) < 3:
        return p
    out = []
    ext = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(sub):
            t = k / sub
            t2, t3 = t * t, t * t * t
            out.append(
                0.5
                * (
                    2 * p1
                    + (-p0 + p2) * t
                    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
                )
            )
    out.append(p[-1])
    return out


class Builder:
    """Tek bmesh'e malzeme dizinleriyle parça ekler; sonunda tek nesne olur.
    `group` verilirse parçanın köşeleri o kemik grubuna (ağırlık 1) yazılır."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
        self.groups = []
        self.deform = self.bm.verts.layers.deform.verify()

    def _mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def weight(self, verts, groups):
        """groups: {ad: ağırlık}"""
        for name, w in groups.items():
            if name not in self.groups:
                self.groups.append(name)
            gi = self.groups.index(name)
            for v in verts:
                v[self.deform][gi] = w

    def _fin(self, verts, m, smooth, M=None, group=None, flat_axis=None):
        if M is not None:
            bmesh.ops.transform(self.bm, matrix=M, verts=verts)
        faces = {f for v in verts for f in v.link_faces}
        i = self._mi(m)
        for f in faces:
            f.material_index = i
            f.smooth = smooth
            if smooth and flat_axis is not None:
                f.normal_update()
                if abs(f.normal.dot(flat_axis)) > 0.98:
                    f.smooth = False
        if group:
            self.weight(verts, group if isinstance(group, dict) else {group: 1.0})
        return verts

    # --- ilkel parçalar ---
    def cyl(self, p0, p1, r0, r1=None, m=None, seg=12, caps=True,
            smooth=True, squash=(1, 1), group=None, up="Y"):
        p0, p1 = V(p0), V(p1)
        d = p1 - p0
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=caps, cap_tris=False, segments=seg,
            radius1=r0, radius2=r0 if r1 is None else r1, depth=d.length)
        M = Matrix.Translation((p0 + p1) / 2) @ look(d, up) @ scale(*squash, 1)
        return self._fin(res["verts"], m, smooth, M, group,
                         d.normalized() if caps else None)

    def sphere(self, c, r, m, seg=12, rings=8, rot=None, sc=(1, 1, 1),
               smooth=True, group=None):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg,
                                        v_segments=rings, radius=r)
        R = rot if rot is not None else Matrix.Identity(4)
        M = Matrix.Translation(V(c)) @ R @ scale(*sc)
        return self._fin(res["verts"], m, smooth, M, group)

    def box(self, c, size, m, rot=None, group=None):
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        R = rot if rot is not None else Matrix.Identity(4)
        M = Matrix.Translation(V(c)) @ R @ scale(*size)
        return self._fin(res["verts"], m, False, M, group)

    def torus(self, c, R, rx, rz, m, seg=32, mseg=10, axis="X", smooth=True,
              group=None):
        """Halka; kesiti eliptik (rx eksen yönünde, rz radyal). Ekseni X."""
        bm = self.bm
        rings = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring = []
            for j in range(mseg):
                b = 2 * math.pi * j / mseg
                rad = R + rz * math.cos(b)
                x = rx * math.sin(b)
                ring.append(bm.verts.new((x, rad * math.cos(a), rad * math.sin(a))))
            rings.append(ring)
        for i in range(seg):
            r0, r1 = rings[i], rings[(i + 1) % seg]
            for j in range(mseg):
                k = (j + 1) % mseg
                bm.faces.new((r0[j], r1[j], r1[k], r0[k]))
        verts = [v for r in rings for v in r]
        return self._fin(verts, m, smooth, Matrix.Translation(V(c)), group)

    def sweep(self, points, r, m, seg=8, smooth=True, caps=True, group=None):
        """Çoklu çizgi boyunca boru (paralel taşıma çerçevesi)."""
        bm = self.bm
        pts = [V(p) for p in points]
        tans = []
        for i in range(len(pts)):
            a = pts[max(i - 1, 0)]
            b = pts[min(i + 1, len(pts) - 1)]
            tans.append((b - a).normalized())
        n = tans[0].orthogonal().normalized()
        rings = []
        for i, p in enumerate(pts):
            t = tans[i]
            if i:
                n = (n - t * n.dot(t)).normalized()
            bnorm = t.cross(n)
            rings.append([bm.verts.new(p + (n * math.cos(2 * math.pi * j / seg)
                                            + bnorm * math.sin(2 * math.pi * j / seg)) * r)
                          for j in range(seg)])
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for j in range(seg):
                k = (j + 1) % seg
                bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
        if caps:
            f0 = bm.faces.new(list(reversed(rings[0])))
            f1 = bm.faces.new(rings[-1])
        verts = [v for r in rings for v in r]
        self._fin(verts, m, smooth, None, group)
        if caps:
            f0.smooth = f1.smooth = False
        return verts

    def band(self, c, R, a0, a1, width, thick, m, n=16, group=None):
        """YZ düzleminde yay şeklinde şerit (çamurluk). Açılar +Y'den +Z'ye."""
        bm = self.bm
        rows = []
        for i in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * i / n)
            row = []
            for rr in (R, R + thick):
                for x in (-width / 2, width / 2):
                    row.append(bm.verts.new((c[0] + x, c[1] + rr * math.cos(a),
                                             c[2] + rr * math.sin(a))))
            rows.append(row)  # iç-sol, iç-sağ, dış-sol, dış-sağ
        for i in range(n):
            a, b = rows[i], rows[i + 1]
            for q in ((0, 1), (3, 2), (2, 0), (1, 3)):
                bm.faces.new((a[q[0]], a[q[1]], b[q[1]], b[q[0]]))
        for row, rev in ((rows[0], False), (rows[-1], True)):
            q = [row[0], row[1], row[3], row[2]]
            bm.faces.new(list(reversed(q)) if rev else q)
        verts = [v for r in rows for v in r]
        return self._fin(verts, m, True, None, group)

    def loft(self, rings, m, caps=(True, True), smooth=True, group=None):
        """Eş sayıda noktalı kapalı kesitleri sırayla birleştirir (kaporta,
        depo, sele). Normaller dışa doğru yeniden hesaplanır."""
        bm = self.bm
        vr = [[bm.verts.new(V(p)) for p in r] for r in rings]
        faces = []
        n = len(vr[0])
        for i in range(len(vr) - 1):
            r0, r1 = vr[i], vr[i + 1]
            for j in range(n):
                k = (j + 1) % n
                faces.append(bm.faces.new((r0[j], r0[k], r1[k], r1[j])))
        caps_f = []
        if caps[0]:
            caps_f.append(bm.faces.new(list(reversed(vr[0]))))
        if caps[1]:
            caps_f.append(bm.faces.new(vr[-1]))
        bmesh.ops.recalc_face_normals(bm, faces=faces + caps_f)
        verts = [v for r in vr for v in r]
        self._fin(verts, m, smooth, None, group)
        for f in caps_f:
            f.smooth = False
        return verts

    def poly(self, verts_xyz, faces, m, smooth=False, group=None):
        vs = [self.bm.verts.new(p) for p in verts_xyz]
        for f in faces:
            self.bm.faces.new([vs[i] for i in f])
        return self._fin(vs, m, smooth, None, group)

    def build(self, name, pivot=None, parent=None):
        """Nesneyi oluşturur. pivot (4x4, dünya) nesnenin orijini ve
        yönelimidir; geometri ona göre yerel koordinata çevrilir."""
        if pivot is not None:
            bmesh.ops.transform(self.bm, matrix=pivot.inverted(),
                                verts=list(self.bm.verts))
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        for g in self.groups:
            ob.vertex_groups.new(name=g)
        if pivot is not None:
            ob.matrix_world = pivot
        if parent is not None:
            parent_keep(ob, parent)
        return ob


def empty(name, loc=(0, 0, 0), rot=None, parent=None, size=0.1):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = size
    bpy.context.scene.collection.objects.link(ob)
    M = Matrix.Translation(V(loc))
    if rot is not None:
        M = M @ rot
    ob.matrix_world = M
    if parent is not None:
        parent_keep(ob, parent)
    return ob


def parent_keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    child.matrix_world = mw


def descendants(ob):
    out = [ob]
    for c in ob.children:
        out += descendants(c)
    return out


def export_glb(root, path, animations=False):
    bpy.ops.object.select_all(action="DESELECT")
    for o in descendants(root):
        o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_lights=False,
        export_cameras=False,
        export_extras=True,
        export_animations=animations,
        export_animation_mode="ACTIONS",
        export_skins=True,
        export_def_bones=False,
        export_optimize_animation_size=True,
        export_anim_slide_to_zero=True,
        export_force_sampling=True,
        export_image_format="AUTO",
    )
    print("YAZILDI", path, os.path.getsize(path) // 1024, "KB")
