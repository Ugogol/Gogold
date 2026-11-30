import type { BookEvent } from '../game/typesBookEvent';
import type { RawSymbol, SymbolName } from '../game/types';
import { emptyGrid } from '../stories/data/base_book_multiplier';
import { realScenarios, realPools } from './real-books';

/**
 * Registre DEV des scénarios jouables — DÉVELOPPEMENT UNIQUEMENT.
 *
 * Tous les scénarios sont de VRAIS books : des spins tirés des fichiers de
 * publication du Math par `tooling/debug/pick-real-books.py`, exactement ceux
 * que le RGS servirait. Aucun n'est écrit ni retouché à la main — les books
 * écrits à la main (étapes 5 à 9) et les fixtures forcées du Math restent la
 * référence de Storybook, mais ne sont plus proposés ici : un Bonus forcé à
 * zéro charge ne ressemble à rien de ce qu'un joueur peut vivre.
 *
 * Ajouter un scénario : `realBooks.config.json`, puis
 * `pnpm --filter=bite-bloom run sync:real-books`.
 */

const reel = (...names: SymbolName[]): RawSymbol[] => names.map((name) => ({ name }));

/** Plateau sans aucune connexion — vérifié à la main : aucun groupe de 4. */
const losingBoardA: RawSymbol[][] = [
	reel('L3', 'L1', 'L3', 'H2', 'L4', 'H1', 'L2'),
	reel('L4', 'H3', 'L2', 'L4', 'H1', 'L3', 'L1'),
	reel('L2', 'L4', 'H1', 'L3', 'L2', 'H3', 'L4'),
	reel('H1', 'L2', 'L4', 'H2', 'L1', 'L4', 'L3'),
	reel('L3', 'H2', 'L3', 'L1', 'H3', 'L2', 'H1'),
];



/**
 * Spin perdant : reveal, grille remise à zéro, fin de résolution.
 *
 * C'est la séquence minimale d'un spin. Rien d'autre n'est nécessaire pour que
 * le pipeline se déroule et se termine proprement.
 */
const losingSpin = (board: RawSymbol[][]): BookEvent[] => [
	{
		index: 0,
		type: 'reveal',
		board,
		paddingPositions: [0, 0, 0, 0, 0],
		gameType: 'basegame',
		anticipation: [0, 0, 0, 0, 0],
	},
	{ index: 1, type: 'updateGrid', gridMultipliers: emptyGrid() },
	{ index: 2, type: 'setTotalWin', amount: 0 },
];

/**
 * Book de remise à plat, joué par le bouton RESET.
 *
 * Il passe par le pipeline normal comme tous les autres : `reveal` en
 * `basegame` remet le mode, `updateGrid` vide la grille. Les éléments d'UI du
 * Bonus sont masqués par le panneau via leurs emitterEvents existants.
 */
export const resetBook: BookEvent[] = losingSpin(losingBoardA);

export type DebugScenario = {
	id: string;
	label: string;
	/** Mode de mise du book : `base` (spin payé) ou `bonus` (Bonus Buy). */
	mode: 'base' | 'bonus' | 'super_bonus' | 'wild_spins' | 'spin_x32';
	load: () => Promise<{ events: BookEvent[]; payoutMultiplier: number }>;
};

export const debugScenarios: DebugScenario[] = realScenarios.map((scenario) => ({
	id: scenario.name,
	label: `${scenario.label} · #${scenario.bookId}`,
	mode: scenario.mode,
	load: scenario.load as DebugScenario['load'],
}));

/** Spins enchaînés : échantillons aléatoires (graine fixe) des vrais books. */
export type RealBook = { id: number; events: BookEvent[]; payoutMultiplier: number };

export const loadBasePool = realPools.base as () => Promise<RealBook[]>;
export const loadBuyPool = realPools.buy as () => Promise<RealBook[]>;
export const loadX32Pool = realPools.x32 as () => Promise<RealBook[]>;
export const loadWildSpinsPool = realPools['wild-spins'] as () => Promise<RealBook[]>;
export const loadSuperBuyPool = realPools.superbuy as () => Promise<RealBook[]>;
