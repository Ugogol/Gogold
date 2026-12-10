"""Attribution des gains d'EYE SEE YOU : `meta` explique le gain, sans le changer.

Le frontend affiche l'équation d'un gain (« ×5 · ×8 = ×40 ») à partir de
`meta.wildCols`, `meta.splitCells` et `meta.marked`. Ces tests vérifient que
ces champs suffisent à RECALCULER le gain : s'ils mentaient, l'équation affichée
contredirait le montant payé.
"""

import random

import esy_powers
import esy_ways
from tests.eye_see_you.conftest import PAYTABLE, esy_game_config, esy_game_events, neutral_board, place

from src.state.books import Book

WILD = "W"


def evaluate(board, mults=None, splits=(), marks=()):
    return esy_ways.evaluate(board, mults or {}, set(splits), list(marks), PAYTABLE)


def recompute(win, board):
    """Recalcule (voies, gain) d'une entrée à partir de `positions` et de `meta`.

    Les colonnes se lisent dans l'ordre de `positions` ; dans une colonne, les
    Wilds y apparaissent dans le même ordre que leurs multiplicateurs dans
    `wildCols`. Une case de `splitCells` compte deux fois.
    """
    meta = win["meta"]
    splits = {(cell["reel"], cell["row"]) for cell in meta["splitCells"]}
    columns = []
    for position in win["positions"]:
        cell = (position["reel"], position["row"])
        if not columns or columns[-1][0][0] != cell[0]:
            columns.append([])
        columns[-1].append(cell)
    assert len(columns) == win["kind"] == len(meta["wildCols"])

    ways = weight = wild_ways = wild_weight = 1
    for column, wild_mults in zip(columns, meta["wildCols"]):
        mults = list(wild_mults)
        count = col_weight = wild_count = col_wild_weight = 0
        for reel, row in column:
            copies = 2 if (reel, row) in splits else 1
            count += copies
            if board[reel][row] == WILD:
                mult = mults.pop(0)
                col_weight += copies * mult
                wild_count += copies
                col_wild_weight += copies * mult
            else:
                col_weight += copies
        assert mults == [], "un multiplicateur de wildCols sans Wild dans la colonne"
        ways *= count
        weight *= col_weight
        wild_ways *= wild_count
        wild_weight *= col_wild_weight
    if meta["direction"] == "forward":
        # Les voies faites uniquement de Wilds ne paient pas (esy_ways).
        ways -= wild_ways
        weight -= wild_weight
    return ways, round(PAYTABLE[(win["kind"], win["symbol"])] * weight, 2)


def assert_recomputes(result, board):
    for win in result["wins"]:
        assert recompute(win, board) == (win["meta"]["ways"], win["win"]), win


def test_01_deux_wilds_donnent_l_equation_x5_x8():
    board = place(neutral_board(), [(0, 0)], "H1")
    place(board, [(1, 0), (2, 0)], WILD)
    result = evaluate(board, mults={(1, 0): 5, (2, 0): 8})
    meta = result["wins"][0]["meta"]
    assert meta["wildCols"] == [[], [5], [8]]
    assert meta["splitCells"] == []
    assert "marked" not in meta
    assert_recomputes(result, board)


def test_02_un_wild_scinde_figure_une_fois_dans_wildcols_et_dans_splitcells():
    board = place(neutral_board(), [(0, 0), (2, 0)], "H1")
    place(board, [(1, 0)], WILD)
    result = evaluate(board, mults={(1, 0): 5}, splits=[(1, 0)])
    meta = result["wins"][0]["meta"]
    assert meta["wildCols"] == [[], [5], []]
    assert meta["splitCells"] == [{"reel": 1, "row": 0}]
    assert_recomputes(result, board)


