import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { createEnhanceBoard, createReelForCascading } from 'utils-slots';
import { stateBet, stateUi } from 'state-shared';
import { gogoldBarBand } from 'gogold-ui';

import { eventEmitter } from './eventEmitter';

import type { GameType, RawSymbol, SymbolState } from './types';
import { stateLayoutDerived } from './stateLayout';
import {
	SYMBOL_SIZE,
	BOARD_SIZES,
	BOARD_DROP,
	LAYOUT_BANDS,
	INITIAL_BOARD,
	BOARD_DIMENSIONS,
	SPIN_OPTIONS_DEFAULT,
	SPIN_OPTIONS_FAST,
	INITIAL_SYMBOL_STATE,
	WILD_SYMBOL_NAMES,
	BOARD_FRAME,
	BOARD_FRAME_VISIBLE,
	BOARD_EDGE_MARGIN,
} from './constants';

/**
 * Plateau en cascade fourni par `utils-slots` — c'est la brique tumble de Stake.
 * Aucun moteur de board ni de cascade n'est écrit ici.
 */
const REEL_STOP_SOUNDS = [
	'reel_stop_1',
	'reel_stop_2',
	'reel_stop_3',
	'reel_stop_4',
	'reel_stop_5',
] as const;

const board = _.range(BOARD_DIMENSIONS.x).map((reelIndex) => {
	const reel = createReelForCascading({
		reelIndex,
		symbolHeight: SYMBOL_SIZE,
		initialSymbols: INITIAL_BOARD[reelIndex],
		initialSymbolState: INITIAL_SYMBOL_STATE,
		// Arrêt de colonne : un son par colonne, du grave à l'aigu, comme sur le
		// site — c'est le point d'accroche que `apps/lines` utilise pour le sien.
		onReelStopping: () => {
			eventEmitter.broadcast({
				type: 'soundOnce',
				name: REEL_STOP_SOUNDS[reelIndex] ?? 'reel_stop_5',
				forcePlay: !stateBet.isTurbo,
			});
		},
		// Symbole RARE : un scintillement à l'arrivée du Super Wild, rien d'autre —
		// même crochet que le son d'atterrissage des symboles spéciaux d'`apps/lines`.
		onSymbolLand: ({ rawSymbol }) => {
			// Pas en Free Spins : en Super Bonus le Super Wild revient à CHAQUE spin,
			// ce n'est plus un événement rare.
			if (rawSymbol.name === 'SW' && stateGame.gameType !== 'freegame') {
				eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_super_wild' });
			}
		},
	});

	reel.reelState.spinOptions = () =>
		reel.reelState.spinType === 'fast' ? SPIN_OPTIONS_FAST : SPIN_OPTIONS_DEFAULT;

	return reel;
});

export type Reel = (typeof board)[number];
export type ReelSymbol = Reel['reelState']['symbols'][number];

/**
 * Symbole du plateau de tumble — le plateau temporaire sur lequel se joue la
 * cascade, distinct du plateau normal. C'est le découpage de `apps/cluster` :
 * pendant la cascade le plateau normal est masqué, le plateau de tumble anime
 * l'explosion et la chute, puis le résultat est reversé au plateau normal.
 */
export type TumbleSymbol = {
	symbolY: Tween<number>;
	rawSymbol: RawSymbol;
	symbolState: SymbolState;
	oncomplete: () => void;
};

export const stateGame = $state({
	board,
	gameType: 'basegame' as GameType,
	/**
	 * Le plafond de gain a ete atteint pendant CE pari.
	 *
	 * Drapeau d'etat, pas un calcul : seul l'event `wincap` du Book le leve, et
	 * `finalWin` le rabaisse a la fin du pari. Le frontend ne detecte jamais le
	 * plafond lui-meme.
	 *
	 * Rien ne le LIT encore — l'animation Max Win viendra avec sa propre etape.
	 * Il existe pour que la celebration s'y accroche sans avoir a reinterpreter
	 * les montants, exactement comme `stateBet.winBookEventAmount`.
	 */
	wincapReached: false,
	/** Symboles qui arrivent par le haut pendant la cascade. */
	tumbleBoardAdding: [] as TumbleSymbol[][],
	/** Symboles déjà en place au moment où la cascade commence. */
	tumbleBoardBase: [] as TumbleSymbol[][],
	/**
	 * Wild principal FIXE pendant la cascade : le symbole et sa ligne (index de
	 * plateau, padding compris). Voir `tumbleBoardFinal`.
	 */
	tumbleBoardPinned: null as { reel: number; row: number; tumbleSymbol: TumbleSymbol } | null,
	/**
	 * WILD ÉPINGLÉ — entre deux Free Spins, le Wild garde sa case (le Math le
	 * repose au même endroit, `place_carried_wild`). Pendant la chute des
	 * rouleaux, le Wild du plateau est masqué et un Wild FIXE est dessiné sur sa
	 * case (`PinnedWild`) : le joueur voit qu'il ne bouge pas. Affichage pur.
	 */
	pinnedWild: null as { reel: number; row: number; rawSymbol: RawSymbol } | null,
});

