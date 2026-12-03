import os
from src.config.config import Config
from src.config.distributions import Distribution
from src.config.betmode import BetMode

# EYE SEE YOU (titre de conception : STARE BACK) — SQUELETTE.
#
# Point de départ : le sample Stake `0_0_ways` (voies, multiplicateurs de Wild
# qui se MULTIPLIENT entre eux, comme Braise). Ce fichier ne pose que ce que le
# document de conception fixe déjà :
#   - grille 5 × 5 à voies, H1–H4 et L1–L4, Scatter S ;
#   - plafond de 50 000× la mise de base, sur tout le round ;
#   - 3 / 4 / 5 Scatters → Éveil / Convergence / Éclipse (8 / 8 / 6 free spins) ;
#   - achats Éveil 100×, Convergence 300×, Éclipse 750×.
#
# PAS ENCORE MODÉLISÉ (étape Math dédiée, avec ses tests) :
#   - les pouvoirs Braise (Wild + multiplicateur), Scission (case coupée en deux
#     occurrences), Contrechamp (lecture inverse depuis une case de C5) et le
#     calcul des voies qui en découle ;
#   - le mode de spin « chance de bonus » (coût à fixer) ;
#   - la table de gains, les rouleaux et l'optimisation : valeurs PROVISOIRES.
#
# Le Wild n'est pas sur les rouleaux : seule Braise en crée (document §1).
# Les rouleaux provisoires sont ceux du sample, H5 → H4 et W → L4.
# RTP provisoire : 96,00 % sur tous les modes (cible définitive à décider ;
# machine voulue très volatile, jeu de base qui paie peu).


class GameConfig(Config):
    """Game specific configuration class."""

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        super().__init__()
        self.game_id = "0_0_eye_see_you"
        self.provider_number = 0
        self.provider_name = "gogold"
        self.game_name = "eye_see_you"
        self.working_name = "Eye See You"
        self.wincap = 50000
        self.win_type = "ways"
        self.rtp = 0.96
        self.construct_paths()

        # Game Dimensions
        self.num_reels = 5
        self.num_rows = [5] * self.num_reels
        # Table de gains PROVISOIRE (reprise du sample, H5 retiré) : une voie paie
        # à sa longueur maximale, 3, 4 ou 5 colonnes.
        self.paytable = {
            (5, "H1"): 10,
            (4, "H1"): 5,
            (3, "H1"): 3,
            (5, "H2"): 8,
            (4, "H2"): 4,
            (3, "H2"): 2,
            (5, "H3"): 5,
            (4, "H3"): 2,
            (3, "H3"): 1,
            (5, "H4"): 3,
            (4, "H4"): 1,
            (3, "H4"): 0.5,
            (5, "L1"): 2,
            (4, "L1"): 0.8,
            (3, "L1"): 0.4,
            (5, "L2"): 1.5,
            (4, "L2"): 0.5,
            (3, "L2"): 0.2,
            (5, "L3"): 1.5,
            (4, "L3"): 0.5,
            (3, "L3"): 0.2,
            (5, "L4"): 1,
            (4, "L4"): 0.3,
            (3, "L4"): 0.1,
        }

        self.include_padding = True
        self.special_symbols = {"wild": ["W"], "scatter": ["S"], "multiplier": []}

        # 3 / 4 / 5 Scatters → Éveil (8) / Convergence (8) / Éclipse (6). Le
        # palier détermine les pouvoirs accessibles ; ici seul le nombre de free
        # spins est posé. Relance en free spins : à définir.
        self.freespin_triggers = {
            self.basegame_type: {3: 8, 4: 8, 5: 6},
            self.freegame_type: {3: 2, 4: 3, 5: 4},
        }
        self.anticipation_triggers = {self.basegame_type: 2, self.freegame_type: 2}
        # Reels
        reels = {"BR0": "BR0.csv", "FR0": "FR0.csv"}
        self.reels = {}
        for r, f in reels.items():
            self.reels[r] = self.read_reels_csv(os.path.join(self.reels_path, f))
        # Symboles qui défilent au-dessus et en dessous de la grille pendant un
        # spin (config du frontend), comme le sample `0_0_lines`.
        self.padding_reels[self.basegame_type] = self.reels["BR0"]
        self.padding_reels[self.freegame_type] = self.reels["FR0"]

        base_conditions = {
            "reel_weights": {
                self.basegame_type: {"BR0": 1},
                self.freegame_type: {"FR0": 1},
            },
            "mult_values": {1: 1},
        }

        def buy_mode(name: str, cost: float, scatters: int) -> BetMode:
            """Achat d'un palier : free spins forcés, déclenchés par `scatters` Scatters."""
            return BetMode(
                name=name,
                cost=cost,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=[
                    Distribution(
                        criteria="freegame",
                        quota=1,
                        conditions={
                            **base_conditions,
                            "force_wincap": False,
                            "force_freegame": True,
                            "scatter_triggers": {scatters: 1},
                        },
                    ),
                ],
            )

        self.bet_modes = [
            BetMode(
                name="base",
                cost=1.0,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=False,
                # Pas de distribution « wincap » tant que les pouvoirs n'existent
                # pas : sans Wild ni multiplicateur, 50 000× est inatteignable et
                # un tirage forcé chercherait sans fin.
                distributions=[
                    Distribution(
                        criteria="freegame",
                        quota=0.1,
                        conditions={
                            **base_conditions,
                            "force_wincap": False,
                            "force_freegame": True,
                            "scatter_triggers": {3: 100, 4: 20, 5: 5},
                        },
                    ),
                    Distribution(
                        criteria="0",
                        quota=0.4,
                        win_criteria=0.0,
                        conditions={
                            "reel_weights": {self.basegame_type: {"BR0": 1}},
                            "force_wincap": False,
                            "force_freegame": False,
                            "mult_values": {1: 1},
                        },
                    ),
                    Distribution(
                        criteria="basegame",
                        quota=0.5,
                        conditions={
                            "reel_weights": {self.basegame_type: {"BR0": 1}},
                            "force_wincap": False,
                            "force_freegame": False,
                            "mult_values": {1: 1},
                        },
                    ),
                ],
            ),
            buy_mode("eveil", 100.0, 3),
            buy_mode("convergence", 300.0, 4),
            buy_mode("eclipse", 750.0, 5),
        ]
