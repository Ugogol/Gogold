#!/usr/bin/env python3
"""Compose et rend la musique de BITE BLOOM (DA Bite Bloom).

La partition est écrite ICI, en code : un thème, ses harmonies, ses
arrangements. Le rendu passe par FluidSynth et une banque General MIDI
(échantillons d'instruments réels), pas par des oscillateurs.

    python tooling/audio/compose_bite_bloom.py \\
        --fluidsynth <fluidsynth.exe> --soundfont <GeneralUser-GS.sf2> \\
        --out source-assets/bite-bloom/audio/composed

Sorties : un WAV 44,1 kHz stéréo 16 bits par cue, nommé comme dans la banque
du jeu (`music_base.wav`, `win_big.wav`…), prêts pour
`tooling/assets/build-audio-sprite.py`.

LE THÈME
--------
Une phrase de 8 mesures en fa majeur (A) et sa réponse (B), espiègle : arpège
qui « éclot » en montant, broderie, saut à l'octave, et une couleur empruntée
(si♭ mineur) qui donne le petit sourire carnivore. Tout le jeu en dérive :

    Base          100 BPM  fa majeur   A · B · A'   marimba, clarinette, harpe
    Bonus         120 BPM  sol majeur  A · B · A'   xylophone, cuivres, batterie
    Super Bonus   132 BPM  fa mineur   A · B · A'   cordes, timbales, cuivres
    jingles       motif du thème, durées calées sur les panneaux du jeu

BOUCLES SANS COUTURE
--------------------
Chaque boucle est rendue trois fois de suite ; on garde la deuxième. Son début
contient la queue de réverbération de la première, et sa fin s'arrête là où la
troisième commence : bouclée sur elle-même, elle est continue à l'échantillon
près.

Humanisation légère et déterministe (graine fixe) : ±8 ms, vélocité variable.
"""

import argparse
import os
import random
import struct
import subprocess
import tempfile
import wave

import numpy as np

TICKS = 480
RATE = 44100

# ── Programmes General MIDI ──────────────────────────────────────────────────
CELESTA, GLOCK, MARIMBA, XYLO = 8, 9, 12, 13
NYLON = 24
ACOUSTIC_BASS = 32
CONTRABASS = 43
TREMOLO, PIZZ, HARP, TIMPANI = 44, 45, 46, 47
STRINGS, SLOW_STRINGS, CHOIR = 48, 49, 52
TRUMPET, TROMBONE, FRENCH_HORN, BRASS = 56, 57, 60, 61
OBOE, BASSOON, CLARINET = 68, 70, 71
PICCOLO, FLUTE = 72, 73
KALIMBA = 108

# Percussions (canal 10)
KICK, SIDE_STICK, CLAP, SNARE = 36, 37, 39, 38
CLOSED_HAT, OPEN_HAT, CRASH, RIDE = 42, 46, 49, 51
TAMBOURINE, SPLASH = 54, 55
HI_WOOD, LO_WOOD = 76, 77
SHAKER, TRIANGLE, OPEN_TRIANGLE = 82, 80, 81
TIMBALE_HI = 65


class Score:
    """Une pièce : notes par canal, en temps de noires."""

    def __init__(self, bpm, seed=7):
        self.bpm = bpm
        self.notes = []  # (canal, début, durée, hauteur, vélocité)
        self.setup = {}  # canal -> (programme, volume, pan, reverb, chorus)
        self.rng = random.Random(seed)

    def channel(self, ch, program, volume=100, pan=64, reverb=40, chorus=0):
        self.setup[ch] = (program, volume, pan, reverb, chorus)

    def note(self, ch, start, dur, pitch, vel, human=True):
        if human and ch != 9:
            start += self.rng.uniform(-0.012, 0.012) * self.bpm / 60
            vel += self.rng.randint(-7, 7)
        elif human:
            start += self.rng.uniform(-0.006, 0.006) * self.bpm / 60
            vel += self.rng.randint(-5, 5)
        self.notes.append((ch, max(0.0, start), dur, int(pitch), max(1, min(127, int(vel)))))

    def chord(self, ch, start, dur, pitches, vel, spread=0.0):
        for i, pitch in enumerate(pitches):
            self.note(ch, start + i * spread, dur, pitch, vel - i * 2)

    def write_midi(self, path, repeat=1, length=None):
        """MIDI format 1. `repeat` copies, espacées de `length` noires."""
        tracks = []
        tempo = int(60_000_000 / self.bpm)
        meta = [(0, bytes([0xFF, 0x51, 0x03]) + tempo.to_bytes(3, "big"))]
        tracks.append(meta)
        for ch, (program, volume, pan, reverb, chorus) in sorted(self.setup.items()):
            events = [
                (0, bytes([0xC0 | ch, program])),
                (0, bytes([0xB0 | ch, 7, volume])),
                (0, bytes([0xB0 | ch, 10, pan])),
                (0, bytes([0xB0 | ch, 91, reverb])),
                (0, bytes([0xB0 | ch, 93, chorus])),
            ]
            for copy in range(repeat):
                offset = copy * (length or 0)
                for nch, start, dur, pitch, vel in self.notes:
                    if nch != ch:
                        continue
                    on = int(round((start + offset) * TICKS))
                    off = int(round((start + offset + dur) * TICKS))
                    events.append((on, bytes([0x90 | ch, pitch, vel])))
                    events.append((max(on + 1, off), bytes([0x80 | ch, pitch, 0])))
            tracks.append(events)

        def encode(events):
            events = sorted(events, key=lambda e: (e[0], e[1][0] & 0xF0 == 0x90))
            data = bytearray()
            last = 0
            for tick, message in events:
                delta = tick - last
                last = tick
                buf = [delta & 0x7F]
                delta >>= 7
                while delta:
                    buf.insert(0, (delta & 0x7F) | 0x80)
                    delta >>= 7
                data += bytes(buf) + message
            data += b"\x00\xFF\x2F\x00"
            return b"MTrk" + struct.pack(">I", len(data)) + bytes(data)

        with open(path, "wb") as handle:
            handle.write(b"MThd" + struct.pack(">IHHH", 6, 1, len(tracks), TICKS))
            for events in tracks:
                handle.write(encode(events))


