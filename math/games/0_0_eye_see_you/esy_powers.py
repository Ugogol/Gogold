"""EYE SEE YOU — tirage et résolution des pouvoirs d'un spin.

Règles : `source-assets/eye-see-you/mechanic/STARE_BACK_Mecanique.pdf`, p. 1, 2
et 4. Le résultat d'un spin fixe les pouvoirs, leurs cibles et les
multiplicateurs ; ils se résolvent dans l'ordre Braise, Scission, Contrechamp,
puis les voies se calculent sur la grille finale (`esy_ways.evaluate`).

  Braise       une case devient Wild, avec un multiplicateur ;
  Scission     une case est coupée en deux occurrences (au plus une fois) ; elle
               peut couper le Wild que Braise vient de poser ;
  Contrechamp  marque une case de C5 contenant un H ou un L : départ d'une
               lecture inverse.

En free spins, un Wild de Braise traversé par une voie payante s'INCRUSTE
(`incrust`) : il garde sa case et son multiplicateur jusqu'à la fin des free
spins du round, et une Braise peut le RAVIVER (`resolve`, `revive`).

Au plus quatre impacts par spin, un par follet. Chaque pouvoir dispose de DEUX
follets au plus : la scène en a deux par œil (`apps/eye-see-you/src/game/scene`).
Le palier (`profile`, `game_config.power_profiles`) fixe la fréquence, le nombre
de follets, les pouvoirs combinables et les multiplicateurs de Braise.

Ciblage « productif » (`profile["aim"]`, {pouvoir: probabilité}) : le Math,
et lui seul, décide qu'un follet vise une case UTILE plutôt qu'une case au
hasard (`aimed_braise`, `aimed_scission`, `aimed_contrechamp`). Il garde une
part d'aléatoire : un follet qui ne vise pas, ou qui ne trouve aucune case
utile, retombe sur le tirage uniforme. Le frontend rejoue la cible du book.

Aucune valeur n'est calibrée : premier modèle, RTP non optimisé.
"""

import esy_ways

POWERS = ("braise", "scission", "contrechamp")
FOLLETS_PER_POWER = 2
MAX_IMPACTS = 4
WILD = "W"
SCATTER = "S"
LAST_REEL = 4
#: Plafond du multiplicateur d'un Wild ravivé : les ravivages s'additionnent
#: (×5 puis +×8 donne ×13) sans jamais dépasser cette valeur.
MAX_WILD_MULT = 50


def pick(rng, table: dict):
    """Tirage pondéré dans {valeur: poids}."""
    values = list(table)
    return rng.choices(values, weights=[table[v] for v in values])[0]


def draw_plan(rng, profile: dict) -> list:
    """Pouvoir de chaque follet du spin, dans l'ordre de résolution. [] : aucun."""
    if rng.random() >= profile["chance"]:
        return []
    follets = min(pick(rng, profile["follets"]), MAX_IMPACTS)
    if profile.get("all_powers"):
        kinds = list(POWERS)
    else:
        count = min(pick(rng, profile["kinds"]), follets)
        pool = dict(profile["weights"])
        kinds = []
        while len(kinds) < count:
            kind = pick(rng, pool)
            kinds.append(kind)
            pool.pop(kind)
    # Chaque pouvoir retenu a au moins un follet, au plus FOLLETS_PER_POWER.
    plan = list(kinds)
    while len(plan) < follets:
        open_kinds = [k for k in kinds if plan.count(k) < FOLLETS_PER_POWER]
        if not open_kinds:
            break
        plan.append(rng.choice(open_kinds))
    return sorted(plan, key=POWERS.index)


def win_lengths(names, mults, splits, marks, paytable) -> dict:
    """Longueur de chaque voie payante d'une grille : {(code, sens, départ): colonnes}.

    Le départ distingue les voies inverses de deux cases marquées différentes ;
    il vaut None pour la lecture standard.
    """
    lengths = {}
    for win in esy_ways.evaluate(names, mults, splits, marks, paytable)["wins"]:
        marked = win["meta"].get("marked")
        start = (marked["reel"], marked["row"]) if marked else None
        lengths[(win["symbol"], win["meta"]["direction"], start)] = win["kind"]
    return lengths


