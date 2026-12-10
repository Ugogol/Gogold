import type { BonusTier } from './typesBookEvent';

/**
 * Paliers du bonus, tels que les RÈGLES les décrivent au joueur : nom, free
 * spins du déclenchement, pouvoirs, emplacements d'incrustation. Ce module
 * REFLÈTE `math/games/0_0_eye_see_you/game_config.py` (`fs_tiers`,
 * `power_profiles`, document de conception p. 3-4) et n'engage aucun
 * résultat : le palier en cours, les spins, les incrustés et les gains
 * viennent toujours du book (`updateFreeSpin.tier`, `incrust`, `setTotalWin`).
 * À garder aligné sur le Math quand ses profils changent.
 *
 * Le menu d'achat (`betModes.ts`) lit aussi les noms et les free spins ici :
 * une seule copie de ces règles côté frontend.
 */
export type BonusTierRules = {
	title: string;
	/** Free spins du déclenchement (3 / 4 / 5 Scatters, ou achat du palier). */
	freeSpins: number;
	/** Wilds incrustés simultanés au plus (`incrust_slots`). */
	incrustSlots: number;
	/**
	 * Pouvoirs du palier (`follets`, `kinds`, `all_powers`), en lignes courtes
	 * MAJUSCULES : elles s'écrivent dans la police du jeu (`winFont`, ni
	 * minuscules ni « · » ni « – »).
	 */
	powers: [string, string];
};

export const BONUS_TIERS: Record<BonusTier, BonusTierRules> = {
	eveil: {
		title: 'ÉVEIL',
		freeSpins: 8,
		incrustSlots: 1,
		powers: ['1-2 WISPS PER SPIN', 'ONE POWER AT A TIME'],
	},
	convergence: {
		title: 'CONVERGENCE',
		freeSpins: 8,
		incrustSlots: 2,
		powers: ['2-3 WISPS PER SPIN', 'UP TO TWO POWERS'],
	},
	eclipse: {
		title: 'ÉCLIPSE',
		freeSpins: 6,
		incrustSlots: 3,
		powers: ['4 WISPS PER SPIN', 'ALL THREE POWERS'],
	},
};

/**
 * Règle d'incrustation en une ligne, police du jeu : les Wilds Braise payants
 * restent jusqu'à la fin, `incrustSlots` au plus (intro du bonus).
 */
export const incrustRule = (tier: BonusTier) => {
	const slots = BONUS_TIERS[tier].incrustSlots;
	return slots > 1 ? `UP TO ${slots} STICKY WILDS` : '1 STICKY WILD';
};
