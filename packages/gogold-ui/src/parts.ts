import { KIT, type BarPlacement, type Box } from './geometry';
import type { PartShape } from './stateBar.svelte';
import { THEME } from './theme';

/** Tailles des boutons de Stake (`UI_BASE_SIZE`, 1,3 × pour le son et les infos). */
export const STAKE_SIZE = 150;
export const STAKE_SIZE_LARGE = 195;

/** Conteneur d'un bouton de Stake posé sur `box` : sa hauteur devient celle du kit. */
export const placeAt = (box: Box, base = STAKE_SIZE) => ({ x: box.x, y: box.y, scale: box.h / base });

const shapeOf = (place: BarPlacement, box: Box, base: number, icon: number, radius: number): PartShape => {
	const scale = box.h / base;
	return { kind: 'button', aspect: box.w / box.h, px: place.px / scale, u: place.u / scale, icon, radius };
};

/** Formes des boutons de la barre, par clé d'habillage — lues par `GoGoldUiSkin`. */
export const barShapes = (place: BarPlacement, spinIcon: number = KIT.spin.icon) => {
	const shapes: Record<string, PartShape> = {};
	const set = (keys: string[], box: Box | null, base: number, icon: number, radius: number = THEME.radius) => {
		if (box) for (const key of keys) shapes[key] = shapeOf(place, box, base, icon, radius);
	};
	set(['menu', 'menuExit'], place.menu, STAKE_SIZE, KIT.button.icon);
	set(['soundOn', 'soundOff'], place.sound, STAKE_SIZE_LARGE, KIT.button.icon);
	set(['autoSpin'], place.auto, STAKE_SIZE, KIT.button.icon);
	set(['turbo'], place.turbo, STAKE_SIZE, 2.4);
	set(['increase'], place.plus, STAKE_SIZE, KIT.step.icon);
	set(['decrease'], place.minus, STAKE_SIZE, KIT.step.icon);
	set(['bet'], place.spin, STAKE_SIZE, spinIcon, KIT.spin.radius);
	set(['buyBonus'], place.buy, STAKE_SIZE, KIT.buy.label);
	return shapes;
};
