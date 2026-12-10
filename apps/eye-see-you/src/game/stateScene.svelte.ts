import { stateLayoutDerived } from './stateLayout';
import { stateGameDerived } from './stateGame.svelte';
import { SYMBOL_SIZE, REEL_PADDING, BOARD_DIMENSIONS } from './constants';
import { baitMotion } from './stateBait.svelte';
import { stateShake } from './stateShake.svelte';

/**
 * SCÈNE DES POUVOIRS — état partagé entre le décor (yeux, derrière les
 * rouleaux), les follets (devant) et le directeur qui les anime.
 *
 * Le contrôleur et le fond viennent de la livraison (`scene/README.md`). Ici
 * vivent seulement leur place à l'écran et la conversion d'une case du plateau
 * vers leur repère : aucun résultat de jeu, aucune règle de pouvoir.
 */

/** Repère logique de la scène livrée (y vers le bas). */
export const SCENE_SIZE = { width: 1670, height: 932 } as const;

/** Les trois pouvoirs, nommés comme la livraison les attend. */
export type ScenePower = 'corail' | 'menthe' | 'bleu_or';
export const POWER_SCENE_NAME = { braise: 'corail', scission: 'menthe', contrechamp: 'bleu_or' } as const;

export type SceneTarget = { id: string; x: number; y: number; eye?: 'gauche' | 'droit' };

/**
 * Contrôleur de la scène : celui de la livraison (`createStareBackController`)
 * enveloppé par les trois contrôleurs des yeux de la DA v2 (`scene/controller/`,
 * P1 → P2 → P3, `SceneDirector`). La partie utilisée par le jeu.
 */
export type SceneController = {
	activate: (power: ScenePower, targets: SceneTarget[]) => number;
	release: () => void;
	update: (seconds: number) => void;
	/** Rythme de l'allumage en série, réglé à chaud (patch GOGOLD, `scene/README.md`). */
	pace: (options: { ignition?: number; departure?: number; hold?: number }) => void;
	/** Follets au repos immobilisés, 0 → 1 (patch GOGOLD, bait d'anticipation). */
	still: (amount: number) => void;
	/** P1 : réaction ponctuelle des yeux (`null` : retour à la pose de base) ; P2 : `ascend`. */
	react: (name: 'blink' | 'widen' | 'dilate' | 'stareCamera' | 'eclipse' | 'ascend' | null) => unknown;
	/** P1 : regard d'anticipation vers une colonne (1–5, seules 3 à 5 sont livrées). */
	look: (column: 3 | 4 | 5 | null) => void;
	/** P1 : relâche la réaction ou le regard en `duration` secondes (0,12 s livré). */
	clearEyeReaction: (duration?: number) => void;
	/** P2 : crans de l'iris décidés par le jeu (`instant` : reprise, sans geste). */
	notch: (count: 0 | 1 | 2 | 3, options?: { instant?: boolean }) => void;
	/** P2 : palette Éclipse des yeux et du fond (fondu 0,36 s livré). */
	setEclipse: (active: boolean, options?: { duration?: number }) => void;
	/** P3 : séquence FACE-À-FACE. */
	stare: (mode: 'open' | 'hold' | 'closeSlow' | 'closeSnap' | 'clear' | null) => void;
	readonly busy: boolean;
};

/** Squelette Spine tel que le SDK le crée (`new Spine(...)`), réduit à ce que la scène touche. */
export type SceneSpine = {
	skeleton: unknown;
	autoUpdate: boolean;
	update: (seconds: number) => void;
	/** Teinte Pixi du squelette entier (lumière du bait). */
	tint: number;
};

export const stateScene = $state({
	eyes: null as SceneSpine | null,
	wisps: null as SceneSpine | null,
	controller: null as SceneController | null,
	/**
	 * Fond codé : recalcule sa palette à chaque image d'une transition ;
	 * `light` (0–1) assombrit le fond et l'atmosphère (bait d'anticipation).
	 */
	backdrop: null as { update: () => void; light: (amount: number) => void } | null,
});

/**
 * Impacts attendus par le handler `powers` : il lance les follets, puis attend
 * que chacun touche sa case (`onImpact` du contrôleur, `SceneDirector`) pour la
 * transformer à cet instant. Clé : l'`id` de la cible passée à `activate`.
 */
const impactWaiters = new Map<string, () => void>();
export const waitImpact = (id: string) => new Promise<void>((resolve) => impactWaiters.set(id, resolve));
export const resolveImpact = (id: string) => {
	impactWaiters.get(id)?.();
	impactWaiters.delete(id);
};

/**
 * Ligne de la scène sous laquelle rien ne doit passer derrière le plateau en
 * portrait : bas des follets du bas (`bounds` de `oracle_config.json`).
 */
const SCENE_PORTRAIT_CLEAR_Y = 722;

