#!/usr/bin/env python3
"""Maganda Motoriçe seslendirme üreteci.

Kadın sesleri: Asya'nın sesi (yerel EMA Lightning, http://127.0.0.1:8766, voice="ema").
Erkek sesleri: Edge Neural Türkçe erkek sesi (tr-TR-AhmetNeural); ağ yoksa yerel Piper
               (tr_TR-fahrettin-medium) yedeğine düşer.

Çıktı:
  web/assets/voices/<key>.mp3   (mono, 24 kHz, ~40 kbps, ses seviyesi dengelenmiş)
  web/assets/voices/manifest.json
"""
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "web", "assets", "voices")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

EMA_URL = os.environ.get("ASYA_TTS_URL", "http://127.0.0.1:8766") + "/v1/audio/speech"
EDGE_BIN = os.path.expanduser("~/.local/share/asya-tts/venv/bin/edge-tts")
PIPER_BIN = os.path.expanduser("~/.local/share/piper/venv/bin/piper")
PIPER_MODEL = os.path.expanduser("~/.local/share/piper/voices/tr_TR-fahrettin-medium.onnx")
FFMPEG = shutil.which("ffmpeg") or "/usr/bin/ffmpeg"

# --- Tüm replik listesi: (text, gender: 'f'|'m', role: str) ---
# role: "" (genel), "elder", "adrian", "police", "tekel", "doner", "burger", "cigkofte", "roach"
LINES = []


def add(texts, gender, role=""):
    if isinstance(texts, str):
        texts = [texts]
    for t in texts:
        LINES.append((t, gender, role))


# 1) Yeni Eski Altaylı ("Dutlukçu") NPC'ler — hem kadın (Asya) hem erkek (Ahmet)
DUTLUK_LINES = [
    "Buralar eskiden dutluktu, Motoriçem geldi şehir büyüdü!",
    "Eskiden burada tek bir dut ağacı vardı, şimdi bulvar olmuş!",
    "Motoriçem bu şehri şenlendirdi, maşallah!",
    "Hey gidi günler, buralar hep dutluktu yeğenim!",
]
DUTLUK_HONK = [
    "Yavaş ol evladım, buralar eskiden dutluktu!",
    "Korna çalma yeğenim, eskiden burada dut toplardık!",
]
add(DUTLUK_LINES, "f", "elder")
add(DUTLUK_LINES, "m", "elder")
add(DUTLUK_HONK, "f", "elder")
add(DUTLUK_HONK, "m", "elder")

# 2) Crowd (yayalar — npcs.js)
DIVA_LINES = ["Ben divayım!", "Ben divayım, çekil!", "Diva geçiyor!", "Gerçek Diva Motoriçe'dir!"]
MAN_LINES = ["Abi yavaş!", "Maganda mısın kardeşim?", "Oha, ne hız!", "Egzozu delik mi abi?", "Maganda!"]
WOMAN_FAST = ["Ayy bu motorcular da yok mu?", "Maganda!", "Ayy, ödüm koptu!"]
GOSSIP = [
    "Adrian, Ablasını çok seviyor!",
    "Gerçek Diva Motoriçe'dir!",
    "Ben divayım",
    "Ayy bu motorcular da yok mu?",
    "Altay'ın en güzel motoru bu mu?",
]
HONK_W = ["Ben divayım, korna çalma!", "Kibar ol biraz!"]
HONK_M = ["Ne var abi?", "Korna mı çaldın bana?", "Sakin ol şampiyon!"]
SCREAM_W = ["Ayy! Ambulans çağırın!", "Katil maganda!", "İmdaat!"]
SCREAM_M = ["Ambulans çağırın!", "Adamı ezdi!", "Kaçma lan!", "Plakayı alın!"]

