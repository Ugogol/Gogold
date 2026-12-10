import random

from game_calculations import GameCalculations
from game_events import (
    eye_meter_event,
    eye_retrigger_event,
    incrust_event,
    pad_win_info_meta,
    powers_event,
    reveal_event,
    tier_freespin_event,
    tier_up_event,
)
from src.calculations.ways import Ways

import esy_ascension
import esy_powers
import esy_ways


class GameExecutables(GameCalculations):
    """Pouvoirs du spin, puis voies sur la grille finale."""

    def power_tier(self) -> str:
        """Palier des pouvoirs : celui des free spins, sinon celui du jeu de base.

        En jeu de base, la distribution peut nommer son palier (`power_tier`) :
        le Face-à-face joue un spin de base avec le profil `faceaface`. Sans
        cette condition, c'est `base`, y compris en mode Chance de bonus.
        """
        if self.gametype == self.config.basegame_type:
            return self.get_current_distribution_conditions().get("power_tier", "base")
        return self.fs_tier

    def power_profile(self) -> dict:
        """Profil des pouvoirs du spin : celui du palier, biaisé si la distribution le demande.

        Une distribution peut porter `power_bias` ({palier: valeurs du profil
        à remplacer}), comme le sample `0_0_ways` donne à sa distribution
        `wincap` des rouleaux et des multiplicateurs plus généreux. Le biais ne
        change que des PROBABILITÉS : `game_config.wincap_power_bias` reste dans
        les valeurs permises par chaque palier, si bien que tout book biaisé
        reste un résultat possible du jeu. L'optimiseur en fixe ensuite le poids.
        """
        tier = self.power_tier()
        bias = self.get_current_distribution_conditions().get("power_bias", {})
        return {**self.config.power_profiles[tier], **bias.get(tier, {})}

    def play_powers(self) -> None:
        """Tire les follets du spin, résout leurs impacts et émet `powers`.

        La grille tirée (`self.board`) n'est pas modifiée : le `reveal` montre
        la grille naturelle, `powers` décrit ce que les follets y changent, et
        les voies se calculent sur la grille finale (`self.final_grid`).
        """
        profile = self.power_profile()
        names = [[symbol.name for symbol in reel] for reel in self.board]
        plan = esy_powers.draw_plan(random, profile)
        self.final_grid = esy_powers.resolve(random, plan, names, profile, self.incrusted, self.config.paytable)
        if self.final_grid["impacts"]:
            powers_event(self, self.final_grid["impacts"])

    def evaluate_ways_board(self):
        """Voies standard et inverses sur la grille finale ; events de gain du SDK."""
        grid = self.final_grid
        self.win_data = esy_ways.evaluate(
            grid["names"], grid["mults"], grid["splits"], grid["marks"], self.config.paytable
        )
        if self.win_data["totalWin"] > 0:
            Ways.record_ways_wins(self)
            self.win_manager.update_spinwin(self.win_data["totalWin"])
        first_event = len(self.book.events)
        Ways.emit_wayswin_events(self)
        pad_win_info_meta(self, first_event)

    def draw_board(self, emit_event: bool = True, trigger_symbol: str = "scatter") -> None:
        """`draw_board` du SDK, ou un plateau SANS Scatter si la distribution le demande.

        Le Face-à-face (`no_scatter`) est un spin unique, sans free spins : un
        Scatter n'y servirait à rien et promettrait un bonus qui ne vient pas.
        On retire donc le plateau tant qu'un Scatter s'y montre, rangées de
        padding comprises (le joueur les voit au bord de la grille). C'est le
        rejet que le SDK pratique déjà sur les plateaux qui déclencheraient les
        free spins sans les vouloir ; les rouleaux restent ceux du jeu de base,
        tirés sous la seule condition « aucun Scatter visible ».
        """
        if not self.get_current_distribution_conditions().get("no_scatter"):
            super().draw_board(emit_event, trigger_symbol)
            return
        self.create_board_reelstrips()
        while self.shows_scatter():
            self.create_board_reelstrips()
        if emit_event:
            reveal_event(self)

    def shows_scatter(self) -> bool:
        """Un Scatter sur le plateau ou dans ses rangées de padding."""
        if self.special_syms_on_board["scatter"]:
            return True
        if not self.config.include_padding:
            return False
        padding = self.top_symbols + self.bottom_symbols
        return any(symbol.name in self.config.special_symbols["scatter"] for symbol in padding)

    def draw_freespin_board(self) -> None:
        """Plateau d'un free spin : tirage, puis Wilds incrustés, puis `reveal`.

        Pattern sticky du sample Stake `0_0_expwilds` (`update_with_existing_wilds`,
        `replace_board_with_stickys`) : les cases incrustées REMPLACENT le
        symbole tiré AVANT le reveal, qui montre donc déjà le Wild et son
        multiplicateur. Un Scatter tiré sous un incrusté disparaît : les
        Scatters du plateau et l'anticipation sont recalculés sur le plateau
        posé, pour que la relance et l'anticipation ne comptent que ce que le
        joueur voit.
        """
        self.draw_board(emit_event=False)
        for (reel, row), multiplier in self.incrusted.items():
            wild = self.create_symbol(esy_powers.WILD)
            wild.assign_attribute({"multiplier": multiplier})
            self.board[reel][row] = wild
        if self.incrusted:
            self.get_special_symbols_on_board()
            self.anticipation = self.scatter_anticipation()
        reveal_event(self)

    def scatter_anticipation(self) -> list:
        """Anticipation du plateau courant, selon la règle de `create_board_reelstrips` (SDK).

        Elle commence à la colonne qui suit celle où le compte de Scatters
        atteint `anticipation_triggers`, et croît de 1 par colonne.
        """
        num_reels = self.config.num_reels
        trigger = self.config.anticipation_triggers[self.gametype]
        anticipation = [0] * num_reels
        reels = sorted(position["reel"] for position in self.special_syms_on_board["scatter"])
        if len(reels) >= trigger:
            first = reels[trigger - 1] + 1
            for count, reel in enumerate(range(first, num_reels), start=1):
                anticipation[reel] = count
        return anticipation

    def update_incrust(self) -> None:
        """Incruste les Wilds traversés par une voie payante ; émet `incrust` si l'ensemble change."""
        before = self.incrusted
        slots = self.power_profile()["incrust_slots"]
        self.incrusted = esy_powers.incrust(self.final_grid, self.win_data["wins"], before, slots)
        incrust_event(self, before, self.incrusted)

    def climb(self) -> None:
        """Ascension : les Scatters du free spin allument l'œil ; œil plein → palier ou free spins.

        Remplace la relance du sample (`update_fs_retrigger_amt`). Les
        Scatters comptés sont ceux du plateau posé (`special_syms_on_board`,
        recalculé sous les incrustés) : ceux que le joueur voit. Les pouvoirs ne
        visent jamais un Scatter : la grille finale garde donc les mêmes Scatters.
        """
        cells = sorted((p["reel"], p["row"]) for p in self.special_syms_on_board["scatter"])
        if not cells:
            return
        meter = {"notches": self.eye_notches, "tier": self.fs_tier, "tier_ups": self.tier_ups}
        rules = self.config.eye_meter
        for step in esy_ascension.advance(meter, cells, rules):
            if step["step"] == "meter":
                eye_meter_event(self, step["notches"], rules["of"], step["positions"])
                continue
            self.tot_fs += step["spins"]
            if step["step"] == "tierUp":
                self.fs_tier = step["to"]
                tier_up_event(self, step["from"], step["to"], step["spins"])
                # Force officielle du SDK : retrouver un round qui monte jusqu'à
                # un palier donné (`force_record_<mode>.json`).
                self.record({"kind": step["to"], "symbol": "tierUp", "gametype": self.gametype})
            else:
                eye_retrigger_event(self, step["positions"])
        self.eye_notches, self.tier_ups = meter["notches"], meter["tier_ups"]

    def end_freespin(self) -> None:
        """`freeSpinEnd` du SDK : les Wilds incrustés disparaissent avec les free spins."""
        super().end_freespin()
        self.incrusted = {}

    def update_freespin(self) -> None:
        """`updateFreeSpin` du SDK, complété du palier en cours (`tier`)."""
        index = len(self.book.events)
        super().update_freespin()
        tier_freespin_event(self, index)