/**
 * Centre de la grille dans l'espace de design du jeu.
 *
 * Horizontalement : centré. Verticalement : centré dans la bande qui reste une
 * fois le logo et la game bar réservés — pas au milieu de l'écran, sinon la
 * grille descend sous l'UI sur les layouts où celle-ci est haute (portrait).
 *
 *   y = logo + (hauteur − logo − gameBar) / 2 + BOARD_DROP
 *
 * `BOARD_DROP` descend ensuite la grille sous ce centrage : sans lui, elle se
 * colle au bord haut sur les layouts couchés. Voir sa définition pour ce que ce
 * décalage emprunte et à qui.
 */
/**
 * ── LE PLATEAU NE SORT JAMAIS DE L'ESPACE DE DESIGN ────────────────────────
 *
 * Le centrage ci-dessus ne regarde que la GRILLE. Or le cadre organique déborde
 * de `BOARD_FRAME.overflow`, et le TOTAL WIN pend sous elle. Sur un écran 16:10
 * cela ne se voyait pas : limité par la largeur, l'espace de design laisse de
 * la place au-dessus et en dessous. Sur un écran plus large que 16:9 — 2560 ×
 * 1440 dans une fenêtre, par exemple — c'est la HAUTEUR qui limite, l'espace
 * colle aux bords de l'écran, et le cadre dépassait de 41 unités en haut.
 *
 * La position est donc BORNÉE : jamais le haut du cadre au-dessus de
 * `BOARD_EDGE_MARGIN`, jamais le bas du TOTAL WIN en dessous. Le centrage reste
 * la règle ; la borne n'intervient que quand il ferait déborder.
 */
const boardYRange = (layoutType: keyof typeof BOARD_FRAME, top: number, bottom: number) => {
	const frameHalf = (BOARD_SIZES.height * BOARD_FRAME[layoutType].overflow * BOARD_FRAME_VISIBLE) / 2;
	return {
		// Le texte d'explication défile au-dessus du cadre : sa bande est réservée.
		min: top + LAYOUT_BANDS[layoutType].top + replayTop() + LAYOUT_BANDS[layoutType].hints + frameHalf + BOARD_EDGE_MARGIN,
		// Le bas du cadre reste au-dessus de la barre de l'UI Stake.
		max: bottom - gameBarBand() - frameHalf - BOARD_EDGE_MARGIN,
	};
};

/**
 * Bords de l'écran RÉEL dans l'espace de design. La barre de l'UI est ancrée au
 * bas de l'ÉCRAN, pas de l'espace de design : sur un téléphone plus haut que
 * l'espace, centrer la grille dans l'espace laissait un grand vide entre elle et
 * la barre. On centre donc dans ce qui est réellement visible.
 */
/**
 * Hauteur de la barre GoGold (`gogold-ui`), convertie dans l'espace de design
 * DU JEU.
 *
 * La barre vit dans l'espace STANDARD de Stake (1080 × 1920 en portrait…),
 * mis à l'échelle de son côté. Ses unités ne valent donc des unités du jeu que
 * dans le rapport des deux échelles — qui change avec le format d'écran dès
 * que les deux espaces n'ont pas exactement les mêmes proportions. Sa hauteur
 * suit le kit : elle dépend de la largeur de l'écran (profil tactile, barre
 * pleine largeur debout), d'où un calcul à chaque layout.
 */
const gameBarBand = () =>
	((isReplay() ? REPLAY_UI_STANDARD : gogoldBarBand(stateLayoutDerived)) *
		stateLayoutDerived.mainLayoutStandard().scale) /
	stateLayoutDerived.mainLayout().scale;

/**
 * REPLAY — la barre GoGold n'est pas montée : c'est l'UI de replay de Stake
 * (`UIReplay`), dont les montants s'arrêtent à ~270 unités standard du bas. En
 * haut, le bandeau DOM du replay (`ReplayPanel`) est réservé : sans cela, en
 * popout 400 × 225, il couvrait le haut du plateau.
 */
const isReplay = () => stateUi.config.mode === 'replay';
const REPLAY_UI_STANDARD = 300;
/** Bas du bandeau `ReplayPanel` en px CSS : même unité `--u` que son CSS (~4 u). */
const replayTop = () => {
	if (!isReplay()) return 0;
	const canvas = stateLayoutDerived.canvasSizes();
	const u = _.clamp(Math.min(canvas.width * 0.026, canvas.height * 0.036), 8, 15);
	return (4.2 * u + 4) / stateLayoutDerived.mainLayout().scale;
};

const visibleBounds = () => {
	const main = stateLayoutDerived.mainLayout();
	const canvas = stateLayoutDerived.canvasSizes();
	const halfHeight = (canvas.height * 0.5) / main.scale;
	return { top: main.height * 0.5 - halfHeight, bottom: main.height * 0.5 + halfHeight };
};

