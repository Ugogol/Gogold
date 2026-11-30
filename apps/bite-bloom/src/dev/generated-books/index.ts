// ⚠️ FICHIER GÉNÉRÉ — NE PAS ÉDITER À LA MAIN.
//
// Produit par `tooling/debug/sync-math-books.mjs` à partir de :
//   ../../math/games/0_0_bite_bloom/canonical_books
//
// Régénérer :
//   pnpm --filter=<app> run sync:math-books
//
// Les Books sont ceux du Math SDK, copiés SANS transformation. Le frontend ne
// recalcule rien : il les rejoue par le pipeline Stake normal.
import type { BookEvent } from '../../game/typesBookEvent';

import mathBaseNoWin from './math-base-no-win.json';
import mathSimpleCluster from './math-simple-cluster.json';
import mathMultiCascade from './math-multi-cascade.json';
import mathWildConnection from './math-wild-connection.json';
import mathMultipliers from './math-multipliers.json';
import mathBonusTrigger from './math-bonus-trigger.json';
import mathSuperBonus from './math-super-bonus.json';
import mathFreeSpins from './math-free-spins.json';
import mathRetrigger from './math-retrigger.json';
import mathRage from './math-rage.json';
import mathSnake from './math-snake.json';
import mathSplit from './math-split.json';
import v14Zero from './v14-zero.json';
import v14Basegame from './v14-basegame.json';
import v14FreegameLow from './v14-freegame-low.json';
import v14FreegameMedium from './v14-freegame-medium.json';
import v14FreegameMediumLong from './v14-freegame-medium-long.json';
import v14FreegameHigh from './v14-freegame-high.json';
import v14FreegameMega from './v14-freegame-mega.json';
import v14Wincap from './v14-wincap.json';
import buyLow from './buy-low.json';
import buyMedium from './buy-medium.json';
import buyHigh from './buy-high.json';
import buyMega from './buy-mega.json';
import buyWincap from './buy-wincap.json';

/**
 * Unique frontière de typage entre le JSON du Math et le contrat frontend.
 *
 * Un import JSON n'a pas de type littéral : TypeScript en déduit `string` là où
 * le contrat attend une union. La conformité réelle est vérifiée AVANT la copie
 * par le script de synchronisation, qui échoue si un Book s'en écarte.
 */
const eventsOf = (book: { events: unknown[] }): BookEvent[] => book.events as BookEvent[];

export type MathBook = {
	id: string;
	label: string;
	payoutMultiplier: number;
	events: BookEvent[];
};

export const mathBooks: MathBook[] = [
	{
		id: 'math-base-no-win',
		label: "No Win",
		payoutMultiplier: 0,
		events: eventsOf(mathBaseNoWin),
	},
	{
		id: 'math-simple-cluster',
		label: "Simple Cluster",
		payoutMultiplier: 80,
		events: eventsOf(mathSimpleCluster),
	},
	{
		id: 'math-multi-cascade',
		label: "Multi Cascade",
		payoutMultiplier: 180,
		events: eventsOf(mathMultiCascade),
	},
	{
		id: 'math-wild-connection',
		label: "Wild Connection",
		payoutMultiplier: 150,
		events: eventsOf(mathWildConnection),
	},
	{
		id: 'math-multipliers',
		label: "Multipliers",
		payoutMultiplier: 120,
		events: eventsOf(mathMultipliers),
	},
	{
		id: 'math-bonus-trigger',
		label: "Bonus Trigger",
		payoutMultiplier: 580,
		events: eventsOf(mathBonusTrigger),
	},
	{
		id: 'math-super-bonus',
		label: "Super Bonus",
		payoutMultiplier: 2450,
		events: eventsOf(mathSuperBonus),
	},
	{
		id: 'math-free-spins',
		label: "Free Spins",
		payoutMultiplier: 1400,
		events: eventsOf(mathFreeSpins),
	},
	{
		id: 'math-retrigger',
		label: "Retrigger",
		payoutMultiplier: 46450,
		events: eventsOf(mathRetrigger),
	},
	{
		id: 'math-rage',
		label: "Rage",
		payoutMultiplier: 1480,
		events: eventsOf(mathRage),
	},
	{
		id: 'math-snake',
		label: "Wild Snake",
		payoutMultiplier: 5200,
		events: eventsOf(mathSnake),
	},
	{
		id: 'math-split',
		label: "Wild Split",
		payoutMultiplier: 2240,
		events: eventsOf(mathSplit),
	},
	{
		id: 'v14-zero',
		label: "V5 — Zéro",
		payoutMultiplier: 0,
		events: eventsOf(v14Zero),
	},
	{
		id: 'v14-basegame',
		label: "V5 — Base Game",
		payoutMultiplier: 40,
		events: eventsOf(v14Basegame),
	},
	{
		id: 'v14-freegame-low',
		label: "V5 — Bonus Low",
		payoutMultiplier: 1320,
		events: eventsOf(v14FreegameLow),
	},
	{
		id: 'v14-freegame-medium',
		label: "V5 — Bonus Medium",
		payoutMultiplier: 2090,
		events: eventsOf(v14FreegameMedium),
	},
	{
		id: 'v14-freegame-medium-long',
		label: "V5 — Bonus Medium Long",
		payoutMultiplier: 7460,
		events: eventsOf(v14FreegameMediumLong),
	},
	{
		id: 'v14-freegame-high',
		label: "V5 — Bonus High",
		payoutMultiplier: 10330,
		events: eventsOf(v14FreegameHigh),
	},
	{
		id: 'v14-freegame-mega',
		label: "V5 — Bonus Mega",
		payoutMultiplier: 54760,
		events: eventsOf(v14FreegameMega),
	},
	{
		id: 'v14-wincap',
		label: "V5 — Max Win",
		payoutMultiplier: 1000000,
		events: eventsOf(v14Wincap),
	},
	{
		id: 'buy-low',
		label: "Buy — Low",
		payoutMultiplier: 780,
		events: eventsOf(buyLow),
	},
	{
		id: 'buy-medium',
		label: "Buy — Medium",
		payoutMultiplier: 2370,
		events: eventsOf(buyMedium),
	},
	{
		id: 'buy-high',
		label: "Buy — High",
		payoutMultiplier: 11610,
		events: eventsOf(buyHigh),
	},
	{
		id: 'buy-mega',
		label: "Buy — Mega",
		payoutMultiplier: 65010,
		events: eventsOf(buyMega),
	},
	{
		id: 'buy-wincap',
		label: "Buy — Max Win",
		payoutMultiplier: 1000000,
		events: eventsOf(buyWincap),
	},
];

/** Série déterministe pour le bouton NEXT MATH. Aucun tirage. */
export const genericMathSpinIds: string[] = ['math-base-no-win', 'math-simple-cluster', 'math-multi-cascade', 'math-wild-connection', 'math-multipliers', 'math-base-no-win', 'math-super-bonus', 'math-rage', 'math-snake', 'math-split', 'math-free-spins'];
