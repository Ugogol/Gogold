"""Génère les Books canoniques de BITE BLOOM.

Ce ne sont PAS des simulations : chaque book est produit par le vrai
`GameState.run_spin`, mais avec un plateau imposé ou un numéro de simulation
fixé. Relancer ce script redonne exactement les mêmes fichiers.

Ils servent de référence commune entre le Math et le frontend, et seront
injectés dans le Debug Playground à l'étape suivante.

    python games/0_0_bite_bloom/make_books.py     (depuis math/)
"""

import json
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from game_config import GameConfig  # noqa: E402
from gamestate import GameState  # noqa: E402

#: Dossier volontairement nommé `canonical_books` et non `books` : la règle
#: `**/books/*` de `math/.gitignore` vise les sorties de simulation et
#: exclurait ces fichiers, qui eux doivent être versionnés.
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "canonical_books")

#: Symboles de remplissage. Quatre valeurs suffisent pour qu'aucune case voisine
#: ne se ressemble : le plateau ne contient alors aucune connexion.
FILLERS = ("L1", "L2", "L3", "L4")


def neutral_board():
    """Plateau 5x5 sans la moindre connexion."""
    return [[FILLERS[(reel + 2 * row) % 4] for row in range(5)] for reel in range(5)]


def place(board, positions, name):
    for reel, row in positions:
        board[reel][row] = name
    return board


def new_game(mode, criteria):
    state = GameState(GameConfig())
    state.betmode = mode
    state.criteria = criteria
    return state


def forced_book(board, features=None, seed=0, mode="base", criteria="basegame", sim=0):
    """Un spin joué sur un plateau imposé."""
    state = new_game(mode, criteria)
    state.force(boards=[board], features=features, seed=seed)
    # `force` fixe la graine ; `run_spin` la refixe sur le numéro de simulation.
    state.run_spin(sim, simulation_seed=seed)
    return state.book.to_json()


def simulated_book(mode, criteria, sim, features=None):
    """Un spin joué normalement, dont le numéro fixe la graine."""
    state = new_game(mode, criteria)
    if features:
        state.force(features=features, seed=sim)
    state.run_spin(sim)
    return state.book.to_json()


def find_sim(mode, criteria, predicate, candidates=range(400), features=None):
    """Premier numéro de simulation satisfaisant un critère de forme.

    La recherche est déterministe et le numéro retenu est écrit dans le fichier
    produit : le book reste reproductible sans rejouer la recherche.

    Aucun book n'est écarté pour son contenu : un book qui atteint le plafond
    de gain porte un event `wincap` que le Math produit légitimement. Si le
    contrat frontend ne le déclare pas encore, la synchronisation le signalera —
    c'est un manque à combler côté frontend, pas un book à cacher.
    """
    for sim in candidates:
        book = simulated_book(mode, criteria, sim, features=features)
        types = [event["type"] for event in book["events"]]
        if predicate(types, book):
            return sim, book
    raise RuntimeError("aucune simulation ne satisfait le critère")


def count(types, name):
    return types.count(name)


