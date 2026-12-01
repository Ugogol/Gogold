import type { BetModeMeta } from 'state-shared';
import type { GoGoldBuyOffer } from 'gogold-ui';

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
const BUY_ART = './assets/sprites/ui/buy-wild.webp';
const SUPER_ART = './assets/sprites/ui/super-wild.webp';
/** Le décor de jour (peinture seule, sans les pièces animées) : illustration des modes de spin. */
const SPIN_X32_ART = './assets/sprites/background/world-day-card.webp';
const WILD_SPINS_ART = BUY_ART;

/**
 * Wild Spins : Bonus 1 pari sur 23 contre 1 sur 78 en jeu de base (×3.4),
 * fixé par les fences de l'optimizer (`wild_spins`, `base`). Le texte dit
 * « plus de 3 fois » : jamais plus que ce que le Math garantit.
 */
const WILD_SPINS_CHANCE = 3;

/** « SUPER BONUS » → « Super Bonus ». */
const titleCase = (title: string) =>
	title.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

const buyMode = ({
	key,
	cost,
	maxWin,
	art,
	title,
	wild,
	effect,
	bet,
}: {
	key: string;
	cost: number;
	maxWin: number;
	art: string;
	title: string;
	/** Wild posé par le spin d'achat : « Wild » ou « Super Wild ». */
	wild: string;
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
			description: word(`${cost}× the bet. ${effect.replace('\n', ' ')}`, `${cost}× the play amount. ${effect.replace('\n', ' ')}`),
			// Retours à la ligne respectés par la fenêtre de confirmation (`gogold-modals.css`).
			dialog: [
				word(`Buy the ${titleCase(title)} for ${price}`, `Play the ${titleCase(title)} for ${price}`),
				word(`(${cost}× your bet).`, `(${cost}× your play amount).`),
				'',
				`One spin is played with a ${wild} that is sure to connect 4 times.`,
				`Then your ${GAME_RULES.freeSpins} Free Spins begin.`,
				'',
				effect,
			].join('\n'),
			button: word('BUY', 'PLAY'),
			betAmountLabel: word(`${title} BUY`, title),
			tickerIdle: '',
			tickerSpin: 'GOOD LUCK',
		},
	};
};

/**
 * WILD SPINS : mode à ACTIVER (Math : `wild_spins`, `is_feature`). Chaque spin
 * coûte `cost` mises et démarre avec un Wild sur le plateau (rare en jeu de
 * base, 1 spin sur 6 environ) ; le Bonus est donc plus fréquent. Type `activate` : le SDK le garde actif d'un pari à l'autre et
 * multiplie le coût du spin ; le bouton d'achat le désactive.
 */
const wildSpinsMode = (bet: number) => {
	const cost = config.betModes.wild_spins.cost;
	const price = numberToCurrencyString(bet * cost);
	return {
		mode: 'WILD_SPINS',
		costMultiplier: cost,
		type: 'activate' as const,
		parent: '',
		children: '',
		maxWin: config.betModes.wild_spins.max_win,
		assets: { icon: WILD_SPINS_ART, volatility: '', button: '', dialogImage: WILD_SPINS_ART, dialogVolatility: '' },
		text: {
			title: 'WILD SPINS',
			description: word(
				`${cost}× the bet per spin. A Wild on every spin and the Bonus more than ${WILD_SPINS_CHANCE} times as often.`,
				`${cost}× the play amount per spin. A Wild on every spin and the Bonus more than ${WILD_SPINS_CHANCE} times as often.`,
			),
			dialog: word(
				[`Each Wild Spin costs ${price} (${cost}× your bet).`, '', 'Every spin starts with a Wild on the grid.', `The Bonus comes more than ${WILD_SPINS_CHANCE} times as often.`, '', 'The mode stays on until you turn it off.'].join('\n'),
				[`Each Wild Spin is played at ${price} (${cost}× your play amount).`, '', 'Every spin starts with a Wild on the grid.', `The Bonus comes more than ${WILD_SPINS_CHANCE} times as often.`, '', 'The mode stays on until you turn it off.'].join('\n'),
			),
			button: 'ACTIVATE',
			betAmountLabel: 'WILD SPINS',
			tickerIdle: 'WILD SPINS ARE ACTIVE',
			tickerSpin: 'GOOD LUCK',
		},
	};
};

