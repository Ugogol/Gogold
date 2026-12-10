import { stateBetDerived, type BetModeMeta } from 'state-shared';
import type { GoGoldBuyOffer } from 'gogold-ui';

import { numberToCurrencyString } from 'utils-shared/amount';

import config from './config';
import { BONUS_TIERS } from './bonusTiers';
import type { BonusTier } from './typesBookEvent';
import { word } from './wording';
import { FACEAFACE_POWERS } from './rulesData';

/**
 * Modes de mise du jeu, tels que l'UI Stake les présente (menu d'achat,
 * confirmation, coût du pari). Sans ce registre, `stateMeta.betModeMeta` garde
 * les modes d'EXEMPLE du SDK. Coûts et gains maximaux viennent de `config.ts`,
 * donc du Math.
 *
 * Paliers d'achat du document de conception : Éveil, Convergence, Éclipse.
 * SQUELETTE : les textes ne disent que ce que le Math fait déjà (prix, free
 * spins). Les pouvoirs propres à chaque palier s'ajouteront quand le Math les
 * produira — jamais avant.
 *
 * Deux modes de la feuille de route (Math : `game_config.py`) :
 *   ŒIL OUVERT   (`chance`)     mode à ACTIVER, 2× la mise par spin : le même
 *                               jeu, bonus plus fréquent ;
 *   FACE-À-FACE  (`faceaface`)  achat d'UN spin sans free spins, quatre follets
 *                               et les trois pouvoirs ; prix PROVISOIRE (le
 *                               Math le fixera par simulation).
 *
 * Tout achat ET toute activation passent par la fenêtre de confirmation avec
 * leur prix (règle Engine #31, retour Engine 2026-11-28 sur les modes à
 * activer) ; textes en vocabulaire social si la session l'est (`wording.ts`).
 * Juridiction `disabledBuyFeature` : la barre GoGold masque le bouton BUY, donc
 * le menu (`packages/gogold-ui`), pour tous ces modes.
 */
type BuyTier = {
	key: 'EVEIL' | 'CONVERGENCE' | 'ECLIPSE';
	mathMode: BonusTier;
	title: string;
	freeSpins: number;
};

// Noms et free spins : ceux des règles du palier (`bonusTiers.ts`), que l'intro
// du bonus affiche aussi.
const buyTier = (key: BuyTier['key'], mathMode: BonusTier): BuyTier => ({
	key,
	mathMode,
	title: BONUS_TIERS[mathMode].title,
	freeSpins: BONUS_TIERS[mathMode].freeSpins,
});

const TIERS: BuyTier[] = [
	buyTier('EVEIL', 'eveil'),
	buyTier('CONVERGENCE', 'convergence'),
	buyTier('ECLIPSE', 'eclipse'),
];

/** Clés Stake des deux modes de la feuille de route (mode Math en minuscules). */
export const CHANCE_KEY = 'CHANCE';
export const FACEAFACE_KEY = 'FACEAFACE';
const CHANCE_TITLE = 'ŒIL OUVERT';
export const FACEAFACE_TITLE = 'FACE-À-FACE';

