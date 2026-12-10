"""Braise incrustée d'EYE SEE YOU : incrustation, emplacements, ravivage, fin du bonus.

Les règles pures (`esy_powers.incrust`, `esy_powers.resolve`) se testent sur des
grilles écrites à la main. Les rounds complets tournent dans un processus
séparé : le gamestate importe `game_config`, `gamestate`… par leur nom, et ces
noms désignent déjà les modules de BITE BLOOM dans le processus de pytest (voir
`conftest.py`).
"""

import json
import os
import random
import subprocess
import sys

import pytest

import esy_powers
import esy_ways
from tests.eye_see_you.conftest import GAME_PATH, PAYTABLE, esy_game_events, neutral_board, place

from src.state.books import Book

WILD = "W"
MATH_PATH = os.path.abspath(os.path.join(GAME_PATH, "..", ".."))


def grid_of(board, mults):
    return {"names": board, "mults": dict(mults), "splits": set(), "marks": []}


def wins_of(board, mults):
    return esy_ways.evaluate(board, mults, set(), [], PAYTABLE)["wins"]


# ── Incrustation ───────────────────────────────────────────────────────────


def test_01_seul_un_wild_traverse_par_une_voie_payante_s_incruste():
    board = place(neutral_board(), [(0, 0), (2, 0)], "H1")
    # (1, 0) relie H1 ; (4, 4) est hors de toute voie (aucun H1 ni Wild en C4).
    place(board, [(1, 0), (4, 4)], WILD)
    mults = {(1, 0): 5, (4, 4): 8}
    wins = wins_of(board, mults)
    assert wins
    assert esy_powers.incrust(grid_of(board, mults), wins, {}, 3) == {(1, 0): 5}


def test_02_sans_gain_aucun_wild_ne_s_incruste_et_les_incrustes_restent():
    # Aucun Wild en C1 : aucune voie ne part. (3, 0) est l'incrusté d'un spin précédent.
    board = place(neutral_board(), [(3, 0), (4, 4)], WILD)
    mults = {(3, 0): 3, (4, 4): 5}
    assert wins_of(board, mults) == []
    assert esy_powers.incrust(grid_of(board, mults), [], {(3, 0): 3}, 2) == {(3, 0): 3}


def test_03_plafond_d_emplacements_plus_forts_multiplicateurs_puis_colonne_a_gauche():
    board = place(neutral_board(), [(0, row) for row in range(5)], "H1")
    place(board, [(4, 0)], "H1")
    wilds = {(1, 0): 5, (2, 1): 8, (3, 2): 5, (1, 3): 2}
    place(board, list(wilds), WILD)
    wins = wins_of(board, wilds)
    assert {(p["reel"], p["row"]) for w in wins for p in w["positions"]} >= set(wilds)
    grid = grid_of(board, wilds)
    assert esy_powers.incrust(grid, wins, {}, 1) == {(2, 1): 8}
    # ×5 à égalité en C2 et en C4 : la colonne la plus à gauche l'emporte.
    assert esy_powers.incrust(grid, wins, {}, 2) == {(1, 0): 5, (2, 1): 8}
    assert esy_powers.incrust(grid, wins, {}, 3) == {(1, 0): 5, (2, 1): 8, (3, 2): 5}


def test_04_un_incruste_plus_faible_cede_sa_place():
    board = place(neutral_board(), [(0, 0), (2, 0)], "H1")
    place(board, [(1, 0), (3, 3)], WILD)
    mults = {(1, 0): 10, (3, 3): 2}  # (3, 3) : incrusté plus tôt, ×2
    wins = wins_of(board, mults)
    assert esy_powers.incrust(grid_of(board, mults), wins, {(3, 3): 2}, 1) == {(1, 0): 10}


def test_05_event_incrust_nouveaux_et_liberes_au_format_du_book():
    class State:
        pass

    state = State()
    state.book = Book(0, "test")
    esy_game_events.incrust_event(state, {(0, 1): 3}, {(0, 1): 3})
    assert state.book.events == []  # rien ne change : aucun event
    esy_game_events.incrust_event(state, {(3, 3): 2, (0, 1): 3}, {(0, 1): 3, (1, 0): 10})
    assert state.book.events[0] == {
        "index": 0,
        "type": "incrust",
        "wilds": [{"reel": 0, "row": 2, "multiplier": 3}, {"reel": 1, "row": 1, "multiplier": 10, "new": True}],
        "released": [{"reel": 3, "row": 4, "multiplier": 2}],
    }


# ── Ravivage ───────────────────────────────────────────────────────────────

REVIVE = {"wild_mults": {8: 1}, "revive": 1.0, "stack": 0.0}


