#!/usr/bin/env python3
"""Çizgi film ara sahnelerini (assets/cutscenes/*.mp4) başsız tarayıcıda dener. Önce: python3 tools/serve.py"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from cdp import Browser  # noqa: E402

URL = "http://localhost:8080/"
OUT = os.path.join(os.path.dirname(__file__), "..", "cartoon", "out")
ok = True
def check(name, cond, info=""):
    global ok
    ok &= bool(cond)
    print(("OK   " if cond else "FAIL ") + name + (f"  {info}" if info else ""))

with Browser(1280, 720) as b:
    b.open(URL)                                   # garaj: giriş sahnesi kendiliğinden başlar
    b.wait_for("window.pmg && pmg.cut && pmg.cut.video", 120)
    b.sleep(2.5)
    t = b.eval("pmg.cut.video.currentTime")
    check("giris video oynuyor", t > 1, f"t={t:.2f}")
    check("giris altyazı", "Ablam" in b.eval("document.getElementById('cut-sub').textContent"))
    b.screenshot(f"{OUT}/test_giris.png")
    b.wait_for("!pmg.cut", 30)
    check("giris bitince garaj", b.eval("!document.getElementById('garage').hidden") and b.eval("document.getElementById('cut-video').hidden"))
    for cid, start in (("aglama", "pmg.startRide()"), ("odul", "pmg.startRide()")):
        b.eval(start); b.sleep(1)
        b.eval(f"pmg.playCutscene('{cid}')")
        b.wait_for("pmg.cut && pmg.cut.video", 30); b.sleep(4)
        t = b.eval("pmg.cut.video.currentTime")
        check(f"{cid} video oynuyor", t > 2, f"t={t:.2f} sub={b.eval('document.getElementById(\"cut-sub\").textContent')[:40]!r}")
        b.screenshot(f"{OUT}/test_{cid}.png")
        b.key("Enter"); b.key("Enter", False); b.sleep(0.5)
        check(f"{cid} Geç ile biter", b.eval("!pmg.cut") and b.eval("document.getElementById('cut-video').hidden"))
        b.eval("pmg.toGarage()"); b.sleep(1)
    errs = [c for c in b.console if "EXCEPTION" in c or c.startswith("error")]
    check("konsol hatasız", not errs, "; ".join(errs[:3]))
sys.exit(0 if ok else 1)
