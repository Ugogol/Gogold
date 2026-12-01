import { stateBet } from 'state-shared';
import { createPlayBookUtils } from 'utils-book';
import { createGetEmptyPaddedBoard } from 'utils-slots';

import {
	SYMBOL_SIZE,
	REEL_PADDING,
	BOARD_DIMENSIONS,
	BOARD_SIZES,
	BOARD_FRAME,
	BOARD_FRAME_VISIBLE,
	SIDE_BAND_MAX,
	type LayoutType,
} from './constants';
import { bookEventHandlerMap } from './bookEventHandlerMap';
import { eventEmitter } from './eventEmitter';
import type { BookEventOfType, RgsBet } from './typesBookEvent';

export const { getEmptyBoard } = createGetEmptyPaddedBoard({ reelsDimensions: BOARD_DIMENSIONS });
export const { playBookEvent, playBookEvents } = createPlayBookUtils({ bookEventHandlerMap });

/** Rejoue un pari reçu du RGS — repris d'`apps/lines`. */
export const playBet = async (bet: RgsBet) => {
	stateBet.winBookEventAmount = 0;
	await playBookEvents(bet.state);
	eventEmitter.broadcast({ type: 'stopButtonEnable' });
};

/**
 * REPRISE D'UN BONUS EN COURS — même mécanisme qu'`apps/lines`.
 *
 * Le RGS renvoie le pari interrompu et l'index de l'event où reprendre. Les
 * events déjà joués ne sont pas rejoués un à un : on n'en garde que ceux qui
 * reconstruisent l'état visible (Bonus déclenché, compteur, gain cumulé,
 * grille de multiplicateurs), rassemblés dans un `createBonusSnapshot`.
 */
const BOOK_EVENT_TYPES_TO_RESERVE_FOR_SNAPSHOT = [
	'freeSpinTrigger',
	'updateFreeSpin',
	'setTotalWin',
	'updateGrid',
];

export const convertToResumableBet = (betToResume: RgsBet) => {
	/*
	 * Index de reprise : l'événement enregistré par le RGS (`event`). Le jeu
	 * n'enregistre jamais d'événement (`requestEndEvent` n'est pas appelé), et le
	 * RGS peut renvoyer `event` absent : `Number(undefined)` vaut NaN, et AUCUN
	 * événement ne passait le filtre — le round repris ne jouait rien (retour du
	 * 2026-11-28 : « je clique sur reprendre, ça ne reprend pas »). Un index
	 * absent ou invalide reprend le round depuis le début.
	 */
	const saved = Number(betToResume.event);
	const resumingIndex = Number.isInteger(saved) && saved >= 0 && saved < betToResume.state.length ? saved : 0;
	const bookEventsBeforeResume = betToResume.state.filter(
		(_, eventIndex) => eventIndex < resumingIndex,
	);
	const bookEventsAfterResume = betToResume.state.filter(
		(_, eventIndex) => eventIndex >= resumingIndex,
	);

	const bookEventToCreateSnapshot: BookEventOfType<'createBonusSnapshot'> = {
		index: 0,
		type: 'createBonusSnapshot',
		bookEvents: bookEventsBeforeResume.filter((bookEvent) =>
			BOOK_EVENT_TYPES_TO_RESERVE_FOR_SNAPSHOT.includes(bookEvent.type),
		),
	};

	return { ...betToResume, state: [bookEventToCreateSnapshot, ...bookEventsAfterResume] };
};

export const getSymbolX = (reelIndex: number) => SYMBOL_SIZE * (reelIndex + REEL_PADDING);
export const getSymbolY = (symbolIndexOfBoard: number) => (symbolIndexOfBoard + 0.5) * SYMBOL_SIZE;

