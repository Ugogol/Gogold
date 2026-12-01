"""Configuration du jeu BITE BLOOM."""

import os

from src.config.config import Config
from src.config.betmode import BetMode
from src.config.distributions import Distribution

#: Identifiant de DÉVELOPPEMENT. Stake n'a pas encore attribué le vrai game_id.
#: Centralisé ici : ne pas le recopier ailleurs.
DEV_GAME_ID = "0_0_bite_bloom"


# ═════════════════════════════════════════════════════════════════════════════
# NIVEAU A — IDENTITÉ DU JEU
#
# Ce qui fait que BITE BLOOM est BITE BLOOM. Ces règles ne se règlent
# pas : les toucher change le jeu, pas son équilibre. Chacune est verrouillée
# par un test de `math/tests/bite_bloom/`.
#
#   grille 5x5 · connexion minimum 4
#   multiplicateur implicite d'une case = x1
#   une connexion paie la SOMME des multiplicateurs de ses cases
#   ordre PAY -> UPGRADE : on paie à la valeur courante, la case double ensuite
#   UN SEUL CRAN PAR RÉSOLUTION : les positions gagnantes sont dédoublonnées
#     avant l'upgrade. Une case partagée par 1, 2, 6 ou 8 connexions simultanées
#     ne progresse que de xN à x2N — jamais x2^nombre de connexions.
#   progression x1 -> x2 -> x4 -> ... -> x4096
#   multiplicateurs persistants entre les Free Spins
#   Wild principal : charge et déplacement
# ═════════════════════════════════════════════════════════════════════════════

#: Taille minimale d'une connexion.
MIN_CLUSTER_SIZE = 4

#: Plafond du multiplicateur d'une case.
MAX_POSITION_MULT = 4096


# ═════════════════════════════════════════════════════════════════════════════
# NIVEAU B — RÈGLES DE GAMEPLAY
#
# Le design actuel, et il ne bouge pas sans décision explicite. Mais ce ne sont
# PAS des invariants d'identité : ces règles pourront être rediscutées.
#
#   4 connexions Wild en Base -> Bonus       10 Free Spins
#   4 connexions Wild dans un FS -> +5       features sur dead spin
#   H4 réservé au Bonus
#   Wild principal collant : il ne tombe jamais pendant un tumble, il ne
#   bouge qu'en se téléportant (`keep_wild_in_place`)
# ═════════════════════════════════════════════════════════════════════════════

#: Nombre de connexions du Wild menant au Bonus, puis au retrigger.
WILD_MAX_CHARGE = 4

#: SUPER BONUS — déclenché par les 4 connexions d'un Super Wild (`SW`).
#:
#: La mécanique de déclenchement est RIGOUREUSEMENT celle du bonus normal : même
#: compteur, même seuil, même règle « une charge par cascade ». Seule la NATURE
#: du Wild principal change, et avec elle le bonus obtenu. C'est voulu : deux
#: mécaniques parallèles auraient doublé la surface de test pour un gain de
#: design nul.
#:
#: Le Super Bonus est le Bonus normal amélioré sur un seul point : toutes les
#: cases de la grille de multiplicateurs démarrent un cran plus haut. `0` étant
#: le x1 implicite et la progression un DOUBLEMENT, « un cran » vaut 2.
SUPER_BONUS_START_MULT = 2



# ═════════════════════════════════════════════════════════════════════════════
# NIVEAU C — PARAMÈTRES DE BALANCING
#
# Tout ce qui suit se règle. Rien ici n'est une règle de jeu.
#
#   paytable · bandes BR0/BR1/FR0/FR1 · densité du Wild en Base et en Bonus
#   MAX_CASCADES_PER_SPIN · poids des features · poids du symbole du Snake
#   WILD_SPLIT_EXTRA_WILDS · plafond de gain
#
# Le levier principal reste les BANDES : elles portent la distribution des
# symboles et la fréquence d'apparition du Wild, au reveal comme au refill.
# Cette distribution n'est volontairement dupliquée nulle part.
# ═════════════════════════════════════════════════════════════════════════════

#: Plafond de gain d'un pari. Mécanisme Stake standard (`config.wincap`) :
#: le SDK émet un event `wincap` et borne le payout.
MAX_WIN = 10_000.0