# ── Harmonie ─────────────────────────────────────────────────────────────────
NOTE = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
QUALITY = {
    "": [0, 4, 7], "m": [0, 3, 7], "7": [0, 4, 7, 10], "m7": [0, 3, 7, 10],
    "maj7": [0, 4, 7, 11], "sus4": [0, 5, 7], "m7b5": [0, 3, 6, 10], "dim": [0, 3, 6],
}


def parse(symbol):
    root = symbol[:2] if len(symbol) > 1 and symbol[1] == "b" else symbol[:1]
    return NOTE[root], QUALITY[symbol[len(root):]]


def voicing(symbol, low=55, transpose=0):
    """Accord en position serrée au-dessus de `low`."""
    root, intervals = parse(symbol)
    root += transpose
    pitches = []
    for interval in intervals[:4]:
        pitch = low + ((root + interval - low) % 12)
        pitches.append(pitch)
    return sorted(pitches)


def bass_note(symbol, low=36, transpose=0):
    root, _ = parse(symbol)
    return low + ((root + transpose - low) % 12)


def fifth(symbol, low=36, transpose=0):
    root, intervals = parse(symbol)
    return low + ((root + transpose + intervals[2] - low) % 12)


# ── Le thème (fa majeur, en noires) ──────────────────────────────────────────
#   (hauteur, durée) ; None = silence
A_MELODY = [
    [(72, .5), (69, .5), (65, .5), (69, .5), (72, 1), (74, .5), (72, .5)],
    [(69, 1.5), (65, .5), (74, 1), (72, 1)],
    [(70, .5), (69, .5), (67, .5), (65, .5), (67, 1), (70, 1)],
    [(72, 2), (70, .5), (69, .5), (67, 1)],
    [(72, .5), (69, .5), (65, .5), (69, .5), (72, 1), (77, 1)],
    [(76, 1.5), (72, .5), (69, 1), (76, 1)],
    [(74, 1), (72, .5), (70, .5), (69, 1), (70, 1)],
    [(72, 2), (67, .5), (69, .5), (70, .5), (71, .5)],
]
A_CHORDS = ["F", "Dm", "Gm7", "C7", "F", "Am", "Bb", "C7"]

B_MELODY = [
    [(74, 1), (77, 1), (74, .5), (72, .5), (70, 1)],
    [(72, 1), (76, 1), (79, 1.5), (76, .5)],
    [(76, 2), (72, 1), (69, 1)],
    [(74, 1.5), (72, .5), (69, 1), (65, 1)],
    [(67, .5), (70, .5), (74, .5), (70, .5), (79, 1), (77, 1)],
    [(76, .5), (77, .5), (76, .5), (74, .5), (72, 2)],
    [(74, 1), (72, 1), (73, 1), (72, 1)],
    [(72, 1), (70, .5), (67, .5), (64, 1), (None, 1)],
]
B_CHORDS = ["Bb", "C", "Am", "Dm", "Gm", "C7", ["Bb", "Bbm"], "C7"]

# Contre-chant de la reprise A' (tierces / sixtes sous la mélodie)
A_COUNTER = [
    [(65, 2), (69, 2)], [(65, 2), (69, 2)], [(62, 2), (65, 2)], [(64, 2), (67, 2)],
    [(65, 2), (69, 2)], [(64, 2), (67, 2)], [(65, 2), (62, 2)], [(64, 2), (67, 2)],
]

