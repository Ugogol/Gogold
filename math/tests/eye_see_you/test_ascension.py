"""Ascension d'EYE SEE YOU : crans de l'œil, montée de palier, plafond, Éclipse.

La règle pure (`esy_ascension.advance`) se teste sur des listes de Scatters
écrites à la main ; les rounds complets tournent dans un processus séparé,
comme `test_incrust.py` (voir `conftest.py`).
"""

import json
import os
import subprocess
import sys

import pytest

from tests.eye_see_you.conftest import GAME_PATH, _load, esy_game_config, esy_game_events

from src.state.books import Book

esy_ascension = _load("esy_ascension")

MATH_PATH = os.path.abspath(os.path.join(GAME_PATH, "..", ".."))
RULES = {"of": 3, "max_tier_ups": 2, "tier_up_spins": 3, "top_spins": 2}


def meter(notches=0, tier="eveil", tier_ups=0):
    return {"notches": notches, "tier": tier, "tier_ups": tier_ups}


def cells(count, start=0):
    return [(reel, 0) for reel in range(start, start + count)]


# ── Règle pure ─────────────────────────────────────────────────────────────


def test_01_la_config_du_jeu_porte_la_regle_et_l_echelle_des_paliers():
    config = esy_game_config.GameConfig()
    assert config.eye_meter == RULES
    assert tuple(config.fs_tiers[n] for n in sorted(config.fs_tiers)) == esy_ascension.LADDER
    # La relance du sample est neutralisée : plus aucune entrée `freegame`.
    assert list(config.freespin_triggers) == [config.basegame_type]


def test_02_chaque_scatter_allume_un_cran_en_une_seule_etape():
    state = meter()
    assert esy_ascension.advance(state, [], RULES) == []
    assert esy_ascension.advance(state, cells(1), RULES) == [
        {"step": "meter", "notches": 1, "positions": [(0, 0)]}
    ]
    # Le compteur traverse les spins : 1 + 1 = 2, sans montée.
    assert esy_ascension.advance(state, cells(1, 3), RULES) == [
        {"step": "meter", "notches": 2, "positions": [(3, 0)]}
    ]
    assert state == meter(2)


def test_03_trois_crans_montent_d_un_palier_et_le_compteur_repart_a_zero():
    state = meter(2)
    steps = esy_ascension.advance(state, cells(1), RULES)
    assert steps == [
        {"step": "meter", "notches": 3, "positions": [(0, 0)]},
        {"step": "tierUp", "from": "eveil", "to": "convergence", "spins": 3, "positions": [(0, 0)]},
        {"step": "meter", "notches": 0, "positions": []},
    ]
    assert state == meter(0, "convergence", 1)


def test_04_un_spin_peut_remplir_l_oeil_puis_le_rallumer():
    state = meter(2, "convergence", 1)
    steps = esy_ascension.advance(state, cells(2), RULES)
    assert [(s["step"], s.get("notches"), s.get("to")) for s in steps] == [
        ("meter", 3, None),
        ("tierUp", None, "eclipse"),
        ("meter", 0, None),
        ("meter", 1, None),
    ]
    assert steps[3]["positions"] == [(1, 0)]
    assert state == meter(1, "eclipse", 2)


def test_05_au_plus_deux_montees_par_round():
    state = meter()
    steps = esy_ascension.advance(state, cells(5) + cells(4), RULES)
    fills = [s for s in steps if s["step"] != "meter"]
    assert [(s["step"], s["spins"]) for s in fills] == [("tierUp", 3), ("tierUp", 3), ("retrigger", 2)]
    assert state == meter(0, "eclipse", 2)
    # Plafond atteint hors d'Éclipse (règle défensive) : plus de montée, +2 free spins.
    state = meter(2, "convergence", 2)
    steps = esy_ascension.advance(state, cells(1), RULES)
    assert steps[1] == {"step": "retrigger", "spins": 2, "positions": [(0, 0)]}
    assert state["tier"] == "convergence"


def test_06_en_eclipse_l_oeil_plein_donne_deux_free_spins_sans_montee():
    state = meter(0, "eclipse", 0)
    steps = esy_ascension.advance(state, cells(3), RULES)
    assert steps[1] == {"step": "retrigger", "spins": 2, "positions": cells(3)}
    assert state == meter(0, "eclipse", 0)


# ── Events ─────────────────────────────────────────────────────────────────


def test_07_events_au_format_du_book():
    class State:
        pass

    state = State()
    state.book = Book(0, "test")
    state.tot_fs = 11
    esy_game_events.eye_meter_event(state, 2, 3, [(1, 3)])
    esy_game_events.tier_up_event(state, "eveil", "convergence", 3)
    esy_game_events.eye_retrigger_event(state, [(0, 0), (4, 4)])
    assert state.book.events == [
        {"index": 0, "type": "eyeMeter", "notches": 2, "of": 3, "positions": [{"reel": 1, "row": 4}]},
        {"index": 1, "type": "tierUp", "from": "eveil", "to": "convergence", "extraSpins": 3, "totalFs": 11},
        {
            "index": 2,
            "type": "freeSpinRetrigger",
            "totalFs": 11,
            "positions": [{"reel": 0, "row": 1}, {"reel": 4, "row": 5}],
        },
    ]


