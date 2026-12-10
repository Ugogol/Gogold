"""Les copies du frontend (`apps/eye-see-you`) disent-elles la même chose que le Math ?

Le frontend n'engage aucun résultat, mais il AFFICHE des chiffres recopiés du
Math : prix des modes, RTP, gain maximal, table de gains, rouleaux de
défilement (`config.ts`), free spins et Wilds incrustés (`bonusTiers.ts`),
fréquences et multiplicateurs des règles (`rulesData.ts`). Un écart tromperait
le joueur ; ce test le signale dès que l'un des deux côtés change.

Lecture des fichiers TypeScript en Python pur (la CI Math n'a pas Node) : les
littéraux comparés ne contiennent que des clés, des chaînes et des nombres.
"""

import json
import os
import re

import pytest

from tests.eye_see_you.conftest import GAME_PATH, esy_game_config, esy_powers

FRONTEND = os.path.abspath(os.path.join(GAME_PATH, "..", "..", "..", "apps", "eye-see-you", "src", "game"))

#: Morceaux d'un littéral TypeScript : chaîne, commentaire, `as Type`, clé nue, virgule finale.
TOKEN = re.compile(
    r"(?P<string>'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\")"
    r"|(?P<comment>//[^\n]*|/\*.*?\*/)"
    r"|(?P<cast>\bas\s+[\w\[\]]+)"
    r"|(?P<key>[A-Za-z_$][\w$]*)(?=\s*:)"
    r"|(?P<trailing>,(?=(?:\s|//[^\n]*|/\*.*?\*/)*[}\]]))",
    re.S,
)


def source(name):
    with open(os.path.join(FRONTEND, name), encoding="utf-8") as file:
        return file.read()


def to_json(literal):
    """Littéral TypeScript (clés, chaînes, nombres, listes) → texte JSON."""

    def piece(match):
        if match["string"]:
            text = match["string"]
            return text if text[0] == '"' else json.dumps(text[1:-1].replace("\\'", "'"), ensure_ascii=False)
        return f'"{match["key"]}"' if match["key"] else ""

    return TOKEN.sub(piece, literal)


def literal(text, declaration):
    """Valeur du littéral `{…}` de `export const X[: Type] = {…}` ou `export default {…}`."""
    between = r"\s*(?=\{)" if declaration == "export default" else r"\b[^=]*=\s*(?=\{)"
    match = re.search(declaration + between, text)
    assert match, f"introuvable : {declaration}"
    value, _ = json.JSONDecoder().raw_decode(to_json(text[match.end():]))
    return value


@pytest.fixture(scope="module")
def config():
    return esy_game_config.GameConfig()


@pytest.fixture(scope="module")
def front():
    return literal(source("config.ts"), "export default")


@pytest.fixture(scope="module")
def tiers():
    return literal(source("bonusTiers.ts"), "export const BONUS_TIERS")


# ── config.ts ──────────────────────────────────────────────────────────────


def test_01_meme_jeu_meme_grille_meme_rtp(config, front):
    assert front["gameID"] == config.game_id
    assert front["rtp"] == config.rtp
    assert (front["numReels"], front["numRows"]) == (config.num_reels, config.num_rows)


def test_02_memes_modes_prix_rtp_et_gain_maximal(config, front):
    expected = {
        mode.get_name(): {
            "cost": mode.get_cost(),
            "feature": mode.get_feature(),
            "buyBonus": mode.get_buybonus(),
            "rtp": mode.get_rtp(),
            "max_win": mode.get_wincap(),
        }
        for mode in config.bet_modes
    }
    assert front["betModes"] == expected


def test_03_meme_table_de_gains(config, front):
    shown = {
        (int(kind), symbol): pay
        for symbol, data in front["symbols"].items()
        for entry in data["paytable"] or []
        for kind, pay in entry.items()
    }
    assert shown == config.paytable


def test_04_memes_symboles_speciaux(config, front):
    shown = {}
    for symbol, data in front["symbols"].items():
        for special in data.get("special_properties", []):
            shown.setdefault(special, []).append(symbol)
    assert shown == {special: symbols for special, symbols in config.special_symbols.items() if symbols}


def test_05_memes_rouleaux_de_defilement(config, front):
    shown = {
        game_type: [[cell["name"] for cell in reel] for reel in reels]
        for game_type, reels in front["paddingReels"].items()
    }
    assert shown == config.padding_reels


# ── betModes.ts : lit ses prix dans config.ts, n'en recopie aucun ──────────


def test_06_le_menu_propose_chaque_mode_du_math_sans_prix_recopie(config):
    text = source("betModes.ts")
    bought = dict((mode, key) for key, mode in re.findall(r"buyTier\('(\w+)', '(\w+)'\)", text))
    read = set(re.findall(r"config\.betModes\.(\w+)", text)) | set(bought)
    assert read == {mode.get_name() for mode in config.bet_modes}
    # Le RGS retrouve le mode Math par la clé Stake, en minuscules.
    assert all(key.lower() == mode for mode, key in bought.items())
    assert not re.search(r"costMultiplier:\s*\d", text)


# ── bonusTiers.ts ──────────────────────────────────────────────────────────


def test_07_memes_free_spins_par_palier(config, tiers):
    triggers = config.freespin_triggers[config.basegame_type]
    expected = {tier: triggers[scatters] for scatters, tier in config.fs_tiers.items()}
    assert {tier: rules["freeSpins"] for tier, rules in tiers.items()} == expected


def test_08_memes_wilds_incrustes_par_palier(config, tiers):
    expected = {tier: config.power_profiles[tier]["incrust_slots"] for tier in config.fs_tiers.values()}
    assert {tier: rules["incrustSlots"] for tier, rules in tiers.items()} == expected


def test_09_les_follets_annonces_sont_ceux_du_palier(config, tiers):
    for tier, rules in tiers.items():
        follets = config.power_profiles[tier]["follets"]
        announced = {int(number) for number in re.findall(r"\d+", rules["powers"][0])}
        assert announced == {min(follets), max(follets)}, tier


# ── rulesData.ts : chiffres de la page de règles ───────────────────────────


def test_10_les_regles_disent_les_pouvoirs_du_math(config):
    text = source("rulesData.ts")
    base, duel = config.power_profiles["base"], config.power_profiles["faceaface"]
    assert literal(text, "export const BASE_POWERS") == {
        "chance": base["chance"],
        "wisps": [min(base["follets"]), max(base["follets"])],
        "wildMultipliers": sorted(base["wild_mults"]),
    }
    assert literal(text, "export const FACEAFACE_POWERS") == {
        "wisps": max(duel["follets"]),
        "minWildMultiplier": min(duel["wild_mults"]),
        "maxWildMultiplier": max(duel["wild_mults"]),
    }
    assert literal(text, "export const TIER_RULES") == {
        tier: {"scatters": scatters, "maxWildMultiplier": max(config.power_profiles[tier]["wild_mults"])}
        for scatters, tier in config.fs_tiers.items()
    }
    cap = re.search(r"export const STICKY_WILD_MAX_MULTIPLIER = (\d+);", text)
    assert int(cap[1]) == esy_powers.MAX_WILD_MULT


def test_11_les_regles_disent_l_ascension_du_math(config):
    meter = config.eye_meter
    assert literal(source("rulesData.ts"), "export const EYE_METER") == {
        "scatters": meter["of"],
        "maxTierUps": meter["max_tier_ups"],
        "tierUpSpins": meter["tier_up_spins"],
        "topSpins": meter["top_spins"],
    }