MINOR_MAP = {69: 68, 74: 73, 76: 75, 81: 80, 57: 56, 62: 61, 64: 63}  # la→la♭, ré→ré♭, mi→mi♭


def to_minor(melody, chords):
    """Fa majeur → fa mineur : tierce, sixte et septième abaissées, sauf la
    sensible (mi) sur les accords de dominante, qui garde sa tension."""
    out = []
    for bar, chord in zip(melody, chords):
        dominant = isinstance(chord, str) and chord.startswith("C")
        line = []
        for pitch, dur in bar:
            if pitch is not None and (pitch % 12) in (9, 2, 4):
                if not ((pitch % 12) == 4 and dominant):
                    pitch -= 1
            line.append((pitch, dur))
        out.append(line)
    return out


MINOR_CHORDS = {
    "F": "Fm", "Dm": "Db", "Gm7": "Gm7b5", "C7": "C7", "Am": "Ab", "Bb": "Bbm",
    "C": "C", "Gm": "Gm7b5", "Bbm": "Bbm",
}


def minor_chords(chords):
    return [[MINOR_CHORDS[c] for c in ch] if isinstance(ch, list) else MINOR_CHORDS[ch] for ch in chords]


def bars_of(chords):
    """Accords → liste [(accord, début dans la mesure, durée)] par mesure."""
    out = []
    for chord in chords:
        if isinstance(chord, list):
            out.append([(chord[0], 0, 2), (chord[1], 2, 2)])
        else:
            out.append([(chord, 0, 4)])
    return out


def play_melody(score, ch, melody, bar0, vel, transpose=0, octave=0, legato=0.95):
    for b, bar in enumerate(melody):
        t = (bar0 + b) * 4
        for pitch, dur in bar:
            if pitch is not None:
                score.note(ch, t, dur * legato, pitch + transpose + 12 * octave, vel)
            t += dur


# ── Arrangements ─────────────────────────────────────────────────────────────
def section(score, kind, melody, chords, bar0, energy, transpose=0):
    """Une section de 8 mesures. `kind` choisit l'orchestration."""
    harmony = bars_of(chords)
    for b, parts in enumerate(harmony):
        t0 = (bar0 + b) * 4
        for symbol, offset, length in parts:
            t = t0 + offset
            # Basse : fondamentale / quinte, approche chromatique en fin de mesure.
            root = bass_note(symbol, transpose=transpose)
            five = fifth(symbol, transpose=transpose)
            if energy >= 2:
                for k in range(int(length * 2)):
                    pitch = root if k % 4 != 2 else five
                    score.note(3, t + k * .5, .4, pitch, 92 if k % 2 == 0 else 76)
            else:
                score.note(3, t, 1.6 if length == 4 else .9, root, 88)
                if length == 4:
                    score.note(3, t + 2, 1.4, five, 80)
                    score.note(3, t + 3.5, .4, root + 1 if b % 2 else five - 1, 66)

            chord = voicing(symbol, low=55, transpose=transpose)
            # Pizzicati « oom-pah » sur 2 et 4 (+ contretemps en énergie haute).
            beats = [1, 3] if energy < 2 else [0.5, 1, 1.5, 2.5, 3, 3.5]
            for beat in beats:
                if beat < length:
                    score.chord(4, t + beat, .25, chord, 70 if beat % 1 == 0 else 58)
            # Nappe de cordes, discrète.
            if kind in ("B", "A2") or energy >= 2:
                score.chord(5, t, length * .98, voicing(symbol, low=60, transpose=transpose), 46 + 8 * energy)
            # Harpe : arpège montant en croches dans B.
            if kind == "B":
                arp = voicing(symbol, low=60, transpose=transpose)
                arp = arp + [p + 12 for p in arp]
                for k in range(int(length * 2)):
                    score.note(6, t + k * .5, .9, arp[k % len(arp)], 62 - (k % 2) * 8)

    # Mélodie
    if kind == "A":
        play_melody(score, 1, melody, bar0, 92, transpose)  # marimba / xylophone
    elif kind == "B":
        play_melody(score, 2, melody, bar0, 84, transpose, legato=1.0)  # flûte
    else:  # A' : clarinette + marimba à l'octave, contre-chant en cordes
        play_melody(score, 2, melody, bar0, 82, transpose, legato=1.0)
        play_melody(score, 1, melody, bar0, 70, transpose, octave=1)
        counter = A_COUNTER if chords is A_CHORDS else None
        if counter:
            play_melody(score, 7, counter, bar0, 58, transpose, legato=1.0)

    # Scintillement : célesta en début de phrase.
    for b in (0, 4):
        first = next(p for p, _ in melody[b] if p is not None)
        score.note(8, (bar0 + b) * 4, 1.5, first + transpose + 12, 66)