#: Nombre de Wild temporaires produits par le Wild Split. Le concept — des Wild
#: temporaires, à usage unique, distincts du Wild principal — est une règle ;
#: leur NOMBRE est un paramètre.
WILD_SPLIT_EXTRA_WILDS = 3

#: Nombre maximum de cascades enchaînées dans un spin. `None` = aucun plafond.
#:
#: ⚠️ SUPPRIMÉ (6 -> None). Même à 6, le plafond contredisait la RÈGLE DE JEU
#: « le spin continue tant qu'une connexion reste possible » : la dernière
#: connexion était payée mais le plateau ne cascadait pas, la connexion restait
#: visible, et le `wildMove` qui la suivait n'était jamais rejoué faute de
#: `tumbleBoard` — la 4e charge, donc le Bonus, partait sans que le joueur voie
#: le Wild bouger. Constaté en jeu sur un book réel (7 connexions, 6 cascades).
#: Le sample `0_0_cluster` n'a pas de plafond non plus. Historique ci-dessous.
#:
#: ⚠️ RELEVÉ DE 3 À 6. À 3, ce paramètre de balancing contredisait une RÈGLE DE
#: JEU : « le spin continue tant qu'une connexion reste possible ».
#:
#: La collision était structurelle, pas fortuite. Le Wild ne se charge que d'un
#: cran par tour de cascade, donc atteindre la charge 4 coûte exactement une
#: résolution initiale plus TROIS cascades. Le plafond tombait donc sur la 4e
#: connexion à chaque fois, sans exception — mesuré sur 871 rounds de
#: `books_base`, tous à 3 cascades. Conséquence : le Base Game ne pouvait
#: structurellement jamais produire une 5e connexion.
#:
#: Mesure de l'impact avant relèvement, sur 449 195 spins : 1,86 % étaient
#: coupés alors qu'un gain restait à résoudre, dont seulement 10,7 % avec
#: déclenchement Bonus — le plafond touchait donc surtout des spins ordinaires.
#:
#: 6 plutôt que `None` : une borne protège d'un enchaînement pathologique, et à
#: ce niveau elle ne se déclenche quasiment jamais (la charge 3 n'est atteinte
#: que dans 1,35 % des spins).
#:
#: Sémantique quand le plafond est atteint : la résolution en cours est payée
#: normalement, ses multiplicateurs sont appliqués normalement, puis aucune
#: nouvelle cascade n'est engagée. Rien n'est annulé, aucun symbole n'est
#: retiré, aucun gain déjà résolu n'est supprimé — le spin s'arrête simplement
#: de se relancer. Le plafond ne touche NI la progression x2, NI la somme des
#: multiplicateurs, NI le plafond x4096.
MAX_CASCADES_PER_SPIN = None

#: TEST_ONLY - longueur (min, max) du trajet du Wild Snake, en pas.
#: Le minimum de 3 garantit un groupe de 4 cases converties : le contrat
#: frontend exige un trajet non vide et la connexion doit exister.
SNAKE_PATH_LENGTH = (3, 5)

#: TEST_ONLY - symbole vers lequel le Wild Snake rampe.
#:
#: Poids uniformes pour l'instant : le partage Low/High et la rareté de H4 ne
#: sont PAS décidés. H4 est absent du Base Game, comme partout ailleurs.
SNAKE_SYMBOL_WEIGHTS = {
    #: Low 65 % / High 35 %. Parmi les High : H1 > H2 > H3 >>> H4.
    "basegame": {"L1": 16.25, "L2": 16.25, "L3": 16.25, "L4": 16.25, "H1": 16, "H2": 11, "H3": 8},
    "freegame": {
        "L1": 16.25, "L2": 16.25, "L3": 16.25, "L4": 16.25,
        "H1": 15, "H2": 10, "H3": 8, "H4": 2,
    },
}

