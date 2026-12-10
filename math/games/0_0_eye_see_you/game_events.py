"""BookEvents d'EYE SEE YOU.

Les events génériques (`reveal`, `winInfo`, `setWin`, `setTotalWin`,
`freeSpinTrigger`, `updateFreeSpin`, `freeSpinEnd`, `finalWin`, `wincap`)
viennent de `src/events/events.py`. Ce module n'ajoute que ce qui est propre au
jeu, sans réécrire les events du SDK : il les COMPLÈTE après coup avec
`Book.append_book_items`, la primitive du SDK prévue pour cela.

`powers` — après `reveal`, avant les gains, quand des follets partent :

    {"type": "powers", "impacts": [
        {"power": "braise", "reel": 2, "row": 3, "multiplier": 5},
        {"power": "scission", "reel": 2, "row": 3},
        {"power": "contrechamp", "reel": 4, "row": 1}
    ]}

Impacts dans l'ordre de résolution (Braise, Scission, Contrechamp). Lignes au
format du book : la ligne 0 est le padding haut, comme `winInfo`. L'event décrit
CE QUI arrive aux cases ; le frontend le rejoue (follets, puis cases changées).

Un impact de Braise qui RAVIVE un Wild incrusté porte `"revive": true` et le
multiplicateur obtenu (somme plafonnée à ×50), pas l'apport de la Braise.

`incrust` — en free spins, après les gains (et les events d'Ascension), quand l'ensemble des Wilds incrustés change :

    {"type": "incrust",
     "wilds": [{"reel": 2, "row": 4, "multiplier": 13},
               {"reel": 3, "row": 1, "multiplier": 8, "new": true}],
     "released": [{"reel": 1, "row": 2, "multiplier": 5}]}

`wilds` : tous les incrustés après le spin, `new` sur ceux qui viennent de
s'incruster ; `released` : ceux qui ont cédé leur place (emplacements du palier
pleins). Lignes au format du book. Au spin suivant, le `reveal` montre déjà ces
Wilds : la case porte `W`, son `multiplier` et `"incrust": true`. Aucun event
de fin : `freeSpinEnd` libère tous les incrustés.

`updateFreeSpin` — complété de `tier` (« eveil », « convergence »,
« eclipse ») : le palier des free spins en cours, que le frontend affiche sans
avoir à se souvenir du `freeSpinTrigger`.

Ascension (`esy_ascension`) — en free spins, après les gains, avant
`incrust`, quand des Scatters sont posés :

    {"type": "eyeMeter", "notches": 2, "of": 3,
     "positions": [{"reel": 1, "row": 3}]}
    {"type": "tierUp", "from": "eveil", "to": "convergence",
     "extraSpins": 3, "totalFs": 11}
    {"type": "freeSpinRetrigger", "totalFs": 13, "positions": [...]}

`eyeMeter` : le compteur du round après le changement, et les Scatters qui
viennent d'allumer ces crans (vide quand l'œil plein se vide). `tierUp` : le
bonus monte d'un palier pour les spins restants ; le `updateFreeSpin` suivant
porte déjà `tier` = `to`. Œil plein sans montée (Éclipse, ou deux montées
faites) : `freeSpinRetrigger` du SDK, `totalFs` à jour, `positions` = les
Scatters qui ont rempli l'œil. Un spin à plusieurs Scatters peut remplir l'œil
puis le rallumer : `eyeMeter` 3, `tierUp`, `eyeMeter` 0, `eyeMeter` 1.

`winInfo` — chaque gain porte, dans `meta`, de quoi l'expliquer (données de
présentation, voir `esy_ways.win_entry`) : `wildCols`, `splitCells` et, pour
une voie inverse, `marked`. Les cases de `splitCells` et `marked` sont décalées
au format du book, comme `positions`.
"""

from src.events.event_constants import EventConstants
from src.events.events import *  # noqa: F401,F403 — events génériques du SDK
from src.events.events import reveal_event as stake_reveal_event

POWERS = "powers"
INCRUST = "incrust"
EYE_METER = "eyeMeter"
TIER_UP = "tierUp"


def powers_event(gamestate, impacts: list) -> None:
    """Pouvoirs du spin : cibles et multiplicateurs, déjà décidés par le tirage."""
    event = {
        "index": len(gamestate.book.events),
        "type": POWERS,
        "impacts": [{**impact, "row": impact["row"] + 1} for impact in impacts],
    }
    gamestate.book.add_event(event)


