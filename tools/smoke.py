#!/usr/bin/env python3
"""PMG duman testi: masaüstü (otopilot turu) ve mobil (dokunmatik) senaryoları.
Sunucu açık olmalı: python3 tools/serve.py.  Çıktılar: renders/test_*.png"""
import json
import functools
print = functools.partial(print, flush=True)
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "renders")
os.makedirs(OUT, exist_ok=True)
URL = "http://localhost:8080/"
which = sys.argv[1] if len(sys.argv) > 1 else "all"
ok = True


def state(b):
    return b.eval("""({kmh: Math.round(pmg.bike.speed*3.6), idx: pmg.track.idx, n: pmg.track.n, gear: pmg.bike.gear,
        lean: +(pmg.bike.lean*57.3).toFixed(1), steer: +(pmg.bike.steer*57.3).toFixed(1),
        calls: pmg.renderer.info.render.calls, tris: pmg.renderer.info.render.triangles})""")


def errors(b):
    return [c for c in b.console if "EXCEPTION" in c or c.startswith("error")]


if which in ("all", "desktop"):
    with Browser(1280, 720) as b:
        b.open(URL + "?nocut=1")
        b.wait_for("window.pmg && pmg.bike && document.getElementById('loading').classList.contains('done')", 120)
        b.sleep(3)
        b.screenshot(f"{OUT}/test_garaj.png")
        laps = {}
        for bid in ("zx6r", "zx4rr", "mt25", "panigale", "hayabusa", "chopper"):
            b.eval(f"pmg.selectBike('{bid}')")
            b.sleep(1.5)
            b.eval("pmg.startRide(); pmg.bike.assist = true")
            # Otopilot yerine elle: düz yolda gaz + ön kaldırma, sonra otopilot turu
            b.eval("pmg.input.release(); pmg.input.gasHeld = true; pmg.input.touchLift = 1")
            w = b.eval("pmg.simulate(3)")
            b.eval("pmg.input.release()")
            laps[bid] = w
            print(f"{bid}: 3 sn gaz+kaldırma -> en yüksek {w['maxPitch']}°, {w['kmh']} km/s, devrilme {w['crashes']}")
            if w["crashes"]:
                print("HATA: destekle devrildi"); ok = False
        b.eval("pmg.selectBike('zx6r')")
        b.sleep(1.5)
        b.eval("pmg.startRide(); pmg.input.release(); pmg.input.gasHeld = true; pmg.input.touchLift = 1")
        b.eval("pmg.simulate(1.6)")
        b.sleep(2)
        b.screenshot(f"{OUT}/test_wheelie.png")
        b.eval("pmg.input.release(); pmg.input.gasHeld = true; pmg.simulate(6)")
        b.sleep(2)
        b.screenshot(f"{OUT}/test_surus.png")
        # Büyük harita: aç, en yakın yıkamayı hedefle, kapat
        m = b.eval("""(()=>{pmg.openMap(); const o=pmg.mode; document.getElementById('map-nearest').click();
            const n=document.querySelectorAll('.wash-item').length; pmg.closeMap();
            return {acik:o, sonra:pmg.mode, nokta:n, hedef:pmg.poiTarget?pmg.poiTarget.id:null}})()""")
        print("harita:", json.dumps(m))
        # Kirlenme ve yıkama: arsada in, köpükle, durula, bin
        w = b.eval("""(()=>{pmg.closeMap(); const d=pmg.dirt; for(let i=0;i<200;i++) d.ride(1,20); d.recompute(); const k0=d.level;
            const L=pmg.city.lots[3]; pmg.bike.place(L.center[0]+2, L.center[1], L.yaw); pmg.simulate(0.3); pmg.startWash();
            const m1=pmg.mode, w=pmg.walk, p=pmg.bike.object.position;
            const aim=(dy,pt,t,tool)=>{w.setTool(tool); w.yaw=Math.atan2(-(p.x-w.pos.x),-(p.z-w.pos.z))+dy; w.pitch=pt; w.spraying=true; pmg.simulate(t); w.spraying=false;};
            for (const tool of ["foam","water"]) for (const pt of [-0.3,-0.45,-0.6]) for (const dy of [-0.2,0,0.2]) aim(dy,pt,0.3,tool);
            d.recompute(); const k1=d.level;
            dispatchEvent(new KeyboardEvent("keydown", {code:"KeyE"}));
            return {kir0:+k0.toFixed(3), kir1:+k1.toFixed(3), yurume:m1, sonra:pmg.mode}})()""")
        print("yıkama:", json.dumps(w))
        if w["yurume"] != "walk" or w["sonra"] != "ride" or not (w["kir1"] < w["kir0"] - 0.08):
            print("HATA: yıkama"); ok = False
        # Kaza: en yakın bordüre 80 km/s sür, ragdoll düşsün, kalkıp bin
        k = b.eval("""(()=>{const bk=pmg.bike, p=bk.object.position; let y=0, d=999;
            for (let i=0;i<8;i++){ const yy=i*Math.PI/4, gx=-Math.sin(yy), gz=-Math.cos(yy); let e=10; while(e<120 && !pmg.city.collide(p.x+gx*e, p.z+gz*e)) e+=0.5; if(e<d){d=e;y=yy;} }
            bk.place(p.x-Math.sin(y)*(d-8), p.z-Math.cos(y)*(d-8), y); bk.speed=22; bk.gearIdx=3;
            for (let i=0;i<60 && !pmg.ragdoll.active;i++) pmg.simulate(1/30);
            const r0=pmg.ragdoll.active; pmg.simulate(4);
            return {ragdoll:r0, yatti:pmg.ragdoll.settled, dugme:!document.getElementById("crash-prompt").hidden}})()""")
        # kalkış animasyonu (yerden kalkar, silkelenir, motora yürür) bitene dek ilerlet
        b.eval("pmg.getUp(); for (let i = 0; i < 48 && pmg.getUpAnim; i++) pmg.simulate(0.25)"); b.sleep(0.5)
        k.update(b.eval("({sonra: pmg.mode, devrik: pmg.bike.crashed > 0, ragdoll2: pmg.ragdoll.active, anim: !!pmg.getUpAnim})"))
        print("kaza:", json.dumps(k))
        if not (k["ragdoll"] and k["yatti"] and k["dugme"]) or k["devrik"] or k["ragdoll2"] or k["sonra"] != "ride":
            print("HATA: kaza"); ok = False
        if m["acik"] != "map" or m["sonra"] != "ride" or m["nokta"] != 43 or m["hedef"] is None:
            print("HATA: harita"); ok = False
        # Miting Alanı: harita POI + sahne + korna ile tezahürat
        rl = b.eval("""(()=>{
            pmg.tp(-270, -228, 0);
            pmg.playerHorn();
            pmg.simulate(1.0);
            return {
                hasRally: Boolean(pmg.rally && pmg.rally.obj),
                crowd: pmg.rally ? pmg.rally.crowdUnits.length : 0,
                cheer: pmg.rally ? pmg.rally.cheer : 0,
                poi: pmg.bigMap.pois.some(p => p.kind === "rally" && p.name === "Miting Alanı"),
                // Başkan Adrian kürsüde: sahne yüksekliğinde (yer değil) ve kürsünün hemen arkasında
                adrianY: +pmg.rally.adrian.matrixWorld.elements[13].toFixed(2),
                adrianToPodium: +(pmg.rally.head.matrixWorld.elements[13] - pmg.rally.adrian.matrixWorld.elements[13]).toFixed(2),
                crowdGain: pmg.sfx.crowdG ? +pmg.sfx.crowdG.gain.value.toFixed(3) : -1
            };
        })()""")
        print("miting:", json.dumps(rl))
        if not (rl["hasRally"] and rl["crowd"] >= 20 and rl["cheer"] > 0 and rl["poi"]
                and rl["adrianY"] > 1.0 and 1.4 < rl["adrianToPodium"] < 1.8):
            print("HATA: miting alanı"); ok = False
        b.screenshot("/tmp/pmg-miting-test.png")
        # Tekel & Döner dükkânları (menü paneli) + Para + Görevler + Tepe Tırmanışı + Navigasyon
        ms = b.eval("""(()=>{
            localStorage.removeItem('pmg.missions.deliveries');
            localStorage.removeItem('pmg.missions.hillBest');
            localStorage.removeItem('pmg.money');
            pmg.missions.deliveries = 0; pmg.missions.hillBest = Infinity;
            pmg.missions.cancelDelivery(); pmg.missions.cancelHill(); pmg.tipsy = 0;
            pmg.tp(-163.9, 1.5, 0); pmg.hp = 50;
            pmg.money = 10; pmg.simulate(0.2);
            const shopBtn = !document.getElementById('shop-prompt').hidden;
            dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyG'}));
            const panel = pmg.shopPanel.open && pmg.shopPanel.shop.id;
            const poorShown = document.querySelectorAll('#shop-panel .shop-item.poor').length > 0;
            dispatchEvent(new KeyboardEvent('keydown', {code: 'Digit1'}));
            const deniedHp = pmg.hp;
            pmg.money = 150; pmg.tekel.buyCool = 0; pmg.shopPanel.setTab('menu');
            dispatchEvent(new KeyboardEvent('keydown', {code: 'Digit1'}));
            const moneyAfterBuy = pmg.money;
            const hpAfter = pmg.hp, boost = pmg.bike.energyBoost;
            pmg.simulate(0.05);
            const energyHud = !document.getElementById('energy-meter').hidden;
            // Bira (çakırkeyif) ve Volim (ayıltır)
            pmg.money = 500; pmg.tekel.buyCool = 0;
            pmg.buyItem(pmg.SHOPS.tekel.menu.find(x => x.id === 'beer'), 'tekel');
            const tipsy = pmg.tipsy; pmg.simulate(0.05);
            const tipsyHud = !document.getElementById('tipsy-meter').hidden;
            pmg.tekel.buyCool = 0;
            pmg.buyItem(pmg.SHOPS.tekel.menu.find(x => x.id === 'volim'), 'tekel');
            const sober = pmg.tipsy === 0;
            pmg.money = 135;
            dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape'}));
            // Görevler sekmesi: kurye görevi al (2 durakta biten ilk görev değil, ilk kurye)
            dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyB'}));
            const jobsTab = pmg.shopPanel.open && pmg.shopPanel.tab === 'jobs';
            const job = pmg.missions.offers.tekel.find(j => j.stops.length === 1) || pmg.missions.offers.tekel[0];
            pmg.takeJob(job); pmg.shopPanel.close();
            pmg.simulate(0.1);
            const order = pmg.missions.delivery ? pmg.missions.delivery.title : null;
            const hudOn = !document.getElementById('mission-hud').hidden;
            const navHudOn = !document.getElementById('nav-hud').hidden;
            const routePts = pmg.route ? pmg.route.pts.length : 0;
            let guard = 0;
            while (pmg.missions.delivery && guard++ < 5) {
                const c = pmg.missions.delivery.center;
                pmg.tp(c[0], c[1], 0); pmg.simulate(0.2);
            }
            const moneyAfterDeliv = pmg.money;
            const delivDone = pmg.missions.delivery === null && pmg.missions.deliveries === 1;
            const offersRefilled = pmg.missions.offers.tekel.length === 4;
            // Maviş Döner: kapı önü çağrısı, dürüm, sıcak paket görevi
            const d = pmg.city.data.doner;
            pmg.tp(d.p[0], d.p[1] + 6, 0); pmg.simulate(0.2);
            const donerBtn = !document.getElementById('shop-prompt').hidden && document.getElementById('shop-prompt').textContent.includes('Maviş');
            pmg.openShop();
            const donerPanel = pmg.shopPanel.open && pmg.shopPanel.shop.id === 'doner';
            const m0 = pmg.money; pmg.doner.buyCool = 0; pmg.hp = 30;
            pmg.buyItem(pmg.SHOPS.doner.menu.find(x => x.id === 'durum'), 'doner');
            const durum = m0 - pmg.money === 70 && pmg.hp > 80;
            pmg.shopPanel.close();
            const hot = pmg.missions.offers.doner.find(j => j.kind === 'hot') || pmg.missions.offers.doner[0];
            pmg.takeJob(hot); guard = 0;
            const m1 = pmg.money;
            while (pmg.missions.delivery && guard++ < 5) {
                const c = pmg.missions.delivery.center;
                pmg.tp(c[0], c[1], 0); pmg.simulate(0.2);
            }
            const donerJob = pmg.missions.delivery === null && pmg.money > m1;
            // Kırılacak kasa: kaza = görev başarısız
            pmg.tp(-120, -16, 0);
            const fr = pmg.missions.offers.doner.find(j => j.fragile) || pmg.missions.offers.tekel.find(j => j.fragile);
            pmg.takeJob(fr); pmg.bike.crashed = 1; pmg.simulate(0.05);
            const fragileFail = pmg.missions.delivery === null;
            pmg.getUp();
            const hs = pmg.missions.hillStart, he = pmg.missions.hillEnd;
            pmg.tp(hs.x, hs.z, hs.yaw); pmg.bike.speed = 12; pmg.simulate(0.15);
            const hillOn = Boolean(pmg.missions.hill) && document.getElementById('mission-hud').classList.contains('hill');
            pmg.tp(he.x, he.z, 0); pmg.bike.speed = 6; pmg.simulate(0.2);
            const hillDone = pmg.missions.hill === null && Number.isFinite(pmg.missions.hillBest);
            const moneyAfterHill = pmg.money;
            return {shopBtn, panel, poorShown, deniedHp, moneyAfterBuy, hpAfter, boost, energyHud, tipsy, tipsyHud, sober,
                    jobsTab, order, hudOn, navHudOn, routePts, delivDone, moneyAfterDeliv, offersRefilled,
                    donerBtn, donerPanel, durum, donerJob, fragileFail, hillOn, hillDone,
                    moneyAfterHill, hillBest: pmg.missions.hillBest};
        })()""")
        print("dükkânlar, para & görevler:", json.dumps(ms, ensure_ascii=False))
        if not (ms["shopBtn"] and ms["panel"] == "tekel" and ms["poorShown"] and abs(ms["deniedHp"] - 50) < 2  # kendiliğinden iyileşme 0,2 sn
                and ms["moneyAfterBuy"] == 135 and ms["hpAfter"] > 50 and ms["boost"] > 0 and ms["energyHud"]
                and ms["tipsy"] > 0 and ms["tipsyHud"] and ms["sober"] and ms["jobsTab"]
                and ms["order"] and ms["hudOn"] and ms["navHudOn"] and ms["routePts"] >= 2
                and ms["delivDone"] and ms["moneyAfterDeliv"] > 135 and ms["offersRefilled"]
                and ms["donerBtn"] and ms["donerPanel"] and ms["durum"] and ms["donerJob"] and ms["fragileFail"]
                and ms["hillOn"] and ms["hillDone"] and ms["moneyAfterHill"] > 0):
            print("HATA: dükkânlar, para veya görevler"); ok = False
        # Animasyon sistemi: eklemli yayalar (diz/dirsek/ayakkabı), jestler, sonlu matrisler
        an = b.eval("""(()=>{
            const c = pmg.crowd, p = c.peds[0];
            p.cool = 1e9; p.state = 'idle'; p.stateT = 3; p.gest = 'wave'; p.gT = 0.5; p.gDur = 3; p.gNext = null;
            for (let i = 0; i < 30; i++) c.update(1/60, pmg.bike, false);
            const a = c.m.shin.instanceMatrix.array; let bad = 0; for (let i = 0; i < c.m.shin.count * 16; i++) if (!Number.isFinite(a[i])) bad++;
            return {st: c.stats(), shins: c.m.shin.count, fore: c.m.fore.count, bad, bones: Object.keys(pmg.bike.riderBones).length, gest: p.gest};
        })()""")
        print("animasyon:", json.dumps(an))
        if not (an["bad"] == 0 and an["shins"] == 2 * an["st"]["drawn"] and an["fore"] == an["shins"] and an["gest"] == "wave" and an["bones"] == 4):
            print("HATA: animasyon"); ok = False
        # Boya, radar (ceza + maganda puanı), kalkış animasyonu
        ex = b.eval("""(()=>{
            const id = pmg.bike.phys ? null : null;
            pmg.setPaint('teal');
            let teal = 0; pmg.bike.model.traverse(o => { if (o.isMesh && /(_Paint|^Paint_|^cross_Red)$/.test(o.material.name) && o.material.color.getHexString() === '13b5c4') teal++; });
            pmg.setPaint('orig');
            const m0 = pmg.money, p0 = pmg.maganda;
            pmg.money = 500;
            const t = pmg.radarCatch(130);
            const r = { fine: 500 - pmg.money, pts: pmg.maganda - p0, hud: document.getElementById('maganda-pts').textContent };
            pmg.money = m0;
            return { teal, t, r };
        })()""")
        print("boya/radar:", json.dumps(ex))
        if not (ex["teal"] > 0 and ex["t"] and ex["r"]["fine"] == ex["t"]["fine"] and ex["r"]["pts"] == ex["t"]["pts"] > 0):
            print("HATA: boya/radar"); ok = False
        up = b.eval("""(()=>{
            pmg.ragdoll.start(pmg.bike.model, {x: -6, y: 1, z: 0}, 1); pmg.bike.crash('wall');
            for (let i = 0; i < 40 && !(pmg.ragdoll.settled && pmg.bike.crashed > 1.3); i++) pmg.simulate(0.25);
            pmg.getUp();
            const started = !!pmg.getUpAnim;
            let t = 0; while (pmg.getUpAnim && t < 12) { pmg.simulate(0.25); t += 0.25; }
            return { started, t, crashed: pmg.bike.crashed, rider: pmg.bike.model.getObjectByName('Rider').visible };
        })()""")
        print("kalkış:", json.dumps(up))
        if not (up["started"] and up["t"] < 12 and up["crashed"] == 0 and up["rider"]):
            print("HATA: kalkış animasyonu"); ok = False
        # Renk filtresi: Miami varsayılan (CustomToneMapping + Miami gökyüzü), Doğal'a geçiş ve geri
        gr = b.eval("""(()=>{
            const m0 = pmg.grade, tm0 = pmg.renderer.toneMapping;
            pmg.applyGrade('natural'); const tm1 = pmg.renderer.toneMapping, checked = document.querySelector('#grade [data-grade=natural]').getAttribute('aria-checked');
            pmg.applyGrade('miami');
            return {m0, tm0, tm1, checked, back: pmg.grade};
        })()""")
        print("renk filtresi:", json.dumps(gr))
        if not (gr["m0"] == "miami" and gr["tm0"] == 5 and gr["tm1"] == 4 and gr["checked"] == "true" and gr["back"] == "miami"):
            print("HATA: renk filtresi"); ok = False
        # Kırmızı Hamburger & Urfa Çiğköfte: kapı önü çağrısı, panel, ürün, komşu görevi
        fs = b.eval("""(()=>{
            const out = {};
            for (const [id, name, item] of [['burger', 'Kırmızı', 'kirmizi'], ['cigkofte', 'Urfa', 'salgam']]) {
                const S = pmg.city.data[id], npc = pmg[id];
                pmg.missions.cancelDelivery(); pmg.shopPanel.close();
                const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
                pmg.tp(S.p[0] + fx * 6, S.p[1] + fz * 6, 0); pmg.bike.speed = 0; pmg.simulate(0.2);
                const prompt = !document.getElementById('shop-prompt').hidden && document.getElementById('shop-prompt').textContent.includes(name);
                const open = pmg.openShop() && pmg.shopPanel.shop.id === id;
                pmg.money = 500; npc.buyCool = 0; pmg.hp = 20; pmg.tipsy = 10;
                const it = pmg.SHOPS[id].menu.find(x => x.id === item);
                pmg.buyItem(it, id);
                const bought = pmg.money === 500 - it.price && pmg.hp > 20 && (!it.sober || pmg.tipsy === 0);
                pmg.shopPanel.close();
                const jobs = pmg.missions.offers[id].length;
                const nb = pmg.missions.offers[id].find(j => j.kind === 'neighbor') || pmg.missions.offers[id][0];
                const m1 = pmg.money;
                pmg.takeJob(nb);
                let g = 0;
                while (pmg.missions.delivery && g++ < 5) { const c = pmg.missions.delivery.center; pmg.tp(c[0], c[1], 0); pmg.simulate(0.2); }
                const usta = Boolean(npc.usta && npc.head && npc.armR);
                out[id] = {prompt, open, bought, jobs, job: nb.title, paid: pmg.money > m1, usta};
            }
            return out;
        })()""")
        print("hamburger & çiğköfte:", json.dumps(fs, ensure_ascii=False))
        if not all(v["prompt"] and v["open"] and v["bought"] and v["jobs"] == 4 and v["paid"] and v["usta"] for v in fs.values()):
            print("HATA: hamburgerci / çiğköfteci"); ok = False
        # Akrobasi (tek teker + drift) + EDS hız kamerası + garaj satın alma & sena kodu
        st = b.eval("""(()=>{
            pmg.missions.eds.forEach(c => { c.cool = 0; c.best = 0; localStorage.removeItem('pmg.eds.' + c.id); });
            pmg.money = 100;
            // EDS hız kamerası (137 km/s > 110 km/s -> +50 ₺ rekor)
            pmg.tp(-85, -20, -Math.PI / 2); pmg.bike.speed = 38; pmg.bike.gearIdx = 4; pmg.simulate(0.1);
            const afterEds = pmg.money;
            // Gerçek tek teker (0'dan kalkıp 3 sn tek teker, sonra gaz kesip yere inme)
            pmg.tp(-190, -20, -Math.PI / 2); pmg.bike.assist = true;
            pmg.input.release(); pmg.input.gasHeld = true; pmg.input.touchLift = 1;
            pmg.simulate(3.0); pmg.input.gasHeld = false; pmg.input.touchLift = 0; pmg.simulate(1.4);
            const afterWheelie = pmg.money;
            // Gerçek drift (geniş Göl Terası meydanında 0.7 sn temiz kayma + çıkış)
            pmg.tp(-25, -380, Math.PI / 2); pmg.bike.speed = 13; pmg.bike.gearIdx = 1;
            pmg.input.release(); pmg.input.gasHeld = true; pmg.input.driftHeld = true; pmg.input.keys.add('ArrowLeft');
            pmg.simulate(0.7); pmg.input.driftHeld = false; pmg.input.keys.delete('ArrowLeft'); pmg.simulate(0.2);
            pmg.input.release();
            const afterDrift = pmg.money;
            return {afterEds, afterWheelie, afterDrift};
        })()""")
        print("akrobasi & eds:", json.dumps(st))
        if not (st["afterEds"] == 150 and st["afterWheelie"] > st["afterEds"] and st["afterDrift"] > st["afterWheelie"]):
            print("HATA: akrobasi veya EDS bonusu"); ok = False
        # Garaj kilitleri: parayla mt07 satın al, sonra sena koduyla h2r aç
        b.eval("""(()=>{
            localStorage.removeItem('pmg.unlock.sena');
            for (const id of ['mt07','r1','s1000rr','h2r','gs1200','impala','cabrio']) localStorage.removeItem('pmg.unlock.' + id);
            pmg.toGarage(); pmg.money = 500;
        })()""")
        b.eval("pmg.selectBike('mt07')"); b.sleep(1.2)
        b.screenshot("/tmp/pmg-garaj-kilit.png")
        gl = b.eval("""(()=>{
            const mtLocked0 = document.getElementById('start').disabled;
            const buyBtnVis = !document.getElementById('buy-bike').hidden;
            document.getElementById('buy-bike').click();
            const mtLocked1 = document.getElementById('start').disabled;
            const moneyAfterBuy = pmg.money;
            return {mtLocked0, buyBtnVis, mtLocked1, moneyAfterBuy};
        })()""")
        b.eval("pmg.selectBike('h2r')"); b.sleep(1.2)
        gl.update(b.eval("""(()=>{
            const h2rLocked0 = document.getElementById('start').disabled;
            document.getElementById('unlock-code').value = 'sena';
            document.getElementById('unlock').dispatchEvent(new Event('submit', {cancelable: true}));
            const h2rLocked1 = document.getElementById('start').disabled;
            return {h2rLocked0, h2rLocked1};
        })()"""))
        print("garaj kilit & satın alma:", json.dumps(gl))
        if not (gl["mtLocked0"] and gl["buyBtnVis"] and not gl["mtLocked1"] and gl["moneyAfterBuy"] == 50
                and gl["h2rLocked0"] and not gl["h2rLocked1"]):
            print("HATA: garaj kilit/satın alma"); ok = False
        print("konsol hataları:", errors(b) or "yok")
        ok &= not errors(b)
    with Browser(1280, 720) as b:
        b.open(URL + "?auto=1&nomenu=1&bike=panigale&notraffic=1")
        b.wait_for("window.pmg && pmg.simulate && pmg.bike && pmg.mode === 'ride'", 120)
        r = b.eval("pmg.simulate(240)")
        r.pop("hitAt", None)
        print("otopilot trafiksiz 240 sn:", json.dumps(r))
        if r["lap"] < 3 or r["hits"] > 0:
            print("HATA: otopilot turu (bordür)"); ok = False
    # Araba ve ATV: otopilot turu (tutunma sınırı, dönüş ataleti, understeer ile)
    for car in ("impala", "cabrio", "atv"):
        with Browser(1280, 720) as b:
            b.open(URL + "?nocut=1&nomenu=1"); b.wait_for("window.pmg && pmg.bike", 120)
            b.eval("localStorage.setItem('pmg.unlock.sena', '1')")  # kilitli araçlar
            b.open(URL + f"?auto=1&nomenu=1&bike={car}&notraffic=1")
            b.sleep(1.5)
            b.wait_for("window.pmg && pmg.simulate && pmg.bike && pmg.mode === 'ride'", 120)
            r = b.eval("pmg.simulate(200)")
            r.pop("hitAt", None)
            r["hasar"] = round(b.eval("pmg.bike.damage"))
            print(f"otopilot {car} 200 sn:", json.dumps(r))
            if r["lap"] < 2 or r["hits"] > 1 or r["crashes"] > 0 or r["hasar"] > 10:
                print(f"HATA: {car} otopilot turu"); ok = False
    with Browser(1280, 720) as b:
        b.open(URL + "?auto=1&nomenu=1&bike=panigale&nocrash=1")  # otopilot sola dönüşte yol vermez; kaza ayrı denetlenir
        b.wait_for("window.pmg && pmg.simulate && pmg.bike && pmg.mode === 'ride'", 120)
        r = b.eval("pmg.simulate(270)")
        r.pop("hitAt", None)
        t = b.eval("""(()=>{const c=pmg.traffic.cars; return {cars:c.length, moving:c.filter(x=>x.v>1).length,
            ortKmh: Math.round(c.reduce((a,x)=>a+x.v,0)/c.length*3.6)}})()""")
        print("otopilot trafikte 270 sn:", json.dumps(r), "trafik:", json.dumps(t))
        if r["lap"] < 2 or r["crashes"] > 0 or r["hits"] > 8:  # maganda araçlar yakın takip eder
            print("HATA: otopilot trafikte"); ok = False
        if t["moving"] < t["cars"] * 0.3:
            print("HATA: trafik akmıyor"); ok = False
        b.sleep(2)
        b.screenshot(f"{OUT}/test_masaustu_viraj.png")
        ok &= not errors(b)
    # Bayılma: 112 ambulansı gelir, Altay Devlet Hastanesi'nde kapıdan yürüyerek çıkar, motora binersin
    with Browser(1280, 720) as b:
        b.open(URL + "?nocut=1&nomenu=1")
        b.wait_for("window.pmg && pmg.bike && document.getElementById('loading').classList.contains('done')", 120)
        b.eval("pmg.startRide()")
        b.wait_for("pmg.ambulance", 30)
        b.eval("pmg.simulate(1); pmg.hurt(200)")
        geldi = False
        for _ in range(25):
            r = b.eval("(()=>{pmg.simulate(1); return {dead:!!pmg.dead, st:pmg.ambulance.state}})()")
            geldi |= r["st"] == "arrived"
            if not r["dead"]:
                break
        h = b.eval("""(()=>{const H=pmg.hospital, p=pmg.bike.object.position;
            return {mode:pmg.mode, hp:pmg.hp, bike:Math.hypot(p.x-H.bike.x,p.z-H.bike.z)<0.5,
                    door:Math.hypot(pmg.walk.pos.x-H.door.x,pmg.walk.pos.z-H.door.z)<0.5}})()""")
        b.eval("pmg.walk.pos.set(pmg.bike.object.position.x - 1.5, 0, pmg.bike.object.position.z); pmg.walk.tryExit()")
        h["bindi"] = b.eval("pmg.mode") == "ride"
        h["ambulans"] = geldi
        print("bayılma & hastane:", json.dumps(h))
        if not (geldi and h["mode"] == "walk" and h["hp"] == 100 and h["bike"] and h["door"] and h["bindi"]):
            print("HATA: ambulans/hastane"); ok = False
        ok &= not errors(b)

