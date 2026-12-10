#!/usr/bin/env python3
"""Prépare les sons livrés (ElevenLabs, MP3) pour la banque audio d'EYE SEE YOU.

    python apps/eye-see-you/scripts/process-audio.py --ffmpeg ffmpeg

ENTRÉE   source-assets/eye-see-you/audio-v1/{sfx,music}/<nom>_1.mp3
SORTIE   source-assets/eye-see-you/audio-v1/processed/<cue>.wav
         (44,1 kHz, stéréo, 16 bits : le format de build-audio-sprite.py)

Pour chaque son, dans cet ordre :

  0. remise en ordre des prises générées « en boucle » par ElevenLabs : le
     fichier commence au milieu du son (queue au début, attaque au milieu) mais
     sa fin raccorde exactement à son début ; une rotation rend le son entier,
     sans perte (`rotate`) ;
  1. silences de tête et de queue retirés (sous -60 dBFS) — sauf boucles et
     risers, dont la durée est un choix ;
  2. transposition éventuelle (rangs d'allumage, paliers de gain) : par
     rééchantillonnage, la durée change avec la hauteur, comme une bande ;
  3. niveau : le « niveau crête » est le RMS de la fenêtre de 100 ms la plus
     forte, plus juste que le LUFS intégré pour des sons de moins d'une
     seconde. Chaque son est amené à sa cible, crête vraie plafonnée à -1 dBFS ;
  4. fondus anti-clic (2 ms en tête, 15 ms en queue), ou raccord de boucle.

Les cibles ne sont pas un mixage fini : c'est un point de départ cohérent
(à l'écoute, ajuster `CUES` puis relancer). Le mixage par situation (musique
baissée pendant un bait, un gros gain…) se fait au jeu, pas ici.
"""

import argparse
import os
import subprocess
import wave

import numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import resample

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
SRC = os.path.join(ROOT, "source-assets", "eye-see-you", "audio-v1")
OUT = os.path.join(SRC, "processed")

# Rangs d'allumage des follets : un fragment de pentatonique mineure
# (+3, +2, +3 demi-tons), juste dans n'importe quelle tonalité mineure — la
# musique est en ré mineur. Écart total limité (8 demi-tons) : au-delà, la
# prise sonne « accélérée ».
IGNITE_STEPS = (-3, 0, 2, 5)
# Paliers de gain big → super → mega → epic → max : 4 montées.
TIER_STEPS = (0, 2, 4, 5)

# cue: (fichier source, cible niveau crête dBFS, options)
#   loop   raccord de boucle (pas de rognage)  — valeur : longueur du raccord, s
#   keep   pas de rognage des silences
#   semi   transposition en demi-tons
#   bars   musique : durée exacte en mesures de 2,5 s (96 BPM, 4/4)
#   limit  réduction maximale du limiteur, dB (défaut LIMITER_MAX_DB)
#   rotate prise bouclée par ElevenLabs : "onset" la fait commencer au creux
#          qui précède son attaque principale ; "peak" la fait finir sur son
#          point le plus fort (risers)
#   swell  crescendo appliqué sur toute la durée, dB de départ sous la fin
#
# Prises bouclées détectées (2026-12-07) : enveloppe qui décroît dès le début,
# creux, attaque au milieu ; niveau et échantillon de fin raccordés au début.
#
# Bait : la nappe (bait_drone) mène ; battement, risers et ponctuations restent
# en fond — ils font monter la pression sans la couvrir.
CUES: dict[str, tuple[str, float, dict]] = {
    # P1 — follets
    **{f"wisp_ignite_{i + 1}": ("sfx/wisp_ignite_1.mp3", -14, {"semi": s}) for i, s in enumerate(IGNITE_STEPS)},
    "wisp_hold": ("sfx/wisp_hold_1.mp3", -17, {}),
    "wisp_depart": ("sfx/wisp_depart_1.mp3", -15, {}),
    "impact_braise": ("sfx/impact_braise_1.mp3", -10, {}),
    "impact_scission": ("sfx/impact_scission_1.mp3", -10, {}),
    # Prise tronquée par ElevenLabs : la montée inversée finit sur une crête
    # coupée, le sceau et le carillon n'y sont pas. Limiteur poussé pour la
    # rendre audible en attendant une nouvelle prise (1,5 s).
    "impact_contrechamp": ("sfx/impact_contrechamp_1.mp3", -12, {"limit": 18}),
    "aura_on": ("sfx/aura_on_1.mp3", -17, {}),
    # P2 — bait
    "bait_enter": ("sfx/bait_enter_1.mp3", -18, {"rotate": "onset"}),
    "bait_eyes": ("sfx/bait_eyes_1.mp3", -19, {"rotate": "onset"}),
    "bait_drone": ("sfx/bait_drone_1.mp3", -13, {"loop": 0.25}),
    "bait_heartbeat": ("sfx/bait_heartbeat_1.mp3", -22, {"loop": 0.02}),
    # Les risers livrés sont des textures plates bouclées : finir sur leur
    # point fort, puis crescendo — la montée reste discrète jusqu'à la fin.
    "bait_riser_1": ("sfx/bait_riser_1_1.mp3", -24, {"keep": True, "rotate": "peak", "swell": 18}),
    "bait_riser_2": ("sfx/bait_riser_2_1.mp3", -22, {"keep": True, "rotate": "peak", "swell": 18}),
    "bait_riser_3": ("sfx/bait_riser_3_1.mp3", -20, {"keep": True, "rotate": "peak", "swell": 18}),
    "bait_win": ("sfx/bait_win_1.mp3", -11, {"rotate": "onset"}),
    "bait_miss": ("sfx/bait_miss_1.mp3", -20, {"rotate": "onset"}),
    # P3 — gains
    "win_hit_small": ("sfx/win_hit_small_1.mp3", -14, {"rotate": "onset"}),
    "win_hit_mid": ("sfx/win_hit_mid_1.mp3", -12, {"rotate": "onset"}),
    "win_hit_big": ("sfx/win_hit_big_1.mp3", -10, {"rotate": "onset"}),
    "way_ray": ("sfx/way_ray_1.mp3", -16, {"rotate": "onset"}),
    "rollup_tick": ("sfx/rollup_tick_1.mp3", -18, {"loop": 0.03}),
    "rollup_end": ("sfx/rollup_end_1.mp3", -11, {"rotate": "onset"}),
    **{f"tier_up_{i + 1}": ("sfx/tier_up_1.mp3", -10 + i * 0.5, {"semi": s, "rotate": "onset"}) for i, s in enumerate(TIER_STEPS)},
    # Musique — boucles entières (nombre exact de mesures, départ sur le temps)
    "music_base": ("music/music_base_1.mp3", -14, {"bars": 60}),
    "music_bonus_eveil": ("music/music_bonus_eveil_1.mp3", -14, {"bars": 32}),
}