#: BALANCING_V3 - feature tirée sur un dead spin éligible du Bonus.
#:
#: Rage la plus fréquente, Snake la plus rare : elle fabrique directement une
#: connexion, donc un gain quasi certain.
#:
#: Réglées par COMPARAISON APPARIÉE — mêmes graines pour tous les candidats.
#: L'écart entre deux jeux de poids se mesure de façon fiable ; le NIVEAU absolu
#: du RTP, non. Mesuré sur 120 000 wagers :
#:     1.5/1.0/0.4  -> référence
#:     2.1/1.4/0.55 -> +0.014
#:     2.4/1.6/0.65 -> +0.037   <- retenu
#: Appliqué à la meilleure estimation absolue (0.9291 sur 400 000 wagers), cela
#: place le RTP autour de 0.966 et remonte la moyenne du Bonus de 61x à 64x.
#:
#: `none` seul : AUCUNE fréquence de feature n'est décidée à ce stade, donc
#: aucune ne se déclenche d'elle-même. Les tests et les books canoniques
#: forcent la feature explicitement. C'est LE paramètre à trancher avant
#: l'optimisation.
# ── POPULATION D'OPTIMISATION — ni identite, ni gameplay, ni balancing ──────
#
# Ces valeurs ne decrivent PAS le jeu : elles disent seulement combien de books
# de chaque sorte la simulation doit produire pour que l'optimizer ait de quoi
# travailler. La probabilite reelle de chaque issue est fixee ensuite par les
# POIDS de la lookup table, pas par ces quotas.
#
# Le run precedent n'avait qu'un seul criteria couvrant tous les paris :
# l'optimizer traitait 100 000 books comme une population interchangeable et
# detruisait la forme du jeu. Les quotas ci-dessous garantissent au contraire
# une population reelle dans chaque categorie, y compris les rares.
WINCAP_QUOTA = 0.01
FREEGAME_QUOTA = 0.30
ZERO_QUOTA = 0.34
BASEGAME_QUOTA = 0.35

#: Quotas du mode Bonus Buy. Le gros de la population joue les bandes normales ;
#: une petite part force le plafond, sans quoi la fence `wincap` serait vide —
#: la population naturelle n'en produisait qu'UN sur 5 000 Books.
BUY_WINCAP_QUOTA = 0.004
BUY_FREEGAME_QUOTA = 0.996

#: SUPER BONUS BUY — prix, en multiples de la mise de base.
#:
#: Fixé au même rapport prix / valeur que le Bonus Buy (100x). Mesuré sur
#: 20 000 achats forcés par mode, AVANT pondération de la lookup table :
#:
#:   bonus        payout moyen 36.25x  IC95 30.8-42.4   médiane 3.7x   p99 345x
#:   super_bonus  payout moyen 55.78x  IC95 49.7-62.4   médiane 7.4x   p99 690x
#:
#: Rapport 1.54 -> 154x, arrondi à 150x. L'optimizer pondère alors les deux
#: populations du même facteur pour atteindre le RTP : les deux achats ont la
#: même forme, le Super Bonus coûte plus parce qu'il rapporte plus.
SUPER_BONUS_COST = 150.0

#: Modes dont l'achat EST un Bonus : leur spin d'achat porte le Wild acheté
#: (`place_buy_wild`) et doit donner exactement ce Bonus (`check_repeat`). Les
#: autres modes payants (`spin_x32`) jouent un spin de Base Game ordinaire.
BONUS_BUY_MODES = ("bonus", "super_bonus")

#: WILD SPINS — mode à ACTIVER (`is_feature`, comme une mise « ante ») : chaque
#: spin coûte WILD_SPINS_COST mises de base, un Wild est garanti sur le plateau
#: de départ et le Bonus est plus fréquent. Le jeu lui-même ne change pas :
#: seules les FRÉQUENCES le font, et c'est l'optimizer qui les fixe (fences
#: de `game_optimization.py`). Prix rond voulu : 3x.
#:
#: Mesuré sur le mode `base` publié (BALANCING_V5, LUT pondérée) : le Bonus
#: tombe 1 pari sur 78 et porte 0.80x des 0.96x de RTP ; le reste du Base Game
#: rend 0.16x. À 3x, le RTP de 96 % finance 2.88x par spin, soit un Bonus
#: environ 3.4 fois plus fréquent (1 sur ~23).
WILD_SPINS_COST = 3.0

#: SPIN x32 — mode à ACTIVER (comme les Wild Spins) : tant qu'il est actif,
#: chaque spin coûte SPIN_X32_COST mises et TOUTES les cases de la grille de
#: multiplicateurs démarrent à x32 au lieu du x1 implicite. Aucun
#: gain garanti : sans connexion, la grille ne sert à rien (~91 % des spins).
#: La progression reste celle du jeu (doublement, plafond x4096) et la grille
#: passe au Bonus s'il se déclenche, comme pour n'importe quel spin.
#:
#: Prix mesuré (spins appariés x1 / x32 pondérés comme la LUT publiée) : gain
#: moyen ~18x, soit ~19x pour 96 % de RTP — arrondi à 20x, l'optimizer cale
#: les fréquences sur ce prix.
SPIN_X32_START_MULT = 32