const NO_ASSETS = { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' };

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
		assets: NO_ASSETS,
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

/**
 * ŒIL OUVERT : mode à ACTIVER (Math : `chance`, `is_feature`). Chaque spin
 * coûte `cost` mises ; rouleaux, follets, plafond et RTP sont ceux du jeu de
 * base, seule la fréquence du bonus monte. Le texte ne chiffre pas ce gain de
 * fréquence : l'optimisation du Math ne l'a pas encore fixé. Type `activate` :
 * le SDK le garde actif d'un pari à l'autre et multiplie le coût du spin ; le
 * menu d'achat le désactive d'un clic.
 */
const chanceMode = (bet: number) => {
	const { cost, max_win: maxWin } = config.betModes.chance;
	const price = numberToCurrencyString(bet * cost);
	return {
		mode: CHANCE_KEY,
		costMultiplier: cost,
		type: 'activate' as const,
		parent: '',
		children: '',
		maxWin,
		assets: NO_ASSETS,
		text: {
			title: CHANCE_TITLE,
			description: word(
				`${cost}× the bet per spin. The Bonus comes more often.`,
				`${cost}× the play amount per spin. The Bonus comes more often.`,
			),
			dialog: [
				word(
					`Each spin costs ${price} (${cost}× your bet).`,
					`Each spin is played at ${price} (${cost}× your play amount).`,
				),
				'',
				'The game is the same. The Bonus comes more often.',
				'',
				'The mode stays on until you turn it off.',
			].join('\n'),
			button: 'ACTIVATE',
			betAmountLabel: CHANCE_TITLE,
			tickerIdle: `${CHANCE_TITLE} IS ACTIVE`,
			tickerSpin: 'GOOD LUCK',
		},
	};
};

/**
 * FACE-À-FACE : achat d'UN spin (Math : `faceaface`) — plateau sans Scatter,
 * quatre follets portant les trois pouvoirs, Wilds de Braise jusqu'à ×50
 * (`power_profiles.faceaface`). Pas de free spins : le round, c'est ce spin.
 */
const faceAFaceMode = (bet: number) => {
	const { cost, max_win: maxWin } = config.betModes.faceaface;
	const price = numberToCurrencyString(bet * cost);
	return {
		mode: FACEAFACE_KEY,
		costMultiplier: cost,
		type: 'buy' as const,
		parent: '',
		children: '',
		maxWin,
		assets: NO_ASSETS,
		text: {
			title: FACEAFACE_TITLE,
			description: word(
				`${cost}× the bet. One spin with all three powers.`,
				`${cost}× the play amount. One spin with all three powers.`,
			),
			dialog: [
				word(`Buy ${FACEAFACE_TITLE} for ${price}`, `Play ${FACEAFACE_TITLE} for ${price}`),
				word(`(${cost}× your bet).`, `(${cost}× your play amount).`),
				'',
				`One spin. ${FACEAFACE_POWERS.wisps} wisps bring all three powers,`,
				`with Wild multipliers up to ×${FACEAFACE_POWERS.maxWildMultiplier}.`,
				'No Free Spins.',
			].join('\n'),
			button: word('BUY', 'PLAY'),
			betAmountLabel: word(`${FACEAFACE_TITLE} BUY`, FACEAFACE_TITLE),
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
		assets: NO_ASSETS,
		text: { title: '', dialog: '', button: '', tickerIdle: '', tickerSpin: '' },
	},
	...Object.fromEntries(TIERS.map((tier) => [tier.key, buyMode(tier, bet)])),
	[CHANCE_KEY]: chanceMode(bet),
	[FACEAFACE_KEY]: faceAFaceMode(bet),
});

/**
 * Le round en cours est-il un FACE-À-FACE ? Lu sur le mode actif de Stake, que
 * le SDK garde pendant tout le round (achat, reprise `round.mode`, replay
 * `mode=`) et ne remet à `BASE` qu'au pari suivant.
 */
export const isFaceAFaceRound = () => stateBetDerived.activeBetMode()?.mode === FACEAFACE_KEY;

/**
 * Présentation dans le menu d'achat GoGold. Volatilité : libellé éditorial,
 * pas une donnée du Math. Illustrations VIDES en attendant la DA
 * (`source-assets/eye-see-you/da-prompt-v2-visuels.md` § 3.9) :
 * `offer{Eveil,Convergence,Eclipse,FaceAFace,BonusChance}Art` (1200 × 1100) et
 * `…Emblem` (1024 × 1024), à brancher dans `art` et `emblem`.
 */
export const BUY_OFFERS: Record<string, GoGoldBuyOffer> = {
	EVEIL: { volatility: { label: 'High', level: 3 } },
	CONVERGENCE: { volatility: { label: 'Very high', level: 4 } },
	ECLIPSE: { volatility: { label: 'Extreme', level: 5 } },
	[CHANCE_KEY]: { volatility: { label: 'High', level: 3 } },
	[FACEAFACE_KEY]: { volatility: { label: 'Extreme', level: 5 } },
};
