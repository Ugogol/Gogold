"""Outils communs aux tests d'EYE SEE YOU (plateaux écrits à la main).

Les modules testés (`esy_ways`, `esy_powers`) sont chargés PAR LEUR CHEMIN,
sans toucher `sys.path` : pytest importe tous les `conftest.py` à la collecte,
et un dossier de jeu ajouté en tête de `sys.path` ferait résoudre les imports
tardifs d'un autre jeu (`game_optimization`…) vers les modules homonymes
d'EYE SEE YOU — c'est arrivé à `tests/bite_bloom/test_criteria.py`.
"""

import importlib.util
import os
import sys

GAME_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "games", "0_0_eye_see_you"))


def _load(name, alias=None):
    """Charge `<jeu>/<name>.py`, enregistré sous `alias` (par défaut `name`)."""
    alias = alias or name
    spec = importlib.util.spec_from_file_location(alias, os.path.join(GAME_PATH, f"{name}.py"))
    module = importlib.util.module_from_spec(spec)
    sys.modules[alias] = module
    spec.loader.exec_module(module)
    return module


esy_ways = _load("esy_ways")
esy_powers = _load("esy_powers")
#: Les modules au nom générique du SDK (`game_events`, `game_config`) existent
#: dans chaque jeu : un alias préfixé évite qu'ils masquent ceux de BITE BLOOM.
#: Ni l'un ni l'autre n'importe de module de jeu, seulement `src`.
esy_game_events = _load("game_events", "esy_game_events")
esy_game_config = _load("game_config", "esy_game_config")

#: Remplissage sans aucune voie : L2, L3 et L4 alternent sans jamais occuper
#: trois colonnes de suite à la même rangée… ni ailleurs (vérifié par le test 00).
FILLERS = ("L2", "L3", "L4")


def neutral_board():
    """Plateau 5 × 5 sans voie : chaque code manque dans une colonne sur trois."""
    return [[FILLERS[reel % 3]] * 5 for reel in range(5)]


def place(board, cells, name):
    """Pose `name` sur des cases `(reel, row)`."""
    for reel, row in cells:
        board[reel][row] = name
    return board


#: Tarifs d'exemple, distincts du jeu, pour des totaux faciles à lire.
PAYTABLE = {
    (3, "H1"): 1, (4, "H1"): 10, (5, "H1"): 100,
    (3, "H2"): 1, (4, "H2"): 2, (5, "H2"): 5,
    (3, "H3"): 1, (4, "H3"): 2, (5, "H3"): 5,
    (3, "H4"): 1, (4, "H4"): 2, (5, "H4"): 5,
    (3, "L1"): 1, (4, "L1"): 2, (5, "L1"): 5,
    (3, "L2"): 1, (4, "L2"): 2, (5, "L2"): 5,
    (3, "L3"): 1, (4, "L3"): 2, (5, "L3"): 5,
    (3, "L4"): 1, (4, "L4"): 2, (5, "L4"): 5,
}