# ── Rounds complets (processus séparé) ─────────────────────────────────────

ROUNDS_SCRIPT = """
import json, sys
sys.path[:0] = [sys.argv[1], sys.argv[2]]
from game_config import GameConfig
from gamestate import GameState
state = GameState(GameConfig())
out = []
for mode in ("eveil", "convergence", "eclipse"):
    state.betmode, state.criteria = mode, "freegame"
    for sim in range(int(sys.argv[3])):
        state.run_spin(sim)
        out.append({"mode": mode, "events": state.book.events})
print(json.dumps(out))
"""


@pytest.fixture(scope="module")
def rounds():
    done = subprocess.run(
        [sys.executable, "-c", ROUNDS_SCRIPT, GAME_PATH, MATH_PATH, "60"],
        cwd=MATH_PATH,
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(done.stdout.strip().splitlines()[-1])


def free_spins(events):
    """Découpe les events des free spins : une liste par `updateFreeSpin`."""
    spins = []
    for event in events:
        if event["type"] == "updateFreeSpin":
            spins.append([])
        if event["type"] == "freeSpinEnd":
            break
        if spins:
            spins[-1].append(event)
    return spins


def test_08_les_crans_comptent_les_scatters_visibles_de_chaque_free_spin(rounds):
    for round_ in rounds:
        notches = 0
        for spin in free_spins(round_["events"]):
            if any(e["type"] == "wincap" for e in spin):
                break  # le plafond clôt le round : ce spin n'allume rien
            reveal = next(e for e in spin if e["type"] == "reveal")
            scatters = sorted(
                (reel, row)
                for reel, column in enumerate(reveal["board"])
                for row, cell in enumerate(column)
                if cell["name"] == "S" and 0 < row < len(column) - 1
            )
            lit = []
            for event in spin:
                if event["type"] == "eyeMeter":
                    assert event["of"] == 3
                    lit += [(p["reel"], p["row"]) for p in event["positions"]]
                    notches = (notches + len(event["positions"])) if event["positions"] else 0
                    assert event["notches"] == notches <= 3
                    if notches == 3:
                        notches = 0
            assert lit == scatters


def test_09_montee_plus_trois_free_spins_et_palier_suivi(rounds):
    ladder = ["eveil", "convergence", "eclipse"]
    seen = {"tierUp": 0, "freeSpinRetrigger": 0}
    for round_ in rounds:
        tier, total, ups = round_["mode"], None, 0
        for event in round_["events"]:
            if event["type"] == "freeSpinTrigger":
                total = event["totalFs"]
            elif event["type"] == "updateFreeSpin":
                assert event["tier"] == tier and event["total"] == total
            elif event["type"] == "tierUp":
                assert event["from"] == tier and ladder.index(event["to"]) == ladder.index(tier) + 1
                assert event["extraSpins"] == 3 and event["totalFs"] == total + 3
                tier, total, ups = event["to"], event["totalFs"], ups + 1
                seen["tierUp"] += 1
            elif event["type"] == "freeSpinRetrigger":
                # Œil plein sans montée : seulement en Éclipse ou après deux montées.
                assert tier == "eclipse" or ups == 2
                assert event["totalFs"] == total + 2 and len(event["positions"]) >= 1
                total = event["totalFs"]
                seen["freeSpinRetrigger"] += 1
        assert ups <= 2
        if round_["mode"] == "eclipse":
            assert ups == 0
    assert seen["tierUp"] > 0 and seen["freeSpinRetrigger"] > 0


def test_10_le_profil_de_pouvoirs_et_les_emplacements_suivent_le_palier(rounds):
    config = esy_game_config.GameConfig()
    climbed = 0
    for round_ in rounds:
        tier = round_["mode"]
        for spin in free_spins(round_["events"]):
            tier = next(e for e in spin if e["type"] == "updateFreeSpin")["tier"]
            profile = config.power_profiles[tier]
            climbed += tier != round_["mode"]
            for event in spin:
                if event["type"] == "powers":
                    assert len(event["impacts"]) <= max(profile["follets"])
                    kinds = {impact["power"] for impact in event["impacts"]}
                    assert len(kinds) <= (3 if profile.get("all_powers") else max(profile["kinds"]))
                elif event["type"] == "incrust":
                    # L'incrustation suit le palier atteint sur ce spin même.
                    after = [e for e in spin if e["type"] == "tierUp"]
                    slots_tier = after[-1]["to"] if after else tier
                    assert len(event["wilds"]) <= config.power_profiles[slots_tier]["incrust_slots"]
    assert climbed > 0  # l'échantillon contient des spins joués après une montée