def drums(score, bars, energy, bar0=0):
    for b in range(bars):
        t = (bar0 + b) * 4
        if energy == 0:
            for k in range(8):
                score.note(9, t + k * .5, .1, SHAKER, 46 if k % 2 else 60)
            if b % 2 == 1:
                score.note(9, t + 3, .1, HI_WOOD, 70)
                score.note(9, t + 3.5, .1, LO_WOOD, 60)
            score.note(9, t, .2, KICK, 58)
            score.note(9, t + 2, .2, KICK, 46)
        elif energy == 1:
            for k in range(8):
                score.note(9, t + k * .5, .1, SHAKER, 50 if k % 2 else 66)
            score.note(9, t, .2, KICK, 70)
            score.note(9, t + 2, .2, KICK, 60)
            score.note(9, t + 1, .2, SIDE_STICK, 62)
            score.note(9, t + 3, .2, SIDE_STICK, 66)
            if b % 4 == 3:
                score.note(9, t + 3.5, .1, TAMBOURINE, 70)
        else:
            for k in range(8):
                score.note(9, t + k * .5, .1, CLOSED_HAT, 58 if k % 2 else 74)
            score.note(9, t, .2, KICK, 94)
            score.note(9, t + 1.5, .2, KICK, 70)
            score.note(9, t + 2, .2, KICK, 88)
            score.note(9, t + 1, .2, CLAP, 82)
            score.note(9, t + 3, .2, CLAP, 86)
            score.note(9, t + 2, .1, TAMBOURINE, 60)
            if b % 8 == 0:
                score.note(9, t, .5, CRASH, 76)
            if energy >= 3 and b % 2 == 1:
                score.note(9, t + 3.5, .1, SNARE, 70)
                score.note(9, t + 3.75, .1, SNARE, 78)


def piece_loop(bpm, transpose, energy, mode, seed):
    """A · B · A' (24 mesures)."""
    s = Score(bpm, seed)
    if energy == 0:
        s.channel(1, MARIMBA, 104, 50, 50)
        s.channel(2, CLARINET, 92, 78, 56)
        s.channel(3, ACOUSTIC_BASS, 100, 64, 22)
        s.channel(4, PIZZ, 86, 40, 46)
        s.channel(5, SLOW_STRINGS, 70, 64, 70, 30)
        s.channel(6, HARP, 84, 88, 60)
        s.channel(7, STRINGS, 72, 30, 60)
        s.channel(8, CELESTA, 80, 96, 70)
    elif energy == 2:
        s.channel(1, XYLO, 104, 52, 46)
        s.channel(2, FLUTE, 96, 78, 52)
        s.channel(3, ACOUSTIC_BASS, 108, 64, 18)
        s.channel(4, PIZZ, 92, 40, 40)
        s.channel(5, BRASS, 66, 64, 50)
        s.channel(6, HARP, 84, 88, 56)
        s.channel(7, FRENCH_HORN, 80, 30, 56)
        s.channel(8, GLOCK, 78, 96, 62)
    else:
        s.channel(1, MARIMBA, 100, 52, 46)
        s.channel(2, OBOE, 94, 78, 52)
        s.channel(3, CONTRABASS, 112, 64, 24)
        s.channel(4, PIZZ, 94, 40, 40)
        s.channel(5, TREMOLO, 74, 64, 56)
        s.channel(6, HARP, 80, 88, 56)
        s.channel(7, FRENCH_HORN, 88, 30, 60)
        s.channel(8, CELESTA, 76, 96, 66)
        s.channel(10, TIMPANI, 96, 64, 40)

    a_mel, a_ch, b_mel, b_ch = A_MELODY, A_CHORDS, B_MELODY, B_CHORDS
    if mode == "minor":
        a_mel, a_ch = to_minor(A_MELODY, A_CHORDS), minor_chords(A_CHORDS)
        b_mel, b_ch = to_minor(B_MELODY, B_CHORDS), minor_chords(B_CHORDS)

    section(s, "A", a_mel, a_ch, 0, energy, transpose)
    section(s, "B", b_mel, b_ch, 8, energy, transpose)
    section(s, "A2", a_mel, a_ch, 16, energy, transpose)
    drums(s, 24, energy)
    if mode == "minor":
        # Timbales sur les temps forts, roulement en fin de phrase.
        per_bar = list(a_ch) + list(b_ch) + list(a_ch)
        for b in range(24):
            symbol = per_bar[b][0] if isinstance(per_bar[b], list) else per_bar[b]
            root = bass_note(symbol, low=41, transpose=transpose)
            s.note(10, b * 4, .5, root, 86)
            if b % 8 == 7:
                for k in range(8):
                    s.note(10, b * 4 + 2 + k * .25, .2, root, 60 + k * 5)
    return s, 24 * 4