def test_03_voie_inverse_marked_et_colonnes_dans_l_ordre_de_lecture():
    # Exemple théorique à 50 000× du document (p. 3).
    board = neutral_board()
    place(board, [(1, row) for row in range(5)], "H1")
    place(board, [(4, 2)], "H1")
    place(board, [(2, 1), (3, 3)], WILD)
    result = evaluate(board, mults={(2, 1): 25, (3, 3): 20}, splits=[(3, 3)], marks=[(4, 2)])
    reverse = [w for w in result["wins"] if w["meta"]["direction"] == "reverse"]
    meta = reverse[0]["meta"]
    assert meta["marked"] == {"reel": 4, "row": 2}
    assert meta["wildCols"] == [[], [20], [25], []]
    assert meta["splitCells"] == [{"reel": 3, "row": 3}]
    assert_recomputes(result, board)


def test_04_case_scindee_puis_marquee():
    board = place(neutral_board(), [(2, 0), (3, 0), (4, 0)], "H1")
    result = evaluate(board, splits=[(4, 0)], marks=[(4, 0)])
    meta = result["wins"][0]["meta"]
    assert meta["marked"] == {"reel": 4, "row": 0}
    assert meta["splitCells"] == [{"reel": 4, "row": 0}]
    assert_recomputes(result, board)


def test_05_grilles_tirees_au_hasard_avec_les_trois_pouvoirs():
    """Grilles et pouvoirs tirés sur graines fixes : chaque gain se recalcule."""
    codes = ["H1", "H2", "L1", "L2", "S"]
    profile = {
        "chance": 1.0,
        "follets": {4: 1},
        "all_powers": True,
        "weights": {"braise": 5, "scission": 3, "contrechamp": 2},
        "wild_mults": {2: 1, 5: 1, 25: 1},
        "stack": 0.5,
    }
    checked = 0
    for seed in range(300):
        rng = random.Random(seed)
        names = [[rng.choice(codes) for _ in range(5)] for _ in range(5)]
        plan = esy_powers.draw_plan(rng, profile)
        grid = esy_powers.resolve(rng, plan, names, profile)
        result = esy_ways.evaluate(grid["names"], grid["mults"], grid["splits"], grid["marks"], PAYTABLE)
        assert_recomputes(result, grid["names"])
        checked += len(result["wins"])
    assert checked > 300  # l'échantillon contient bien des gains à vérifier


def test_06_win_info_decale_les_cases_de_meta_comme_positions():
    board = place(neutral_board(), [(2, 0), (3, 0), (4, 0)], "H1")
    result = evaluate(board, splits=[(4, 0)], marks=[(4, 0)])
    book = Book(0, "test")
    book.add_event({"index": 0, "type": "winInfo", "wins": result["wins"]})

    class State:
        pass

    state = State()
    state.book = book
    esy_game_events.pad_win_info_meta(state, 0)
    meta = book.events[0]["wins"][0]["meta"]
    assert meta["marked"] == {"reel": 4, "row": 1}
    assert meta["splitCells"] == [{"reel": 4, "row": 1}]
    # Les données internes du spin ne sont pas touchées (le book en a une copie).
    assert result["wins"][0]["meta"]["marked"] == {"reel": 4, "row": 0}


def test_07_update_free_spin_porte_le_palier():
    book = Book(0, "test")
    book.add_event({"index": 0, "type": "updateFreeSpin", "amount": 2, "total": 8})

    class State:
        pass

    state = State()
    state.book = book
    state.fs_tier = "convergence"
    esy_game_events.tier_freespin_event(state, 0)
    assert book.events[0] == {"index": 0, "type": "updateFreeSpin", "amount": 2, "total": 8, "tier": "convergence"}


def test_08_le_biais_wincap_reste_dans_les_valeurs_de_chaque_palier():
    """Un book biaisé doit rester un résultat possible du palier non biaisé."""
    config = esy_game_config.GameConfig()
    for tier, profile in config.power_profiles.items():
        bias = config.wincap_power_bias[tier]
        assert set(bias["follets"]) <= set(profile["follets"])
        assert set(bias["wild_mults"]) <= set(profile["wild_mults"])
        if "kinds" in bias:
            assert set(bias["kinds"]) <= set(profile["kinds"])
        if profile["stack"] == 0:
            assert "stack" not in bias