def reveal_event(gamestate) -> None:
    """`reveal` du SDK, puis marque des cases incrustées (comme BITE BLOOM).

    Le Wild et son multiplicateur sont déjà sur le plateau tiré (`W`,
    attribut `multiplier`) ; `Symbol.__slots__` (SDK) n'accepte pas d'attribut
    `incrust`, d'où l'annotation du plateau déjà sérialisé.
    """
    stake_reveal_event(gamestate)
    board_client = gamestate.book.events[-1]["board"]
    for reel, row in gamestate.incrusted:
        board_client[reel][row + 1]["incrust"] = True


def incrust_event(gamestate, before: dict, after: dict) -> None:
    """Incrustés avant et après le spin ({(reel, row): multiplicateur}) ; rien s'ils sont égaux."""
    if after == before:
        return
    wilds = []
    for (reel, row), multiplier in sorted(after.items()):
        wild = {"reel": reel, "row": row + 1, "multiplier": multiplier}
        if (reel, row) not in before:
            wild["new"] = True
        wilds.append(wild)
    released = [
        {"reel": reel, "row": row + 1, "multiplier": multiplier}
        for (reel, row), multiplier in sorted(before.items())
        if (reel, row) not in after
    ]
    gamestate.book.add_event(
        {"index": len(gamestate.book.events), "type": INCRUST, "wilds": wilds, "released": released}
    )


def eye_meter_event(gamestate, notches: int, of: int, positions: list) -> None:
    """Compteur d'Ascension après changement ; `positions` en lignes de grille (sans padding)."""
    gamestate.book.add_event(
        {
            "index": len(gamestate.book.events),
            "type": EYE_METER,
            "notches": notches,
            "of": of,
            "positions": [{"reel": reel, "row": row + 1} for reel, row in positions],
        }
    )


def tier_up_event(gamestate, before: str, after: str, extra_spins: int) -> None:
    """Montée de palier ; `totalFs` inclut déjà les free spins gagnés."""
    gamestate.book.add_event(
        {
            "index": len(gamestate.book.events),
            "type": TIER_UP,
            "from": before,
            "to": after,
            "extraSpins": extra_spins,
            "totalFs": gamestate.tot_fs,
        }
    )


def eye_retrigger_event(gamestate, positions: list) -> None:
    """`freeSpinRetrigger` du SDK pour un œil plein sans montée.

    Même forme que `fs_trigger_event(freegame_trigger=True)` (SDK), qui n'est
    pas appelé : il décale EN PLACE les lignes de `special_syms_on_board`, et
    désignerait tous les Scatters du plateau au lieu de ceux qui ont rempli
    l'œil. `positions` : lignes de grille, décalées ici au format du book.
    """
    assert gamestate.tot_fs > 0, "total freegame (gamestate.tot_fs) must be >0"
    gamestate.book.add_event(
        {
            "index": len(gamestate.book.events),
            "type": EventConstants.FREESPINRETRIGGER.value,
            "totalFs": gamestate.tot_fs,
            "positions": [{"reel": reel, "row": row + 1} for reel, row in positions],
        }
    )


def tier_freespin_event(gamestate, index: int) -> None:
    """Ajoute le palier en cours à l'event `updateFreeSpin` émis à `index`."""
    event = gamestate.book.events[index]
    assert event["type"] == EventConstants.UPDATE_FS.value, event["type"]
    gamestate.book.append_book_items(index, {"tier": gamestate.fs_tier})


def pad_win_info_meta(gamestate, first_index: int) -> None:
    """Décale les cases de `meta` du `winInfo` émis depuis `first_index`.

    `win_info_event` (SDK) ajoute la ligne de padding aux seules `positions` ;
    sans ce complément, `splitCells` et `marked` désigneraient la case du
    dessus une fois dans le book.
    """
    for index in range(first_index, len(gamestate.book.events)):
        event = gamestate.book.events[index]
        if event["type"] != EventConstants.WIN_DATA.value:
            continue
        for win in event["wins"]:
            meta = win["meta"]
            meta["splitCells"] = [padded(cell) for cell in meta["splitCells"]]
            if "marked" in meta:
                meta["marked"] = padded(meta["marked"])


def padded(cell: dict) -> dict:
    """Case au format du book : la ligne 0 est le padding haut."""
    return {"reel": cell["reel"], "row": cell["row"] + 1}
