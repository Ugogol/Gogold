import os
from src.config.config import Config
from src.config.distributions import Distribution
from src.config.betmode import BetMode


def wincap_bias(profile: dict) -> dict:
    """Profil d'un palier poussé vers ses issues les plus fortes, SANS en sortir.

    Sert la distribution `wincap` (voir `power_bias`) : follets sur chaque
    spin, autant que le palier en permet, ses deux multiplicateurs de Braise les
    plus hauts, et Scission sur le Wild de Braise chaque fois que le palier
    l'autorise. Aucune valeur n'est ajoutée au palier : un book biaisé reste un
    résultat possible du jeu, seule sa fréquence change, et l'optimiseur en
    fixe le poids.
    """
    bias = {
        "chance": 1.0,
        "follets": {max(profile["follets"]): 1},
        "wild_mults": {mult: 1 for mult in sorted(profile["wild_mults"])[-2:]},
    }
    if "kinds" in profile:
        bias["kinds"] = {max(profile["kinds"]): 1}
    if profile["stack"] > 0:
        bias["stack"] = 1.0
    return bias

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
# Deux modes s'y ajoutent (feuille de route du panel, 2026-12-05) :
#   - Chance de bonus (`chance`) : mode à ACTIVER, 2× la mise, le même jeu
#     avec un bonus plus fréquent ;
#   - Face-à-face (`faceaface`) : achat d'UN spin sans Scatter, aux pouvoirs
#     d'Éclipse et aux multiplicateurs les plus hauts ; prix PROVISOIRE.
#
# Pouvoirs Braise (Wild + multiplicateur), Scission (case coupée en deux
# occurrences) et Contrechamp (lecture inverse depuis une case de C5) : tirage
# `esy_powers.py`, voies sur la grille finale `esy_ways.py`. En free spins, un
# Wild de Braise qui paie s'incruste jusqu'à la fin du bonus (`incrust_slots`,
# `revive` ; `esy_powers.incrust`). Profils par palier
# ci-dessous (`power_profiles`) : PREMIER MODÈLE, rien n'est calibré.
#
# PAS ENCORE MODÉLISÉ :
#   - la table de gains, les rouleaux et l'optimisation : valeurs PROVISOIRES
#     (`game_optimization.py` pose des fences cohérentes, jamais lancées).
#
# Le Wild n'est pas sur les rouleaux : seule Braise en crée (document p. 1).
# Les rouleaux provisoires sont ceux du sample, H5 → H4 et W → L4.
# RTP provisoire : 96,00 % sur tous les modes (cible définitive à décider ;
# machine voulue très volatile, jeu de base qui paie peu).


#: Chance de bonus : prix d'un spin en mises de base (mode à activer).
CHANCE_COST = 2.0

