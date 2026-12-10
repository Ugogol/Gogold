import { placeBar, type LayoutKind } from './geometry';

type BandLayout = {
	layoutType: () => LayoutKind;
	mainLayoutStandard: () => { width: number; height: number; scale: number };
	canvasSizes: () => { width: number; height: number };
};

const place = (layout: BandLayout) => {
	const standard = layout.mainLayoutStandard();
	return placeBar({
		layout: layout.layoutType(),
		standard,
		scale: standard.scale,
		canvas: layout.canvasSizes(),
		// Le plus large des cas : la place réservée ne dépend pas de la juridiction.
		flags: { buy: true, auto: true, turbo: true },
	});
};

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
export const gogoldBarBand = (layout: BandLayout) => place(layout).band;

/**
 * Largeur que les deux groupes occupent de CHAQUE côté d'une petite scène
 * couchée (popout, téléphone couché), en unités de l'espace STANDARD : le plus
 * large des deux, pour un plateau centré. 0 quand la barre est en bas.
 */
export const gogoldSideBand = (layout: BandLayout) => {
	const bar = place(layout);
	if (bar.kind !== 'split') return 0;
	const standard = layout.mainLayoutStandard();
	const half = layout.canvasSizes().width / (2 * standard.scale);
	const center = standard.width / 2;
	return half - Math.min(center - (bar.win.x + bar.win.w), bar.spin.x - bar.spin.w / 2 - center);
};
