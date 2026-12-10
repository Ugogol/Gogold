"""Conditions de l'optimiseur Stake pour EYE SEE YOU — PROVISOIRES, jamais lancées.

L'optimiseur ne touche pas aux books : il cherche le poids de chaque book dans
la lookup table, fence par fence. Il n'est pas lancé tant que la table de
gains, les rouleaux et les profils de pouvoirs ne sont pas calibrés
(`run.py` : `run_optimization` à False) ; ce module garantit seulement que
`OptimizationSetup(GameConfig())` se construit et passe
`verify_optimization_input`.

UN BLOC PAR MODE, DÉDUIT DE SES DISTRIBUTIONS
---------------------------------------------
Chaque mode de `game_config.bet_modes` reçoit une fence par criteria de ses
distributions, ni plus ni moins : `verify_optimization_input` exige que chaque
criteria ait sa fence, et une fence sans book fait sortir l'optimiseur en
erreur. Un nouveau mode n'a donc rien à déclarer ici s'il reprend les criteria
connus (`wincap`, `freegame`, `0`, `basegame`) ; seules les cibles ci-dessous
seraient à revoir.

UNITÉS
------
Comme dans BITE BLOOM : une fence donne `rtp` RAPPORTÉ AU PRIX du mode et
`hr` en paris (1 / probabilité par pari). Les gains moyens, eux, se pensent en
mises de BASE : `rtp` = probabilité × gain moyen / prix.

PARTS DE RTP
------------
La somme des fences doit égaler le RTP du mode. `wincap` prend une part
infime (convention du sample `0_0_ways`, comme BITE BLOOM), `0` rien, et la
dernière fence le reste :
  jeu de base  `freegame` FREEGAME_RTP_SHARE, `basegame` le reste ;
  Chance       le jeu de base inchangé (même fréquence, même gain moyen hors
               bonus, même bonus moyen) : le prix supplémentaire ne finance
               que des bonus PLUS FRÉQUENTS (`base_conditions`) ;
  achat        l'unique autre criteria (`freegame`, ou `basegame` pour le
               Face-à-face) prend tout le reste.

`wincap` est une fence à payout exact : `av_win` est le plafond en mise de
base, comme dans BITE BLOOM (dont les notes détaillent les unités côté Rust).
Les autres fences ne donnent que `rtp` et `hr` (ou `hr="x"` sur un achat,
comme le sample), jamais `av_win`, pour ne pas mêler mise de base et prix
d'achat.
"""

from optimization_program.optimization_config import (
    ConstructScaling,
    ConstructParameters,
    ConstructConditions,
    ConstructFenceBias,
    verify_optimization_input,
)

#: Part de RTP des rounds au plafond : la fréquence s'en déduit (av_win / rtp).
WINCAP_RTP = 0.001

#: Jeu de base : part de RTP apportée par les free spins. PROVISOIRE. La
#: machine est voulue très volatile, avec un jeu de base qui paie peu : le
#: bonus porte plus de la moitié du retour.
FREEGAME_RTP_SHARE = 0.55

#: Fréquences visées en jeu de base, en paris. PROVISOIRES (valeurs du sample).
FREEGAME_HIT = 200
BASEGAME_HIT = 3.5


def criteria_of(bet_mode) -> list:
    """Criteria des distributions d'un mode, dans l'ordre de `game_config`."""
    return [distribution.get_criteria() for distribution in bet_mode.get_distributions()]


def check_fences(bet_mode, conditions: dict) -> None:
    """Une fence par criteria du mode, ni plus ni moins.

    `verify_optimization_input` ne refuse qu'un criteria SANS fence ; une fence
    sans criteria resterait vide et ferait échouer l'optimiseur bien plus tard.
    Un nouveau mode aux criteria inédits doit recevoir ses propres cibles.
    """
    assert set(conditions) == set(criteria_of(bet_mode)), (
        f"{bet_mode.get_name()} : fences {sorted(conditions)} ≠ criteria {sorted(criteria_of(bet_mode))}"
    )


