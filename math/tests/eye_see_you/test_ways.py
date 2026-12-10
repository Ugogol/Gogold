"""Voies d'EYE SEE YOU sur la grille finale — exemples du document de conception.

Document : `source-assets/eye-see-you/mechanic/STARE_BACK_Mecanique.pdf`.
"""

import esy_ways
from tests.eye_see_you.conftest import PAYTABLE, neutral_board, place


def evaluate(board, mults=None, splits=(), marks=()):
    return esy_ways.evaluate(board, mults or {}, set(splits), list(marks), PAYTABLE)


def test_00_plateau_neutre_sans_voie():
    assert evaluate(neutral_board()) == {"totalWin": 0, "wins": []}


def test_01_exemple_du_document_quatre_voies_de_trois():
    board = place(neutral_board(), [(0, 0), (0, 1), (1, 2), (2, 3), (2, 4)], "H2")
    result = evaluate(board)
    assert [(w["symbol"], w["kind"], w["meta"]["ways"]) for w in result["wins"]] == [("H2", 3, 4)]
    assert result["totalWin"] == 4


def test_02_la_voie_paie_a_sa_longueur_maximale_seulement():
    board = place(neutral_board(), [(0, 0), (0, 1), (1, 2), (2, 3), (2, 4), (3, 0)], "H2")
    result = evaluate(board)
    # Les quatre voies s'allongent à quatre colonnes ; aucun paiement de leur préfixe.
    assert [(w["kind"], w["meta"]["ways"]) for w in result["wins"]] == [(4, 4)]
    assert result["totalWin"] == 4 * PAYTABLE[(4, "H2")]


def test_03_wilds_de_colonnes_differentes_se_multiplient():
    board = place(neutral_board(), [(0, 0)], "H1")
    place(board, [(1, 0), (2, 0)], "W")
    result = evaluate(board, mults={(1, 0): 5, (2, 0): 8})
    win = result["wins"][0]
    assert (win["symbol"], win["kind"], win["meta"]["ways"]) == ("H1", 3, 1)
    assert win["win"] == 40 * PAYTABLE[(3, "H1")]


def test_04_une_voie_faite_uniquement_de_wilds_ne_paie_pas():
    # C1 à C3 entièrement Wild, C4 sans aucun code : chaque voie possible ne
    # traverse que des Wilds, aucune ne contient d'occurrence naturelle.
    wilds = [(reel, row) for reel in range(3) for row in range(5)]
    board = place(neutral_board(), wilds, "W")
    place(board, [(3, row) for row in range(5)], "S")
    result = evaluate(board, mults={cell: 2 for cell in wilds})
    assert result["totalWin"] == 0


def test_05_l_occurrence_naturelle_peut_etre_hors_de_c1():
    board = place(neutral_board(), [(0, 0), (1, 0)], "W")
    place(board, [(2, 0)], "H1")
    result = evaluate(board, mults={(0, 0): 2, (1, 0): 3})
    # (Les Wilds relient aussi les L4 naturels de C3 du remplissage.)
    h1 = [w for w in result["wins"] if w["symbol"] == "H1"]
    assert [(w["kind"], w["meta"]["ways"]) for w in h1] == [(3, 1)]
    assert h1[0]["win"] == 6 * PAYTABLE[(3, "H1")]


def test_06_un_wild_x5_scinde_donne_deux_voies_a_x5():
    board = place(neutral_board(), [(0, 0), (2, 0)], "H1")
    place(board, [(1, 0)], "W")
    result = evaluate(board, mults={(1, 0): 5}, splits=[(1, 0)])
    win = result["wins"][0]
    assert win["meta"]["ways"] == 2
    assert win["win"] == 2 * 5 * PAYTABLE[(3, "H1")]


def test_07_une_case_naturelle_scindee_compte_deux_occurrences():
    board = place(neutral_board(), [(0, 0), (1, 0), (2, 0)], "H3")
    result = evaluate(board, splits=[(1, 0)])
    assert result["wins"][0]["meta"]["ways"] == 2


def test_08_contrechamp_lit_de_c5_vers_c3():
    board = place(neutral_board(), [(2, 0), (3, 0), (4, 0)], "H1")
    assert evaluate(board)["totalWin"] == 0
    result = evaluate(board, marks=[(4, 0)])
    win = result["wins"][0]
    assert (win["symbol"], win["kind"], win["meta"]["direction"]) == ("H1", 3, "reverse")
    assert result["totalWin"] == PAYTABLE[(3, "H1")]


def test_09_une_case_scindee_puis_marquee_fournit_deux_departs():
    board = place(neutral_board(), [(2, 0), (3, 0), (4, 0)], "H1")
    result = evaluate(board, splits=[(4, 0)], marks=[(4, 0)])
    assert result["wins"][0]["meta"]["ways"] == 2


def test_10_une_voie_de_cinq_dans_les_deux_sens_paie_une_seule_fois():
    board = place(neutral_board(), [(reel, 0) for reel in range(5)], "H1")
    result = evaluate(board, marks=[(4, 0)])
    assert [(w["kind"], w["meta"]["direction"]) for w in result["wins"]] == [(5, "forward")]
    assert result["totalWin"] == PAYTABLE[(5, "H1")]


def test_11_les_trois_pouvoirs_peuvent_donner_zero():
    # C1 ne contient que L1 ; Wild ×5 scindé en C2 ; C3 sans L1 ; L3 marqué en
    # C5 alors que C4 ne contient ni L3 ni Wild.
    board = neutral_board()
    place(board, [(0, row) for row in range(5)], "L1")
    place(board, [(1, 0)], "W")
    place(board, [(2, 0), (2, 1)], "H2")
    place(board, [(2, 2), (2, 3)], "H3")
    place(board, [(2, 4)], "H4")
    assert board[4][2] == "L3" and "L3" not in board[3] and "W" not in board[3]
    result = evaluate(board, mults={(1, 0): 5}, splits=[(1, 0)], marks=[(4, 2)])
    assert result["totalWin"] == 0


def test_12_exemple_theorique_a_50000x():
    # Cinq H1 naturels en C2, H1 à marquer en C5, ni H1 ni Wild en C1, C3, C4.
    board = neutral_board()
    place(board, [(1, row) for row in range(5)], "H1")
    place(board, [(4, 2)], "H1")
    # Impacts 1 et 2 : Wild ×25 en C3, Wild ×20 en C4 ; impact 3 : le ×20 est
    # scindé ; impact 4 : le H1 de C5 est marqué.
    place(board, [(2, 1)], "W")
    place(board, [(3, 3)], "W")
    result = evaluate(board, mults={(2, 1): 25, (3, 3): 20}, splits=[(3, 3)], marks=[(4, 2)])
    reverse = [w for w in result["wins"] if w["meta"]["direction"] == "reverse"]
    assert [(w["symbol"], w["kind"], w["meta"]["ways"]) for w in reverse] == [("H1", 4, 10)]
    # 10 voies × 10× par voie × 20 × 25 = 50 000×
    assert reverse[0]["win"] == 50_000
