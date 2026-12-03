import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { createEnhanceBoard, createReelForSpinning } from 'utils-slots';
import { createGetWinLevelDataByWinLevelAlias } from 'utils-shared/winLevel';
import { gogoldBarBand } from 'gogold-ui';

import type { GameType, RawSymbol, SymbolState } from './types';
import { stateLayoutDerived } from './stateLayout';
import { winLevelMap } from './winLevelMap';
import {
	SYMBOL_SIZE,
	BOARD_SIZES,
	BOARD_MARGIN,
	INITIAL_BOARD,
	BOARD_DIMENSIONS,
	SPIN_OPTIONS_DEFAULT,
	SPIN_OPTIONS_FAST,
	INITIAL_SYMBOL_STATE,
} from './constants';

/** Arrivée d'un symbole : le son des Scatters viendra avec l'audio du jeu. */
const onSymbolLand = (_landing: { rawSymbol: RawSymbol }) => {};

const board = _.range(BOARD_DIMENSIONS.x).map((reelIndex) => {
	const reel = createReelForSpinning({
		reelIndex,
		symbolHeight: SYMBOL_SIZE,
		initialSymbols: INITIAL_BOARD[reelIndex],
		initialSymbolState: INITIAL_SYMBOL_STATE,
		onReelStopping: () => {},
		onSymbolLand,
	});

	reel.reelState.spinOptions = () =>
		reel.reelState.spinType === 'fast' ? SPIN_OPTIONS_FAST : SPIN_OPTIONS_DEFAULT;

	return reel;
});

export type Reel = (typeof board)[number];
export type ReelSymbol = Reel['reelState']['symbols'][number];

export type MultiplierSymbol = {
	initX: number;
	initY: number;
	symbolX: Tween<number>;
	symbolY: Tween<number>;
	rawSymbol: RawSymbol;
	symbolState: SymbolState;
	oncomplete: () => void;
};

export const stateGame = $state({
	board,
	gameType: 'basegame' as GameType,
	multiplierBoard: [] as (MultiplierSymbol | undefined)[][],
	scatterCounter: 0,
});

/**
 * Hauteur de la barre GoGold dans l'espace de design du jeu (voir
 * `packages/gogold-ui/README.md`) : le plateau reste au-dessus.
 */
const gameBarBand = () =>
	(gogoldBarBand(stateLayoutDerived) * stateLayoutDerived.mainLayoutStandard().scale) /
	stateLayoutDerived.mainLayout().scale;

/** Bords haut et bas de l'écran RÉEL, dans l'espace de design. */
const visibleBounds = () => {
	const main = stateLayoutDerived.mainLayout();
	const canvas = stateLayoutDerived.canvasSizes();
	const halfHeight = (canvas.height * 0.5) / main.scale;
	return { top: main.height * 0.5 - halfHeight, bottom: main.height * 0.5 + halfHeight };
};

/**
 * Plateau centré dans la place libre au-dessus de la barre, réduit si la place
 * manque (popout, téléphone couché). Jamais agrandi au-delà de sa taille.
 */
const boardLayout = () => {
	const main = stateLayoutDerived.mainLayout();
	const visible = visibleBounds();
	const top = visible.top + BOARD_MARGIN;
	const bottom = visible.bottom - gameBarBand() - BOARD_MARGIN;
	const scale = Math.min(
		1,
		Math.max(0.1, (bottom - top) / BOARD_SIZES.height),
		(main.width - BOARD_MARGIN * 2) / BOARD_SIZES.width,
	);
	return {
		x: main.width * 0.5,
		y: (top + bottom) * 0.5,
		scale,
		anchor: { x: 0.5, y: 0.5 },
		pivot: { x: BOARD_SIZES.width / 2, y: BOARD_SIZES.height / 2 },
		...BOARD_SIZES,
	};
};

const boardRaw = () =>
	board.map((reel) => reel.reelState.symbols.map((reelSymbol) => reelSymbol.rawSymbol));

const scatterLandIndex = () => {
	if (stateGame.scatterCounter > 5) return 5;
	if (stateGame.scatterCounter < 1) return 1;
	return stateGame.scatterCounter as 1 | 2 | 3 | 4 | 5;
};

const { enhanceBoard } = createEnhanceBoard();
const enhancedBoard = enhanceBoard({ board: stateGame.board });

export const { getWinLevelDataByWinLevelAlias } = createGetWinLevelDataByWinLevelAlias({
	winLevelMap,
});

export const stateGameDerived = {
	onSymbolLand,
	boardLayout,
	gameBarBand,
	boardRaw,
	scatterLandIndex,
	enhancedBoard,
	getWinLevelDataByWinLevelAlias,
};
