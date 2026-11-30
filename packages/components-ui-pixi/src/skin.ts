import {
	getContext as getSvelteContext,
	setContext as setSvelteContext,
	type Component,
	type Snippet,
} from 'svelte';

import type { LayoutUiProps } from './types';

/**
 * HABILLAGE DE L'UI — [DIVERGENCE GOGOLD], voir docs/FRONTEND.md « Habiller l'UI Stake ».
 *
 * Le Web SDK livre une UI fonctionnelle mais VIERGE : `UiSprite` est un rectangle
 * marqué « ADD YOUR DESIGN », à remplacer par chaque studio. Le remplacer dans ce
 * package imposerait le même visuel à tous les jeux du dépôt. Ce contexte laisse
 * au contraire chaque jeu fournir le sien, sans toucher à la logique de l'UI —
 * états du bouton, raccourcis, machine de pari, layouts restent ceux de Stake.
 *
 * Sans contexte posé, rien ne change : `apps/lines` garde ses rectangles.
 */

/** Ce que l'UI sait d'une pièce au moment de la dessiner. */
export type UiSkinPart = {
	/** `bet`, `buyBonus`, `base_ticker`, ou l'icône d'un `UiButton` (`menu`, `turbo`…). */
	key: string;
	width: number;
	height: number;
	disabled: boolean;
	active: boolean;
	hovered: boolean;
	pressed: boolean;
	/** État du bouton de pari : `spin_default`, `stop_default`… */
	betKey?: string;
};

export type UiSkin = {
	/** Pièces que le jeu dessine lui-même ; les autres gardent le rendu Stake. */
	handles: (key: string) => boolean;
	/** Dessine une pièce, centrée sur l'origine. */
	part: Snippet<[UiSkinPart]>;
	/** Le libellé texte du bouton est-il remplacé par l'art ? */
	hidesLabel?: (key: string) => boolean;
	/**
	 * Boutons que le jeu RETIRE de l'UI — non rendus du tout, donc sans zone
	 * cliquable résiduelle. Pour un bouton que le jeu affiche déjà ailleurs.
	 * Seul `buyBonus` le consulte aujourd'hui.
	 */
	hides?: (key: string) => boolean;
	/**
	 * Le bouton d'achat ouvre TOUJOURS le panneau d'achat, même quand un mode à
	 * activer est en cours (le SDK le désactive alors d'un appui). Pour un jeu
	 * dont les modes à activer se gèrent dans le panneau lui-même.
	 */
	buyBonusOpensMenu?: boolean;
	/** Style des libellés et montants (`UiLabel`) — fusionné à celui de Stake. */
	labelStyle?: Record<string, unknown>;
	/**
	 * Décalage vertical des montants empilés (`UiLabel` stacked), en unités de
	 * l'UI. Positif : vers les boutons, ce qui rend de la hauteur au jeu.
	 */
	labelOffsetY?: number;
	/**
	 * Disposition de la barre PAR LAYOUT, fournie par le jeu. Elle reçoit les
	 * mêmes snippets que les layouts de Stake (boutons, montants, menu) : seule la
	 * PLACE des pièces change, jamais leur logique. Absent : layout de Stake.
	 */
	layouts?: Partial<Record<'desktop' | 'portrait' | 'landscape' | 'tablet', Component<LayoutUiProps>>>;
};

const KEY = Symbol('components-ui-pixi/skin');

export const setContextUiSkin = (skin: UiSkin) => setSvelteContext(KEY, skin);

export const getContextUiSkin = (): UiSkin | undefined => getSvelteContext<UiSkin | undefined>(KEY);
