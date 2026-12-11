"""Vitrin sahnesi: şehir + chopper, gün batımı ışığı, kameralar.

  blender -b -P blender/scene.py            # sahneyi kurar, kaydeder, görselleri çeker
  blender blender/pmg_sahne.blend           # Blender'da açıp incelemek için

Çıktılar: web/icon-192.png, web/icon-512.png, web/cover.jpg (itch/paylaşım kapağı)
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Euler, Vector  # noqa: E402

import lib  # noqa: E402

lib.reset()
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Punchy"
try:
    sc.eevee.use_shadows = True
    sc.eevee.use_raytracing = True
except AttributeError:
    pass

bpy.ops.import_scene.gltf(filepath=os.path.join(lib.ASSETS, "city.glb"))
city = [o for o in bpy.context.selected_objects]
bpy.ops.import_scene.gltf(filepath=os.path.join(lib.ASSETS, "chopper.glb"))
bike_objs = {o.name: o for o in bpy.context.selected_objects}
root = bike_objs["PMG_Chopper"]
arm = bike_objs["Rider_Armature"]

# Motoru spawn noktasına koy
import json  # noqa: E402

tr = json.load(open(os.path.join(lib.ASSETS, "track.json")))
pts = [Vector((p[0], -p[1], 0)) for p in tr["points"]]
fwd = (pts[3] - pts[0]).normalized()
pos = pts[0] - fwd * 14 + Vector((0, 0, 0.02))
root.location = pos
root.rotation_mode = "XYZ"
root.rotation_euler = Euler((0, 0, math.atan2(fwd.y, fwd.x) - math.pi / 2))

# Sürücü pozu: hafif sola dönüş + gaz
act = bpy.data.actions.get("Ride")
arm.animation_data_create()
arm.animation_data.action = act
if getattr(arm.animation_data, "action_suitable_slots", None):
    arm.animation_data.action_slot = arm.animation_data.action_suitable_slots[0]
sc.frame_set(1)

# Dünya: degrade gökyüzü (oyundakiyle aynı renkler)
world = bpy.data.worlds.new("PMG_Gok")
sc.world = world
nt = world.node_tree
bg = nt.nodes["Background"]
tc = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
ramp = nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(tc.outputs["Generated"], sep.inputs[0])
nt.links.new(sep.outputs["Z"], ramp.inputs[0])
nt.links.new(ramp.outputs[0], bg.inputs[0])
el = ramp.color_ramp.elements
# Generated Z, -1..1 (ufuk 0): rampa 0'ın altını kırpar.
el[0].position, el[0].color = 0.0, (0.95, 0.48, 0.28, 1)
el[1].position, el[1].color = 0.45, (0.05, 0.06, 0.18, 1)
m = el.new(0.1)
m.color = (0.42, 0.2, 0.42, 1)
bg.inputs[1].default_value = 1.0

sun_d = bpy.data.lights.new("Gunes", "SUN")
sun_d.energy = 4.5
sun_d.color = (1, 0.62, 0.4)
sun_d.angle = math.radians(2)
sun = bpy.data.objects.new("Gunes", sun_d)
sc.collection.objects.link(sun)
# oyundaki SUN_DIR (three: -0.55, 0.16, 0.82) -> Blender (x, -z, y)
d = Vector((-0.55, -0.82, 0.16)).normalized()
sun.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()

# Far ışığı (vitrin için gerçek ışık)
spot_d = bpy.data.lights.new("Far", "SPOT")
spot_d.energy = 300
spot_d.color = (1, 0.9, 0.75)
spot_d.spot_size = math.radians(50)
spot = bpy.data.objects.new("Far", spot_d)
sc.collection.objects.link(spot)
hl = bike_objs.get("Headlight")
bpy.context.view_layer.update()
spot.matrix_world = hl.matrix_world.copy()
spot.rotation_euler = (hl.matrix_world.to_quaternion() @ Euler((math.radians(-90), 0, 0)).to_quaternion()).to_euler()


def cam(name, loc, target, lens):
    c = bpy.data.cameras.new(name)
    c.lens = lens
    c.clip_end = 3000
    o = bpy.data.objects.new(name, c)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


side = Vector((-fwd.y, fwd.x, 0))
c_cover = cam("Kamera_Kapak", pos + fwd * 1.3 + side * 5.4 + Vector((0, 0, 0.7)), pos + Vector((0, 0, 0.88)) + fwd * 0.9, 30)
c_icon = cam("Kamera_Simge", pos + fwd * 2.2 + side * 3.0 + Vector((0, 0, 0.9)), pos + Vector((0, 0, 0.78)), 38)
sc.camera = c_cover

out_web = os.path.join(lib.ROOT, "web")
renders = os.path.join(lib.ROOT, "renders")
os.makedirs(renders, exist_ok=True)


def shot(camera, path, w, h):
    sc.camera = camera
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RESIM", path)


if "--no-render" not in sys.argv:
    shot(c_cover, os.path.join(renders, "kapak.png"), 1920, 1080)
    shot(c_icon, os.path.join(renders, "simge_ham.png"), 768, 768)

sc.camera = c_cover
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.ROOT, "blender", "pmg_sahne.blend"))
print("KAYDEDILDI pmg_sahne.blend")
