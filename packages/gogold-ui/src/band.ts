import { placeBar, type LayoutKind } from './geometry';

/**
 * Hauteur que la barre GoGold occupe au bas de l'écran, en unités de l'espace
 * STANDARD de Stake. Un jeu s'en sert pour garder son plateau au-dessus de la
 * barre :
 *
 *     gogoldBarBand(stateLayoutDerived) * standard.scale / main.scale
 *
 * donne la même hauteur dans l'espace de design du jeu. Téléphone couché : 0,
 * la barre longe les bords de part et d'autre du plateau.
 */
export const gogoldBarBand = (layout: {
	layoutType: () => LayoutKind;
	mainLayoutStandard: () => { width: number; height: number; scale: number };
	canvasSizes: () => { width: number; height: number };
}) => {
	const standard = layout.mainLayoutStandard();
	return placeBar({
		layout: layout.layoutType(),
		standard,
		scale: standard.scale,
		canvas: layout.canvasSizes(),
		// Le plus large des cas : la place réservée ne dépend pas de la juridiction.
		flags: { buy: true, auto: true, turbo: true },
	}).band;
};
