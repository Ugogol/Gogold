"""Tirage et résolution des pouvoirs d'EYE SEE YOU, sur graines fixes."""

import random

import pytest

import esy_powers
import esy_ways
from tests.eye_see_you.conftest import PAYTABLE, neutral_board, place

SEEDS = range(400)

PROFILES = {
    "eveil": {
        "chance": 1.0,
        "follets": {1: 1, 2: 1},
        "kinds": {1: 1},
        "weights": {"braise": 5, "scission": 3, "contrechamp": 2},
        "wild_mults": {2: 1, 5: 1},
    },
    "convergence": {
        "chance": 1.0,
        "follets": {2: 1, 3: 1},
        "kinds": {1: 1, 2: 2},
        "weights": {"braise": 5, "scission": 3, "contrechamp": 2},
        "wild_mults": {2: 1, 5: 1},
        "stack": 1.0,
    },
    "eclipse": {
        "chance": 1.0,
        "follets": {4: 1},
        "all_powers": True,
        "weights": {"braise": 5, "scission": 3, "contrechamp": 2},
        "wild_mults": {10: 1, 25: 1},
    },
}


def plans(profile):
    return [esy_powers.draw_plan(random.Random(seed), profile) for seed in SEEDS]


def test_01_plan_dans_l_ordre_de_resolution_et_deux_follets_par_pouvoir_au_plus():
    for name, profile in PROFILES.items():
        for plan in plans(profile):
            assert plan == sorted(plan, key=esy_powers.POWERS.index), name
            assert len(plan) <= esy_powers.MAX_IMPACTS
            assert all(plan.count(power) <= 2 for power in esy_powers.POWERS)


def test_02_eveil_un_seul_pouvoir_un_ou_deux_follets():
    for plan in plans(PROFILES["eveil"]):
        assert 1 <= len(plan) <= 2 and len(set(plan)) == 1


def test_03_convergence_deux_pouvoirs_au_plus_deux_ou_trois_follets():
    found_pair = False
    for plan in plans(PROFILES["convergence"]):
        assert 2 <= len(plan) <= 3 and len(set(plan)) <= 2
        found_pair |= len(set(plan)) == 2
    assert found_pair


def test_04_eclipse_quatre_follets_et_les_trois_pouvoirs():
    for plan in plans(PROFILES["eclipse"]):
        assert len(plan) == 4 and set(plan) == set(esy_powers.POWERS)


def test_05_sans_chance_aucun_follet():
    profile = {**PROFILES["eveil"], "chance": 0.0}
    assert all(plan == [] for plan in plans(profile))


def test_06_cibles_eligibles():
    board = place(neutral_board(), [(0, 0), (2, 2), (4, 4)], "S")
    for seed in SEEDS:
        rng = random.Random(seed)
        result = esy_powers.resolve(rng, ["braise", "braise", "scission", "contrechamp"], board, PROFILES["eclipse"])
        braised = [(i["reel"], i["row"]) for i in result["impacts"] if i["power"] == "braise"]
        assert len(set(braised)) == len(braised)  # deux Braise : deux cases
        for impact in result["impacts"]:
            cell = (impact["reel"], impact["row"])
            assert board[cell[0]][cell[1]] != "S"  # aucun pouvoir ne touche un Scatter
            if impact["power"] == "braise":
                assert result["names"][cell[0]][cell[1]] == "W"
                assert result["mults"][cell] == impact["multiplier"] in (10, 25)
            if impact["power"] == "contrechamp":
                assert cell[0] == 4 and result["names"][4][cell[1]] not in ("W", "S")
        assert [i["power"] for i in result["impacts"]] == ["braise", "braise", "scission", "contrechamp"]


def test_07_scission_peut_couper_le_wild_de_braise():
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["braise", "scission"], neutral_board(), PROFILES["convergence"])
        braise, scission = result["impacts"]
        assert (braise["reel"], braise["row"]) == (scission["reel"], scission["row"])
        assert (braise["reel"], braise["row"]) in result["splits"]


def test_08_une_case_se_decoupe_au_plus_une_fois():
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["scission", "scission"], neutral_board(), PROFILES["eveil"])
        cells = [(i["reel"], i["row"]) for i in result["impacts"]]
        assert len(cells) == 2 and len(set(cells)) == 2


