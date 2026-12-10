import type { BonusTier, PowerName } from './typesBookEvent';

/**
 * Chiffres des RÈGLES que rien d'autre ne porte côté frontend, pour la page de
 * règles (`GameRules.svelte`). AFFICHAGE seul : aucun résultat n'en dépend.
 *
 * REFLÈTE `math/games/0_0_eye_see_you/` :
 *   game_config.py      `power_profiles` (chance, follets, wild_mults),
 *                       `eye_meter`, `fs_tiers`
 *   esy_powers.py       `MAX_WILD_MULT` (plafond d'un Wild ravivé)
 * ⚠️ Math NON CALIBRÉ : à relire à chaque changement de ces profils. Les autres
 * chiffres ont déjà leur source : free spins et Wilds incrustés dans
 * `bonusTiers.ts` ; coûts, RTP et gain maximal dans `config.ts`.
 */

/**
 * Noms des pouvoirs montrés au joueur — SOURCE UNIQUE (les noms des paliers
 * sont dans `bonusTiers.ts`, ceux des modes dans `betModes.ts`). En majuscules :
 * la police du jeu (`winFont`) n'a pas de minuscules.
 */
export const POWER_TITLES: Record<PowerName, string> = {
	braise: 'BRAISE',
	scission: 'SCISSION',
	contrechamp: 'CONTRECHAMP',
};

/**
 * `power_profiles.base` : `chance`, `follets`, `wild_mults`.
 * ⚠️ `chance` est la probabilité du TIRAGE. L'optimiseur repondère ensuite les
 * books : à remplacer par la fréquence mesurée sur les publish files.
 */
export const BASE_POWERS = { chance: 0.12, wisps: [1, 2], wildMultipliers: [2, 3, 5] };

/** `power_profiles.faceaface` : `follets`, `wild_mults` (bornes). */
export const FACEAFACE_POWERS = { wisps: 4, minWildMultiplier: 5, maxWildMultiplier: 50 };

/** `fs_tiers` (Scatters du déclenchement) et plus haut `wild_mults` de chaque palier. */
export const TIER_RULES: Record<BonusTier, { scatters: number; maxWildMultiplier: number }> = {
	eveil: { scatters: 3, maxWildMultiplier: 8 },
	convergence: { scatters: 4, maxWildMultiplier: 10 },
	eclipse: { scatters: 5, maxWildMultiplier: 25 },
};

/** `MAX_WILD_MULT` : les multiplicateurs d'un Wild ravivé s'additionnent jusque-là. */
export const STICKY_WILD_MAX_MULTIPLIER = 50;

/** `eye_meter`. */
export const EYE_METER = { scatters: 3, maxTierUps: 2, tierUpSpins: 3, topSpins: 2 };
