import { stateLayoutDerived } from './stateLayout';
import { stateGameDerived } from './stateGame.svelte';
import { SYMBOL_SIZE, REEL_PADDING } from './constants';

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

/** Contrôleur de la livraison (`createStareBackController`) : la partie utilisée par le jeu. */
export type SceneController = {
	activate: (power: ScenePower, targets: SceneTarget[]) => number;
	release: () => void;
	update: (seconds: number) => void;
	readonly busy: boolean;
};

/** Squelette Spine tel que le SDK le crée (`new Spine(...)`), réduit à ce que la scène touche. */
export type SceneSpine = { skeleton: unknown; autoUpdate: boolean; update: (seconds: number) => void };

export const stateScene = $state({
	eyes: null as SceneSpine | null,
	wisps: null as SceneSpine | null,
	controller: null as SceneController | null,
	/** Fond codé : recalcule sa palette à chaque image d'une transition. */
	backdrop: null as { update: () => void } | null,
});

/**
 * Place de la scène dans l'ÉCRAN (pixels du canvas). Elle couvre l'écran comme
 * un fond. En portrait, la couvrir rognerait les deux yeux : elle tient alors
 * toute la largeur, posée en haut (composition portrait à valider avec la DA).
 */
export const sceneTransform = () => {
	const canvas = stateLayoutDerived.canvasSizes();
	const portrait = stateLayoutDerived.layoutType() === 'portrait';
	const scale = portrait
		? canvas.width / SCENE_SIZE.width
		: Math.max(canvas.width / SCENE_SIZE.width, canvas.height / SCENE_SIZE.height);
	const width = SCENE_SIZE.width * scale;
	const height = SCENE_SIZE.height * scale;
	return {
		scale,
		x: (canvas.width - width) * 0.5,
		y: portrait ? canvas.height * 0.08 : (canvas.height - height) * 0.5,
	};
};

/**
 * Centre d'une case VISIBLE du plateau (colonne 0–4, rangée 0–4) dans le repère
 * de la scène — la cible d'un follet. Chaîne : plateau → espace de design
 * (`MainContainer`, centré, mis à l'échelle) → écran → scène.
 */
export const cellToScene = (reel: number, row: number) => {
	const main = stateLayoutDerived.mainLayout();
	const board = stateGameDerived.boardLayout();
	// Même position que les symboles (`getSymbolX`).
	const localX = (reel + REEL_PADDING) * SYMBOL_SIZE;
	const localY = (row + 0.5) * SYMBOL_SIZE;
	const designX = board.x + (localX - board.pivot.x) * board.scale;
	const designY = board.y + (localY - board.pivot.y) * board.scale;
	const screenX = main.x + (designX - main.width * 0.5) * main.scale;
	const screenY = main.y + (designY - main.height * 0.5) * main.scale;
	const scene = sceneTransform();
	return { x: (screenX - scene.x) / scene.scale, y: (screenY - scene.y) / scene.scale };
};