# ── Jingles ──────────────────────────────────────────────────────────────────
def sting(bpm, length_beats, build, seed=11):
    s = Score(bpm, seed)
    build(s)
    return s, length_beats


def motif(s, ch, t, transpose=0, vel=96, octave=0):
    for pitch, dur in [(72, .5), (69, .5), (65, .5), (69, .5), (72, 1), (77, 1)]:
        s.note(ch, t, dur * .95, pitch + transpose + 12 * octave, vel)
        t += dur
    return t


def build_welcome(s):
    s.channel(1, CELESTA, 96, 50, 80)
    s.channel(2, HARP, 92, 80, 80)
    s.channel(5, SLOW_STRINGS, 76, 64, 90)
    s.channel(3, ACOUSTIC_BASS, 90, 64, 30)
    for k, p in enumerate([53, 57, 60, 65, 69, 72, 77, 81]):
        s.note(2, k * .25, 3, p, 60 + k * 3)
    t = motif(s, 1, 2.0, vel=88, octave=0)
    s.chord(5, 2, 7, [60, 65, 69, 72], 64)
    s.note(3, 2, 5, 41, 82)
    s.chord(2, t, 4, [65, 69, 72, 77], 74, spread=.12)


def build_anticipation(s):
    s.channel(5, TREMOLO, 100, 64, 60)
    s.channel(10, TIMPANI, 100, 64, 40)
    s.channel(7, FRENCH_HORN, 88, 40, 60)
    for k in range(6):
        s.chord(5, k * 1.0, 1.0, [60 + k, 64 + k, 67 + k], 60 + k * 8)
    for k in range(24):
        s.note(10, k * .25, .2, 43, 50 + k * 3)
    s.chord(7, 6, 1.4, [60, 64, 67, 70], 100)


def build_bonus_trigger(s):
    s.channel(1, GLOCK, 100, 50, 60)
    s.channel(7, BRASS, 100, 64, 50)
    s.channel(3, ACOUSTIC_BASS, 100, 64, 20)
    for k, p in enumerate([72, 77, 81, 84]):
        s.note(1, k * .25, .4, p, 100)
        s.note(7, k * .25, .25, p - 12, 92)
    s.chord(7, 1, 1.4, [65, 69, 72, 77], 112)
    s.note(3, 1, 1.4, 41, 104)
    s.note(9, 1, 1, CRASH, 96)
    s.note(9, 1, .2, KICK, 110)