if which in ("all", "mobile"):
    with Browser(844, 390, mobile=True, scale=2) as b:
        b.open(URL + "?nocut=1")
        b.wait_for("window.pmg && pmg.bike && document.getElementById('loading').classList.contains('done')", 180)
        b.sleep(4)
        b.screenshot(f"{OUT}/test_mobil_garaj.png")
        # Dokunmatik işaretçi olayları (pointerType touch) doğrudan öğelere
        PTR = """((id, type, x, y, pid) => { const el = document.getElementById(id);
            const r = el.getBoundingClientRect();
            el.dispatchEvent(new PointerEvent(type, {bubbles: true, pointerId: pid, pointerType: 'touch',
              isPrimary: pid === 1, clientX: x ?? r.x + r.width / 2, clientY: y ?? r.y + r.height / 2})); })"""
        b.eval("document.querySelector('#bike-list [data-id=mt25]').click()")
        b.sleep(2)
        b.eval("document.getElementById('start').click()")
        b.sleep(1)
        print("garaj gizli:", b.eval("document.getElementById('garage').hidden"),
              "dokunmatik görünür:", b.eval("!document.getElementById('touch').hidden"))
        b.eval(f"{PTR}('gas', 'pointerdown', null, 300, 1)")
        b.eval("pmg.simulate(5)")
        s = state(b)
        print("mobil gaz 5 sn:", json.dumps(s))
        b.eval(f"{PTR}('steer-zone', 'pointerdown', 200, 250, 2)")
        b.eval(f"{PTR}('steer-zone', 'pointermove', 130, 250, 2)")
        b.eval("pmg.simulate(1.2)")
        s2 = state(b)
        print("mobil sola:", json.dumps(s2))
        b.eval(f"{PTR}('steer-zone', 'pointerup', 130, 250, 2)")
        # ön kaldırma düşük hızdan denenir (eskiden bordüre çarpıp yavaşlamaya dayanıyordu;
        # artık kaldırıma çıkılıyor, motor hızlı kalıyor)
        b.eval("pmg.tp(-200, -17, -1.5708); pmg.simulate(0.5)")
        b.eval(f"{PTR}('gas', 'pointermove', null, 220, 1)")
        w = b.eval("pmg.simulate(1.4)")
        print("mobil ön kaldırma:", json.dumps(w))
        b.sleep(3)
        b.screenshot(f"{OUT}/test_mobil_surus.png")
        b.eval(f"{PTR}('gas', 'pointerup', null, 220, 1)")
        if w["maxPitch"] < 10:
            print("HATA: dokunmatikle ön kalkmadı"); ok = False
        if s["kmh"] < 20:
            print("HATA: gaz düğmesi motoru hızlandırmadı"); ok = False
        if s2["steer"] <= 0:
            print("HATA: sola sürükleme sola döndürmedi"); ok = False
        errs = [c for c in b.console if "EXCEPTION" in c or c.startswith("error")]
        print("konsol hataları:", errs or "yok")
        ok &= not errs

