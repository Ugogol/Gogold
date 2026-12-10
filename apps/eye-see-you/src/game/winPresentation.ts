import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';
import { stateBetDerived } from 'state-shared';

import { isFaceAFaceRound } from './betModes';
import { POWER_COLOR, WIN_EXPLAIN_MAX, WIN_GESTURE_MAX, WIN_MAX_LEVEL, WIN_TIER_MIN_LEVEL } from './constants';
import type { BookEvent, WinInfoWin } from './typesBookEvent';
import type { Position } from './types';

/**
 * EYE SEE YOU — lecture des gains d'un spin pour les PRÉSENTER. Rien n'est
 * décidé ici : montants, niveaux (`setWin.winLevel`) et explications (`meta`)
 * viennent du book ; ce module choisit seulement comment les montrer.
 *
 * Garde-fou « perte déguisée » (Dixon et al. 2011) : un gain inférieur à ce que
 * le joueur a payé n'est jamais célébré.
 *   - Un spin compare son gain à la mise (×100 dans le book) ; en mode
 *     « activate », à la mise multipliée par le coût du mode ; en FACE-À-FACE
 *     (achat d'un seul spin), au prix de l'achat : ce spin est tout le round.
 *   - Un calque de gros gain (BIG… MAX) exige EN PLUS, dans un round ACHETÉ,
 *     que le total du round ait atteint le prix du mode : un BIG WIN de 20×
 *     n'est pas fêté tant qu'un achat à 300× n'est pas remboursé.
 */

const activeMode = () => stateBetDerived.activeBetMode();

/** Seuil d'un spin, en montant du book : la mise (× coût d'un mode « activate » ou d'un achat d'un spin). */
const spinFloor = () => {
	const mode = activeMode();
	const paysCost = mode?.type === 'activate' || isFaceAFaceRound();
	return BOOK_AMOUNT_MULTIPLIER * (paysCost && mode ? mode.costMultiplier : 1);
};

/** Seuil du round, en montant du book : la mise × coût du mode joué (achat compris). */
const roundFloor = () => BOOK_AMOUNT_MULTIPLIER * (activeMode()?.costMultiplier ?? 1);

/** Un gain de spin se célèbre-t-il ? Seulement s'il DÉPASSE la mise : à égalité, rien n'est gagné. */
export const isCelebrated = (spinWin: number) => spinWin > spinFloor();

/**
 * Un round se célèbre-t-il (outro du bonus) ? Seulement si son total dépasse
 * ce que le joueur a payé : le prix du mode pour un achat, la mise pour un
 * bonus naturel. Le coût vient de la config des modes, jamais d'un résultat.
 */
export const isRoundCelebrated = (roundTotal: number) => roundTotal > roundFloor();

/**
 * Calque de gros gain : niveau SDK ≥ WIN_TIER_MIN_LEVEL, gain célébré, et total
 * du round supérieur au prix du mode. Sans total lisible, pas de calque.
 */
export const showsTierPlate = (spinWin: number, winLevel: number | undefined, roundTotal: number | undefined) =>
	winLevel !== undefined &&
	winLevel >= WIN_TIER_MIN_LEVEL &&
	isCelebrated(spinWin) &&
	roundTotal !== undefined &&
	roundTotal > roundFloor();

/**
 * Events du même spin, après `bookEvent`, jusqu'au prochain `reveal`. Retrouvé
 * par identité dans le tableau rejoué (`playBookEvents`) : un round repris
 * (`createBonusSnapshot`) n'a plus des `index` alignés sur les positions.
 */
const spinEventsAfter = (bookEvent: BookEvent, bookEvents: BookEvent[]) => {
	const start = bookEvents.indexOf(bookEvent);
	if (start < 0) return [];
	const rest = bookEvents.slice(start + 1);
	const end = rest.findIndex((event) => event.type === 'reveal');
	return end < 0 ? rest : rest.slice(0, end);
};

/**
 * Ce que le book dit de la suite du spin : niveau du gain (`setWin`, ou le MAX
 * WIN si `wincap` suit) et total du round (`setTotalWin`).
 */
export const readSpinOutcome = (bookEvent: BookEvent, bookEvents: BookEvent[]) => {
	const after = spinEventsAfter(bookEvent, bookEvents);
	let winLevel: number | undefined;
	let roundTotal: number | undefined;
	for (const event of after) {
		if (event.type === 'wincap') winLevel = WIN_MAX_LEVEL;
		if (event.type === 'setWin' && winLevel === undefined) winLevel = event.winLevel;
		if (event.type === 'setTotalWin' && roundTotal === undefined) roundTotal = event.amount;
	}
	return { winLevel, roundTotal };
};

/**
 * Dernier total du round (`setTotalWin`) AVANT `bookEvent` dans le book, ou
 * `undefined`. Retrouvé par identité, comme `spinEventsAfter`.
 */
export const totalBefore = (bookEvent: BookEvent, bookEvents: BookEvent[]) => {
	const at = bookEvents.indexOf(bookEvent);
	const last = at < 0 ? undefined : bookEvents.slice(0, at).findLast((event) => event.type === 'setTotalWin');
	return last?.type === 'setTotalWin' ? last.amount : undefined;
};

/**
 * Total du round, lu dans le book : `finalWin` qui suit `bookEvent` (le
 * paiement du round), sinon le dernier `setTotalWin` qui le précède, sinon
 * `fallback`.
 */