/**
 * x32 SPINS : mode à ACTIVER (Math : `spin_x32`, `is_feature`). Tant qu'il est
 * actif, chaque spin coûte `cost` mises et TOUTES les cases démarrent à x32
 * (`SpinModeGrid`). Comme les Wild Spins : activé depuis le panneau d'achat
 * APRÈS confirmation (`dialog`), désactivé d'un clic.
 */
const spinX32Mode = (bet: number) => {
	const cost = config.betModes.spin_x32.cost;
	const price = numberToCurrencyString(bet * cost);
	return {
		mode: 'SPIN_X32',
		costMultiplier: cost,
		type: 'activate' as const,
		parent: '',
		children: '',
		maxWin: config.betModes.spin_x32.max_win,
		assets: { icon: SPIN_X32_ART, volatility: '', button: '', dialogImage: SPIN_X32_ART, dialogVolatility: '' },
		text: {
			title: 'x32 SPINS',
			description: word(
				`${cost}× the bet per spin. Every cell multiplier starts at x32.`,
				`${cost}× the play amount per spin. Every cell multiplier starts at x32.`,
			),
			// Fenêtre d'ACTIVATION (retour Engine 2026-11-28) : le mode ne s'active
			// plus d'un clic, il passe par la confirmation, comme les achats.
			dialog: word(
				[`Each x32 Spin costs ${price} (${cost}× your bet).`, '', 'Every cell multiplier starts at x32.', 'Only clusters win, and most spins have none.', '', 'The mode stays on until you turn it off.'].join('\n'),
				[`Each x32 Spin is played at ${price} (${cost}× your play amount).`, '', 'Every cell multiplier starts at x32.', 'Only clusters win, and most spins have none.', '', 'The mode stays on until you turn it off.'].join('\n'),
			),
			button: 'ACTIVATE',
			betAmountLabel: 'x32 SPINS',
			tickerIdle: 'x32 SPINS ARE ACTIVE',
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
		wild: 'Wild',
		effect: 'Cell multipliers stay for the whole Bonus.',
		bet,
	}),
	SUPER_BONUS: buyMode({
		key: 'SUPER_BONUS',
		cost: config.betModes.super_bonus.cost,
		maxWin: config.betModes.super_bonus.max_win,
		art: SUPER_ART,
		title: 'SUPER BONUS',
		wild: 'Super Wild',
		effect: 'Every cell multiplier is doubled as the Free Spins begin.\nEmpty cells start at x2.',
		bet,
	}),
	WILD_SPINS: wildSpinsMode(bet),
	SPIN_X32: spinX32Mode(bet),
});

/**
 * Présentation des offres dans le menu d'achat GoGold (`GoGoldBuyBonusMenu`) :
 * illustration, emblème et volatilité AFFICHÉE. La volatilité est un libellé
 * éditorial, pas une donnée du Math ; les prix restent ceux des modes ci-dessus.
 */
// Vignettes des décors (peinture seule, 1000 px) : nuit = Bonus, jour = jeu de base.
const BONUS_WORLD = './assets/sprites/background/world-night-card.webp';
const BASE_WORLD = './assets/sprites/background/world-day-card.webp';
export const BUY_OFFERS: Record<string, GoGoldBuyOffer> = {
	BONUS: {
		art: BONUS_WORLD,
		emblem: BUY_ART,
		description: `${GAME_RULES.freeSpins} Free Spins. Cell multipliers stay for the whole Bonus.`,
		volatility: { label: 'High', level: 3 },
	},
	SUPER_BONUS: {
		art: BONUS_WORLD,
		emblem: SUPER_ART,
		description: `${GAME_RULES.freeSpins} Free Spins. Every cell multiplier starts doubled. Empty cells start at x2.`,
		volatility: { label: 'Very high', level: 4 },
	},
	WILD_SPINS: {
		art: BASE_WORLD,
		emblem: BUY_ART,
		description: `A Wild on every spin and the Bonus more than ${WILD_SPINS_CHANCE} times as often.`,
		volatility: { label: 'High', level: 3 },
	},
	SPIN_X32: {
		art: BASE_WORLD,
		// Le badge des cases, recomposé par `tooling/assets/multiplier-badge.py`.
		// Case ×32 du pack des multiplicateurs, telle qu'en jeu.
		emblem: './assets/sprites/ui/multiplier-cell-x32.webp',
		description: 'Every cell multiplier starts at x32 on every spin. Only clusters win.',
		volatility: { label: 'Extreme', level: 5 },
	},
};