/**
 * FRONTIÈRE UNIQUE entre les deux indexations de lignes du jeu.
 *
 *   Position du board / tumble   reel paddé, 7 entrées
 *                                0 = padding haut, 1 à 5 visibles, 6 = padding bas
 *
 *   Ligne de gridMultipliers     lignes visibles uniquement, 0 à 4
 *
 * Les deux conventions viennent de Stake et ne sont pas alignées. Toute
 * conversion passe par ici — nulle part ailleurs on n'écrit `row - 1` ou
 * `row + 1` pour cette raison.
 *
 * `getSymbolY` prend déjà un index de LIGNE VISIBLE (`symbolIndexOfBoard`), donc
 * une ligne de grille s'y branche directement, sans conversion.
 */
export const boardRowToGridRow = (boardRow: number) => boardRow - 1;
export const gridRowToBoardRow = (gridRow: number) => gridRow + 1;

/**
 * Cadre RÉELLEMENT OCCUPÉ à l'écran par le fond animé, en pixels de canevas.
 *
 * `normalBackgroundLayout` ne renvoie qu'une seule dimension — celle qui fait
 * déborder l'autre, et c'est précisément ce qui produit le « cover ». Deux
 * calques ont besoin de la géométrie complète : le fond, pour se placer, et le
 * personnage, pour se poser sur le sol PEINT plutôt que sur la grille.
 *
 * D'où ce helper unique. Les deux doivent lire le même cadre, sinon le
 * personnage dérive du décor exactement dans les cas où l'un se recadre et pas
 * l'autre — c'est-à-dire dès que le ratio de l'écran change.
 *
 * `top` est le haut du fond dessiné, qui sort du canevas dès que le décor
 * déborde : la valeur est alors négative, et c'est normal.
 */
/**
 * Bords de l'ÉCRAN exprimés dans le repère de `MainContainer`.
 *
 * L'espace de design est projeté en « contain » : dès que le ratio de l'écran
 * diffère du sien, il reste de la place réelle autour de lui — sur les côtés
 * d'un écran 5:4 ou 21:9, au-dessus et en dessous d'un 16:10. Un élément qui
 * cherche « la place libre à côté du plateau » doit la mesurer jusqu'à ces
 * bords-là, pas jusqu'à ceux de l'espace de design.
 */
export const getScreenBoundsInDesign = ({
	main,
	canvas,
}: {
	main: { width: number; height: number; scale: number };
	canvas: { width: number; height: number };
}) => {
	const halfWidth = (canvas.width * 0.5) / main.scale;
	const halfHeight = (canvas.height * 0.5) / main.scale;
	return {
		left: main.width * 0.5 - halfWidth,
		right: main.width * 0.5 + halfWidth,
		top: main.height * 0.5 - halfHeight,
		bottom: main.height * 0.5 + halfHeight,
	};
};

export const getBackgroundFrame = ({
	layout,
	sizes,
}: {
	layout: { x: number; y: number; width?: number; height?: number };
	sizes: { width: number; height: number };
}) => {
	const width = layout.width ?? ((layout.height ?? 0) * sizes.width) / sizes.height;
	const height = layout.height ?? ((layout.width ?? 0) * sizes.height) / sizes.width;

	return { width, height, top: layout.y - height / 2, left: layout.x - width / 2 };
};

/**
 * COLONNE DE GAUCHE — logo et Buy Bonus, dans la bande libre entre le bord de
 * l'écran et le bord VISIBLE du cadre (pas celui des cases : mesurer depuis les
 * cases collait le Buy Bonus au cadre). `fitsBeside` est faux en portrait, où
 * cette bande n'existe pas : les deux pièces passent alors au-dessus du plateau.
 */
export const getLeftColumn = ({
	boardX,
	screenLeft,
	layoutType,
	minWidth,
}: {
	boardX: number;
	screenLeft: number;
	layoutType: LayoutType;
	minWidth: number;
}) => {
	const frameLeft =
		boardX - (BOARD_SIZES.width * BOARD_FRAME[layoutType].overflow * BOARD_FRAME_VISIBLE) / 2;
	const width = Math.min(frameLeft - screenLeft, SIDE_BAND_MAX);
	return { fitsBeside: width > minWidth, x: frameLeft - width * 0.5, width, frameLeft };
};