def test_09_contrechamp_sans_h_ni_l_en_c5_ne_part_pas():
    board = place(neutral_board(), [(4, row) for row in range(5)], "S")
    result = esy_powers.resolve(random.Random(1), ["contrechamp"], board, PROFILES["eveil"])
    assert result["impacts"] == [] and result["marks"] == []


# ── Ciblage productif (`aim`) ──────────────────────────────────────────────

AIM = {"braise": 1.0, "scission": 1.0, "contrechamp": 1.0}


def aiming(profile_name, **overrides):
    return {**PROFILES[profile_name], "aim": AIM, **overrides}


def test_10_braise_qui_vise_cree_ou_allonge_une_voie():
    # H1 en C1 et C2 : seul un Wild en C3 crée une voie (le plateau neutre n'en
    # offre aucune autre, voir `conftest.FILLERS`).
    board = place(neutral_board(), [(0, 0), (1, 3)], "H1")
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["braise"], board, aiming("eveil"), paytable=PAYTABLE)
        (impact,) = result["impacts"]
        assert impact["reel"] == 2
        assert esy_ways.evaluate(result["names"], result["mults"], set(), [], PAYTABLE)["totalWin"] > 0


def test_11_braise_qui_vise_allonge_une_voie_existante():
    # H1 sur C1 à C3 (voie de 3) : un Wild en C4 l'allonge à 4.
    board = place(neutral_board(), [(0, 0), (1, 1), (2, 2)], "H1")
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["braise"], board, aiming("eveil"), paytable=PAYTABLE)
        assert result["impacts"][0]["reel"] == 3


def test_12_scission_qui_vise_coupe_une_case_de_voie_payante():
    paying = [(0, 0), (1, 4), (2, 1)]
    board = place(neutral_board(), paying, "H2")
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["scission"], board, aiming("eveil"), paytable=PAYTABLE)
        assert (result["impacts"][0]["reel"], result["impacts"][0]["row"]) in paying


def test_13_contrechamp_qui_vise_marque_un_depart_de_lecture_inverse_qui_paie():
    # H2 en C5, C4 et C3 (inverse de 3) ; H3 sur les cinq colonnes : sa lecture
    # inverse de 5 est déjà payée par la voie standard, elle n'est pas utile.
    board = place(neutral_board(), [(4, 2), (3, 0), (2, 4)], "H2")
    board = place(board, [(reel, 1) for reel in range(5)], "H3")
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["contrechamp"], board, aiming("eveil"), paytable=PAYTABLE)
        assert result["marks"] == [(4, 2)]
        assert any(w["meta"]["direction"] == "reverse" for w in esy_ways.evaluate(
            result["names"], result["mults"], set(), result["marks"], PAYTABLE)["wins"])


def test_14_sans_case_utile_le_follet_part_quand_meme_au_hasard():
    targets = set()
    for seed in SEEDS:
        result = esy_powers.resolve(random.Random(seed), ["braise"], neutral_board(), aiming("eveil"), paytable=PAYTABLE)
        (impact,) = result["impacts"]
        targets.add((impact["reel"], impact["row"]))
    assert len(targets) > 10


def test_15_viser_garde_une_part_d_aleatoire():
    board = place(neutral_board(), [(0, 0), (1, 3)], "H1")
    profile = {**PROFILES["eveil"], "aim": {"braise": 0.6}}
    reels = [
        esy_powers.resolve(random.Random(seed), ["braise"], board, profile, paytable=PAYTABLE)["impacts"][0]["reel"]
        for seed in SEEDS
    ]
    aimed = reels.count(2) / len(reels)
    # 0,6 de visée + 0,4 × 5/25 de hasard sur C3 ≈ 0,68.
    assert 0.6 < aimed < 0.76


def test_16_un_profil_sans_visee_ne_tire_rien_de_plus():
    board = place(neutral_board(), [(0, 0), (1, 3)], "H1")
    for seed in SEEDS:
        plain = esy_powers.resolve(random.Random(seed), ["braise", "scission"], board, PROFILES["convergence"])
        zero = esy_powers.resolve(
            random.Random(seed), ["braise", "scission"], board,
            {**PROFILES["convergence"], "aim": {"braise": 0, "scission": 0}}, paytable=PAYTABLE,
        )
        assert plain == zero


def test_17_viser_demande_la_table_de_gains():
    with pytest.raises(ValueError):
        esy_powers.resolve(random.Random(0), ["braise"], neutral_board(), aiming("eveil"))