add(DIVA_LINES, "f")
add(WOMAN_FAST, "f")
add(GOSSIP, "f")
add(GOSSIP, "m")
add(HONK_W, "f")
add(SCREAM_W, "f")
add(MAN_LINES, "m")
add(HONK_M, "m")
add(SCREAM_M, "m")

# 3) Hamam böceği dedikodusu
add("Adrian Ablası ile sinemaya, AVM'ye gittiler!", "f", "roach")

# 4) Oyuncu (Motoriçe) tepkileri & Polis
add(["Ah...", "Ayy ayy, dönemiyorummm!"], "f")
add([
    "Ehliyet, ruhsat lütfen!",
    "Ellerini görebileceğim yere koy!",
    "Kımıldama!",
    "Sağa çek!",
    "Motorlu araç sürücüsü, durun!",
    "Kenara çek dedik!",
    "Kaçma, kaçamazsın!",
], "m", "police")

# 5) Ara sahneler (main.js)
add([
    "Hoş geldin! Duydum ki Altay'ın on kedisini doyurmuşsun.",
    "Bu şehirde kediler bizim canımız. Sen artık onların dostusun.",
    "Tebrikler! Bütün Altay sana minnettar.",
    "Ve bu da benden sana küçük bir hediye...",
    "Bu İmpala artık senin! Garajda seni bekliyor.",
    "Ablam sonunda bu kırmızı motora sahip oldu.",
    "Onu kutluyorum, Hayırlı uğurlu olsun!",
    "Beş... Beş can, Altay'ın kaldırımlarında...",
    "Ya Motoriçe'm de o kaldırımda yürüyor olsaydı?",
    "Motoriçe'm... Bu şehri senin için kurdum ben...",
    "Yavaş sür evladım... Yavaş sür.",
    "Altay'ın yayaları kimsesiz değil!",
], "m", "adrian")

# 112 Ekibi (Elif = kadın/Asya, Mert = erkek/Ahmet)
add([
    "Merkez, olay yerine ulaştık. Motosiklet kazası, bir yaralı.",
    "Geliyor! Boyunluğu tak, kaskı çıkarmıyoruz.",
    "Altay Devlet Hastanesi'ne geçiyoruz, acili haberdar edin.",
], "f")
add([
    "Bilinci kapalı ama solunumu var! Sedyeyi getir!",
    "Üç deyince kaldırıyoruz. Bir, iki, üç!",
    "Dayan motorcu. Kask hayatını kurtardı.",
], "m")

# 6) Miting Alanı (rally.js)
add([
    "Her şey Motoriçe'm için!",
    "Bu şehrin yolları bizim!",
    "Egzoz sesi özgürlüktür!",
    "Tekel açık, depolar dolu olsun!",
    "Kaskını tak, gazı aç!",
    "Motoriçe ile daha hızlı yarınlara!",
    "İşte benim motorcu kardeşim!",
    "Bas kornaya, şehir duysun!",
    "Motorlar çalışsın, yollar şenlensin!",
], "m", "adrian")

CROWD_LINES = ["BAŞKAAAN!", "VUTUTUTU!", "MOTORİÇE!", "HELAL OLSUN!", "PADROS! PADROS!"]
add(CROWD_LINES, "f")
add(CROWD_LINES, "m")

# 7) Kara Panter Tekel (tekel.js + shops.js)
add([
    "Hoş geldin abi!",
    "Buz gibi bira var!",
    "Kara Panter Tekel, 7/24 açık abi!",
    "Gel abi gel, çekirdek taze!",
    "Tekelimiz 7/24 açık abi!",
    "Soğuk bir şey verelim mi abi?",
    "Hoş geldin abi, kornaya basma gel!",
    "Buz gibi bira var, çek kenara!",
    "İçtiysen sürme abi!",
    "İyi yolculuklar abi, içtiysen sürme!",
    "Hoş geldin abi, içeri buyur!",
    "Bak abi, dondurma da var!",
    "Kuruyemiş taze abi, ada reyonunda!",
    "Maçı izliyoruz abi, otur bir çay iç!",
    "Veresiye defteri kapandı yeğen! Kurye çık, para kazan!",
    "Cüzdan boş abi! İki paket taşı gel, hemen dolduralım!",
    "Tavşan kanı çay geldi abi, afiyet olsun!",
    "Buz gibi gazoz! İç de hararetin düşsün!",
    "Volim buz gibi abi, kafayı açar!",
    "Buz gibi bira! Ama içtiysen sürme abi, biraz yürü.",
    "Kara Panter özel karışım! Gaza bas uç!",
    "Patron menüsü abi! Çekirdeği de benden!",
    "Maç başlıyor abi! Motoru bırak, otur izle!",
], "m", "tekel")