#: Modes dont les gains HORS Bonus sont classés au force record (`band`), pour
#: que l'optimizer dose séparément les gros gains de Base Game. Indispensable au
#: spin x32, dont ~1 gain sur 6 dépasse 40 fois son prix (limite 3 étoiles
#: `etl40b`) ; utile aux Wild Spins pour la même raison. Le mode `base`
#: (BALANCING_V5) n'est pas concerné : ses force records restent inchangés.
BAND_RECORD_MODES = ("wild_spins", "spin_x32")

#: Seuil de la bande `big`, en multiples du PRIX du mode — celui de la limite
#: 3 étoiles `etl40b` de Stake (`utils/analysis/distribution_functions.py`).
BAND_BIG_COST_MULTIPLE = 40
SPIN_X32_COST = 20.0

#: Bornes de classement des Bonus, en multiplicateurs de mise. Convention :
#: INTERVALLE FERME A GAUCHE, OUVERT A DROITE. Un Book tombe donc dans un seul
#: bucket, et tout Book Bonus est classable. Le classement porte sur le payout
#: TOTAL du round (spin declencheur + Free Spins), jamais sur le seul Bonus :
#: c'est ce total que la lookup table pondere.
BONUS_BUCKET_BOUNDS = {"low": (0.0, 20.0), "medium": (20.0, 100.0),
                       "high": (100.0, 500.0), "mega": (500.0, MAX_WIN)}

DEAD_SPIN_FEATURE_WEIGHTS = {"none": 95.35, "rage": 2.4, "wildSplit": 1.6, "wildSnake": 0.65}


# ── PAYTABLE — BALANCING_V3_1, NON_FINAL ───────────────────────────────────────
#
# Même structure que BALANCING_V1, ramenée au niveau qu'impose la mécanique :
# une case double à chaque participation et une connexion paie la SOMME des
# multiplicateurs de ses cases. Quatre cases vierges paient déjà x4.
#
# ⚠️ CONTRAINTE STRUCTURELLE : le RGS impose des gains multiples de 0,10x, et
# 0,10x est donc le plancher absolu d'une entrée. À ce niveau de paytable, les
# petites tailles de connexion sont écrasées contre ce plancher : la hiérarchie
# reste NON DÉCROISSANTE mais n'est plus strictement croissante sur les premiers
# paliers. C'est le prix du plancher, pas un choix de design — voir le rapport
# de l'étape 16.
#
# L'ordre L1 <= L2 <= L3 <= L4 <= H1 <= H2 <= H3 <= H4 est conservé partout, H4
# reste le plus rémunérateur et absent du Base Game (bandes BR0/BR1).

PAYTABLE_TIERS = [
    (MIN_CLUSTER_SIZE, 4),
    (5, 5),
    (6, 6),
    (7, 7),
    (8, 8),
    (9, 9),
    (10, 11),
    (12, 14),
    (15, 19),
    (20, 25),
]

#: Gains en DIXIÈMES de mise — l'unité imposée par le RGS. Une ligne par
#: symbole, une colonne par palier de `PAYTABLE_TIERS`.
#: Courbe LOW COMMUNE. Décision de design : les quatre Low forment un seul
#: niveau économique. Ils gardent des distributions et des identités visuelles
#: différentes, mais paient exactement pareil.
#:
#: Dérivée de V3 par MOYENNE PONDÉRÉE PAR L'EXPOSITION RÉELLE — pour chaque
#: palier, la moyenne des valeurs L1..L4 de V3 pondérée par la somme des
#: `clusterMult` que chaque symbole y a réellement produite sur 80 000 wagers.
#: C'est ce qui perturbe le moins le RTP. Les paliers 12+ n'ont aucune
#: exposition mesurée (de telles connexions n'arrivent jamais) : ils reprennent
#: la moyenne simple des quatre courbes V3.
LOW_DIMES = [1, 1, 1, 1, 1, 2, 4, 5, 6, 10]