def aimed_braise(options, names, mults, splits, marks, paytable) -> list:
    """Cases où un Wild CRÉE une voie payante ou en ALLONGE une.

    Chaque candidate est essayée sur une copie de la grille (Wild ×1 : le
    multiplicateur change la valeur d'une voie, jamais son existence ni sa
    longueur). Une voie qui gagne seulement des chemins à longueur égale ne
    compte pas : le follet doit changer ce que le joueur lit sur la grille.
    """
    before = win_lengths(names, mults, splits, marks, paytable)
    productive = []
    for reel, row in options:
        trial = [list(column) for column in names]
        trial[reel][row] = WILD
        after = win_lengths(trial, {**mults, (reel, row): 1}, splits, marks, paytable)
        if any(kind > before.get(key, 0) for key, kind in after.items()):
            productive.append((reel, row))
    return productive


def aimed_scission(options, names, mults, splits, marks, paytable) -> list:
    """Cases d'une voie payante : les couper double les chemins qui les traversent."""
    paying = {
        (position["reel"], position["row"])
        for win in esy_ways.evaluate(names, mults, splits, marks, paytable)["wins"]
        if win["win"] > 0
        for position in win["positions"]
    }
    return [cell for cell in options if cell in paying]


def aimed_contrechamp(options, names, mults, splits, paytable) -> list:
    """Cases de C5 dont la lecture inverse paie : code présent en C4 ET en C3.

    Présent veut dire naturel ou Wild, comme pour toute voie. La condition est
    celle de `esy_ways.reverse_wins`, essayée case par case : une lecture
    inverse qui traverserait les cinq colonnes ne paie pas (la voie standard
    l'a déjà payée), elle n'est donc pas utile.
    """
    return [cell for cell in options if esy_ways.reverse_wins(names, mults, splits, [cell], paytable)]


def aim(rng, profile: dict, power: str, options: list, productive) -> list:
    """Cases offertes au follet : les utiles s'il vise, toutes sinon.

    `productive` : fonction sans argument qui calcule les cases utiles ; elle
    n'est appelée que si le follet vise. Sans `aim` pour ce pouvoir, aucun
    tirage n'a lieu : la suite aléatoire d'un profil sans ciblage est inchangée.
    """
    chance = profile.get("aim", {}).get(power, 0)
    if chance <= 0 or rng.random() >= chance:
        return options
    return productive() or options