# 8) Maviş Döner (doner.js + shops.js)
add([
    "Buyur abi, döner taze!",
    "Gel abi, yaprak döner yeni kızardı!",
    "Ayran köpüklü, dürüm sıcak abi!",
    "Az soğanlı mı olsun abi?",
    "Acılı mı acısız mı?",
    "Maviş'e et vermeyin, diyette!",
    "Paket servis de var abi, motorun varsa gel!",
    "Kornaya basma abi, şiş titriyor!",
    "Gel abi gel, döner bekletmez!",
    "Afiyet olsun abi!",
    "Yine bekleriz! Maviş'e selam ver!",
    "Hoş geldin abi, buyur otur!",
    "Ayranlar dolapta abi, buz gibi!",
    "Masaya geçin, hemen geliyor!",
    "Abi para yetmiyor! Bir paket götür, dürüm benden olsun!",
    "Hesap defterimiz yok abi, önce bir sipariş taşı!",
    "Bakır tasta köpüklü ayran, kafa yerine gelir!",
    "Yarım ekmek, bol soğanlı! Buyur abi!",
    "Lavaşı kızarttım, dürüm sıcacık!",
    "Maviş Menü! Kedimiz bile bayılıyor buna!",
    "Tereyağını gezdirdim abi, İskender geldi!",
], "m", "doner")

# 9) Kırmızı Hamburger (doner.js + shops.js)
add([
    "Kırmızı Hamburger'e hoş geldin kanka!",
    "Köfteler ızgarada, cheddar eriyor!",
    "Gel kanka, patates yeni çıktı!",
    "Duble mi yapayım kanka?",
    "Turşu olsun mu, olmasın mı?",
    "Patatesi büyük boy yapalım mı?",
    "Motorcuya sos bedava!",
    "Korna çalma kanka, köfteyi yakacağım!",
    "Tamam tamam, menün hazır!",
    "Afiyet olsun kanka!",
    "Kırmızı'yı unutma, yine gel!",
    "Buyur kanka, masaya geç!",
    "Kolalar dolapta, buz gibi!",
    "Siparişin ızgarada!",
    "Kanka bütçe yetmiyor! Bir paket götür, burger benden!",
    "Önce bir teslimat yap kanka, sonra ye!",
    "Kola buz gibi kanka, gazı bol!",
    "Patates fritözden yeni çıktı, çıtır çıtır!",
    "Izgara köfte, közlenmiş biber, kırmızı sos! Afiyet kanka!",
    "Cheddar eridi kanka, sıcak sıcak ye!",
    "Duble Menü! Bunu bitiren motora zor biner kanka!",
], "m", "burger")