BAR_S = 2.5


def decode(ffmpeg: str, path: str) -> np.ndarray:
    raw = subprocess.run(
        [ffmpeg, "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def trim(x: np.ndarray, threshold_db: float = -60) -> np.ndarray:
    level = np.abs(x).max(axis=1)
    loud = np.where(level > 10 ** (threshold_db / 20))[0]
    if not len(loud):
        return x
    pad = int(0.004 * SR)  # garder l'attaque entière
    return x[max(0, loud[0] - pad): loud[-1] + 1]


def envelope_db(x: np.ndarray, window_s: float) -> tuple[np.ndarray, int]:
    w = int(window_s * SR)
    mono = x.mean(axis=1)
    n = len(mono) // w
    power = (mono[: n * w] ** 2).reshape(n, w).mean(axis=1)
    return 10 * np.log10(power + 1e-12), w


def rotate(x: np.ndarray, mode: str) -> np.ndarray:
    """Remet en ordre une prise bouclée : sa fin raccorde à son début, donc
    toute rotation est sans couture ; seul change le point de départ."""
    if mode == "onset":
        env, w = envelope_db(x, 0.01)
        rise = env[5:] - env[:-5]  # montée sur 50 ms
        onset = int(np.argmax(rise)) + 5
        cut = int(np.argmin(env[: onset + 1])) * w
    elif mode == "peak":
        env, w = envelope_db(x, 0.1)
        cut = (int(np.argmax(env)) + 1) * w
    else:
        raise ValueError(mode)
    # Couper sur un passage par zéro proche : pas de clic au nouveau départ.
    mono = x.mean(axis=1)
    lo, hi = max(1, cut - int(0.005 * SR)), min(len(x) - 1, cut + int(0.005 * SR))
    zeros = np.where(np.signbit(mono[lo - 1: hi - 1]) != np.signbit(mono[lo:hi]))[0]
    if len(zeros):
        cut = lo + int(zeros[np.argmin(np.abs(zeros + lo - cut))])
    return np.concatenate([x[cut:], x[:cut]])


def swell(x: np.ndarray, depth_db: float) -> np.ndarray:
    """Crescendo : discret longtemps, puis monte vite vers la fin."""
    t = np.linspace(0, 1, len(x))
    return x * (10 ** (-depth_db * (1 - t) ** 2 / 20))[:, None]


def shift(x: np.ndarray, semitones: float) -> np.ndarray:
    if not semitones:
        return x
    ratio = 2 ** (semitones / 12)
    return resample(x, int(round(len(x) / ratio)), axis=0)


def peak_rms_db(x: np.ndarray) -> float:
    mono = x.mean(axis=1)
    window = int(0.1 * SR)
    if len(mono) <= window:
        return 20 * np.log10(np.sqrt(np.mean(mono ** 2)) + 1e-12)
    power = np.convolve(mono ** 2, np.ones(window) / window, mode="valid")
    return 10 * np.log10(power.max() + 1e-12)


def true_peak_db(x: np.ndarray) -> float:
    over = resample(x, len(x) * 4, axis=0) if len(x) < SR * 20 else x
    return 20 * np.log10(np.abs(over).max() + 1e-12)


# Réduction maximale confiée au limiteur. Au-delà, l'attaque d'un son percussif
# s'écrase : mieux vaut un son un peu sous sa cible.
LIMITER_MAX_DB = 6.0
CEILING_DB = -1.0


def limit(x: np.ndarray, ceiling_db: float = CEILING_DB) -> np.ndarray:
    """Limiteur à anticipation (3 ms) et relâchement de 80 ms."""
    ceiling = 10 ** (ceiling_db / 20)
    peak = np.abs(x).max(axis=1)
    if peak.max() <= ceiling:
        return x
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-12))
    size = int(0.003 * SR) | 1
    # Minimum glissant puis moyenne sur une fenêtre plus courte : le gain lissé
    # reste partout sous le gain nécessaire, sans arête.
    smooth = uniform_filter1d(minimum_filter1d(need, size * 2 + 1), size)
    release = np.exp(-1 / (0.08 * SR))
    gain = np.empty_like(smooth)
    current = 1.0
    for i, target in enumerate(smooth):
        current = target if target < current else target + (current - target) * release
        gain[i] = current
    return x * gain[:, None]


