"""EYE SEE YOU — un spin : grille tirée, pouvoirs (`powers`), voies sur la grille finale.

En free spins s'y ajoutent l'Ascension (Scatters → crans de l'œil, montée de
palier ; `climb`) et les Wilds incrustés : posés avant le `reveal`, mis à jour
après les gains (`incrust`), libérés par `freeSpinEnd`.
"""

from game_override import GameStateOverride


class GameState(GameStateOverride):
    """Handle basegame and freegame logic."""

    def run_spin(self, sim: int, simulation_seed=None) -> None:
        self.reset_seed(sim)
        self.repeat = True
        while self.repeat:
            self.reset_book()
            self.draw_board(emit_event=True)
            self.play_powers()

            # Evaluate base-game board
            self.evaluate_ways_board()

            self.win_manager.update_gametype_wins(self.gametype)
            # Le plafond s'applique au round entier (document p. 3) : atteint en
            # jeu de base, il clôt le round avant tout free spin.
            if not self.wincap_triggered and self.check_fs_condition() and self.check_freespin_entry():
                self.run_freespin_from_base()

            self.evaluate_finalwin()
            self.check_repeat()

        self.imprint_wins()

    def run_freespin(self) -> None:
        self.reset_fs_spin()
        self.incrusted = {}
        # `wincap_triggered` est levé par `Ways.emit_wayswin_events` (SDK) : les
        # free spins s'arrêtent sur le spin qui atteint 50 000×, comme BITE BLOOM.
        while self.fs < self.tot_fs and not self.wincap_triggered:
            self.update_freespin()
            self.draw_freespin_board()
            self.play_powers()

            self.evaluate_ways_board()

            # Ascension à la place de la relance du sample : un Scatter allume
            # un cran, même sur le dernier free spin (l'œil plein le prolonge).
            if not self.wincap_triggered:
                self.climb()
            # Après l'Ascension : l'incrustation suit les emplacements du
            # palier atteint, et sur le dernier free spin (ou au plafond) un
            # Wild qui s'incrusterait ne servirait à aucun spin.
            if not self.wincap_triggered and self.fs < self.tot_fs:
                self.update_incrust()

            self.win_manager.update_gametype_wins(self.gametype)
        self.end_freespin()