def build_bonus_transition(s):
    s.channel(2, HARP, 100, 64, 80)
    s.channel(5, STRINGS, 92, 64, 70)
    s.channel(1, XYLO, 96, 50, 50)
    s.channel(7, FRENCH_HORN, 92, 40, 60)
    s.channel(3, ACOUSTIC_BASS, 100, 64, 20)
    for k in range(16):
        s.note(2, k * .125, 1.5, 55 + [0, 2, 4, 5, 7, 9, 11][k % 7] + 12 * (k // 7), 70 + k * 2)
    s.chord(5, 0, 2, [55, 59, 62], 60)
    s.chord(5, 2, 4.5, [55, 62, 67, 71], 84)
    t = motif(s, 1, 2, transpose=2, vel=96)
    s.chord(7, 2, 4, [55, 59, 62], 80)
    s.note(3, 2, 3, 43, 96)
    s.note(9, 2, 1, CRASH, 80)
    s.note(9, 2, .2, KICK, 96)


def build_extra_spins(s):
    s.channel(1, XYLO, 104, 50, 50)
    s.channel(4, PIZZ, 96, 40, 50)
    s.channel(7, BRASS, 92, 70, 50)
    for k, p in enumerate([67, 71, 74, 79, 83, 86]):
        s.note(1, k * .167, .3, p, 96)
    s.chord(4, 1, .3, [55, 59, 62, 67], 100)
    s.chord(7, 1.1, 1.2, [67, 71, 74, 79], 104)
    s.note(9, 1.1, 1, SPLASH, 90)
    s.note(9, 1.1, .2, KICK, 100)


def build_super_wild(s):
    """Arrivée du Super Wild : un scintillement court, pas une fanfare.

    Il signale un symbole RARE sans interrompre le jeu : arpège de glockenspiel
    montant, harpe en écho, triangle ouvert — environ une seconde.
    """
    s.channel(1, GLOCK, 100, 50, 70)
    s.channel(2, HARP, 92, 78, 80)
    s.channel(5, CELESTA, 88, 40, 70)
    for k, p in enumerate([77, 81, 84, 89, 93]):
        s.note(1, k * .1, .6, p, 92 + k * 4)
        s.note(2, k * .1 + .05, .8, p - 12, 70)
    s.chord(5, .5, 1.2, [89, 93, 96], 78)
    s.note(9, .5, 1.5, OPEN_TRIANGLE, 84)


def build_bud_bloom(level):
    """Éclosion d'un bourgeon de charge : trois notes qui montent et un éclat.

    `level` 0 à 3 : chaque charge monte d'un cran (quarte), la quatrième sonne
    la plus haute — la progression vers le Bonus s'entend.
    """
    def build(s):
        transpose = [0, 2, 5, 7][level]
        s.channel(1, CELESTA, 104, 50, 70)
        s.channel(2, HARP, 96, 78, 80)
        s.channel(5, GLOCK, 92 + 4 * level, 40, 60)
        for k, p in enumerate([72, 77, 81]):
            s.note(1, k * .12, .5, p + transpose, 96 + 6 * level)
        s.chord(2, .36, 1.2, [77 + transpose, 81 + transpose, 84 + transpose], 84, spread=.04)
        s.note(5, .36, .8, 89 + transpose, 90 + 6 * level)
    return build


def build_win_rollup(s):
    """Roulement du compteur de gain — une mesure en boucle.

    Doubles croches de glockenspiel et marimba sur l'arpège de fa majeur,
    shaker léger : le « compteur qui défile » des machines, dans le thème.
    """
    s.channel(1, GLOCK, 92, 46, 40)
    s.channel(4, MARIMBA, 96, 82, 40)
    pattern = [77, 81, 84, 89, 84, 81, 79, 84, 77, 81, 84, 89, 91, 89, 84, 81]
    for k, p in enumerate(pattern):
        s.note(1, k * .25, .2, p, 78 + (12 if k % 4 == 0 else 0))
        if k % 2 == 0:
            s.note(4, k * .25, .2, p - 12, 70)
        s.note(9, k * .25, .1, SHAKER, 46 + (10 if k % 2 == 0 else 0))


def build_bonus_end(s):
    s.channel(2, CLARINET, 90, 70, 70)
    s.channel(5, SLOW_STRINGS, 84, 64, 80, 20)
    s.channel(6, HARP, 88, 90, 80)
    s.channel(3, CONTRABASS, 96, 64, 40)
    s.channel(1, CELESTA, 80, 40, 80)
    progression = [("F", 0), ("Dm", 2), ("Gm7", 4), ("C7", 6), ("F", 8)]
    for symbol, t in progression:
        s.chord(5, t, 2 if t < 8 else 6, voicing(symbol, low=57), 70)
        s.note(3, t, 2 if t < 8 else 6, bass_note(symbol, low=29), 80)
        arp = voicing(symbol, low=60)
        for k in range(4 if t < 8 else 6):
            s.note(6, t + k * .5, 1.5, arp[k % len(arp)] + (12 if k >= len(arp) else 0), 60)
    line = [(72, 1), (69, .5), (65, .5), (74, 1), (72, 1), (70, 1), (67, 1), (72, 1.5), (70, .5), (69, 4)]
    t = 0
    for pitch, dur in line:
        s.note(2, t, dur, pitch, 78)
        t += dur
    s.note(1, 8, 4, 77, 70)


def build_return_base(s):
    s.channel(1, CELESTA, 96, 50, 70)
    s.channel(4, PIZZ, 94, 40, 50)
    s.channel(3, ACOUSTIC_BASS, 90, 64, 30)
    for k, p in enumerate([84, 81, 77, 72]):
        s.note(1, k * .25, .5, p, 84)
    s.chord(4, 1, .4, [53, 57, 60, 65], 90)
    s.note(3, 1, 1.5, 41, 86)
    s.chord(1, 1.5, 2, [65, 69, 72], 70, spread=.08)


def build_win(level, bars):
    """Fanfare de gain : `bars` mesures, la dernière tenue (accord final).

    Le nombre de mesures et le tempo sont choisis pour que l'accord final tombe
    ~3 s avant la fin de la durée du panneau (`winLevelMap.ts`) : la musique
    se CONCLUT au lieu d'être coupée.
    """
    def build(s):
        transpose = [0, 2, 3, 5][level]
        s.channel(1, XYLO if level < 2 else GLOCK, 104, 50, 50)
        s.channel(2, TRUMPET, 96, 70, 56)
        s.channel(7, BRASS, 92, 40, 56)
        s.channel(5, STRINGS, 96, 64, 64)
        s.channel(3, ACOUSTIC_BASS if level < 2 else CONTRABASS, 104, 64, 24)
        s.channel(4, PIZZ, 92, 30, 46)
        s.channel(10, TIMPANI, 100, 64, 40)
        if level >= 2:
            s.channel(6, CHOIR, 80, 64, 80)
        progression = (["F", "Bb", "C7", "F"] + ["Dm", "Bb", "C7"])[: bars - 1] + ["F"]
        for b, symbol in enumerate(progression):
            t = b * 4
            last = b == len(progression) - 1
            s.note(3, t, 4 if last else 1.8, bass_note(symbol, transpose=transpose), 100)
            if not last:
                s.note(3, t + 2, 1.8, fifth(symbol, transpose=transpose), 90)
            s.chord(5, t, 4 if not last else 6, voicing(symbol, low=60, transpose=transpose), 76 + 6 * level)
            if not last:
                for beat in (1, 3):
                    s.chord(4, t + beat, .25, voicing(symbol, low=55, transpose=transpose), 80)
                for k in range(8):
                    s.note(9, t + k * .5, .1, CLOSED_HAT if level else SHAKER, 66)
                s.note(9, t, .2, KICK, 96)
                s.note(9, t + 2, .2, KICK, 84)
                s.note(9, t + 1, .2, CLAP, 80)
                s.note(9, t + 3, .2, CLAP, 84)
            else:
                s.chord(7, t, 5, voicing(symbol, low=55, transpose=transpose), 108)
                s.chord(2, t, 5, [p + 12 for p in voicing(symbol, low=60, transpose=transpose)[:2]], 104)
                s.note(9, t, 2, CRASH, 100)
                s.note(10, t, 1, bass_note(symbol, low=41, transpose=transpose), 110)
                if level >= 2:
                    s.chord(6, t, 6, voicing(symbol, low=60, transpose=transpose), 90)
        # Le motif, en fanfare, puis sa réponse à l'octave.
        motif(s, 2, 0, transpose=transpose, vel=100)
        motif(s, 1, 0, transpose=transpose, vel=90, octave=1)
        if bars > 4:
            motif(s, 2, 8, transpose=transpose + 5, vel=104)
            motif(s, 1, 8, transpose=transpose + 5, vel=92, octave=1)
        if bars > 6:
            # Max Win : le thème revient à l'octave, puis une montée de caisse
            # claire sur deux mesures avant l'accord final.
            motif(s, 2, 16, transpose=transpose, vel=108, octave=1)
            motif(s, 7, 20, transpose=transpose + 5, vel=104)
            end = (len(progression) - 1) * 4
            for k in range(32):
                s.note(9, end - 8 + k * .25, .1, SNARE, 50 + int(k * 2.2))
        if level >= 2:
            for k in range(16):
                s.note(10, (len(progression) - 1) * 4 - 2 + k * .125, .1, bass_note("C", low=41, transpose=transpose), 60 + k * 3)
    return build


# ── Rendu ────────────────────────────────────────────────────────────────────
# Niveaux RMS visés (dBFS), relevés sur les morceaux du site qu'on remplace
# (base −32,7, bonus −23,4, big win −26,2…) puis rapprochés : la boucle Base du
# site était nettement plus basse que le reste, sans raison musicale.
LEVELS = {
    "music_base": -25.0, "music_bonus": -23.5, "music_bonus_intense": -23.0,
    "sting_welcome": -24.0, "sting_anticipation": -24.0, "sting_bonus_trigger": -23.0,
    "sting_bonus_transition": -23.5, "sting_extra_spins": -23.0, "sting_super_wild": -26.0,
    "bud_bloom_1": -25.0, "bud_bloom_2": -24.5, "bud_bloom_3": -24.0, "bud_bloom_4": -23.5,
    "win_rollup": -27.0, "sting_bonus_end": -25.0,
    "sting_return_base": -24.5, "win_big": -24.0, "win_mega": -23.5, "win_epic": -23.0,
    "win_max": -22.5,
}

def render(fluidsynth, soundfont, score, repeat, length, path, gain):
    with tempfile.TemporaryDirectory() as tmp:
        mid = os.path.join(tmp, "piece.mid")
        raw = os.path.join(tmp, "piece.wav")
        score.write_midi(mid, repeat=repeat, length=length)
        subprocess.run(
            [fluidsynth, "-ni", "-q", "-g", str(gain), "-r", str(RATE),
             "-o", "synth.reverb.room-size=0.62", "-o", "synth.reverb.damp=0.35",
             "-o", "synth.reverb.width=0.9", "-o", "synth.reverb.level=0.55",
             "-o", "synth.chorus.level=1.2",
             "-F", raw, "-T", "wav", soundfont, mid],
            check=True,
        )
        with wave.open(raw, "rb") as handle:
            frames = np.frombuffer(handle.readframes(handle.getnframes()), dtype=np.int16)
        return frames.reshape(-1, 2).astype(np.float32) / 32768


def finish(audio, path, rms_db, peak_db=-1.0):
    """Normalise sur le niveau MOYEN (RMS), plafonné par le pic.

    Le niveau vise celui des musiques qu'on remplace : la banque mélange ces
    morceaux à des effets sonores calibrés pour lui, et une musique 15 dB plus
    forte les écraserait.
    """
    rms = np.sqrt(np.mean(audio ** 2)) or 1
    gain = 10 ** (rms_db / 20) / rms
    peak = np.abs(audio).max() * gain
    if peak > 10 ** (peak_db / 20):
        gain *= 10 ** (peak_db / 20) / peak
    audio = audio * gain
    data = (audio * 32767).clip(-32768, 32767).astype(np.int16)
    with wave.open(path, "wb") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(RATE)
        handle.writeframes(data.tobytes())
    return len(audio) / RATE


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fluidsynth", required=True)
    parser.add_argument("--soundfont", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    loops = {
        "music_base": (100, 0, 0, "major", 3),
        "music_bonus": (120, 2, 2, "major", 5),
        "music_bonus_intense": (132, 0, 3, "minor", 9),
    }
    # Roulement du compteur de gain : une mesure, rendue trois fois, la mesure
    # centrale gardée — même raccord sans clic que les musiques.
    score, beats = sting(150, 4, build_win_rollup)
    audio = render(args.fluidsynth, args.soundfont, score, 3, beats, None, 0.5)
    samples = int(round(beats * int(60_000_000 / 150) / 1_000_000 * RATE))
    seconds = finish(audio[samples: 2 * samples], os.path.join(args.out, "win_rollup.wav"), rms_db=LEVELS["win_rollup"])
    print(f"{'win_rollup':24s} {seconds:6.2f} s  boucle")

    for name, (bpm, transpose, energy, mode, seed) in loops.items():
        score, beats = piece_loop(bpm, transpose, energy, mode, seed)
        audio = render(args.fluidsynth, args.soundfont, score, 3, beats, None, 0.5)
        # Durée RÉELLEMENT rendue : le tempo MIDI est en microsecondes
        # entières par noire. Couper sur 60/bpm décalait le raccord de
        # quelques échantillons — un clic audible à chaque tour.
        samples = int(round(beats * int(60_000_000 / bpm) / 1_000_000 * RATE))
        loop = audio[samples: 2 * samples]
        seconds = finish(loop, os.path.join(args.out, f"{name}.wav"), rms_db=LEVELS[name])
        print(f"{name:24s} {seconds:6.2f} s  boucle")

    stings = {
        "sting_welcome": (88, 12, build_welcome, 5.5),
        "sting_anticipation": (100, 8, build_anticipation, 4.4),
        "sting_bonus_trigger": (120, 4, build_bonus_trigger, 2.1),
        "sting_bonus_transition": (110, 8, build_bonus_transition, 4.6),
        "sting_extra_spins": (124, 4, build_extra_spins, 2.1),
        "sting_super_wild": (120, 4, build_super_wild, 1.4),
        "bud_bloom_1": (132, 4, build_bud_bloom(0), 1.3),
        "bud_bloom_2": (132, 4, build_bud_bloom(1), 1.3),
        "bud_bloom_3": (132, 4, build_bud_bloom(2), 1.3),
        "bud_bloom_4": (132, 4, build_bud_bloom(3), 1.3),
        "sting_bonus_end": (92, 12, build_bonus_end, 7.8),
        "sting_return_base": (96, 4, build_return_base, 2.5),
        # Durées = `presentDuration` de `winLevelMap.ts` (big 7,5 s — partagé par
        # super —, mega 10 s, epic 12 s, max 16 s) ; accord final ~3 s avant.
        "win_big": (106, 16, build_win(0, 3), 7.5),
        "win_mega": (104, 20, build_win(1, 4), 10.0),
        "win_epic": (132, 28, build_win(2, 6), 12.0),
        "win_max": (132, 36, build_win(3, 8), 16.0),
    }
    for name, (bpm, beats, build, target) in stings.items():
        score, _ = sting(bpm, beats, build)
        audio = render(args.fluidsynth, args.soundfont, score, 1, beats, None, 0.55)
        # Durée calée sur celle de l'ancien jingle (panneaux, mixage), avec un
        # fondu de sortie sur la dernière demi-seconde.
        n = int(target * RATE)
        if len(audio) < n:
            audio = np.vstack([audio, np.zeros((n - len(audio), 2), np.float32)])
        audio = audio[:n]
        fade = int(0.5 * RATE)
        audio[-fade:] *= np.linspace(1, 0, fade)[:, None]
        seconds = finish(audio, os.path.join(args.out, f"{name}.wav"), rms_db=LEVELS[name])
        print(f"{name:24s} {seconds:6.2f} s")


if __name__ == "__main__":
    main()
