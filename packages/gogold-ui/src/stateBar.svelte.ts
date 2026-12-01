/**
 * Ce que la barre (`GoGoldBar`, `GoGoldBarMobile`) dit au dessin des pièces
 * (`GoGoldUiSkin`).
 *
 * Une pièce Stake ne connaît que la taille de son bouton (`UI_BASE_SIZE`,
 * carré). La barre pose chaque bouton à l'échelle `hauteur / taille Stake` et
 * décrit ici sa forme : la pièce dessine alors, en unités locales, un bouton de
 * `taille × aspect` sur `taille`, aux bonnes épaisseurs.
 */
export type PartShape = {
	/** Largeur / hauteur du bouton. */
	aspect: number;
	/** 1 px CSS et 1 u du kit, en unités locales de la pièce. */
	px: number;
	u: number;
	/** Taille de l'icône (u) ; arrondi des coins (u). */
	icon: number;
	radius: number;
	/** `button` : bouton incliné de la barre ; `row` : ligne d'une fenêtre (menu, réglages). */
	kind: 'button' | 'row';
	/** Libellé d'une ligne. */
	label?: string;
};

export const stateBar = $state({
	/** Forme de chaque pièce, par clé d'habillage (`menu`, `turbo`, `bet`…). */
	shapes: {} as Record<string, PartShape>,
	/** Icône dessinée à la place de celle de Stake, par clé (barre debout : Menu → engrenage). */
	icons: {} as Record<string, string>,
	/** Flèches du Spin : rotation (radians), échelle et lueur de l'appui. */
	spin: { angle: 0, scale: 1, glow: 0 },
});