#: Face-à-face : prix d'achat PROVISOIRE, en mises de base. Le prix définitif
#: se fixera par simulation, entre 1 000 et 2 000.
FACEAFACE_COST = 2000.0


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
        # palier détermine les pouvoirs accessibles (`power_profiles`).
        #
        # Aucune entrée `freegame` : en free spins, les Scatters ne relancent
        # plus à la manière du sample (`update_fs_retrigger_amt`), ils
        # alimentent l'Ascension (`eye_meter`). Une primitive du SDK qui lirait
        # encore `freespin_triggers[freegame]` échouerait au lieu de relancer
        # en silence.
        self.freespin_triggers = {self.basegame_type: {3: 8, 4: 8, 5: 6}}
        # En free spins, deux Scatters sur un plateau suffisent à ralentir la
        # suite : un troisième remplit l'œil quel que soit le compteur.
        self.anticipation_triggers = {self.basegame_type: 2, self.freegame_type: 2}

        # Ascension (`esy_ascension.py`) : chaque Scatter d'un free spin allume
        # un cran ; à `of` crans, le bonus monte d'un palier et gagne
        # `tier_up_spins` free spins, au plus `max_tier_ups` fois par round ;
        # en Éclipse (ou après ces montées), l'œil plein donne `top_spins`.
        self.eye_meter = {"of": 3, "max_tier_ups": 2, "tier_up_spins": 3, "top_spins": 2}

        # Pouvoirs par palier (document p. 4). Le palier des free spins vient du
        # nombre de Scatters du déclenchement, naturel ou acheté, puis peut
        # monter en cours de bonus (Ascension, `eye_meter`).
        #   chance      probabilité qu'un spin ait des follets
        #   follets     {nombre de follets: poids} (4 impacts au plus)
        #   kinds       {nombre de pouvoirs différents: poids}
        #   all_powers  les trois pouvoirs sur chaque spin (Éclipse)
        #   weights     poids de chaque pouvoir
        #   wild_mults  {multiplicateur de Braise: poids}
        #   stack       probabilité que Scission coupe un Wild de Braise du spin
        #   incrust_slots  free spins : Wilds incrustés simultanés au plus
        #   revive      free spins : probabilité qu'une Braise ravive un Wild
        #               incrusté (multiplicateurs additionnés, ×50 au plus)
        #   aim         {pouvoir: probabilité que son follet vise une case
        #               utile} (`esy_powers.aim`) : Braise crée ou allonge une
        #               voie, Scission coupe une case d'une voie payante,
        #               Contrechamp marque un départ de lecture inverse qui paie
        # PREMIER MODÈLE : valeurs de départ, ni RTP ni volatilité calibrés.
        self.fs_tiers = {3: "eveil", 4: "convergence", 5: "eclipse"}
        power_weights = {"braise": 5, "scission": 3, "contrechamp": 2}
        # Ciblage productif du jeu de base (consensus du panel) : un follet sur
        # deux environ change ce que le joueur lit, sans que chaque pouvoir paie.
        base_aim = {"braise": 0.6, "scission": 0.5, "contrechamp": 0.6}
        self.power_profiles = {
            # Jeu de base : un seul type de pouvoir par spin. Plus fréquent
            # (0,08 → 0,12) et ciblé, pour une base VIVANTE : des micro-
            # événements réguliers entre deux bonus rares.
            "base": {
                "chance": 0.12,
                "follets": {1: 3, 2: 1},
                "kinds": {1: 1},
                "weights": power_weights,
                "wild_mults": {2: 5, 3: 4, 5: 2},
                "stack": 0.0,
                "aim": base_aim,
            },
            # Éveil : 1 à 2 follets, un seul pouvoir à la fois.
            "eveil": {
                "chance": 1.0,
                "follets": {1: 1, 2: 1},
                "kinds": {1: 1},
                "weights": power_weights,
                "wild_mults": {2: 4, 3: 4, 5: 3, 8: 1},
                "stack": 0.0,
                "incrust_slots": 1,
                "revive": 0.15,
            },
            # Convergence : 2 à 3 follets, jusqu'à deux pouvoirs ; Braise puis
            # Scission peuvent viser la même case.
            "convergence": {
                "chance": 1.0,
                "follets": {2: 1, 3: 1},
                "kinds": {1: 1, 2: 2},
                "weights": power_weights,
                "wild_mults": {2: 3, 3: 4, 5: 4, 8: 2, 10: 1},
                "stack": 0.5,
                "incrust_slots": 2,
                "revive": 0.3,
            },
            # Éclipse : 4 follets, les trois pouvoirs, les multiplicateurs les plus hauts.
            "eclipse": {
                "chance": 1.0,
                "follets": {4: 1},
                "all_powers": True,
                "weights": power_weights,
                "wild_mults": {3: 3, 5: 4, 8: 3, 10: 3, 15: 2, 20: 1, 25: 1},
                "stack": 0.5,
                "incrust_slots": 3,
                "revive": 0.3,
            },
            # Face-à-face : UN spin de base acheté, les quatre follets et les
            # trois pouvoirs d'Éclipse, des multiplicateurs jusqu'à ×50, ciblés
            # comme en base. Ni incrustation ni ravivage : pas de free spins.
            "faceaface": {
                "chance": 1.0,
                "follets": {4: 1},
                "all_powers": True,
                "weights": power_weights,
                "wild_mults": {5: 4, 10: 4, 15: 3, 25: 2, 50: 1},
                "stack": 0.5,
                "aim": base_aim,
            },
        }
        # Distribution `wincap` : chaque palier poussé vers ses issues fortes.
        # Sans ce biais, 50 000× reste atteignable mais si rare qu'un tirage
        # forcé chercherait des heures (le sample `0_0_ways` fait de même avec
        # ses rouleaux `FRWCAP` et des multiplicateurs plus généreux).
        self.wincap_power_bias = {tier: wincap_bias(profile) for tier, profile in self.power_profiles.items()}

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

        # Face-à-face : spin de base au profil `faceaface`, plateau tiré sans
        # aucun Scatter (`no_scatter`, `GameExecutables.draw_board`).
        faceaface_conditions = {
            "reel_weights": {self.basegame_type: {"BR0": 1}},
            "mult_values": {1: 1},
            "force_freegame": False,
            "power_tier": "faceaface",
            "no_scatter": True,
        }

        def wincap_distribution(quota: float, scatter_triggers: dict) -> Distribution:
            """Rounds qui atteignent le plafond : free spins forcés, pouvoirs biaisés.

            `win_criteria` fait rejouer le round tant qu'il n'atteint pas 50 000× ;
            le round s'arrête dès le plafond atteint (`gamestate.py`).
            """
            return Distribution(
                criteria="wincap",
                quota=quota,
                win_criteria=self.wincap,
                conditions={
                    **base_conditions,
                    "force_wincap": True,
                    "force_freegame": True,
                    "scatter_triggers": scatter_triggers,
                    "power_bias": self.wincap_power_bias,
                },
            )

        def base_distributions(freegame_quota: float) -> list:
            """Distributions d'un mode payé à la mise : plafond, bonus, zéro, jeu de base.

            `freegame_quota` : part des books simulés qui déclenchent le bonus.
            Les autres parts se partagent le reste dans les proportions du mode
            `base` (0,4 / 0,5). La fréquence JOUÉE du bonus ne vient pas de là :
            l'optimiseur la fixe (`game_optimization.py`) ; le quota donne
            seulement assez de books de chaque sorte pour qu'il choisisse.
            """
            rest = 1 - freegame_quota
            return [
                wincap_distribution(0.001, {3: 1, 4: 1, 5: 1}),
                Distribution(
                    criteria="freegame",
                    quota=freegame_quota,
                    conditions={
                        **base_conditions,
                        "force_wincap": False,
                        "force_freegame": True,
                        "scatter_triggers": {3: 100, 4: 20, 5: 5},
                    },
                ),
                Distribution(
                    criteria="0",
                    quota=round(rest * 4 / 9, 6),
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
                    quota=round(rest * 5 / 9, 6),
                    conditions={
                        "reel_weights": {self.basegame_type: {"BR0": 1}},
                        "force_wincap": False,
                        "force_freegame": False,
                        "mult_values": {1: 1},
                    },
                ),
            ]

        def buy_mode(name: str, cost: float, scatters: int, wincap: bool = True) -> BetMode:
            """Achat d'un palier : free spins forcés, déclenchés par `scatters` Scatters.

            `wincap` : le mode a sa distribution de rounds au plafond.
            """
            distributions = [wincap_distribution(0.001, {scatters: 1})] if wincap else []
            return BetMode(
                name=name,
                cost=cost,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=distributions
                + [
                    Distribution(
                        criteria="freegame",
                        quota=1 - sum(d.get_quota() for d in distributions),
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
                # Le plafond passe par les free spins : un spin de base n'a qu'un
                # ou deux follets, ×5 au plus. Les trois paliers y mènent.
                distributions=base_distributions(0.1),
            ),
            # Chance de bonus : mode à ACTIVER (`is_feature`), il reste actif
            # d'un pari à l'autre, comme les Wild Spins de BITE BLOOM ; ce n'est
            # pas un achat. Le JEU ne change pas (mêmes rouleaux, mêmes follets,
            # même plafond, même RTP) : une seule variable, la fréquence du
            # bonus, que l'optimiseur relève d'environ ×3 pour ce prix
            # (`game_optimization.base_conditions`). Le quota ×3 donne
            # seulement assez de bonus simulés pour qu'il la fixe.
            BetMode(
                name="chance",
                cost=CHANCE_COST,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=False,
                distributions=base_distributions(0.3),
            ),
            # Éveil sans distribution `wincap` : même biaisé (deux follets d'un
            # seul pouvoir, Braise ×5 ou ×8), aucun round n'a atteint 50 000× en
            # 150 000 essais, deux fois, et le plus haut de 50 000 rounds biaisés
            # vaut 20 468× (mesures du 2026-12-05). Un tirage forcé bloquerait
            # `run.py`. Plafond réel d'Éveil : décision à prendre avec la
            # calibration (accepter un maximum plus bas, ou d'autres valeurs).
            # Ces mesures précèdent l'Ascension : un Éveil peut désormais monter
            # jusqu'en Éclipse, et 214 rounds sur 1 000 (graines 0 à 999, profils
            # non calibrés) y atteignent 50 000× — à remesurer à la calibration.
            buy_mode("eveil", 100.0, 3, wincap=False),
            buy_mode("convergence", 300.0, 4),
            buy_mode("eclipse", 750.0, 5),
            # Face-à-face : un seul spin de base, sans Scatter ni free spins, au
            # profil `faceaface`. Le plafond (50 000× la mise de base) y reste
            # celui du jeu : quatre follets et des Wilds jusqu'à ×50 qui se
            # multiplient d'une colonne à l'autre peuvent l'atteindre en un spin.
            BetMode(
                name="faceaface",
                cost=FACEAFACE_COST,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=[
                    Distribution(
                        criteria="wincap",
                        quota=0.01,
                        win_criteria=self.wincap,
                        conditions={**faceaface_conditions, "force_wincap": True, "power_bias": self.wincap_power_bias},
                    ),
                    Distribution(
                        criteria="basegame",
                        quota=0.99,
                        conditions={**faceaface_conditions, "force_wincap": False},
                    ),
                ],
            ),
        ]
