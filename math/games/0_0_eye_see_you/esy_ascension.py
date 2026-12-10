"""EYE SEE YOU — Ascension des free spins : l'œil qui se remplit de Scatters.

Règle (consensus du panel, remplace la relance du sample `0_0_ways`) :

  - chaque Scatter posé sur un free spin allume un CRAN du compteur du round ;
  - au troisième cran, le bonus MONTE d'un palier pour les spins restants
    (Éveil → Convergence → Éclipse) et gagne +3 free spins ; le compteur
    repart à zéro ;
  - au plus deux montées par round ; en Éclipse, ou après deux montées, trois
    crans ne donnent plus que +2 free spins, sans montée.

Pas de palier caché en v1. Ce module ne fait que compter : il ne tire rien, ne
touche ni au plateau ni au book. `game_executables.climb` applique les étapes
renvoyées (palier, free spins) et émet les events (`game_events`).

Le profil de pouvoirs et les emplacements d'incrustation suivent d'eux-mêmes :
ils se lisent dans `power_profiles[fs_tier]` à chaque spin.
"""

#: Échelle des paliers, du plus faible au plus fort.
LADDER = ("eveil", "convergence", "eclipse")


def advance(meter: dict, scatters: list, rules: dict) -> list:
    """Allume un cran par Scatter et renvoie les étapes à rejouer, dans l'ordre.

    `meter` : état du round, modifié en place — `notches` (crans allumés),
    `tier` (palier courant), `tier_ups` (montées déjà faites).
    `scatters` : cases des Scatters du spin, dans l'ordre où le joueur les
    voit (colonne puis ligne), pour que chaque cran désigne son Scatter.
    `rules` : `game_config.eye_meter` — `of` (crans d'un œil plein),
    `max_tier_ups`, `tier_up_spins`, `top_spins`.

    Étapes :
      {"step": "meter", "notches": n, "positions": [...]}  le compteur change ;
      {"step": "tierUp", "from": a, "to": b, "spins": k}   montée de palier ;
      {"step": "retrigger", "spins": k}                   œil plein sans montée.
    `positions` : les Scatters qui viennent d'allumer ces crans ; sur une
    montée ou une relance, ceux du spin qui ont rempli l'œil.

    Un œil plein est toujours suivi d'une étape `meter` à zéro, puis, si des
    Scatters du même spin restent, d'une étape avec leurs crans : le joueur
    voit le compteur se vider, puis repartir. Sans Scatter, aucune étape.
    """
    steps = []
    lit = []
    for cell in scatters:
        meter["notches"] += 1
        lit.append(cell)
        if meter["notches"] < rules["of"]:
            continue
        steps.append({"step": "meter", "notches": meter["notches"], "positions": lit})
        meter["notches"] = 0
        steps.append({**fill(meter, rules), "positions": lit})
        steps.append({"step": "meter", "notches": 0, "positions": []})
        lit = []
    if lit:
        # Crans allumés depuis le dernier œil plein (ou le début du spin) sans
        # le remplir : une seule étape les porte tous.
        steps.append({"step": "meter", "notches": meter["notches"], "positions": lit})
    return steps


def fill(meter: dict, rules: dict) -> dict:
    """Œil plein : montée d'un palier si elle reste permise, sinon free spins seuls."""
    rank = LADDER.index(meter["tier"])
    if rank + 1 < len(LADDER) and meter["tier_ups"] < rules["max_tier_ups"]:
        before, meter["tier"] = meter["tier"], LADDER[rank + 1]
        meter["tier_ups"] += 1
        return {"step": "tierUp", "from": before, "to": meter["tier"], "spins": rules["tier_up_spins"]}
    return {"step": "retrigger", "spins": rules["top_spins"]}
