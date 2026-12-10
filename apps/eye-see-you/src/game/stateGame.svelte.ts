import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { createEnhanceBoard, createReelForSpinning } from 'utils-slots';
import { createGetWinLevelDataByWinLevelAlias } from 'utils-shared/winLevel';
import { stateUi } from 'state-shared';
import { gogoldBarBand, gogoldSideBand } from 'gogold-ui';

import type { GameType, RawSymbol, SymbolState } from './types';
import { stateLayoutDerived } from './stateLayout';
import { winLevelMap } from './winLevelMap';
import { anticipatedSpinOptions } from './stateBait.svelte';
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

	// Colonne anticipée par le book : rotation du bait (fin de course au ralenti,
	// durée par niveau — `stateBait.svelte.ts`).
	reel.reelState.spinOptions = () => {
		if (reel.reelState.spinType === 'anticipated') return anticipatedSpinOptions(reelIndex);
		return reel.reelState.spinType === 'fast' ? SPIN_OPTIONS_FAST : SPIN_OPTIONS_DEFAULT;
	};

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
	/**
	 * WILDS ÉPINGLÉS — entre deux free spins, un Wild incrusté garde sa case (le
	 * Math le repose au même endroit, `incrust: true` au `reveal`). Pendant que
	 * les rouleaux tournent, les Wilds incrustés des rouleaux sont masqués
	 * (`ReelSymbol`) et ces Wilds FIXES sont dessinés sur leurs cases
	 * (`PinnedWilds`) : le joueur voit qu'ils ne bougent pas. Pattern
	 * `pinnedWild` de BITE BLOOM, en liste (jusqu'à 3). Affichage pur ; lignes
	 * au format du book (0 = padding haut).
	 */
	pinnedWilds: [] as { reel: number; row: number; rawSymbol: RawSymbol }[],
});

/**
 * REPLAY (`?replay=true`) — repris de BITE BLOOM, refusé par Engine faute de
 * cette place. La barre GoGold n'est pas montée : c'est l'UI de replay de Stake
 * (`UIReplay`), dont le gain et la mise commencent à 270 unités standard du bas.
 * En haut, le bandeau DOM du replay (`ReplayPanel`, `.again`) est réservé.
 */
const isReplay = () => stateUi.config.mode === 'replay';
const REPLAY_UI_STANDARD = 270;

/**
 * Bas du bandeau `ReplayPanel`, dans l'espace de design : même unité `--u` que
 * son CSS (`.again`), bouton « REPLAY » de fin de round compris (~4 u).
 */
const replayTop = () => {
	if (!isReplay()) return 0;
	const canvas = stateLayoutDerived.canvasSizes();
	const u = _.clamp(Math.min(canvas.width * 0.026, canvas.height * 0.036), 8, 15);
	return (4.2 * u + 4) / stateLayoutDerived.mainLayout().scale;
};

/**
 * Hauteur de la barre GoGold (en replay, de l'UI de replay) dans l'espace de
 * design du jeu (voir `packages/gogold-ui/README.md`) : le plateau reste
 * au-dessus.
 */
const gameBarBand = () =>
	((isReplay() ? REPLAY_UI_STANDARD : gogoldBarBand(stateLayoutDerived)) *
		stateLayoutDerived.mainLayoutStandard().scale) /
	stateLayoutDerived.mainLayout().scale;

/**
 * Largeur libre entre les deux groupes de la barre, en petite scène couchée
 * (popout, téléphone couché) : le plateau, cadre compris, ne passe ni sous WIN
 * ni sous SPIN. Infinie quand la barre est en bas.
 */
const freeWidth = () => {
	const side = isReplay() ? 0 : gogoldSideBand(stateLayoutDerived);
	if (side === 0) return Number.POSITIVE_INFINITY;
	const main = stateLayoutDerived.mainLayout();
	const sides = (2 * side * stateLayoutDerived.mainLayoutStandard().scale) / main.scale;
	return stateLayoutDerived.canvasSizes().width / main.scale - sides;
};

/** Bords haut et bas de l'écran RÉEL, dans l'espace de design. */
const visibleBounds = () => {
	const main = stateLayoutDerived.mainLayout();
	const canvas = stateLayoutDerived.canvasSizes();
	const halfHeight = (canvas.height * 0.5) / main.scale;
	return { top: main.height * 0.5 - halfHeight, bottom: main.height * 0.5 + halfHeight };
};

/**
 * PORTRAIT plein écran (comme BITE BLOOM) : le plateau prend toute la largeur
 * (cadre compris, `frame` = débord du cadre livré autour de la grille), posé
 * juste au-dessus de la barre ; au moins `eyesShare` de la hauteur visible reste
 * au-dessus de lui pour les yeux (tablette debout : c'est la hauteur qui limite).
 */
const PORTRAIT_BOARD = { side: 10, frame: 1.09, eyesShare: 0.24 } as const;

/**
 * Échelle maximale hors portrait. En 16:9 c'est la hauteur qui limite ; ces
 * bornes ne jouent que sur un écran plus carré (tablette) ou sur un téléphone
 * couché, où la barre est sur les côtés : le plateau y restait petit.
 */
/** Place de la plaque à cheval sur le haut du cadre (free spins, FACE-À-FACE), unités du plateau. */
const PLATE_ROOM = 24;
const MAX_BOARD_SCALE = { desktop: 1.2, tablet: 1.2, landscape: 1.28, portrait: 1 } as const;

/**
 * Plateau centré dans la place libre au-dessus de la barre, réduit si la place
 * manque (popout, téléphone couché), borné par `MAX_BOARD_SCALE`, sauf en
 * portrait (`PORTRAIT_BOARD`) : il y remplit la largeur et se pose JUSTE
 * AU-DESSUS de la barre ; la hauteur libre passe au-dessus de lui, où sont les
 * yeux et les follets (`sceneTransform`).
 */
const boardLayout = () => {
	const main = stateLayoutDerived.mainLayout();
	const visible = visibleBounds();
	const top = visible.top + replayTop() + BOARD_MARGIN;
	const bottom = visible.bottom - gameBarBand() - BOARD_MARGIN;
	const portrait = stateLayoutDerived.layoutType() === 'portrait';
	const visibleWidth = stateLayoutDerived.canvasSizes().width / main.scale;
	const scale = portrait
		? Math.max(
				0.1,
				Math.min(
					(visibleWidth - PORTRAIT_BOARD.side * 2) / (BOARD_SIZES.width * PORTRAIT_BOARD.frame),
					(bottom - top - (visible.bottom - visible.top) * PORTRAIT_BOARD.eyesShare) /
						(BOARD_SIZES.height * PORTRAIT_BOARD.frame),
				),
			)
		: Math.min(
				MAX_BOARD_SCALE[stateLayoutDerived.layoutType()],
				Math.max(0.1, (bottom - top - PLATE_ROOM) / BOARD_SIZES.height),
				(main.width - BOARD_MARGIN * 2) / BOARD_SIZES.width,
				freeWidth() / (BOARD_SIZES.width * PORTRAIT_BOARD.frame),
			);
	return {
		x: main.width * 0.5,
		y: portrait
			? bottom - (BOARD_SIZES.height * scale * PORTRAIT_BOARD.frame) / 2
			: (top + bottom) * 0.5,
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