def level(x: np.ndarray, target_db: float, max_limit: float = LIMITER_MAX_DB) -> tuple[np.ndarray, float]:
    gain = target_db - peak_rms_db(x)
    gain = min(gain, CEILING_DB - true_peak_db(x) + max_limit)
    return limit(x * 10 ** (gain / 20)), gain


def fades(x: np.ndarray, fade_in: float = 0.002, fade_out: float = 0.015) -> np.ndarray:
    x = x.copy()
    n_in, n_out = int(fade_in * SR), int(fade_out * SR)
    x[:n_in] *= np.linspace(0, 1, n_in)[:, None]
    x[-n_out:] *= np.linspace(1, 0, n_out)[:, None] ** 2
    return x


def loop_join(x: np.ndarray, seconds: float) -> np.ndarray:
    """Raccord à puissance constante : la queue se fond dans la tête."""
    n = int(seconds * SR)
    if n <= 0:
        return x
    t = np.linspace(0, np.pi / 2, n)[:, None]
    head, tail = x[:n], x[-n:]
    joined = x[:-n].copy()
    joined[:n] = head * np.sin(t) + tail * np.cos(t)
    return joined


def music_loop(x: np.ndarray, bars: int) -> np.ndarray:
    length = int(round(bars * BAR_S * SR))
    if len(x) < length:
        x = np.concatenate([x, np.zeros((length - len(x), 2))])
    x = x[:length].copy()
    # 3 ms : assez pour ne pas claquer, trop court pour s'entendre au raccord.
    return fades(x, 0.003, 0.003)


def write(path: str, x: np.ndarray) -> None:
    pcm = (np.clip(x, -1, 1) * 32767).round().astype("<i2")
    with wave.open(path, "wb") as target:
        target.setnchannels(2)
        target.setsampwidth(2)
        target.setframerate(SR)
        target.writeframes(pcm.tobytes())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--ffmpeg", default="ffmpeg")
    args = parser.parse_args()
    os.makedirs(OUT, exist_ok=True)

    for cue, (source, target, opts) in CUES.items():
        x = decode(args.ffmpeg, os.path.join(SRC, source))
        if "bars" in opts:
            x = music_loop(x, opts["bars"])
            x, gain = level(x, target)
        else:
            if "rotate" in opts:
                x = rotate(x, opts["rotate"])
            if "swell" in opts:
                x = swell(x, opts["swell"])
            if not opts.get("keep") and "loop" not in opts:
                x = trim(x)
            x = shift(x, opts.get("semi", 0))
            x, gain = level(x, target, opts.get("limit", LIMITER_MAX_DB))
            x = loop_join(x, opts["loop"]) if "loop" in opts else fades(x)
        write(os.path.join(OUT, f"{cue}.wav"), x)
        print(f"{cue:22s} {len(x) / SR:6.2f} s  gain {gain:+5.1f} dB  crête {peak_rms_db(x):5.1f}")


if __name__ == "__main__":
    main()