PAYTABLE_V3_1_DIMES = {
    #        4   5   6   7   8   9  10-11 12-14 15-19 20+
    "L1": LOW_DIMES,
    "L2": LOW_DIMES,
    "L3": LOW_DIMES,
    "L4": LOW_DIMES,
    "H1": [  2,  3,  3,  4,  4,  5,   6,    9,   12,   18],
    "H2": [  3,  3,  4,  5,  5,  6,   8,   11,   15,   23],
    "H3": [  3,  4,  5,  5,  6,  8,  10,   13,   18,   28],
    "H4": [  4,  5,  5,  6,  8,  9,  12,   16,   22,   33],
}


class GameConfig(Config):
    """Configuration singleton de BITE BLOOM."""

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        super().__init__()
        self.game_id = DEV_GAME_ID
        self.provider_number = 0
        self.working_name = "Bite Bloom"
        # Repris dans `config_fe_<id>.json`. Sans eux, le fichier frontend portait
        # les valeurs d'exemple du SDK (`sample_provider`, `sample_lines`).
        self.provider_name = "gogold"
        self.game_name = "bite_bloom"
        self.wincap = MAX_WIN
        self.win_type = "cluster"
        self.rtp = 0.96
        self.construct_paths()

        # Grille 5x5.
        self.num_reels = 5
        self.num_rows = [5] * self.num_reels

        # BALANCING_V3_1 — NON_FINAL. Voir PAYTABLE_TIERS / PAYTABLE_V3_1_DIMES.
        pay_group = {}
        for symbol, row in PAYTABLE_V3_1_DIMES.items():
            for tier, dimes in zip(PAYTABLE_TIERS, row):
                pay_group[(tier, symbol)] = dimes / 10.0
        self.paytable = self.convert_range_table(pay_group)

        self.include_padding = True
        # Aucun scatter : le Bonus se déclenche sur la 4e connexion du Wild.
        #: `SW` est déclaré Wild au même titre que `W` : c'est ce qui le fait
        #: substituer dans les clusters. Sans cette ligne le Super Wild serait un
        #: symbole ordinaire, qui ne connecterait rien.
        self.special_symbols = {"wild": ["W", "SW"]}

        # BITE BLOOM ne déclenche pas sur des scatters. Le dictionnaire reste
        # présent parce que le SDK le lit, mais la condition réelle est
        # `bonus_pending` — voir GameStateOverride.check_fs_condition.
        self.freespin_triggers = {
            self.basegame_type: {WILD_MAX_CHARGE: 10},
            self.freegame_type: {WILD_MAX_CHARGE: 5},
        }
        self.anticipation_triggers = {
            self.basegame_type: WILD_MAX_CHARGE,
            self.freegame_type: WILD_MAX_CHARGE,
        }

        self.maximum_board_mult = MAX_POSITION_MULT
        self.wild_split_extra_wilds = WILD_SPLIT_EXTRA_WILDS
        self.snake_path_length = SNAKE_PATH_LENGTH
        self.max_cascades_per_spin = MAX_CASCADES_PER_SPIN
        self.refill_reels = {self.basegame_type: "BR1", self.freegame_type: "FR1"}
        self.snake_symbol_weights = SNAKE_SYMBOL_WEIGHTS
        self.dead_spin_feature_weights = DEAD_SPIN_FEATURE_WEIGHTS

        #: H4 n'apparaît qu'en Bonus. Garanti par les bandes : BR0 n'en contient
        #: aucun, FR0 en contient. Vérifié par les tests.
        # ── BANDES — BALANCING_V2, NON_FINAL ─────────────────────────────────────