export const readRoundTotal = (bookEvent: BookEvent, bookEvents: BookEvent[], fallback: number) => {
	const at = bookEvents.indexOf(bookEvent);
	const finalWin = at < 0 ? undefined : bookEvents.slice(at + 1).find((event) => event.type === 'finalWin');
	if (finalWin?.type === 'finalWin') return finalWin.amount;
	return totalBefore(bookEvent, bookEvents) ?? fallback;
};

const cellKey = (position: Position) => `${position.reel}-${position.row}`;

/**
 * Cases gagnantes du spin (union de tous les gains), réparties entre celles qui
 * jouent leur geste — les WIN_GESTURE_MAX de plus forte valeur, valeur d'une
 * case = somme des gains qui la traversent — et les autres (zoom et lueur).
 */
export const splitWinCells = (wins: WinInfoWin[]) => {
	const cells = new Map<string, { position: Position; value: number }>();
	for (const win of wins) {
		for (const position of win.positions) {
			const cell = cells.get(cellKey(position)) ?? { position, value: 0 };
			cell.value += win.win;
			cells.set(cellKey(position), cell);
		}
	}
	const ranked = [...cells.values()].sort((a, b) => b.value - a.value).map((cell) => cell.position);
	return {
		all: ranked,
		gesture: ranked.slice(0, WIN_GESTURE_MAX),
		quiet: ranked.slice(WIN_GESTURE_MAX),
	};
};

const hasWild = (win: WinInfoWin) => win.meta.wildCols?.some((column) => column.length > 0) ?? false;
const hasMultiplier = (win: WinInfoWin) => win.meta.wildCols?.flat().some((value) => value !== 1) ?? false;
const hasSplit = (win: WinInfoWin) => (win.meta.splitCells?.length ?? 0) > 0;
const isReverse = (win: WinInfoWin) => win.meta.direction === 'reverse';

/**
 * Gains dont la voie a été modifiée par un pouvoir (Wild de Braise, case
 * scindée, lecture inverse) : les WIN_EXPLAIN_MAX plus gros, à expliquer.
 */
export const winsToExplain = (wins: WinInfoWin[]) =>
	wins
		.filter((win) => hasWild(win) || hasSplit(win) || isReverse(win))
		.sort((a, b) => b.win - a.win)
		.slice(0, WIN_EXPLAIN_MAX);

/** Couleur du pouvoir qui a modifié la voie (priorité : Braise, Scission, Contrechamp). */
export const explainColor = (win: WinInfoWin) => {
	if (hasWild(win)) return POWER_COLOR.braise;
	if (hasSplit(win)) return POWER_COLOR.scission;
	return POWER_COLOR.contrechamp;
};

/**
 * Rangée du book (1–5) où poser le montant : celle qui cache le moins de cases
 * gagnantes sous la plaque (trois colonnes du milieu), la plus centrale à égalité.
 */
export const quietestRow = (positions: Position[]) => {
	const covered = positions.filter((position) => position.reel >= 1 && position.reel <= 3);
	const count = (row: number) => covered.filter((position) => position.row === row).length;
	return [3, 4, 2, 5, 1].reduce((best, row) => (count(row) < count(best) ? row : best));
};

const rounded = (value: number) => Number(value.toFixed(2));

/**
 * Termes de l'équation d'une voie, tous lus dans `meta` :
 *   « N WAYS × base ×5 ×8 = gain ».
 * base = `winWithoutMult` / `ways` (tarif d'une voie) ; `multipliers` = les
 * Wilds traversés, colonne par colonne. Le gain affiché est TOUJOURS celui du
 * book.
 *
 * `exact` : l'égalité est vraie — chaque voie passe par tous ces Wilds (leur
 * produit vaut `symbolMult`) et le gain n'a pas été plafonné (`win` =
 * `winWithoutMult` × `symbolMult`). Sinon — Wilds et symboles naturels dans
 * une même colonne, ou plafond de 50 000× — le cartouche décrit la voie
 * (« 8 WAYS ◆ WILD ×3 ◆ gain ») sans prétendre à une égalité fausse.
 * Mesuré sur les vrais books du stock DEV : environ 30 % des voies à Wild
 * ont l'égalité exacte.
 */
export const waysEquation = (win: WinInfoWin) => {
	const { ways, winWithoutMult, symbolMult, wildCols = [] } = win.meta;
	const columns = wildCols.filter((column) => column.length > 0);
	const chainIsExact =
		columns.every((column) => column.length === 1) &&
		Math.abs(columns.reduce((product, column) => product * column[0], 1) - symbolMult) < 1e-3;
	const notCapped = Math.abs(winWithoutMult * symbolMult - win.win) <= Math.max(1, win.win * 1e-3);
	const reasons = [
		hasMultiplier(win) ? 'WILDS MULTIPLY THE WIN' : null,
		hasSplit(win) ? 'SPLIT CELLS COUNT TWICE' : null,
		isReverse(win) ? 'READ BACK FROM COLUMN 5' : null,
	].filter((reason): reason is string => reason !== null);
	return {
		ways,
		base: ways > 0 ? winWithoutMult / ways : 0,
		multipliers: columns.flat().map(rounded).filter((value) => value !== 1),
		exact: chainIsExact && notCapped,
		win: win.win,
		reasons,
	};
};
