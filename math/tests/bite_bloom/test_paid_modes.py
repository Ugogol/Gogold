"""Modes de Base Game payants : `wild_spins` (3x) et `spin_x32` (20x).

Les deux modes jouent EXACTEMENT le Base Game ; seuls changent le Wild garanti
(Wild Spins) et la grille de départ (spin x32). Leurs fréquences relèvent de la
lookup table, pas de ces tests.
"""

import pytest

from game_config import (
    GameConfig,
    BAND_RECORD_MODES,
    BONUS_BUY_MODES,
    WILD_SPINS_COST,
    SPIN_X32_COST,
    SPIN_X32_START_MULT,
)
from gamestate import GameState


def nouveau(mode, criteria="basegame"):
    state = GameState(GameConfig())
    state.betmode = mode
    state.criteria = criteria
    return state


def modes():
    return {b.get_name(): b for b in GameConfig().bet_modes}


def test_prix_ronds_et_drapeaux_stake():
    """Prix entiers ; les deux modes s'activent (`is_feature`), aucun n'est un achat direct."""
    bet_modes = modes()
    assert bet_modes["wild_spins"].get_cost() == WILD_SPINS_COST == 3.0
    assert bet_modes["spin_x32"].get_cost() == SPIN_X32_COST == 20.0
    for name in ("wild_spins", "spin_x32"):
        assert bet_modes[name].get_feature() and not bet_modes[name].get_buybonus()


def test_meme_rtp_pour_tous_les_modes():
    """Un seul RTP cible pour tout le jeu."""
    rtps = {b.get_rtp() for b in GameConfig().bet_modes}
    assert rtps == {GameConfig().rtp}


@pytest.mark.parametrize("sim", range(20))
def test_spin_x32_toute_la_grille_demarre_a_x32(sim):
    """Au premier `updateGrid` du pari, chaque case vaut x32."""
    state = nouveau("spin_x32")
    state.run_spin(sim, sim)
    first = next(e for e in state.book.events if e["type"] == "updateGrid")
    assert all(value == SPIN_X32_START_MULT for column in first["gridMultipliers"] for value in column)


@pytest.mark.parametrize("sim", range(20))
def test_base_demarre_toujours_vierge(sim):
    """Le mode `base` est inchangé : grille au x1 implicite (0) au départ."""
    state = nouveau("base")
    state.run_spin(sim, sim)
    first = next(e for e in state.book.events if e["type"] == "updateGrid")
    assert all(value == 0 for column in first["gridMultipliers"] for value in column)


@pytest.mark.parametrize("sim", range(40))
def test_wild_spins_wild_garanti_au_depart(sim):
    """Le plateau de départ des Wild Spins porte toujours un Wild."""
    state = nouveau("wild_spins")
    state.run_spin(sim, sim)
    reveal = next(e for e in state.book.events if e["type"] == "reveal")
    names = [symbol["name"] for reel in reveal["board"] for symbol in reel]
    assert any(name in ("W", "SW") for name in names)


def test_les_achats_de_bonus_restent_les_seuls_a_poser_leur_wild():
    """Seuls les achats de Bonus posent le Wild acheté."""
    assert "spin_x32" not in BONUS_BUY_MODES
    assert set(BONUS_BUY_MODES) == {"bonus", "super_bonus"}


def test_bande_hors_bonus_reservee_aux_nouveaux_modes():
    """Le mode `base` (BALANCING_V5) ne reçoit aucun nouvel enregistrement."""
    assert "base" not in BAND_RECORD_MODES
