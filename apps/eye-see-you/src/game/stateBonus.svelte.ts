import { stateBet, stateUi } from 'state-shared';

import type { BonusTier, IncrustWild } from './typesBookEvent';

/**
 * BONUS EN COURS — ce que l'affichage du bonus lit, tel que le book l'a
 * dit : palier (`updateFreeSpin.tier`), crans de l'œil (`eyeMeter`), Wilds
 * incrustés (`incrust`). Les handlers (`bookEventHandlerMap.ts`) l'écrivent ;
 * aucun résultat n'est décidé ici. Spins et total : l'état Stake
 * (`stateUi.freeSpinCounter*`, `stateBet.winBookEventAmount`), lu tel quel.
 */
export const stateBonus = $state({
	/** Bonus à l'écran (compteur visible) : de la fumée d'entrée à celle de sortie. */
	active: false,
	tier: null as BonusTier | null,
	notches: 0,
	of: 3,
	incrusted: [] as IncrustWild[],
	/**
	 * Total du round au déclenchement (dernier `setTotalWin` du book avant
	 * `freeSpinTrigger`) : le gain du bonus est ce qui s'y ajoute.
	 */
	roundTotalAtTrigger: 0,
	/** Calques de gros gain déjà montrés dans ce bonus : les suivants sont raccourcis. */
	platesShown: 0,
	/** `wincap` reçu : le montant a déjà été compté, l'outro le pose. */
	capped: false,
});

/** Remet le bonus à zéro (fin des free spins, ou nouveau déclenchement). */
export const resetBonus = () => {
	stateBonus.active = false;
	stateBonus.tier = null;
	stateBonus.notches = 0;
	stateBonus.of = 3;
	stateBonus.incrusted = [];
	stateBonus.roundTotalAtTrigger = 0;
	stateBonus.platesShown = 0;
	stateBonus.capped = false;
};

export const stateBonusDerived = {
	/**
	 * Spins restants après celui qui se joue : total moins le numéro du spin du
	 * compteur Stake (0 avant le premier spin : le total).
	 */
	spinsLeft: () => Math.max(0, stateUi.freeSpinCounterTotal - stateUi.freeSpinCounterCurrent),
	/** Gain du bonus jusqu'ici, en montant du book : total du round depuis le déclenchement. */
	bonusWin: () => Math.max(0, stateBet.winBookEventAmount - stateBonus.roundTotalAtTrigger),
};
