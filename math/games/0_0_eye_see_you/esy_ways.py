"""EYE SEE YOU — calcul des voies sur la grille FINALE (après les pouvoirs).

Règles : `source-assets/eye-see-you/mechanic/STARE_BACK_Mecanique.pdf`, p. 1 à 3.
Le calcul de voies du SDK (`src/calculations/ways.py`, upstream) ne connaît ni
les cases scindées, ni la lecture inverse, ni l'exigence d'une occurrence
naturelle : ce module le remplace pour ce jeu, sans toucher au SDK.

Une grille finale est décrite par :
  names   5 × 5 codes (`names[reel][row]`), Wilds de Braise compris (`W`) ;
  mults   {(reel, row): multiplicateur} des Wilds ;
  splits  cases scindées : chacune compte pour DEUX occurrences de la colonne,
          même code, même multiplicateur ;
  marks   cases de C5 marquées par Contrechamp : départs de lecture inverse.

Une voie prend une occurrence par colonne consécutive, paie à sa longueur
maximale (3, 4 ou 5) et contient au moins une occurrence naturelle du code payé.
Son gain : tarif × produit des multiplicateurs des Wilds traversés (colonnes
différentes : ils se multiplient). Sommé sur toutes les voies d'un code, cela
donne tarif × (Π poids des colonnes − Π poids des seuls Wilds) : le second
produit retire les voies faites UNIQUEMENT de Wilds.
"""

WILD = "W"
NUM_REELS = 5


def occurrences(names, mults, splits, reel, code):
    """Occurrences compatibles avec `code` dans une colonne : naturelles et Wilds.

    Renvoie (cases, nombre, poids, nombre de Wilds, poids des Wilds). Une case
    scindée compte deux fois ; le poids d'un Wild est son multiplicateur.
    """
    cells, count, weight, wild_count, wild_weight = [], 0, 0, 0, 0
    for row, name in enumerate(names[reel]):
        copies = 2 if (reel, row) in splits else 1
        if name == code:
            cells.append((reel, row))
            count += copies
            weight += copies
        elif name == WILD:
            mult = mults.get((reel, row), 1)
            cells.append((reel, row))
            count += copies
            weight += copies * mult
            wild_count += copies
            wild_weight += copies * mult
    return cells, count, weight, wild_count, wild_weight


def win_entry(code, kind, pay, ways, weight, grid, columns, direction):
    """Entrée de `win_data["wins"]`, au format attendu par `win_info_event`.

    `columns` : les cases de la voie, colonne par colonne, dans l'ordre de
    lecture (C1 → C5 en standard ; case marquée de C5 puis C4 → C1 en inverse).
    `grid` : (names, mults, splits) de la grille finale.

    Les champs propres au jeu, dans `meta`, ne servent qu'à la présentation :
    ils EXPLIQUENT un gain déjà calculé, sans rien décider.
      wildCols    une liste par colonne traversée, dans l'ordre de lecture : les
                  multiplicateurs de ses Wilds (une fois par Wild, même scindé).
                  [[], [5], [8]] donne l'équation « ×5 · ×8 = ×40 ».
      splitCells  les cases scindées de la voie : chacune y compte deux fois.
      marked      voie inverse seulement : la case de C5 marquée par
                  Contrechamp, départ de la lecture.
    Les cases sont en lignes de grille ; `game_events.pad_win_info_meta` les
    décale au format du book, comme `positions`.
    """
    names, mults, splits = grid
    cells = [cell for column in columns for cell in column]
    meta = {
        "ways": ways,
        "direction": direction,
        "globalMult": 1,
        "winWithoutMult": round(pay * ways, 2),
        "symbolMult": round(weight / ways, 4) if ways else 0,
        "wildCols": [
            [mults.get((reel, row), 1) for reel, row in column if names[reel][row] == WILD]
            for column in columns
        ],
        "splitCells": [{"reel": reel, "row": row} for reel, row in cells if (reel, row) in splits],
    }
    if direction == "reverse":
        reel, row = columns[0][0]
        meta["marked"] = {"reel": reel, "row": row}
    return {
        "symbol": code,
        "kind": kind,
        "win": round(pay * weight, 2),
        "positions": [{"reel": reel, "row": row} for reel, row in cells],
        "meta": meta,
    }


def forward_wins(names, mults, splits, paytable):
    """Lecture standard, de C1 vers C5, pour chaque code payant."""
    wins = []
    for code in sorted({code for _, code in paytable}):
        columns = []
        for reel in range(NUM_REELS):
            column = occurrences(names, mults, splits, reel, code)
            if column[1] == 0:
                break
            columns.append(column)
        kind = len(columns)
        if (kind, code) not in paytable:
            continue
        ways = weight = 1
        wild_ways = wild_weight = 1
        for _, count, col_weight, wild_count, col_wild_weight in columns:
            ways *= count
            weight *= col_weight
            wild_ways *= wild_count
            wild_weight *= col_wild_weight
        ways -= wild_ways
        weight -= wild_weight
        if ways <= 0:
            continue  # rien que des Wilds : aucune occurrence naturelle
        layout = [column[0] for column in columns]
        grid = (names, mults, splits)
        wins.append(win_entry(code, kind, paytable[(kind, code)], ways, weight, grid, layout, "forward"))
    return wins


def reverse_wins(names, mults, splits, marks, paytable):
    """Contrechamp : lecture inverse depuis chaque case marquée de C5.

    Une case scindée puis marquée fournit deux départs. Une voie inverse de
    CINQ colonnes traverse les mêmes occurrences qu'une voie standard de cinq,
    déjà payée par `forward_wins` : elle ne paie pas une seconde fois.
    """
    wins = []
    last = NUM_REELS - 1
    for reel, row in marks:
        code = names[reel][row]
        if reel != last or code == WILD or (3, code) not in paytable:
            continue
        starts = 2 if (reel, row) in splits else 1
        columns = []
        for column_reel in range(last - 1, -1, -1):
            column = occurrences(names, mults, splits, column_reel, code)
            if column[1] == 0:
                break
            columns.append(column)
        kind = 1 + len(columns)
        if kind == NUM_REELS or (kind, code) not in paytable:
            continue
        ways, weight = starts, starts
        for _, count, col_weight, _, _ in columns:
            ways *= count
            weight *= col_weight
        layout = [[(reel, row)]] + [column[0] for column in columns]
        grid = (names, mults, splits)
        wins.append(win_entry(code, kind, paytable[(kind, code)], ways, weight, grid, layout, "reverse"))
    return wins


def evaluate(names, mults, splits, marks, paytable):
    """Gains d'une grille finale : voies standard puis voies inverses."""
    wins = forward_wins(names, mults, splits, paytable) + reverse_wins(names, mults, splits, marks, paytable)
    return {"totalWin": round(sum(win["win"] for win in wins), 2), "wins": wins}