def base_conditions(bet_mode) -> dict:
    """Fences d'un mode payé à la mise : plafond, zéro, bonus, jeu de base.

    Le jeu de base du mode `base` sert d'étalon, en mises de base par pari :
    hors bonus, il rend `rtp − WINCAP_RTP − FREEGAME_RTP_SHARE` ; un bonus
    vaut en moyenne `FREEGAME_RTP_SHARE × FREEGAME_HIT`. Un mode plus cher (la
    Chance de bonus) garde ces deux valeurs et sa part de plafond ; tout le
    reste de son budget (`rtp × prix`) va au bonus, qui devient d'autant plus
    fréquent. À prix 1, on retrouve exactement les cibles du mode `base`.
    """
    criteria = criteria_of(bet_mode)
    rtp, cost = bet_mode.get_rtp(), bet_mode.get_cost()
    wincap_rtp = WINCAP_RTP if "wincap" in criteria else 0.0
    body = rtp - WINCAP_RTP - FREEGAME_RTP_SHARE  # mises de base par pari
    bonus_average = FREEGAME_RTP_SHARE * FREEGAME_HIT  # mises de base
    bonus = (rtp - wincap_rtp) * cost - body  # mises de base par pari
    conditions = {}
    if "wincap" in criteria:
        conditions["wincap"] = ConstructConditions(
            rtp=wincap_rtp, av_win=bet_mode.get_wincap(), search_conditions=bet_mode.get_wincap()
        ).return_dict()
    conditions["0"] = ConstructConditions(rtp=0, av_win=0, search_conditions=0).return_dict()
    # Clé de force inscrite par `run_freespin_from_base` (SDK) au déclenchement.
    conditions["freegame"] = ConstructConditions(
        rtp=round(bonus / cost, 5),
        hr=round(bonus_average / bonus, 2),
        search_conditions={"symbol": "scatter"},
    ).return_dict()
    conditions["basegame"] = ConstructConditions(
        hr=BASEGAME_HIT, rtp=round(rtp - wincap_rtp - bonus / cost, 5)
    ).return_dict()
    check_fences(bet_mode, conditions)
    return conditions


def rest_criteria(bet_mode) -> str:
    """L'unique criteria d'un achat hors plafond : `freegame`, ou `basegame` (Face-à-face)."""
    (rest,) = [criteria for criteria in criteria_of(bet_mode) if criteria != "wincap"]
    return rest


def buy_conditions(bet_mode) -> dict:
    """Fences d'un achat : plafond, puis tous les autres rounds achetés."""
    criteria = criteria_of(bet_mode)
    wincap_rtp = WINCAP_RTP if "wincap" in criteria else 0.0
    conditions = {}
    if "wincap" in criteria:
        conditions["wincap"] = ConstructConditions(
            rtp=wincap_rtp, av_win=bet_mode.get_wincap(), search_conditions=bet_mode.get_wincap()
        ).return_dict()
    conditions[rest_criteria(bet_mode)] = ConstructConditions(
        rtp=round(bet_mode.get_rtp() - wincap_rtp, 5), hr="x"
    ).return_dict()
    check_fences(bet_mode, conditions)
    return conditions


def base_params(bet_mode) -> dict:
    """Bloc complet d'un mode payé à la mise. Mise à l'échelle et biais : ceux du sample."""
    return {
        "conditions": base_conditions(bet_mode),
        "scaling": ConstructScaling(
            [
                {"criteria": "basegame", "scale_factor": 1.2, "win_range": (1, 2), "probability": 1.0},
                {"criteria": "basegame", "scale_factor": 1.5, "win_range": (10, 20), "probability": 1.0},
                {"criteria": "freegame", "scale_factor": 0.8, "win_range": (1000, 2000), "probability": 1.0},
                {"criteria": "freegame", "scale_factor": 1.2, "win_range": (3000, 4000), "probability": 1.0},
            ]
        ).return_dict(),
        "parameters": ConstructParameters(
            num_show=5000,
            num_per_fence=10000,
            min_m2m=4,
            max_m2m=8,
            pmb_rtp=1.0,
            sim_trials=5000,
            test_spins=[50, 100, 200],
            test_weights=[0.3, 0.4, 0.3],
            score_type="rtp",
        ).return_dict(),
        "distribution_bias": ConstructFenceBias(
            applied_criteria=["basegame"],
            bias_ranges=[(1.5, 3.5)],
            bias_weights=[0.4],
        ).return_dict(),
    }


def buy_params(bet_mode) -> dict:
    """Bloc complet d'un achat. Mise à l'échelle : celle du sample, en mise de base.

    Elle porte sur le criteria hors plafond du mode (`rest_criteria`) : une
    mise à l'échelle d'un criteria absent ne viserait aucun book.
    """
    rest = rest_criteria(bet_mode)
    return {
        "conditions": buy_conditions(bet_mode),
        "scaling": ConstructScaling(
            [
                {"criteria": rest, "scale_factor": 0.9, "win_range": (20, 50), "probability": 1.0},
                {"criteria": rest, "scale_factor": 0.8, "win_range": (1000, 2000), "probability": 1.0},
                {"criteria": rest, "scale_factor": 1.2, "win_range": (3000, 4000), "probability": 1.0},
            ]
        ).return_dict(),
        "parameters": ConstructParameters(
            num_show=5000,
            num_per_fence=10000,
            min_m2m=4,
            max_m2m=8,
            pmb_rtp=1.0,
            sim_trials=5000,
            test_spins=[10, 20, 50],
            test_weights=[0.6, 0.2, 0.2],
            score_type="rtp",
        ).return_dict(),
    }


class OptimizationSetup:
    """Game specific optimization setup.
    Amends game_config.opt_params, which is required to setup maths configuration file.
    """

    def __init__(self, game_config):
        self.game_config = game_config
        self.game_config.opt_params = {
            bet_mode.get_name(): (buy_params if bet_mode.get_buybonus() else base_params)(bet_mode)
            for bet_mode in game_config.bet_modes
        }
        verify_optimization_input(self.game_config, self.game_config.opt_params)
