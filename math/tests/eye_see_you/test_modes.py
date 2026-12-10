"""Modes Chance de bonus (`chance`) et Face-à-face (`faceaface`) d'EYE SEE YOU.

La configuration se lit directement ; les rounds complets tournent dans un
processus séparé, comme `test_ascension.py` (voir `conftest.py`).
"""

import json
import os
import subprocess
import sys

import pytest

from tests.eye_see_you.conftest import GAME_PATH, esy_game_config

MATH_PATH = os.path.abspath(os.path.join(GAME_PATH, "..", ".."))


def modes():
    return {mode.get_name(): mode for mode in esy_game_config.GameConfig().bet_modes}


def criteria(mode):
    return [distribution.get_criteria() for distribution in mode.get_distributions()]


# Les conditions d'une distribution se lisent par `_conditions` : `Distribution`
# (SDK) n'a pas d'accesseur public, et le SDK lui-même les lit ainsi
# (`GeneralGameState.get_current_distribution_conditions`).


# ── Configuration ──────────────────────────────────────────────────────────


def test_01_le_jeu_de_base_vise_et_s_anime_plus_souvent():
    base = esy_game_config.GameConfig().power_profiles["base"]
    assert base["chance"] == 0.12
    assert base["aim"] == {"braise": 0.6, "scission": 0.5, "contrechamp": 0.6}


def test_02_chance_de_bonus_est_un_mode_a_activer_au_meme_jeu_que_la_base():
    all_modes = modes()
    base, chance = all_modes["base"], all_modes["chance"]
    assert chance.get_cost() == 2.0
    assert chance.get_feature() and not chance.get_buybonus()
    assert (chance.get_rtp(), chance.get_wincap()) == (base.get_rtp(), base.get_wincap())
    assert criteria(chance) == criteria(base)
    # Une seule variable : les conditions de chaque distribution sont celles
    # de la base (mêmes rouleaux, mêmes follets) ; seul le quota de bonus monte.
    for ours, theirs in zip(chance.get_distributions(), base.get_distributions()):
        assert ours._conditions == theirs._conditions
    quota = {d.get_criteria(): d.get_quota() for d in chance.get_distributions()}
    base_quota = {d.get_criteria(): d.get_quota() for d in base.get_distributions()}
    assert quota["freegame"] == pytest.approx(3 * base_quota["freegame"])


def test_03_face_a_face_est_un_achat_d_un_spin_sans_scatter():
    config = esy_game_config.GameConfig()
    duel = modes()["faceaface"]
    assert duel.get_buybonus() and not duel.get_feature()
    assert duel.get_wincap() == config.wincap == 50000
    assert criteria(duel) == ["wincap", "basegame"]
    for distribution in duel.get_distributions():
        conditions = distribution._conditions
        assert conditions["power_tier"] == "faceaface"
        assert conditions["no_scatter"] and not conditions["force_freegame"]
    profile = config.power_profiles["faceaface"]
    assert profile["follets"] == {4: 1} and profile["all_powers"]
    assert profile["wild_mults"] == {5: 4, 10: 4, 15: 3, 25: 2, 50: 1}
    assert profile["stack"] == 0.5 and profile["aim"] == config.power_profiles["base"]["aim"]


# ── Rounds complets (processus séparé) ─────────────────────────────────────

ROUNDS_SCRIPT = """
import json, sys
sys.path[:0] = [sys.argv[1], sys.argv[2]]
from game_config import GameConfig
from gamestate import GameState
state = GameState(GameConfig())
out = []
for mode, crit, sims in (("faceaface", "basegame", int(sys.argv[3])), ("faceaface", "wincap", 2),
                         ("chance", "basegame", int(sys.argv[3]))):
    state.betmode, state.criteria = mode, crit
    for sim in range(sims):
        state.run_spin(sim)
        out.append({"mode": mode, "criteria": crit, "payout": state.final_win, "events": state.book.events})
print(json.dumps(out))
"""


@pytest.fixture(scope="module")
def rounds():
    done = subprocess.run(
        [sys.executable, "-c", ROUNDS_SCRIPT, GAME_PATH, MATH_PATH, "60"],
        capture_output=True,
        text=True,
        check=True,
        cwd=MATH_PATH,
    )
    return json.loads(done.stdout.strip().splitlines()[-1])


def test_04_face_a_face_un_seul_spin_sans_aucun_scatter_visible(rounds):
    duels = [r for r in rounds if r["mode"] == "faceaface"]
    for round_ in duels:
        types = [event["type"] for event in round_["events"]]
        assert types.count("reveal") == 1 and "freeSpinTrigger" not in types
        reveal = round_["events"][0]
        # Rangées de padding comprises : le joueur les voit au bord de la grille.
        assert all(symbol["name"] != "S" for reel in reveal["board"] for symbol in reel)


def test_05_face_a_face_joue_quatre_follets_et_les_trois_pouvoirs(rounds):
    for round_ in (r for r in rounds if r["mode"] == "faceaface"):
        (powers,) = [event for event in round_["events"] if event["type"] == "powers"]
        assert {impact["power"] for impact in powers["impacts"]} <= {"braise", "scission", "contrechamp"}
        assert 3 <= len(powers["impacts"]) <= 4  # un Contrechamp sans cible ne part pas
        for impact in powers["impacts"]:
            if impact["power"] == "braise":
                assert impact["multiplier"] in (5, 10, 15, 25, 50)


def test_06_face_a_face_atteint_le_plafond_en_un_spin(rounds):
    capped = [r for r in rounds if r["mode"] == "faceaface" and r["criteria"] == "wincap"]
    assert capped and all(r["payout"] == 50000 for r in capped)


def test_07_chance_de_bonus_garde_les_follets_de_la_base(rounds):
    for round_ in (r for r in rounds if r["mode"] == "chance"):
        for event in round_["events"]:
            if event["type"] == "powers":
                assert len(event["impacts"]) <= 2
                assert len({impact["power"] for impact in event["impacts"]}) == 1
