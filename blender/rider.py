"""PMG sürücü: iskelet + gövde + pozlar, her motora göre uyarlanır.

build_rider(root, cfg) kullanır:
  grip      {"L": V, "R": V}  elcik merkezleri (direksiyon düz)
  steer_pivot, steer_axis     gidon dönüşü için (V, V)
  hip       V   pelvis tabanı (sele üstü, orta)
  peg       {"L": (bilek, burun), "R": ...}  ayak basamağındaki ayak
  foot_down (bilek, burun)  dururken sol ayak yerde
  style     "cruiser" | "naked" | "sport"
  lean      gövde öne eğimi (derece); None ise kollar elciğe uzanacak
            biçimde kendisi bulur
  mats      {"top","bottom","glove","boot","helmet","visor","skin"}
  steer_max derece

Animasyonlar (Rider_Armature): Ride (döngü), Steer_L/R, Lean_L/R, Tuck,
FootDown_L, Wheelie. Ride dışındakiler oyunda eklemeli katman.
"""

import math

import bpy
from mathutils import Matrix, Vector

import lib
from lib import V, Builder, parent_keep

UA, FO = 0.30, 0.285  # üst kol, ön kol
TH, SH = 0.42, 0.45  # uyluk, baldır
SEG = (0.16, 0.16, 0.18, 0.10, 0.22)  # kalça, bel, göğüs, boyun, baş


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


def wrist_for(shoulder, grip):
    return grip - (grip - shoulder).normalized() * 0.065


def tdir(deg):
    """Öne deg derece eğik gövde yönü (+Y ileri)."""
    a = math.radians(deg)
    return V((0, math.sin(a), math.cos(a)))


def shoulder_at(hip, deg):
    d = tdir(deg)
    return hip + d * (SEG[0] + SEG[1] + SEG[2] - 0.03)


def fit_lean(hip, grip, frac=0.88):
    """Kolların rahat (frac oranında açık) uzandığı gövde eğimi."""
    reach = (UA + FO) * frac + 0.065
    best, bd = 0.0, 1e9
    for i in range(-10, 75):
        sh = shoulder_at(hip, i) + V((0.19 * math.copysign(1, grip.x), 0, 0))
        e = abs((grip - sh).length - reach)
        if e < bd:
            best, bd = i, e
    return float(best)