/** Haut du plateau à l'ÉCRAN (pixels du canvas). */
const boardTopOnScreen = () => {
	const main = stateLayoutDerived.mainLayout();
	const board = stateGameDerived.boardLayout();
	const designY = board.y - board.pivot.y * board.scale;
	return main.y + (designY - main.height * 0.5) * main.scale;
};

/** Haut des follets du haut (`bounds` de `oracle_config.json`) : doit rester à l'écran en portrait. */
const SCENE_PORTRAIT_TOP_Y = 100;

/**
 * Largeur de scène visible au plus serré en portrait : les deux iris restent
 * entiers (iris gauche en x 271, droit en x 1402, ~100 unités de rayon) ; seuls
 * les coins extérieurs des yeux sortent de l'écran.
 */
const SCENE_PORTRAIT_MIN_WIDTH = 1328;

/**
 * Place de la scène dans l'ÉCRAN (pixels du canvas). Elle couvre l'écran comme
 * un fond. En portrait, la couvrir rognerait les deux yeux : elle est aussi
 * grande que possible sans couper les iris, et posée pour que les follets du
 * bas (y = 722) s'arrêtent au bord haut du plateau, ceux du haut restant à
 * l'écran. Au-dessus et autour, le ciel continue (`SceneSky`).
 */
export const sceneTransform = () => {
	const canvas = stateLayoutDerived.canvasSizes();
	const portrait = stateLayoutDerived.layoutType() === 'portrait';
	if (!portrait) {
		const scale = Math.max(canvas.width / SCENE_SIZE.width, canvas.height / SCENE_SIZE.height);
		return {
			scale,
			x: (canvas.width - SCENE_SIZE.width * scale) * 0.5,
			y: (canvas.height - SCENE_SIZE.height * scale) * 0.5,
		};
	}
	const boardTop = boardTopOnScreen();
	const scale = Math.max(
		canvas.width / SCENE_SIZE.width,
		Math.min(
			canvas.width / SCENE_PORTRAIT_MIN_WIDTH,
			boardTop / (SCENE_PORTRAIT_CLEAR_Y - SCENE_PORTRAIT_TOP_Y),
		),
	);
	return {
		scale,
		x: (canvas.width - SCENE_SIZE.width * scale) * 0.5,
		y: boardTop - SCENE_PORTRAIT_CLEAR_Y * scale,
	};
};

/**
 * Centre d'une case VISIBLE du plateau (colonne 0–4, rangée 0–4) dans le repère
 * de la scène — la cible d'un follet. Chaîne : plateau → espace de design
 * (`MainContainer`, centré, mis à l'échelle) → écran → scène.
 */
export const cellToScene = (reel: number, row: number) => {
	const screen = cellToScreen(reel, row);
	const scene = sceneTransform();
	return { x: (screen.x - scene.x) / scene.scale, y: (screen.y - scene.y) / scene.scale };
};

/** Centre d'une case du plateau à l'ÉCRAN (pixels du canvas) ; colonne et rangée fractionnaires admises. */
export const cellToScreen = (reel: number, row: number) => {
	const main = stateLayoutDerived.mainLayout();
	const board = stateGameDerived.boardLayout();
	// Même position que les symboles (`getSymbolX`).
	const localX = (reel + REEL_PADDING) * SYMBOL_SIZE;
	const localY = (row + 0.5) * SYMBOL_SIZE;
	const designX = board.x + (localX - board.pivot.x) * board.scale;
	const designY = board.y + (localY - board.pivot.y) * board.scale;
	return {
		x: main.x + (designX - main.width * 0.5) * main.scale,
		y: main.y + (designY - main.height * 0.5) * main.scale,
	};
};

/**
 * CAMÉRA DU BAIT — poussée autour du centre de la colonne qui anticipe
 * (`baitMotion`, `stateBait.svelte.ts`), en espace ÉCRAN. Posée PAR-DESSUS les
 * placements existants (`sceneTransform`, `boardLayout`), dans un conteneur
 * qui enveloppe la scène, les follets et `MainContainer` : tout bouge comme
 * une seule image. Au repos : identité.
 */
export const cameraTransform = () => {
	const zoom = baitMotion.zoom.current;
	// Secousse (`stateShake`) : même conteneur, donc même image d'un bloc.
	if (stateShake.cover > 0) {
		const canvas = stateLayoutDerived.canvasSizes();
		const scale = 1 + (2 * stateShake.cover) / Math.min(canvas.width, canvas.height);
		return {
			x: stateShake.x - (canvas.width * (scale - 1)) / 2,
			y: stateShake.y - (canvas.height * (scale - 1)) / 2,
			scale,
		};
	}
	if (zoom === 1) return { x: 0, y: 0, scale: 1 };
	const focus = cellToScreen(baitMotion.focusReel.current, (BOARD_DIMENSIONS.y - 1) / 2);
	return { x: focus.x * (1 - zoom), y: focus.y * (1 - zoom), scale: zoom };
};
