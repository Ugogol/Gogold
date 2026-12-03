import type { BetModeMeta } from 'state-shared';
import type { GoGoldBuyOffer } from 'gogold-ui';

import { numberToCurrencyString } from 'utils-shared/amount';

import config from './config';
import { word } from './wording';

/**
 * Modes de mise du jeu, tels que l'UI Stake les présente (menu d'achat,
 * confirmation, coût du pari). Sans ce registre, `stateMeta.betModeMeta` garde
 * les modes d'EXEMPLE du SDK. Coûts et gains maximaux viennent de `config.ts`,
 * donc du Math.
 *
 * Paliers d'achat du document de conception : Éveil, Convergence, Éclipse.
 * SQUELETTE : les textes ne disent que ce que le Math fait déjà (prix, free
 * spins). Les pouvoirs propres à chaque palier s'ajouteront quand le Math les
 * produira — jamais avant. Le mode de spin « chance de bonus » (à activer)
 * attend son coût.
 *
 * Tout achat passe par la fenêtre de confirmation avec son prix (règle Engine
 * #31) ; textes en vocabulaire social si la session l'est (`wording.ts`).
 */
type BuyTier = {
	key: 'EVEIL' | 'CONVERGENCE' | 'ECLIPSE';
	mathMode: 'eveil' | 'convergence' | 'eclipse';
	title: string;
	freeSpins: number;
};

const TIERS: BuyTier[] = [
	{ key: 'EVEIL', mathMode: 'eveil', title: 'ÉVEIL', freeSpins: 8 },
	{ key: 'CONVERGENCE', mathMode: 'convergence', title: 'CONVERGENCE', freeSpins: 8 },
	{ key: 'ECLIPSE', mathMode: 'eclipse', title: 'ÉCLIPSE', freeSpins: 6 },
];

const buyMode = (tier: BuyTier, bet: number) => {
	const { cost, max_win: maxWin } = config.betModes[tier.mathMode];
	const price = numberToCurrencyString(bet * cost);
	return {
		mode: tier.key,
		costMultiplier: cost,
		type: 'buy' as const,
		parent: '',
		children: '',
		maxWin,
		assets: { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' },
		text: {
			title: tier.title,
			description: word(
				`${cost}× the bet. ${tier.freeSpins} Free Spins.`,
				`${cost}× the play amount. ${tier.freeSpins} Free Spins.`,
			),
			dialog: [
				word(`Buy ${tier.title} for ${price}`, `Play ${tier.title} for ${price}`),
				word(`(${cost}× your bet).`, `(${cost}× your play amount).`),
				'',
				`${tier.freeSpins} Free Spins begin at once.`,
			].join('\n'),
			button: word('BUY', 'PLAY'),
			betAmountLabel: word(`${tier.title} BUY`, tier.title),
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
	...Object.fromEntries(TIERS.map((tier) => [tier.key, buyMode(tier, bet)])),
});

/**
 * Présentation dans le menu d'achat GoGold. Volatilité : libellé éditorial,
 * pas une donnée du Math. Illustrations : à venir avec la DA.
 */
export const BUY_OFFERS: Record<string, GoGoldBuyOffer> = {
	EVEIL: { volatility: { label: 'High', level: 3 } },
	CONVERGENCE: { volatility: { label: 'Very high', level: 4 } },
	ECLIPSE: { volatility: { label: 'Extreme', level: 5 } },
};
