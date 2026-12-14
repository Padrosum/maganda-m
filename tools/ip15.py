# iPhone 15 dik ekran denetimi (smoke.py çağırır; sunucu :8080 açık olmalı)
import sys, json
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from cdp import Browser
import os
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "renders")
URL = "http://localhost:8080/?nocut=1"
ok = True
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
PTRS = """((sel, type, sx, sy, pid) => document.querySelector(sel).dispatchEvent(new PointerEvent(type,
    {bubbles: true, pointerId: pid, pointerType: 'touch', isPrimary: pid === 1, clientX: sx, clientY: sy})))"""
with Browser(393, 852, mobile=True, scale=3) as b:
    b.call("Emulation.setUserAgentOverride", userAgent=UA)
    b.open(URL)
    b.wait_for("window.pmg && pmg.bike && document.getElementById('loading').classList.contains('done')", 180)
    b.sleep(3)
    b.screenshot(f"{OUT}/ip15_garaj.png")
    st = b.eval("""({a2hs: !document.getElementById('a2hs').hidden, flipVis: getComputedStyle(document.getElementById('flip')).display,
       rot: document.body.classList.contains('rot')})""")
    print("garaj:", json.dumps(st))
    b.eval("document.getElementById('flip').click()")
    b.sleep(0.5)
    st2 = b.eval("({flip: document.body.classList.contains('flip'), tr: getComputedStyle(document.getElementById('app')).transform})")
    print("çevrildi:", json.dumps(st2))
    b.eval("document.getElementById('start').click()"); b.sleep(1)
    b.eval("pmg.input.release()")
    # flip: oyun (gx,gy) -> ekran (gy, 852-gx)
    g2s = lambda gx, gy: (gy, 852 - gx)
    gx, gy = g2s(600, 300)
    b.eval(f"{PTRS}('#gas', 'pointerdown', {gx}, {gy}, 1)")
    b.eval("pmg.simulate(4)")
    a0 = g2s(200, 250); a1 = g2s(130, 250)
    b.eval(f"{PTRS}('#steer-zone', 'pointerdown', {a0[0]}, {a0[1]}, 2)")
    b.eval(f"{PTRS}('#steer-zone', 'pointermove', {a1[0]}, {a1[1]}, 2)")
    b.eval("pmg.simulate(1.0)")
    r = b.eval("({kmh: Math.round(pmg.bike.speed*3.6), steer: +(pmg.bike.steer*57.3).toFixed(1), flipVis: getComputedStyle(document.getElementById('flip')).display})")
    print("ters tutuşta sürüş:", json.dumps(r))
    b.eval(f"{PTRS}('#steer-zone', 'pointerup', {a1[0]}, {a1[1]}, 2)")
    b.sleep(1.5)
    b.screenshot(f"{OUT}/ip15_ters.png")
    # sensör: telefonun üstü solda (gamma -80) -> flip kapanmalı
    import time
    for _ in range(8):
        b.eval("dispatchEvent(Object.assign(new Event('deviceorientation'), {alpha: 0, beta: 5, gamma: -80}))"); time.sleep(0.1)
    s3 = b.eval("({flip: document.body.classList.contains('flip')})")
    print("sensör üst solda:", json.dumps(s3))
    errs = [c for c in b.console if "EXCEPTION" in c or c.startswith("error")]
    print("konsol:", errs or "yok")
    ok = st["rot"] and st["a2hs"] and st2["flip"] and r["kmh"] > 15 and r["steer"] > 0 and r["flipVis"] == "none" and not s3["flip"] and not errs
print("SONUÇ", ok)