# Dik tutulan telefon: oyun 90° döndürülmüş yatay açılmalı, dokunmalar çevrilmeli
with Browser(393, 852, mobile=True, scale=3) as b:
    b.open(URL + "?nomenu=1&bike=mt25")
    b.wait_for("window.pmg && pmg.bike && document.getElementById('loading').classList.contains('done')", 180)
    W = 393
    PTRS = """((id, type, sx, sy, pid) => document.getElementById(id).dispatchEvent(new PointerEvent(type,
        {bubbles: true, pointerId: pid, pointerType: 'touch', isPrimary: pid === 1, clientX: sx, clientY: sy})))"""
    g2s = lambda gx, gy: (W - gy, gx)  # oyun düzlemi -> ekran
    d = b.eval("""(()=>{const c=document.querySelector('#view'); return {rot: document.body.classList.contains('rot'),
        canvas: [c.clientWidth, c.clientHeight], aspect: +pmg.camera.aspect.toFixed(2)}})()""")
    print("dik telefon:", json.dumps(d))
    b.eval("pmg.input.release()")
    gx, gy = g2s(600, 300)
    b.eval(f"{PTRS}('gas', 'pointerdown', {gx}, {gy}, 1)")
    b.eval("pmg.simulate(4)")
    sx0, sy0 = g2s(200, 250); sx1, sy1 = g2s(130, 250)
    b.eval(f"{PTRS}('steer-zone', 'pointerdown', {sx0}, {sy0}, 2)")
    b.eval(f"{PTRS}('steer-zone', 'pointermove', {sx1}, {sy1}, 2)")
    b.eval("pmg.simulate(1.0)")
    r = state(b)
    print("dik telefonda gaz + sola kaydırma:", json.dumps({k: r[k] for k in ("kmh", "steer")}))
    b.eval(f"{PTRS}('steer-zone', 'pointerup', {sx1}, {sy1}, 2)")
    b.eval(f"{PTRS}('gas', 'pointerup', {gx}, {gy}, 1)")
    b.sleep(1.5)
    b.screenshot(f"{OUT}/test_dik_telefon.png")
    if not d["rot"] or d["canvas"] != [852, 393] or d["aspect"] < 2 or r["kmh"] < 15 or r["steer"] <= 0:
        print("HATA: dik telefonda yatay oyun"); ok = False

# iPhone 15 (Safari UA): Ana Ekrana Ekle ipucu, ⟲ ile ters tutuş, sensörle otomatik yön
import subprocess
r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "ip15.py")], capture_output=True, text=True)
print(r.stdout.strip())
if "SONUÇ True" not in r.stdout:
    print("HATA: iPhone 15 denetimi", r.stderr[-400:]); ok = False

print("SONUÇ:", "geçti" if ok else "KALDI")
sys.exit(0 if ok else 1)