def test_06_ravivage_additif():
    board = place(neutral_board(), [(1, 2)], WILD)
    result = esy_powers.resolve(random.Random(0), ["braise"], board, REVIVE, {(1, 2): 5})
    assert result["impacts"] == [{"power": "braise", "reel": 1, "row": 2, "multiplier": 13, "revive": True}]
    assert result["mults"] == {(1, 2): 13}


def test_07_ravivage_plafonne_a_x50_et_wild_au_plafond_exclu():
    board = place(neutral_board(), [(1, 2), (3, 0)], WILD)
    result = esy_powers.resolve(random.Random(0), ["braise"], board, REVIVE, {(1, 2): 45, (3, 0): 50})
    assert result["impacts"][0]["multiplier"] == esy_powers.MAX_WILD_MULT == 50
    assert (result["impacts"][0]["reel"], result["impacts"][0]["row"]) == (1, 2)
    # Le seul incrusté est au plafond : la Braise pose un nouveau Wild.
    result = esy_powers.resolve(random.Random(0), ["braise"], board, REVIVE, {(3, 0): 50})
    impact = result["impacts"][0]
    assert "revive" not in impact and board[impact["reel"]][impact["row"]] != WILD


def test_08_deux_braises_ne_ravivent_pas_deux_fois_le_meme_wild():
    board = place(neutral_board(), [(1, 2)], WILD)
    result = esy_powers.resolve(random.Random(0), ["braise", "braise"], board, REVIVE, {(1, 2): 5})
    first, second = result["impacts"]
    assert first["revive"] and "revive" not in second
    assert (second["reel"], second["row"]) != (1, 2)


def test_09_sans_incruste_le_tirage_reste_celui_d_avant():
    """Aucun tirage de ravivage sans incrusté : la suite aléatoire ne bouge pas."""
    profile = {"wild_mults": {2: 1, 5: 1}, "revive": 1.0, "stack": 0.0}
    for seed in range(50):
        a = esy_powers.resolve(random.Random(seed), ["braise", "scission"], neutral_board(), profile)
        b = esy_powers.resolve(random.Random(seed), ["braise", "scission"], neutral_board(), profile, {})
        assert a == b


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
        out.append({"mode": mode, "events": state.book.events, "left": len(state.incrusted)})
print(json.dumps(out))
"""


def play_rounds(count):
    done = subprocess.run(
        [sys.executable, "-c", ROUNDS_SCRIPT, GAME_PATH, MATH_PATH, str(count)],
        cwd=MATH_PATH,
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(done.stdout.strip().splitlines()[-1])


@pytest.fixture(scope="module")
def rounds():
    return play_rounds(40)


def test_10_le_reveal_montre_les_incrustes_et_rien_d_autre(rounds):
    slots = {"eveil": 1, "convergence": 2, "eclipse": 3}
    seen = 0
    for round_ in rounds:
        current = {}
        # Les emplacements suivent le palier, qui peut monter (Ascension).
        tier = round_["mode"]
        for event in round_["events"]:
            if event["type"] == "tierUp":
                tier = event["to"]
            elif event["type"] == "reveal" and event["gameType"] == "freegame":
                marked = {
                    (reel, row): cell["multiplier"]
                    for reel, column in enumerate(event["board"])
                    for row, cell in enumerate(column)
                    if cell.get("incrust")
                }
                assert marked == current
                assert all(event["board"][r][w]["name"] == WILD for r, w in marked)
                seen += len(marked)
            elif event["type"] == "incrust":
                assert len(event["wilds"]) <= slots[tier]
                current = {(w["reel"], w["row"]): w["multiplier"] for w in event["wilds"]}
            elif event["type"] == "freeSpinEnd":
                current = {}
    assert seen > 0  # l'échantillon contient bien des incrustés


def test_11_ravivage_additif_et_plafonne_dans_les_books(rounds):
    revived = 0
    for round_ in rounds:
        current = {}
        for event in round_["events"]:
            if event["type"] == "incrust":
                current = {(w["reel"], w["row"]): w["multiplier"] for w in event["wilds"]}
            elif event["type"] == "powers":
                for impact in event["impacts"]:
                    if impact.get("revive"):
                        before = current[(impact["reel"], impact["row"])]
                        assert before < impact["multiplier"] <= 50
                        revived += 1
    assert revived > 0


def test_12_remise_a_zero_en_fin_de_bonus(rounds):
    for round_ in rounds:
        types = [event["type"] for event in round_["events"]]
        assert round_["left"] == 0
        end = types.index("freeSpinEnd")
        assert "incrust" not in types[end:]
        base_reveal = round_["events"][types.index("reveal")]
        assert not any(cell.get("incrust") for column in base_reveal["board"] for cell in column)


def test_13_determinisme_sur_graine(rounds):
    again = play_rounds(40)
    assert again == rounds