# 10) Urfa Çiğköfte (doner.js + shops.js)
add([
    "Hoş geldin gardaş! Çiğköfte taze yoğruldu!",
    "Buyur gardaş, dürüm hazır!",
    "Urfa'dan geldi isot, gel bi tat!",
    "Acılı mı olsun gardaş?",
    "Nar ekşisi bol mu?",
    "Şalgamla iç, mideyi rahatlatır!",
    "Bu isot Urfa isotu, başka yerde bulamazsın!",
    "Bıyığıma bakma gardaş, yoğurmaya bak!",
    "Korna çalma gardaş, köfte dağılır!",
    "Geliyom gardaş, geliyom!",
    "Afiyet olsun gardaş!",
    "Yolun açık olsun, yine gel!",
    "Hoş geldin gardaş, otur hele!",
    "Şalgam dolapta, acılısı da var!",
    "Dürümü sarıyom, bekle!",
    "Gardaş cebin boş! Bir paket götür, dürüm benden!",
    "Veresiye yok gardaş, önce bir iş yap!",
    "Acılı şalgam gardaş, kafa açar, mide rahatlar!",
    "Bol marul, nar ekşili dürüm! Afiyet gardaş!",
    "Urfa isotlu acılı! Gözünden yaş gelir ama gaza basarsın!",
    "Urfa Menü gardaş! Bizim memleketin hakkı!",
    "Tepsiden taze yoğrulmuş porsiyon geldi gardaş!",
], "m", "cigkofte")


def norm_key(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip())


def spoken_text(text: str) -> str:
    """TTS telaffuzu için küçük temizlikler (ekrandaki metni değiştirmez)."""
    t = text.replace("7/24", "yedi yirmi dört")
    t = t.replace("AVM'ye", "a ve meye")
    t = t.replace("Motoriçe'm", "Motoriçem")
    t = t.replace("Motoriçe'dir", "Motoriçedir")
    t = t.replace("BAŞKAAAN!", "Başkan!")
    t = t.replace("VUTUTUTU!", "Vutututu!")
    t = t.replace("MOTORİÇE!", "Motoriçe!")
    t = t.replace("HELAL OLSUN!", "Helal olsun!")
    t = t.replace("PADROS! PADROS!", "Padros! Padros!")
    t = t.replace("İmdaat!", "İmdat!")
    return t


def file_id(text: str, gender: str, role: str) -> str:
    h = hashlib.sha1(f"{gender}|{role}|{norm_key(text)}".encode("utf-8")).hexdigest()[:10]
    prefix = f"{gender}_{role or 'gen'}"
    return f"{prefix}_{h}"


def trim_and_encode(src_path: str, dst_mp3: str, extra_af: str = ""):
    # Baş/son sessizliği kırp, ses yüksekliğini dengele, 24kHz mono 40k MP3
    af = (
        "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04,"
        "areverse,"
        "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,"
        "areverse,"
        "loudnorm=I=-16:TP=-1.5:LRA=11"
    )
    if extra_af:
        af = extra_af + "," + af
    cmd = [
        FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
        "-i", src_path,
        "-af", af,
        "-ac", "1", "-ar", "24000",
        "-codec:a", "libmp3lame", "-b:a", "40k",
        dst_mp3,
    ]
    subprocess.run(cmd, check=True)