def build():
    """Construit les douze books canoniques."""
    books = {}

    def triggers_super(book):
        """Le Bonus déclenché est-il un SUPER Bonus ?

        Se lit sur le drapeau `super` de l'event, seule source qui le dise. Le
        déduire de la présence d'un `SW` sur le plateau serait faux : un Super
        Wild peut apparaître sans jamais atteindre sa quatrième connexion.
        """
        return any(
            event["type"] == "freeSpinTrigger" and event.get("super")
            for event in book["events"]
        )

    # ── Base Game ───────────────────────────────────────────────────────────
    books["math-base-no-win"] = forced_book(neutral_board())

    cluster = place(neutral_board(), [(0, 0), (0, 1), (1, 0), (1, 1)], "H1")
    books["math-simple-cluster"] = forced_book(cluster, seed=1)

    wild_cluster = place(place(neutral_board(), [(0, 0), (0, 1), (1, 0)], "H1"), [(1, 1)], "W")
    books["math-wild-connection"] = forced_book(wild_cluster, seed=1)

    sim, book = find_sim(
        "base",
        "basegame",
        lambda types, _: count(types, "tumbleBoard") >= 3 and "freeSpinTrigger" not in types,
    )
    books["math-multi-cascade"] = book

    def reaches_x4(_types, book):
        grids = [e["gridMultipliers"] for e in book["events"] if e["type"] == "updateGrid"]
        return bool(grids) and max(max(row) for row in grids[-1]) >= 4

    sim, book = find_sim("base", "basegame", reaches_x4)
    books["math-multipliers"] = book

    # Bonus ORDINAIRE, explicitement : le Super Wild étant assez dense, un
    # prédicat qui accepte n'importe quel `freeSpinTrigger` finirait par attraper
    # un Super Bonus — les deux scénarios deviendraient alors le même book, sans
    # que rien ne le signale. C'est arrivé.
    sim, book = find_sim(
        "base",
        "basegame",
        lambda types, book: "freeSpinTrigger" in types and not triggers_super(book),
    )
    books["math-bonus-trigger"] = book

    # SUPER BONUS — les 4 connexions d'un Super Wild, grille relevée d'un cran.
    #
    # Fenêtre bien plus large que celle des autres scénarios : depuis la
    # raréfaction du Super Wild (BR0/BR1), le Super Bonus naturel survient
    # environ une fois sur 1 250 spins bruts.
    sim, book = find_sim(
        "base",
        "basegame",
        lambda _types, book: triggers_super(book),
        candidates=range(30000),
    )
    books["math-super-bonus"] = book

    # ── Bonus ───────────────────────────────────────────────────────────────
    sim, book = find_sim(
        "bonus",
        "freegame",
        lambda types, _: "freeSpinRetrigger" not in types,
        candidates=range(600),
    )
    books["math-free-spins"] = book

    # ⚠️ FENÊTRE LARGE, ET C'EST NÉCESSAIRE. Un Bonus retrigge dans 8 % des cas :
    # sur 60 candidats la construction échoue déjà une fois sur cent cinquante,
    # et surtout elle dépend de l'alignement de la séquence aléatoire. Toute
    # modification du Math — même sans rapport avec le Bonus — décale cette
    # séquence et peut faire disparaître le seul candidat de la fenêtre. C'est
    # exactement ce qui s'est produit en ajoutant le Super Wild.
    sim, book = find_sim(
        "bonus",
        "freegame",
        lambda types, book: "freeSpinRetrigger" in types and not triggers_super(book),
        candidates=range(600),
    )
    books["math-retrigger"] = book

    # ── Features ────────────────────────────────────────────────────────────
    for name, feature in (
        ("math-rage", "rage"),
        ("math-snake", "wildSnake"),
        ("math-split", "wildSplit"),
    ):
        sim, book = find_sim(
            "bonus",
            "freegame",
            lambda types, _: count(types, "wildFeature") == 1,
            candidates=range(600),
            features=[feature],
        )
        books[name] = book

    return books


def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    books = build()

    index = []
    for name, book in books.items():
        path = os.path.join(OUTPUT_DIR, name + ".json")
        with open(path, "w", encoding="utf-8") as handle:
            json.dump(book, handle, indent=1)
            handle.write("\n")
        index.append(
            {
                "name": name,
                "events": len(book["events"]),
                "payoutMultiplier": book["payoutMultiplier"],
            }
        )
        print(f"{name:24} {len(book['events']):4} events   payout {book['payoutMultiplier']}")

    # FUSION, PAS REMPLACEMENT.
    #
    # `freeze_balancing.py` écrit dans le MÊME index les books qu'il extrait des
    # populations pondérées (`v6-*`, `buy-*`), et ne touche qu'à ses propres
    # entrées. Réécrire l'index en bloc les effaçait silencieusement — et la
    # panne n'apparaissait qu'ensuite, côté frontend, sous la forme de treize
    # books « absents de canonical_books/index.json ». Rien, dans ce message, ne
    # reliait le problème à l'ordre dans lequel les deux scripts avaient tourné.
    index_path = os.path.join(OUTPUT_DIR, "index.json")
    merged = {"gameId": GameConfig().game_id, "books": []}
    if os.path.exists(index_path):
        with open(index_path, encoding="utf-8") as handle:
            merged = json.load(handle)

    ours = {entry["name"] for entry in index}
    kept = [book for book in merged.get("books", []) if book["name"] not in ours]
    merged["gameId"] = GameConfig().game_id
    merged["books"] = kept + index

    with open(index_path, "w", encoding="utf-8") as handle:
        json.dump(merged, handle, indent=1)
        handle.write("\n")


if __name__ == "__main__":
    main()
