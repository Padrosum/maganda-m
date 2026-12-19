#!/usr/bin/env python3
"""Çok oyunculu duman testi: iki başsız Chrome, biri oda kurar, öteki kodla katılır.
Eşleştirme gerçek PeerJS bulutundan geçer (internet gerekir).
Sunucu açık olmalı: python3 tools/serve.py.  Çıktı: renders/test_mp_*.png"""
import functools
import os
import sys

print = functools.partial(print, flush=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "renders")
os.makedirs(OUT, exist_ok=True)
URL = "http://localhost:8080/?nocut=1&nograss=1&notrees=1&nonpc=1"
READY = "window.pmg && pmg.bike && document.getElementById('loading').classList.contains('done')"
ok = True


def check(name, cond, extra=""):
    global ok
    ok &= bool(cond)
    print(("  OK  " if cond else "  HATA") + f" {name} {extra}")


def errors(b):
    return [c for c in b.console if "EXCEPTION" in c or c.startswith("error")]


with Browser(1280, 720) as A, Browser(900, 600) as B:
    A.open(URL)
    B.open(URL)
    A.wait_for(READY, 180)
    B.wait_for(READY, 180)
    A.eval("localStorage.setItem('pmg.mp.name','Alihan')")

    A.eval("document.getElementById('mp-btn').click()")
    A.eval("document.getElementById('mp-name').value='Alihan'; document.getElementById('mp-host').click()")
    A.wait_for("pmg.net.role === 'host'", 40)
    code = A.eval("pmg.net.code")
    check("oda kuruldu", len(code) == 5, code)
    A.screenshot(f"{OUT}/test_mp_panel.png")

    B.eval(f"document.getElementById('mp-btn').click(); document.getElementById('mp-name').value='Misafir';"
           f"document.getElementById('mp-code').value='{code}'; document.getElementById('mp-joinform').requestSubmit()")
    B.wait_for("pmg.net.role === 'guest'", 40)
    A.wait_for("pmg.net.remotes.size === 1", 20)
    check("misafir katıldı", True, str(A.eval("pmg.net.roster().map(p => p.name)")))
    check("misafir ev sahibini görüyor", B.eval("pmg.net.remotes.size") == 1)

    A.eval("pmg.startRide()")
    B.eval("pmg.startRide()")
    A.sleep(2)
    # Misafiri ev sahibinin 9 m önüne, ona dönük koy
    pos = A.eval("(() => { const o = pmg.bike.object; return [o.position.x, o.position.z, pmg.bike.yaw]; })()")
    x, z, yaw = pos
    import math
    bx, bz = x - math.sin(yaw) * 9, z - math.cos(yaw) * 9
    B.eval(f"pmg.tp({bx}, {bz}, {yaw + math.pi})")
    A.sleep(2.5)
    seen = A.eval("(() => { pmg.net.update(0.016); const r = [...pmg.net.remotes.values()][0]; return r && r.bike ? [r.pos.x, r.pos.z, r.bike.object.visible, r.tag.visible, r.info.bike] : null; })()")
    check("uzak motor doğru yerde", seen and math.hypot(seen[0] - bx, seen[1] - bz) < 1.5 and seen[2], str(seen))
    seenB = B.eval("(() => { pmg.net.update(0.016); const r = [...pmg.net.remotes.values()][0]; return r && r.bike ? [r.pos.x, r.pos.z, r.bike.object.visible] : null; })()")
    check("misafir ev sahibini doğru yerde görüyor", seenB and math.hypot(seenB[0] - x, seenB[1] - z) < 1.5, str(seenB))
    A.eval("pmg.placeCamera(0, true)")
    A.sleep(1)
    A.screenshot(f"{OUT}/test_mp_surus.png")

    # Misafir sürerken (gaz) ev sahibinde konumu ilerliyor mu
    B.eval("pmg.input.release(); pmg.input.gasHeld = true")
    p0 = A.eval("(pmg.net.update(0.016), [...pmg.net.remotes.values()][0].pos.toArray())")
    B.eval("pmg.simulate(1.5)")
    A.sleep(2)
    p1 = A.eval("(pmg.net.update(0.016), [...pmg.net.remotes.values()][0].pos.toArray())")
    check("hareket aktarılıyor", math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > 0.5, f"{p0} → {p1}")

    B.eval("pmg.input.gasHeld = false; pmg.playerHorn()")
    B.eval("pmg.toGarage(); pmg.selectBike('chopper')")
    B.sleep(1)
    B.eval("pmg.startRide()")
    A.sleep(3)
    check("motor değişimi aktarılıyor", A.eval("[...pmg.net.remotes.values()][0].info.bike") == "chopper")
    check("küçük harita noktası", A.eval("(pmg.net.update(0.016), pmg.net.blips().length)") == 1)

    B.eval("document.getElementById('mp-leave').click()")
    A.sleep(3)
    check("ayrılma", A.eval("pmg.net.remotes.size") == 0 and B.eval("pmg.net.role") == "off")

    # Paylaşım bağlantısıyla katılma
    A.sleep(1)
    B.open(URL + f"&oda={code}")
    B.wait_for(READY, 180)
    B.wait_for("pmg.net.role === 'guest'", 40)
    check("?oda= bağlantısıyla katılma", A.eval("pmg.net.remotes.size") == 1)
    A.eval("pmg.net.leave()")
    B.wait_for("pmg.net.role === 'off'", 20)
    check("ev sahibi çıkınca oda kapanıyor", B.eval("pmg.net.remotes.size") == 0)

    for n, b in (("ev sahibi", A), ("misafir", B)):
        e = errors(b)
        check(f"{n} konsol hatası yok", not e, str(e[:5]))

print("SONUÇ:", "GEÇTİ" if ok else "KALDI")
sys.exit(0 if ok else 1)