def resolve(
    rng, plan: list, names: list, profile: dict, incrusted: dict = None, paytable: dict = None
) -> dict:
    """Choisit les cibles et applique les impacts sur une copie de la grille.

    Renvoie la grille finale (`names`, `mults`, `splits`, `marks`) et la liste
    ordonnée des impacts pour l'event `powers`. Un follet sans cible éligible
    (Contrechamp sans H ni L en C5) ne part pas.

    `incrusted` : {(reel, row): multiplicateur} des Wilds incrustés, déjà posés
    en `W` dans `names` avant le reveal. Une Braise vise l'un d'eux avec la
    probabilité `profile["revive"]` : son multiplicateur S'AJOUTE à celui du
    Wild, plafonné à `MAX_WILD_MULT` ; l'impact porte `revive` et le
    multiplicateur obtenu. Un même Wild n'est ravivé qu'une fois par spin, et
    un Wild déjà au plafond ne peut plus l'être. Sans incrusté, aucun tirage
    supplémentaire n'a lieu : la suite aléatoire du jeu de base est inchangée.

    `paytable` : obligatoire si le profil vise (`aim`), pour reconnaître une
    case utile sur la grille en cours de résolution.
    """
    if profile.get("aim") and paytable is None:
        raise ValueError("Un profil qui vise (`aim`) demande la table de gains.")
    names = [list(reel) for reel in names]
    incrusted = incrusted or {}
    mults, splits, marks, impacts = dict(incrusted), set(), [], []
    cells = [(reel, row) for reel in range(len(names)) for row in range(len(names[reel]))]
    braised = []

    for power in plan:
        if power == "braise":
            revivable = [c for c in sorted(incrusted) if c not in braised and mults[c] < MAX_WILD_MULT]
            if revivable and rng.random() < profile.get("revive", 0):
                reel, row = rng.choice(revivable)
                multiplier = min(mults[(reel, row)] + pick(rng, profile["wild_mults"]), MAX_WILD_MULT)
                mults[(reel, row)] = multiplier
                braised.append((reel, row))
                impacts.append(
                    {"power": power, "reel": reel, "row": row, "multiplier": multiplier, "revive": True}
                )
                continue
            options = [c for c in cells if names[c[0]][c[1]] not in (WILD, SCATTER)]
            if not options:
                continue
            options = aim(
                rng, profile, power, options,
                lambda: aimed_braise(options, names, mults, splits, marks, paytable),
            )
            reel, row = rng.choice(options)
            multiplier = pick(rng, profile["wild_mults"])
            names[reel][row] = WILD
            mults[(reel, row)] = multiplier
            braised.append((reel, row))
            impacts.append({"power": power, "reel": reel, "row": row, "multiplier": multiplier})
        elif power == "scission":
            fresh = [c for c in braised if c not in splits]
            if fresh and rng.random() < profile.get("stack", 0):
                options = fresh  # Braise puis Scission sur la même case
            else:
                options = [c for c in cells if names[c[0]][c[1]] != SCATTER and c not in splits]
                if options:
                    options = aim(
                        rng, profile, power, options,
                        lambda: aimed_scission(options, names, mults, splits, marks, paytable),
                    )
            if not options:
                continue
            reel, row = rng.choice(options)
            splits.add((reel, row))
            impacts.append({"power": power, "reel": reel, "row": row})
        elif power == "contrechamp":
            options = [
                (LAST_REEL, row)
                for row, name in enumerate(names[LAST_REEL])
                if name not in (WILD, SCATTER) and (LAST_REEL, row) not in marks
            ]
            if not options:
                continue
            options = aim(
                rng, profile, power, options,
                lambda: aimed_contrechamp(options, names, mults, splits, paytable),
            )
            reel, row = rng.choice(options)
            marks.append((reel, row))
            impacts.append({"power": power, "reel": reel, "row": row})

    return {"names": names, "mults": mults, "splits": splits, "marks": marks, "impacts": impacts}


def incrust(grid: dict, wins: list, incrusted: dict, slots: int) -> dict:
    """Wilds incrustés après les gains d'un free spin.

    Candidats : les Wilds déjà incrustés (multiplicateur éventuellement ravivé
    pendant le spin) et tout Wild de la grille finale traversé par au moins une
    voie payante. Dans une entrée de `esy_ways`, chaque Wild de `positions` est
    sur une voie qui paie : une voie faite uniquement de Wilds n'est jamais
    comptée, et une colonne qui en porte une naturelle suffit à le relier.

    Au plus `slots` emplacements (le palier) : on garde les plus forts
    multiplicateurs, à égalité la colonne la plus à gauche, puis la ligne la
    plus haute pour que le départage reste total. Un incrusté peut donc céder
    sa place à un Wild plus fort.

    Renvoie {(reel, row): multiplicateur}, en lignes de grille (sans padding).
    """
    names, mults = grid["names"], grid["mults"]
    candidates = {cell: mults[cell] for cell in incrusted}
    for win in wins:
        if win["win"] <= 0:
            continue
        for position in win["positions"]:
            cell = (position["reel"], position["row"])
            if names[cell[0]][cell[1]] == WILD:
                candidates[cell] = mults.get(cell, 1)
    kept = sorted(candidates, key=lambda cell: (-candidates[cell], cell[0], cell[1]))[:slots]
    return {cell: candidates[cell] for cell in sorted(kept)}
