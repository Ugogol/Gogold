"""Spin de base à grille pré-remplie — OUTIL DE DÉVELOPPEMENT.

Mesure ce que rapporte UN spin de Base Game dont toutes les cases démarrent à
xN (au lieu du x1 implicite), pour fixer le prix d'un mode d'achat « spin xN » :

    prix ≈ gain moyen / RTP

Mêmes graines pour chaque N : seule la grille de départ change. Rien n'est écrit
sur disque — ni books, ni lookup table.

    python games/0_0_bite_bloom/probe_start_mult.py 3000 1 8 16 64
"""

import os
import statistics
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from game_config import GameConfig  # noqa: E402
from gamestate import GameState  # noqa: E402


def jouer(rounds, start):
    config = GameConfig()
    state = GameState(config)
    betmode = [b for b in config.bet_modes if b.get_name() == "base"][0]
    state.betmode = "base"
    state.criteria = "basegame"
    conditions = dict(betmode.get_distribution_conditions("basegame"))
    state.get_current_distribution_conditions = lambda: conditions
    state.get_current_betmode_distributions = lambda: type(
        "D", (), {"get_win_criteria": staticmethod(lambda: None)}
    )()
    original_reset = state.reset_grid_mults

    def reset_prefilled():
        original_reset()
        if start > 1:
            for column in state.position_multipliers:
                for row in range(len(column)):
                    column[row] = start

    state.reset_grid_mults = reset_prefilled

    payouts, bonus = [], 0
    for sim in range(rounds):
        state.sim = sim
        state.run_spin(sim, sim)
        payouts.append(min(state.final_win, config.wincap))
        bonus += 1 if state.triggered_freegame else 0
    return payouts, bonus, config.rtp


def main():
    rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
    starts = [int(x) for x in sys.argv[2:]] or [1, 64]
    for start in starts:
        payouts, bonus, rtp = jouer(rounds, start)
        mean = statistics.mean(payouts)
        cap = sum(1 for p in payouts if p >= 10000)
        zero = sum(1 for p in payouts if p == 0)
        ordered = sorted(payouts)
        print(
            f"x{start:<5} moyenne {mean:9.2f}x  prix(RTP {rtp}) ~{mean / rtp:9.1f}x  "
            f"médiane {statistics.median(payouts):8.2f}x  P90 {ordered[int(rounds * 0.9)]:9.2f}x  "
            f"P99 {ordered[int(rounds * 0.99)]:9.2f}x  nul {zero / rounds * 100:5.1f} %  "
            f"plafond {cap / rounds * 100:6.3f} % ({cap})  bonus {bonus / rounds * 100:5.2f} %",
            flush=True,
        )


if __name__ == "__main__":
    main()