def synth_female(text: str, raw_path: str):
    payload = json.dumps(
        {"input": spoken_text(text), "voice": "ema", "response_format": "wav", "speed": 1.0},
        ensure_ascii=False,
    ).encode("utf-8")
    req = urllib.request.Request(
        EMA_URL, data=payload, headers={"Content-Type": "application/json"}, method="POST"
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = resp.read()
    with open(raw_path, "wb") as f:
        f.write(data)


MALE_PROFILES = {
    "": ("+0Hz", "+2%"),
    "elder": ("-6Hz", "-6%"),
    "adrian": ("-2Hz", "-2%"),
    "police": ("-3Hz", "+4%"),
    "tekel": ("-8Hz", "+0%"),
    "doner": ("-3Hz", "+3%"),
    "burger": ("+3Hz", "+6%"),
    "cigkofte": ("-6Hz", "-2%"),
}


def synth_male(text: str, role: str, raw_path: str):
    pitch, rate = MALE_PROFILES.get(role, ("+0Hz", "+0%"))
    say = spoken_text(text)
    if os.path.exists(EDGE_BIN):
        cmd = [
            EDGE_BIN,
            "--voice", "tr-TR-AhmetNeural",
            f"--pitch={pitch}",
            f"--rate={rate}",
            "--text", say,
            "--write-media", raw_path,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if res.returncode == 0 and os.path.exists(raw_path) and os.path.getsize(raw_path) > 500:
            return "edge:tr-TR-AhmetNeural"
    # Fallback: yerel Piper Fahrettin
    wav_path = raw_path + ".wav"
    subprocess.run(
        [PIPER_BIN, "-m", PIPER_MODEL, "-f", wav_path],
        input=say.encode("utf-8"),
        check=True,
        capture_output=True,
        timeout=60,
    )
    os.replace(wav_path, raw_path)
    return "piper:tr_TR-fahrettin-medium"


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    # Tekilleştir
    seen = {}
    items = []
    for text, gender, role in LINES:
        k = (norm_key(text), gender, role)
        if k in seen:
            continue
        seen[k] = True
        items.append((norm_key(text), gender, role, file_id(text, gender, role)))

    print(f"Toplam {len(items)} benzersiz replik (kadın={sum(1 for x in items if x[1]=='f')}, erkek={sum(1 for x in items if x[1]=='m')})")

    manifest = {"version": 1, "voices": {"f": "ema-lightning (Asya)", "m": "tr-TR-AhmetNeural"}, "clips": {}}
    force = "--force" in sys.argv

    # Kadın (EMA yerel CPU servisi -> seri, kararlı ve hızlı ~0.3s/replik)
    # Erkek (Edge TTS -> 6 paralel işçi ile çok hızlı)
    f_items = [x for x in items if x[1] == "f"]
    m_items = [x for x in items if x[1] == "m"]

    def process_one(item):
        text, gender, role, fid = item
        dst = os.path.join(OUT_DIR, f"{fid}.mp3")
        if os.path.exists(dst) and os.path.getsize(dst) > 500 and not force:
            return item, "cached"
        with tempfile.TemporaryDirectory(prefix="pmg-vox-") as td:
            raw = os.path.join(td, "raw.wav" if gender == "f" else "raw.mp3")
            extra_af = ""
            if gender == "f":
                synth_female(text, raw)
                if role == "roach":
                    extra_af = "asetrate=48000*1.28,aresample=48000,atempo=1.05"
                elif role == "elder":
                    extra_af = "asetrate=48000*0.93,aresample=48000,atempo=0.97"
                eng = "ema"
            else:
                eng = synth_male(text, role, raw)
            trim_and_encode(raw, dst, extra_af)
        return item, eng

    done = 0
    for item in f_items:
        _, eng = process_one(item)
        done += 1
        if done % 10 == 0 or done == len(f_items):
            print(f"  kadın (Asya/EMA): {done}/{len(f_items)}", flush=True)

    done_m = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(process_one, it) for it in m_items]
        for fut in concurrent.futures.as_completed(futs):
            _, eng = fut.result()
            done_m += 1
            if done_m % 20 == 0 or done_m == len(m_items):
                print(f"  erkek (Ahmet): {done_m}/{len(m_items)}", flush=True)

    total_bytes = 0
    for text, gender, role, fid in items:
        dst = os.path.join(OUT_DIR, f"{fid}.mp3")
        total_bytes += os.path.getsize(dst)
        # Manifest anahtarı: "f|role|text" ve genel fallback "f||text"
        key = f"{gender}|{role}|{text}"
        manifest["clips"][key] = f"{fid}.mp3"
        # Aynı cinsiyette genel anahtar henüz yoksa ilk kaydı genel olarak da işaret et
        gen_key = f"{gender}||{text}"
        if gen_key not in manifest["clips"]:
            manifest["clips"][gen_key] = f"{fid}.mp3"

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Tamamlandı: {len(items)} MP3, toplam {total_bytes / 1024:.1f} KB -> {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
