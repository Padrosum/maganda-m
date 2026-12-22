#!/usr/bin/env python3
"""Maganda Motoriçe ara sahne MP4 videolarını seslendirir.

web/assets/voices/ altındaki önceden üretilmiş Asya (EMA) ve erkek (Ahmet)
MP3 kliplerini main.js'teki replik zamanlamalarıyla miksleyip
web/assets/cutscenes/{giris,odul,aglama,ambulans}.mp4 dosyalarına
video akışını yeniden kodlamadan (-c:v copy) AAC ses izi olarak gömer.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES_DIR = os.path.join(ROOT, "web", "assets", "voices")
CUTS_DIR = os.path.join(ROOT, "web", "assets", "cutscenes")
MANIFEST = os.path.join(VOICES_DIR, "manifest.json")
BACKUP_DIR = os.path.expanduser("~/Projects/pmg-cutscenes-yedek-2026-12-22")

FFMPEG = shutil.which("ffmpeg") or "/usr/bin/ffmpeg"
FFPROBE = shutil.which("ffprobe") or "/usr/bin/ffprobe"

# (video_adi, [(t_sec, gender, role, text), ...])
SCENES = {
    "giris": [
        (0.4, "m", "adrian", "Ablam sonunda bu kırmızı motora sahip oldu."),
        (7.6, "m", "adrian", "Onu kutluyorum, Hayırlı uğurlu olsun!"),
    ],
    "odul": [
        (0.4, "m", "adrian", "Hoş geldin! Duydum ki Altay'ın on kedisini doyurmuşsun."),
        (3.6, "m", "adrian", "Bu şehirde kediler bizim canımız. Sen artık onların dostusun."),
        (6.6, "m", "adrian", "Tebrikler! Bütün Altay sana minnettar."),
        (8.6, "m", "adrian", "Ve bu da benden sana küçük bir hediye..."),
        (11.2, "m", "adrian", "Bu İmpala artık senin! Garajda seni bekliyor."),
    ],
    "aglama": [
        (0.4, "m", "adrian", "Beş... Beş can, Altay'ın kaldırımlarında..."),
        (3.6, "m", "adrian", "Ya Motoriçe'm de o kaldırımda yürüyor olsaydı?"),
        (7.2, "m", "adrian", "Motoriçe'm... Bu şehri senin için kurdum ben..."),
        (10.8, "m", "adrian", "Yavaş sür evladım... Yavaş sür."),
        (13.4, "m", "adrian", "Altay'ın yayaları kimsesiz değil!"),
    ],
    "ambulans": [
        (0.4, "f", "", "Merkez, olay yerine ulaştık. Motosiklet kazası, bir yaralı."),
        (4.2, "m", "", "Bilinci kapalı ama solunumu var! Sedyeyi getir!"),
        (7.2, "f", "", "Geliyor! Boyunluğu tak, kaskı çıkarmıyoruz."),
        (9.4, "m", "", "Üç deyince kaldırıyoruz. Bir, iki, üç!"),
        (11.6, "f", "", "Altay Devlet Hastanesi'ne geçiyoruz, acili haberdar edin."),
        (14.2, "m", "", "Dayan motorcu. Kask hayatını kurtardı."),
    ],
}


def duration(path: str) -> float:
    out = subprocess.check_output(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path],
        text=True,
    ).strip()
    return float(out)


def resolve(clips: dict, gender: str, role: str, text: str) -> str:
    for k in (f"{gender}|{role}|{text}", f"{gender}||{text}"):
        if k in clips:
            return os.path.join(VOICES_DIR, clips[k])
    raise KeyError(f"Manifest'te klip yok: {gender}|{role}|{text}")


def dub_scene(name: str, lines: list, clips: dict):
    src_mp4 = os.path.join(CUTS_DIR, f"{name}.mp4")
    bak_mp4 = os.path.join(BACKUP_DIR, f"{name}.mp4")
    os.makedirs(BACKUP_DIR, exist_ok=True)
    if not os.path.exists(bak_mp4):
        shutil.copy2(src_mp4, bak_mp4)
        print(f"  yedek alındı: {bak_mp4}")

    vid_dur = duration(bak_mp4)
    inputs = ["-i", bak_mp4]
    filters = []
    mix_labels = []

    # Önce tüm süreleri ölç, çakışma olmadan sığacak şekilde tempo ve başlangıç zamanlarını hesapla
    clips_info = []
    for t_start, gender, role, text in lines:
        clip_path = resolve(clips, gender, role, text)
        clips_info.append([t_start, gender, role, text, clip_path, duration(clip_path)])

    # Toplam konuşma süresi video süresine rahat sığsın diye gerekirse hafif global hız ölçeği
    gap = 0.10
    total_speech = sum(c[5] for c in clips_info) + gap * max(0, len(clips_info) - 1) + 0.45
    base_tempo = max(1.0, min(1.52, total_speech / max(1.0, vid_dur)))

    prev_end = 0.22
    for idx, (t_start, gender, role, text, clip_path, clip_dur) in enumerate(clips_info):
        rem_speech = sum(c[5] for c in clips_info[idx:]) + gap * (len(clips_info) - 1 - idx)
        t_eff = max(t_start, prev_end + gap)
        latest = vid_dur - 0.15 - rem_speech / max(base_tempo, 1.48)
        if t_eff > latest:
            t_eff = max(prev_end + 0.06, latest)
        t_next_want = lines[idx + 1][0] - gap if idx + 1 < len(lines) else vid_dur - 0.15
        avail = max(0.8, t_next_want - t_eff)
        tempo = max(base_tempo, clip_dur / avail) if clip_dur / base_tempo > avail else base_tempo
        tempo = min(1.52, max(1.0, tempo))
        eff_dur = clip_dur / tempo
        if t_eff + eff_dur > vid_dur - 0.1:
            tempo = min(1.58, clip_dur / max(0.6, vid_dur - 0.1 - t_eff))
            eff_dur = clip_dur / tempo
        prev_end = t_eff + eff_dur

        inputs += ["-i", clip_path]
        in_idx = idx + 1
        delay_ms = int(round(t_eff * 1000))
        chain = [f"[{in_idx}:a]aresample=44100,aformat=channel_layouts=stereo"]
        if tempo > 1.01:
            chain.append(f"atempo={tempo:.3f}")
        chain.append(f"adelay={delay_ms}|{delay_ms}")
        label = f"a{idx}"
        filters.append(",".join(chain) + f"[{label}]")
        mix_labels.append(f"[{label}]")
        print(f"  {name} @{t_eff:4.2f}s..{prev_end:4.2f}s (want {t_start:4.1f}s) ({gender}/{role or 'gen'}) tempo={tempo:.2f}x | {text[:42]}")

    # Tüm klipleri zaman çizelgesinde birleştir + video uzunluğuna kırp/doldur + seviye dengele
    fc = (
        ";".join(filters)
        + f";{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=longest:normalize=0,"
        + f"apad=whole_dur={vid_dur:.3f},atrim=0:{vid_dur:.3f},"
        + "alimiter=limit=0.92[aout]"
    )

    with tempfile.NamedTemporaryFile(dir=CUTS_DIR, suffix=".mp4", delete=False) as tf:
        tmp_out = tf.name
    try:
        cmd = [
            FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
            *inputs,
            "-filter_complex", fc,
            "-map", "0:v:0",
            "-map", "[aout]",
            "-c:v", "copy",
            "-c:a", "aac", "-b:a", "96k", "-ar", "44100", "-ac", "2",
            "-movflags", "+faststart",
            tmp_out,
        ]
        subprocess.run(cmd, check=True)
        os.replace(tmp_out, src_mp4)
        print(f"  -> {src_mp4} ({os.path.getsize(src_mp4)/1024:.1f} KB, {duration(src_mp4):.2f}s)")
    except Exception:
        if os.path.exists(tmp_out):
            os.remove(tmp_out)
        raise


def main():
    with open(MANIFEST, encoding="utf-8") as f:
        clips = json.load(f)["clips"]
    for name, lines in SCENES.items():
        print(f"=== {name}.mp4 ===")
        dub_scene(name, lines, clips)


if __name__ == "__main__":
    main()