const boardLayout = () => {
	const mainLayout = stateLayoutDerived.mainLayout();
	const layoutType = stateLayoutDerived.layoutType();
	const bands = LAYOUT_BANDS[layoutType];
	const visible = visibleBounds();

	const centered =
		(visible.top + visible.bottom + bands.top + replayTop() + bands.hints - gameBarBand()) * 0.5 + BOARD_DROP[layoutType];
	// Bord haut RÉEL de l'écran : la bande haute (portrait) y est accrochée, et
	// sur un téléphone haut il dépasse l'espace de design — borner à 0 laissait
	// un trou au-dessus du plateau.
	const range = boardYRange(layoutType, visible.top, visible.bottom);
	if (import.meta.env.DEV && range.min > range.max) {
		console.error('boardLayout : espace de design trop bas pour le plateau', layoutType, range);
	}

	// Centrée dans la place libre entre la bande haute (portrait : Buy Bonus +
	// charge, puis le texte) et la barre : sur un téléphone haut, le surplus se
	// répartit au-dessus et au-dessous au lieu de faire un trou en haut.
	return {
		x: mainLayout.width * 0.5,
		y: _.clamp(centered, range.min, range.max),
		anchor: { x: 0.5, y: 0.5 },
		pivot: { x: BOARD_SIZES.width / 2, y: BOARD_SIZES.height / 2 },
		...BOARD_SIZES,
	};
};

const boardRaw = () =>
	board.map((reel) => reel.reelState.symbols.map((reelSymbol) => reelSymbol.rawSymbol));

/**
 * Plateau de tumble complet : les arrivants au-dessus, les rescapés en dessous.
 * L'index dans ce tableau est l'index de plateau — 0 est la ligne de padding
 * haute, hors champ.
 */
const tumbleBoardCombined = () =>
	stateGame.tumbleBoardAdding.map((tumbleReelAdding, reelIndex) => [
		...tumbleReelAdding,
		...(stateGame.tumbleBoardBase[reelIndex] ?? []),
	]);

/**
 * Plateau de tumble TEL QUE LE MATH LE RECOMPOSE : comme `tumbleBoardCombined`,
 * mais le Wild principal GARDE SA LIGNE — les autres symboles de sa colonne le
 * traversent en gardant leur ordre. Même règle que `keep_wild_in_place` côté
 * Math (`math/games/0_0_bite_bloom`) : le plateau fixé au `boardSettle` est
 * exactement celui du Book. L'ordre de DESSIN, lui, reste `tumbleBoardCombined`
 * (le réordonner ferait passer un symbole d'un composant à l'autre).
 */
const tumbleBoardFinal = () => {
	const pinned = stateGame.tumbleBoardPinned;
	return tumbleBoardCombined().map((column, reelIndex) => {
		if (!pinned || pinned.reel !== reelIndex) return column;
		const index = column.indexOf(pinned.tumbleSymbol);
		if (index < 0 || index === pinned.row) return column;
		const rest = column.filter((_, i) => i !== index);
		return [...rest.slice(0, pinned.row), pinned.tumbleSymbol, ...rest.slice(pinned.row)];
	});
};

const { enhanceBoard } = createEnhanceBoard();
const enhancedBoard = enhanceBoard({ board: stateGame.board });


/**
 * Charge du Wild permanent — OBSERVATION PURE, jamais un calcul.
 *
 * `rawSymbol.charge` est écrit par le handler `wildMove` à partir de la valeur
 * du Book : on la lit sur le plateau, on ne la déduit ni ne l'incrémente. S'il
 * n'y a pas de Wild permanent en jeu, il n'y a pas de charge à montrer — d'où
 * `null` plutôt que `0`, qui voudrait dire « un Wild, pas encore chargé ».
 *
 * Les lignes du plateau sont PADDÉES : 0 et 6 sont hors champ, seules 1 à 5
 * sont visibles. Un Wild TEMPORAIRE est ignoré, il ne porte pas la charge.
 *
 * `SW` COMPTE AUTANT QUE `W` — voir `WILD_SYMBOL_NAMES`.
 */
const wildCell = (): { reel: number; row: number; charge: number } | null => {
	for (const [reelIndex, reel] of stateGame.board.entries()) {
		for (const [rowIndex, symbol] of reel.reelState.symbols.entries()) {
			if (rowIndex < 1 || rowIndex > 5) continue;
			if (!symbol || !WILD_SYMBOL_NAMES.has(symbol.rawSymbol.name)) continue;
			if (symbol.rawSymbol.temporary) continue;
			return { reel: reelIndex, row: rowIndex, charge: symbol.rawSymbol.charge ?? 0 };
		}
	}
	return null;
};

const wildCharge = (): number | null => wildCell()?.charge ?? null;

export const stateGameDerived = {
	boardLayout,
	gameBarBand,
	wildCharge,
	/** Case du Wild permanent (ligne PADDÉE), pour l'affichage seulement. */
	wildCell,
	boardRaw,
	tumbleBoardCombined,
	tumbleBoardFinal,
	enhancedBoard,
};
