import type { BetModeMeta } from 'state-shared';

import { numberToCurrencyString } from 'utils-shared/amount';

import config, { GAME_RULES } from './config';
import { word } from './wording';

/**
 * Modes de mise du jeu, tels que l'UI Stake les présente (modale d'achat,
 * coût du pari, libellés).
 *
 * Sans ce registre, `stateMeta.betModeMeta` garde les modes d'EXEMPLE du SDK —
 * ANTE, SUPERANTE… avec leurs images hébergées chez Stake —, qui n'existent pas
 * dans ce jeu. Les coûts et gains maximaux viennent de `config.ts`, donc du
 * Math : rien n'est fixé ici.
 *
 * Les clés sont en MAJUSCULES, comme `activeBetModeKey` et les modes envoyés au
 * RGS (`BASE`, `BONUS`).
 *
 * Construits par une FONCTION de la mise en cours : le dialogue de confirmation
 * d'achat affiche le montant réel (règle Engine #31), et tous les libellés
 * passent au vocabulaire social en session sociale (`wording.ts`). `Game.svelte`
 * les recalcule quand la mise ou la session change.
 */
const BUY_ART = './assets/sprites/ui/buy.webp';
const SUPER_ART = './assets/sprites/ui/super-wild.webp';

const buyMode = ({
	key,
	cost,
	maxWin,
	art,
	title,
	effect,
	bet,
}: {
	key: string;
	cost: number;
	maxWin: number;
	art: string;
	title: string;
	effect: string;
	bet: number;
}) => {
	const price = numberToCurrencyString(bet * cost);
	return {
		mode: key,
		costMultiplier: cost,
		type: 'buy' as const,
		parent: '',
		children: '',
		maxWin,
		assets: { icon: art, volatility: '', button: '', dialogImage: art, dialogVolatility: '' },
		text: {
			title,
			description: word(`${cost}× the bet. ${effect}`, `${cost}× the play amount. ${effect}`),
			dialog: word(
				`Buy the ${title.toLowerCase()} for ${price} (${cost}× your bet)? A guaranteed trigger spin is played, then the ${GAME_RULES.freeSpins} Free Spins start. ${effect}`,
				`Play the ${title.toLowerCase()} for ${price} (${cost}× your play amount)? A guaranteed trigger spin is played, then the ${GAME_RULES.freeSpins} Free Spins start. ${effect}`,
			),
			button: word('BUY', 'PLAY'),
			betAmountLabel: word(`${title} BUY`, title),
			tickerIdle: '',
			tickerSpin: 'GOOD LUCK',
		},
	};
};

/** Modes du jeu pour la mise `bet` (en unités de devise). */
export const createBetModeMeta = (bet: number): BetModeMeta => ({
	BASE: {
		mode: 'BASE',
		costMultiplier: config.betModes.base.cost,
		type: 'default',
		parent: '',
		children: '',
		maxWin: config.betModes.base.max_win,
		assets: { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' },
		text: { title: '', dialog: '', button: '', tickerIdle: '', tickerSpin: '' },
	},
	BONUS: buyMode({
		key: 'BONUS',
		cost: config.betModes.bonus.cost,
		maxWin: config.betModes.bonus.max_win,
		art: BUY_ART,
		title: 'BONUS',
		effect: 'Cell multipliers stay for the whole Bonus.',
		bet,
	}),
	SUPER_BONUS: buyMode({
		key: 'SUPER_BONUS',
		cost: config.betModes.super_bonus.cost,
		maxWin: config.betModes.super_bonus.max_win,
		art: SUPER_ART,
		title: 'SUPER BONUS',
		effect: 'Every cell multiplier is doubled when the Free Spins start — empty cells start at x2.',
		bet,
	}),
});
