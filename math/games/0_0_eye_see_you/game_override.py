from game_executables import GameExecutables
from src.calculations.statistics import get_random_outcome


class GameStateOverride(GameExecutables):
    """
    This class is is used to override or extend universal state.py functions.
    e.g: A specific game may have custom book properties to reset
    """

    def reset_book(self):
        # Reset global values used across multiple projects
        super().reset_book()
        # Reset parameters relevant to local game only
        self.fs_tier = None
        self.final_grid = None
        # Wilds incrustés des free spins, {(reel, row): multiplicateur} : vides
        # en jeu de base, remis à zéro à chaque round et par `freeSpinEnd`.
        self.incrusted = {}
        # Ascension : crans allumés de l'œil et montées de palier du round.
        self.eye_notches = 0
        self.tier_ups = 0

    def run_freespin_from_base(self, scatter_key: str = "scatter") -> None:
        """Le nombre de Scatters du déclenchement fixe le palier des pouvoirs."""
        self.fs_tier = self.config.fs_tiers[self.count_special_symbols(scatter_key)]
        super().run_freespin_from_base(scatter_key)

    def assign_special_sym_function(self):
        self.special_symbol_functions = {"W": [self.assign_mult_property]}

    def assign_mult_property(self, symbol):
        """Assign symbol multiplier using probabilities defined in config distributions."""
        multiplier_value = get_random_outcome(self.get_current_distribution_conditions()["mult_values"])
        symbol.assign_attribute({"multiplier": multiplier_value})

    def check_game_repeat(self):
        """Verify final simulation outcomes satisfied all distribution/criteria conditions."""
        if self.repeat is False:
            win_criteria = self.get_current_betmode_distributions().get_win_criteria()
            if win_criteria is not None and self.final_win != win_criteria:
                self.repeat = True
