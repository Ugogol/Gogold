import { gogoldUiAssets } from 'gogold-ui';

/**
 * Assets du jeu, chargés par le SDK (`pixi-svelte`, `AssetsLoader`).
 *
 * SQUELETTE : seule la scène des pouvoirs est livrée (fond, yeux, follets —
 * `src/game/scene/README.md`). Les symboles sont dessinés en attendant la DA.
 *
 * Les deux squelettes partagent `scene.atlas` ; Pixi ne charge l'atlas et ses
 * quatre pages `yeux-follets-0N.webp` qu'une fois. Le fond est une image CODÉE : le shader
 * de la scène la restitue en violet, vert, rouge ou bleu. Ne jamais la
 * recompresser ni lui appliquer de profil sRGB.
 */
export default {
	...gogoldUiAssets,
	sceneBackdrop: {
		type: 'sprite',
		src: new URL('../../assets/sprites/scene/fond-matiere.webp', import.meta.url).href,
		preload: true,
	},
	sceneEyes: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/scene/scene.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/scene/yeux.json', import.meta.url).href,
			scale: 1,
		},
		preload: true,
	},
	sceneWisps: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/scene/scene.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/scene/follets.json', import.meta.url).href,
			scale: 1,
		},
		preload: true,
	},
} as const;
