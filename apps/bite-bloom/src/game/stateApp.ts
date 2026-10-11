import { createApp } from 'pixi-svelte';

import assets, { voraxAssets } from './assets';

/**
 * Le personnage ne s'affiche que sur le layout `desktop`, qui exige un canevas
 * dont le petit côté dépasse 480 px (`createLayout` de Stake). Un écran dont le
 * petit côté est déjà sous ce seuil ne l'atteindra jamais, même tourné : ses
 * ~49 Mio d'images ne sont ni téléchargés ni décodés. Décision prise UNE fois,
 * sur l'écran physique (`screen`), qui ne change pas avec l'orientation.
 */
const canShowCharacter = () =>
	typeof window !== 'undefined' && Math.min(window.screen.width, window.screen.height) > 480;

export const { stateApp } = createApp({
	assets: canShowCharacter() ? { ...assets, ...voraxAssets } : assets,
});