#
# BR0/FR0 (reveal)  concentrees : L2 et L3 a 20 %, ce qui maintient un premier
#                   hit accessible (~14-17 %).
# BR1/FR1 (refill)  uniformes sur tous les symboles payants, Wild tres rare.
#                   Les cases liberees ne reforment donc presque jamais une
#                   connexion immediate, et le multiplicateur s empile beaucoup
#                   moins sur les memes cases.
#
# Effet mesure a hit rate egal (16.7 %) : RTP 15.74 -> 8.95, clusterMult
# 134 -> 66, wincap 1/556 -> 1/1429. Voir baseline/BASELINE.md.
#
# WILD RARE EN BASE GAME (BALANCING_V13). BR0 et BR1 sont leurs versions
# precedentes repetees 5 fois, dont on n'a garde qu'un W et qu'un SW sur 5 ; les
# cases liberees portent un symbole payant different de ses voisins, choisi pour
# garder les proportions des autres symboles. W : 3,4 % -> 0,7 % des cases du
# reveal, SW divise d'autant (le rapport W / SW est inchange). Un Wild est visible
# au reveal 1 spin sur 6,4 au lieu de 1 sur 1,7. La frequence du Bonus, elle, ne
# vient pas des bandes : ce sont les fences de l'optimizer qui la fixent.
# Le Wild garanti est le role des Wild Spins (`wild_spins`).
#
#: Deux reelsets par mode : `*R0` pour le reveal, `*R1` pour les refills
        #: après tumble. Séparer les deux est le levier qui découple le premier
        #: hit (qu'on veut accessible) de la reconnexion (qu'on veut rare).
        reels = {"BR0": "BR0.csv", "FR0": "FR0.csv", "BR1": "BR1.csv", "FR1": "FR1.csv"}
        self.reels = {}
        for name, filename in reels.items():
            self.reels[name] = self.read_reels_csv(os.path.join(self.reels_path, filename))

        self.bet_modes = [
            BetMode(
                name="base",
                cost=1.0,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=False,
                #: ORDRE SIGNIFICATIF. L'optimizer traite les fences dans l'ordre
                #: des criteria et RETIRE les books au fur et a mesure : le
                #: criteria attrape-tout doit venir en dernier, sinon il vide la
                #: table avant les autres. Meme ordre que le sample officiel.
                distributions=self.base_distributions(),
            ),
            BetMode(
                name="bonus",
                cost=100.0,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=True,
                #: ORDRE SIGNIFICATIF, comme pour le mode base : l'optimizer
                #: traite les fences dans l'ordre et retire les Books attribués.
                distributions=[
                    Distribution(
                        criteria="wincap",
                        quota=BUY_WINCAP_QUOTA,
                        win_criteria=self.wincap,
                        conditions={
                            #: Même recette que le criteria `wincap` du mode base :
                            #: FR1 rend le plafond atteignable (1,07 % contre
                            #: 0,00 % pour FR0, mesuré sur 1500 Bonus forcés).
                            #: Ce mélange ne sert QU'À peupler la fence ; la
                            #: probabilité réelle vient du poids de la LUT.
                            "reel_weights": {
                                self.basegame_type: {"BR0": 1},
                                self.freegame_type: {"FR0": 1, "FR1": 5},
                            },
                            "force_wincap": True,
                            "force_freegame": True,
                        },
                    ),
                    Distribution(
                        criteria="freegame",
                        quota=BUY_FREEGAME_QUOTA,
                        conditions={
                            #: Bandes NORMALES. Le Bonus acheté joue exactement le
                            #: même jeu que le Bonus naturel : payer l'accès ne
                            #: donne ni meilleurs reels, ni plus de Free Spins.
                            "reel_weights": {
                                self.basegame_type: {"BR0": 1},
                                self.freegame_type: {"FR0": 1},
                            },
                            "force_wincap": False,
                            "force_freegame": True,
                        },
                    ),
                ],
            ),
            BetMode(
                name="super_bonus",
                cost=SUPER_BONUS_COST,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=True,
                #: Même construction que le mode `bonus`, une seule différence :
                #: `force_super_bonus`. Le bonus acheté est un SUPER Bonus — la
                #: grille démarre un cran plus haut (`raise_grid_one_notch`).
                #: Mêmes bandes, mêmes Free Spins : rien d'autre n'est acheté.
                distributions=[
                    Distribution(
                        criteria="wincap",
                        quota=BUY_WINCAP_QUOTA,
                        win_criteria=self.wincap,
                        conditions={
                            "reel_weights": {
                                self.basegame_type: {"BR0": 1},
                                self.freegame_type: {"FR0": 1, "FR1": 5},
                            },
                            "force_wincap": True,
                            "force_freegame": True,
                            "force_super_bonus": True,
                        },
                    ),
                    Distribution(
                        criteria="freegame",
                        quota=BUY_FREEGAME_QUOTA,
                        conditions={
                            "reel_weights": {
                                self.basegame_type: {"BR0": 1},
                                self.freegame_type: {"FR0": 1},
                            },
                            "force_wincap": False,
                            "force_freegame": True,
                            "force_super_bonus": True,
                        },
                    ),
                ],
            ),
            BetMode(
                name="wild_spins",
                cost=WILD_SPINS_COST,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                #: Mode à activer : il reste actif d'un pari à l'autre (`is_feature`),
                #: comme une mise « ante ». Ce n'est pas un achat direct.
                is_feature=True,
                is_buybonus=False,
                #: Les distributions du mode `base`, Wild garanti en plus
                #: (`guarantee_wild`, voir `place_guaranteed_wild`). La fréquence du
                #: Bonus est fixée par l'optimizer, pas par les bandes.
                distributions=self.base_distributions({"guarantee_wild": True}),
            ),
            BetMode(
                name="spin_x32",
                cost=SPIN_X32_COST,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                #: Mode à activer : il reste actif d'un pari à l'autre (`is_feature`),
                #: comme les Wild Spins. Ce n'est pas un achat direct.
                is_feature=True,
                is_buybonus=False,
                #: Les distributions du mode `base`, grille de départ à x32
                #: (`start_mult`, voir `apply_start_mult`).
                distributions=self.base_distributions({"start_mult": SPIN_X32_START_MULT}),
            ),
        ]

    def base_distributions(self, extra: dict = None) -> list:
        """Distributions du Base Game, partagées par `base`, `wild_spins` et `spin_x32`.

        `extra` s'ajoute aux conditions de chaque criteria : `guarantee_wild`
        pour les Wild Spins, `start_mult` pour le spin x32. Le mode `base` n'en
        reçoit aucune — ses conditions sont exactement celles de BALANCING_V5.
        """
        extra = extra or {}
        return [
            Distribution(
                criteria="wincap",
                quota=WINCAP_QUOTA,
                win_criteria=self.wincap,
                conditions={
                    **extra,
                    #: Le sample officiel atteint le plafond avec une bande
                    #: dediee (WCAP). Mesure ici : FR1, deja presente, y
                    #: parvient 1,07 % du temps contre 0,00 % pour FR0
                    #: (1500 Bonus forces chacun). Une bande de plus serait
                    #: donc inutile. C'est coherent avec l'etape 15 : un
                    #: reveal disperse concentre les gains autour du Wild.
                    #: Ce melange ne sert QU'a peupler le criteria `wincap` ;
                    #: la probabilite reelle du Max Win est fixee ensuite
                    #: par le poids de la lookup table.
                    "reel_weights": {
                        self.basegame_type: {"BR0": 1},
                        self.freegame_type: {"FR0": 1, "FR1": 5},
                    },
                    "force_wincap": True,
                    "force_freegame": True,
                },
            ),
            Distribution(
                criteria="freegame",
                quota=FREEGAME_QUOTA,
                conditions={
                    **extra,
                    "reel_weights": {
                        self.basegame_type: {"BR0": 1},
                        self.freegame_type: {"FR0": 1},
                    },
                    "force_wincap": False,
                    "force_freegame": True,
                },
            ),
            Distribution(
                criteria="0",
                quota=ZERO_QUOTA,
                win_criteria=0.0,
                conditions={
                    **extra,
                    #: BITE BLOOM declenche le Bonus sur la 4e connexion
                    #: du Wild, pas sur des scatters : meme sans
                    #: `force_freegame`, un round peut y entrer. Les bandes
                    #: du Bonus doivent donc etre declarees ici aussi.
                    "reel_weights": {
                        self.basegame_type: {"BR0": 1},
                        self.freegame_type: {"FR0": 1},
                    },
                    "force_wincap": False,
                    "force_freegame": False,
                },
            ),
            Distribution(
                criteria="basegame",
                quota=BASEGAME_QUOTA,
                conditions={
                    **extra,
                    #: BITE BLOOM declenche le Bonus sur la 4e connexion
                    #: du Wild, pas sur des scatters : meme sans
                    #: `force_freegame`, un round peut y entrer. Les bandes
                    #: du Bonus doivent donc etre declarees ici aussi.
                    "reel_weights": {
                        self.basegame_type: {"BR0": 1},
                        self.freegame_type: {"FR0": 1},
                    },
                    "force_wincap": False,
                    "force_freegame": False,
                },
            ),
        ]