def build_rider(root, cfg):
    M = cfg["mats"]
    GRIP = cfg["grip"]
    HB, AX = cfg["steer_pivot"], cfg["steer_axis"]
    H = V(cfg["hip"])
    style = cfg.get("style", "cruiser")
    lean = cfg.get("lean")
    if lean is None:
        lean = fit_lean(H, GRIP["R"], cfg.get("reach", 0.88))
    d = tdir(lean)
    hd = tdir(lean * 0.3)  # baş daha dik: ileri bakar
    print("SURUCU egim", lean)

    J = {}
    p = H.copy()
    for name, ln in zip(("hips", "spine", "chest", "neck"), SEG[:4]):
        J[name] = (p.copy(), p + d * ln)
        p = p + d * ln
    J["head"] = (p.copy(), p + hd * SEG[4])
    chest_top = J["chest"][1]
    sh_base = chest_top - d * 0.03

    PEG = {s: (V(a), V(t)) for s, (a, t) in cfg["peg"].items()}
    knee_pole = V(cfg.get("knee_pole", (0.4, 0.5, 0.5)))
    for sx, s in ((-1, "L"), (1, "R")):
        sh = sh_base + V((sx * 0.19, 0, 0))
        J[f"shoulder.{s}"] = (sh_base + V((sx * 0.03, 0, 0)), sh)
        w = wrist_for(sh, GRIP[s])
        el = two_bone(sh, UA, FO, w, sh + V((sx * 0.5, 0.1, -0.5)))
        J[f"upper_arm.{s}"] = (sh, el)
        J[f"forearm.{s}"] = (el, w)
        J[f"hand.{s}"] = (w, w + (GRIP[s] - w).normalized() * 0.12)
        hip = H + V((sx * 0.10, 0.02, 0))
        ank, toe = PEG[s]
        kn = two_bone(hip, TH, SH, ank, hip + knee_pole * V((sx, 1, 1)))
        J[f"thigh.{s}"] = (hip, kn)
        J[f"shin.{s}"] = (kn, ank)
        J[f"foot.{s}"] = (ank, toe)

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
    for name, pp in PARENT.items():
        arm_data.edit_bones[name].parent = arm_data.edit_bones[pp]
        arm_data.edit_bones[name].use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    parent_keep(arm, root)

    # --- Gövde ---
    TOP, BOT = M["top"], M["bottom"]
    rb = Builder()
    hb, ht = J["hips"]
    rb.cyl(hb - d * 0.06 + V((0, 0.01, 0)), ht, 0.165, 0.15, m=BOT, seg=14, squash=(1, 0.72), group="hips")
    rb.cyl(J["spine"][0] - d * 0.03, J["spine"][1], 0.15, 0.16, m=TOP, seg=14, squash=(1, 0.7), group="spine")
    rb.cyl(J["chest"][0] - d * 0.02, J["chest"][1] + d * 0.01, 0.165, 0.185, m=TOP, seg=14, squash=(1, 0.66), group="chest")
    if style == "sport":  # sırt kamburu (aerodinamik)
        rb.sphere(J["chest"][1] - d * 0.06 + V((1, 0, 0)).cross(d) * 0.1, 1.0, TOP, seg=12,
                  rings=8, sc=(0.07, 0.09, 0.09), group="chest")
    rb.cyl(J["neck"][0], J["neck"][1] + hd * 0.03, 0.05, m=M["skin"], seg=10, group="neck")
    hc = J["neck"][1] + hd * 0.10
    hrot = Matrix.Rotation(math.radians(lean * 0.3), 4, "X").inverted()  # +Y ileri, öne eğik
    fwd = hrot @ V((0, 1, 0))
    up = hrot @ V((0, 0, 1))
    rb.sphere(hc, 1.0, M["helmet"], seg=18, rings=12, rot=hrot, sc=(0.135, 0.15, 0.145), group="head")
    rb.sphere(hc + fwd * 0.085 - up * 0.005, 1.0, M["visor"], seg=16, rings=8, rot=hrot, sc=(0.11, 0.075, 0.06), group="head")
    rb.cyl(hc + fwd * 0.06 - up * 0.11, hc + fwd * 0.12 - up * 0.08, 0.05, 0.035, m=M["helmet"], seg=10, group="head")
    if style == "sport":  # kask spoyleri
        rb.box(hc - fwd * 0.13 + up * 0.06, (0.12, 0.05, 0.03), M["helmet"], rot=hrot, group="head")
    for s in "LR":
        sh0, sh1 = J[f"shoulder.{s}"]
        rb.sphere(sh1, 0.07, TOP, seg=10, rings=6, group={f"shoulder.{s}": 0.5, f"upper_arm.{s}": 0.5})
        a, e = J[f"upper_arm.{s}"]
        rb.cyl(a, e, 0.058, 0.05, m=TOP, seg=10, group=f"upper_arm.{s}")
        rb.sphere(e, 0.05, TOP, seg=10, rings=6, group={f"upper_arm.{s}": 0.5, f"forearm.{s}": 0.5})
        e, w = J[f"forearm.{s}"]
        rb.cyl(e, w, 0.048, 0.04, m=TOP, seg=10, group=f"forearm.{s}")
        w, ht2 = J[f"hand.{s}"]
        rb.cyl(w - (ht2 - w) * 0.1, ht2, 0.042, 0.036, m=M["glove"], seg=8, squash=(1, 0.75), group=f"hand.{s}")
        h, k = J[f"thigh.{s}"]
        rb.sphere(h, 0.09, BOT, seg=10, rings=6, group={"hips": 0.5, f"thigh.{s}": 0.5})
        rb.cyl(h, k, 0.088, 0.066, m=BOT, seg=10, group=f"thigh.{s}")
        rb.sphere(k, 0.066, BOT, seg=10, rings=6, group={f"thigh.{s}": 0.5, f"shin.{s}": 0.5})
        if style == "sport":  # diz slaydırı
            kd = (k - h).normalized()
            rb.box(k + kd * 0.02 + V((0.06 if s == "R" else -0.06, 0, -0.02)), (0.03, 0.08, 0.06),
                   M["glove"], group=f"shin.{s}")
        k, an = J[f"shin.{s}"]
        rb.cyl(k, an, 0.06, 0.052, m=BOT, seg=10, group=f"shin.{s}")
        rb.cyl(an - (an - k).normalized() * (0.24 if style == "sport" else 0.16), an + V((0, 0, -0.03)),
               0.056, m=M["boot"], seg=10, group=f"shin.{s}")
        an, toe = J[f"foot.{s}"]
        fd = toe - an
        rb.box((an + toe) / 2 + V((0, -0.01, -0.035)), (0.095, fd.length + 0.07, 0.085), M["boot"],
               rot=fd.to_track_quat("Y", "Z").to_matrix().to_4x4(), group=f"foot.{s}")
    rider = rb.build("Rider", pivot=Matrix.Identity(4))
    mod = rider.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    parent_keep(rider, arm)

    # ============ Pozlar ============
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
        Mx = (R.to_matrix() @ b.matrix_local.to_3x3()).to_4x4()
        Mx.translation = head
        pb.matrix = Mx
        upd()

    def rot_world(name, axis, deg, pivot=None):
        pb = pose.bones[name]
        pv = pb.head.copy() if pivot is None else V(pivot)
        R = Matrix.Rotation(math.radians(deg), 4, axis)
        pb.matrix = Matrix.Translation(pv) @ R @ Matrix.Translation(-pv) @ pb.matrix
        upd()

    def move_world(name, delta):
        pb = pose.bones[name]
        Mx = pb.matrix.copy()
        Mx.translation += V(delta)
        pb.matrix = Mx
        upd()

    def steer_point(pt, deg):
        R = Matrix.Rotation(math.radians(deg), 4, AX)
        return HB + (R @ (V(pt) - HB))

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

    def solve_legs(skip=()):
        for s in "LR":
            if s not in skip:
                solve_leg(s, *PEG[s], knee_pole)

    def key(frame):
        for pb in pose.bones:
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.keyframe_insert("location", frame=frame)

    def action(name, frames):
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

    sport = style == "sport"
    smax = cfg.get("steer_max", 30.0)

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
            if sport:
                # Virajın içine sarkma (hang-off): kalça içe kayar, iç diz açılır.
                move_world("hips", (0.11 * sgn, -0.02, -0.01))
                rot_world("hips", "Y", 16 * sgn)
                rot_world("chest", "Y", 6 * sgn)
                rot_world("chest", "Z", -8 * sgn)
                rot_world("head", "Y", -14 * sgn)
                inside = "R" if sgn > 0 else "L"
                solve_arms()
                solve_legs(skip=(inside,))
                solve_leg(inside, *PEG[inside], (1.4, 0.6, 0.1))
            else:
                move_world("hips", (0.035 * sgn, 0, -0.005))
                rot_world("hips", "Y", 9 * sgn)
                rot_world("chest", "Y", -3 * sgn)
                rot_world("head", "Y", -7 * sgn)
                rot_world("head", "Z", 8 * -sgn)
                solve_arms()
                solve_legs()
        return fn

    def tuck():
        k = 0.7 if sport else 1.0
        rot_world("spine", "X", -9 * k)
        rot_world("chest", "X", -10 * k)
        rot_world("head", "X", 14 * k + (6 if sport else 0))
        solve_arms()
        solve_legs()

    def foot_down():
        move_world("hips", (-0.02, 0, 0))
        rot_world("head", "Z", 8)
        solve_arms()
        solve_legs(skip=("L",))
        solve_leg("L", *[V(x) for x in cfg["foot_down"]], (0.5, 0.6, 0.2))

    def wheelie():
        # Ön kalkınca sürücü öne yüklenir, başı ufka bakar.
        rot_world("spine", "X", -6)
        rot_world("chest", "X", -10)
        rot_world("head", "X", 24)
        solve_arms()
        solve_legs()

    N = 60
    action("Ride", [(1 + i * 6, ride(i * 6 / N)) for i in range(N // 6 + 1)])
    action("Steer_L", [(1, steer_pose(smax)), (2, steer_pose(smax))])
    action("Steer_R", [(1, steer_pose(-smax)), (2, steer_pose(-smax))])
    action("Lean_L", [(1, lean_pose(-1)), (2, lean_pose(-1))])
    action("Lean_R", [(1, lean_pose(1)), (2, lean_pose(1))])
    action("Tuck", [(1, tuck), (2, tuck)])
    action("FootDown_L", [(1, foot_down), (2, foot_down)])
    action("Wheelie", [(1, wheelie), (2, wheelie)])
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, N + 1
    return arm, rider


def rider_mats(name, top, bottom, helmet, boot=(0.02, 0.02, 0.022), glove=(0.02, 0.02, 0.02)):
    mat = lib.mat
    return {
        "top": mat(f"Rider_{name}_Top", top, rough=0.45),
        "bottom": mat(f"Rider_{name}_Bottom", bottom, rough=0.6),
        "glove": mat("Rider_Glove", glove, rough=0.6),
        "boot": mat(f"Rider_{name}_Boot", boot, rough=0.5),
        "helmet": mat(f"Rider_{name}_Helmet", helmet, metal=0.3, rough=0.12),
        "visor": mat("Rider_Visor", (0.03, 0.03, 0.04), metal=0.8, rough=0.04),
        "skin": mat("Rider_Skin", (0.62, 0.42, 0.31), rough=0.6),
    }
