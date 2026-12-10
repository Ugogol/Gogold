#!/usr/bin/env python3
"""Assemble des WAV en banque audio runtime : `sounds.ogg`, `sounds.mp3`, `sounds.json`.

Le Web SDK Stake (`utils-sound`, via Howler) charge UN fichier par format et
lit chaque son comme une plage de ce fichier — un « audio sprite ». Ce script
produit exactement ce que `assets.ts` déclare en `type: 'audio'` :

    sounds.json   { src: [...], sprite: { nom: [début ms, durée ms, boucle] },
                    config: { nom: { volume } } }
    sounds.ogg    Vorbis — format principal
    sounds.mp3    MP3   — secours pour les navigateurs sans Vorbis (Safari)

Le WAV est interdit en runtime (convention Gogold, docs/ASSET_PIPELINE.md) :
il n'entre ici que comme source.

ENTRÉE — un fichier de description JSON :

    {
      "sourceDir": "chemin/des/wav",
      "gapMs": 400,
      "cues": [
        { "name": "music_base", "file": "base.wav", "loop": true, "volume": 0.45 },
        ...
      ]
    }

Les chemins relatifs de `sourceDir` partent du fichier de description.

DEUX CHOIX MESURÉS
  Concaténation en PCM, pas par ffmpeg : les décalages sont calculés à
  l'échantillon près sur les données décodées, puis la banque n'est encodée
  qu'une fois. Encoder chaque son séparément puis les coller accumulerait les
  silences d'amorce de chaque encodeur et décalerait toutes les plages.

  Silence entre deux sons (`gapMs`) : les décodeurs MP3 ajoutent une amorce
  d'environ 25 ms en tête de fichier. Un écart de quelques centaines de ms
  garantit qu'une plage ne mord jamais sur la voisine. Les boucles restent
  justes en OGG ; en MP3 elles peuvent porter cette amorce, d'où le choix
  d'OGG comme format principal.

    python tooling/assets/build-audio-sprite.py \\
        --spec apps/<game>/audio-sprite.json \\
        --out apps/<game>/static/assets/audio \\
        --ffmpeg C:/chemin/ffmpeg.exe

ffmpeg n'est PAS une dépendance du dépôt : il est demandé explicitement.
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave

SAMPLE_RATE = 44100
CHANNELS = 2
SAMPLE_WIDTH = 2  # 16 bits


def read_pcm(path: str) -> bytes:
    with wave.open(path, "rb") as source:
        fmt = (source.getframerate(), source.getnchannels(), source.getsampwidth())
        if fmt != (SAMPLE_RATE, CHANNELS, SAMPLE_WIDTH):
            sys.exit(f"{path} : format {fmt}, attendu {(SAMPLE_RATE, CHANNELS, SAMPLE_WIDTH)}")
        return source.readframes(source.getnframes())


def frames_to_ms(frames: int) -> float:
    return round(frames * 1000 / SAMPLE_RATE, 3)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--spec", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--ffmpeg", required=True, help="exécutable ffmpeg (libvorbis + libmp3lame)")
    parser.add_argument("--ogg-quality", default="3", help="qualité Vorbis -q:a (0-10) — 3 ≈ 112 kb/s, choisi pour le poids mobile")
    parser.add_argument("--mp3-bitrate", default="96k")  # Safari/iPhone charge le MP3 : poids mobile
    # Pour un ffmpeg sans libvorbis ni libmp3lame (ex. build Windows minimal) :
    # encodeur Vorbis natif (`vorbis`, expérimental) et repli AAC `.m4a`, que
    # Safari lit aussi. Les défauts restent libvorbis + MP3.
    parser.add_argument("--ogg-codec", default="libvorbis", choices=["libvorbis", "vorbis"])
    parser.add_argument("--fallback", default="mp3", choices=["mp3", "m4a"])
    args = parser.parse_args()

    with open(args.spec, encoding="utf-8") as handle:
        spec = json.load(handle)

    source_dir = os.path.join(os.path.dirname(os.path.abspath(args.spec)), spec["sourceDir"])
    frame_bytes = CHANNELS * SAMPLE_WIDTH
    gap_frames = int(SAMPLE_RATE * spec.get("gapMs", 400) / 1000)
    silence = b"\x00" * gap_frames * frame_bytes

    pcm = bytearray()
    sprite: dict = {}
    config: dict = {}
    for cue in spec["cues"]:
        data = read_pcm(os.path.join(source_dir, cue["file"]))
        start = len(pcm) // frame_bytes
        length = len(data) // frame_bytes
        pcm += data + silence
        sprite[cue["name"]] = [frames_to_ms(start), frames_to_ms(length), bool(cue.get("loop", False))]
        config[cue["name"]] = {"volume": cue.get("volume", 1)}

    os.makedirs(args.out, exist_ok=True)
    with tempfile.TemporaryDirectory() as workdir:
        joined = os.path.join(workdir, "joined.wav")
        with wave.open(joined, "wb") as target:
            target.setnchannels(CHANNELS)
            target.setsampwidth(SAMPLE_WIDTH)
            target.setframerate(SAMPLE_RATE)
            target.writeframes(bytes(pcm))

        ogg = ["-c:a", args.ogg_codec, "-q:a", args.ogg_quality]
        if args.ogg_codec == "vorbis":
            ogg += ["-strict", "-2"]
        fallback = ["-c:a", "libmp3lame"] if args.fallback == "mp3" else ["-c:a", "aac"]
        encodes = [
            ("sounds.ogg", ogg),
            (f"sounds.{args.fallback}", [*fallback, "-b:a", args.mp3_bitrate]),
        ]
        for name, codec in encodes:
            subprocess.run(
                [args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", joined, *codec,
                 os.path.join(args.out, name)],
                check=True,
            )

    manifest = {
        "src": [f"./assets/audio/{name}" for name, _ in encodes],
        "sprite": sprite,
        "config": config,
    }
    with open(os.path.join(args.out, "sounds.json"), "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent="\t")
        handle.write("\n")

    total = frames_to_ms(len(pcm) // frame_bytes) / 1000
    sizes = {name: os.path.getsize(os.path.join(args.out, name)) // 1024 for name, _ in encodes}
    print(f"{len(sprite)} sons, {total:.1f} s — " + ", ".join(f"{n} {k} Ko" for n, k in sizes.items()))


if __name__ == "__main__":
    main()
