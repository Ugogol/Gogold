import { gogoldUiAssets } from 'gogold-ui';
import type { Asset } from 'pixi-svelte';

import { SYMBOL_ART } from './constants';

/**
 * Symboles « Alchimie nocturne » et Wild / Scatter livrés : pour chacun, son
 * Spine (`idle` au repos, geste livré au gain), sa pose fixe (défilement) et
 * sa lueur de gain.
 * Produits par `scripts/prepare-symbols.py` depuis les livraisons archivées.
 *
 * Chemins construits par `runtimeUrl`, jamais en gabarit dans `new URL` : Vite
 * transforme un gabarit en import par motif, introuvable ici (`undefined`).
 * Par la fonction, l'URL est résolue à l'exécution, comme les chemins
 * littéraux ci-dessous que le build laisse tels quels.
 */
const runtimeUrl = (path: string) => new URL('../../assets/' + path, import.meta.url).href;

/**
 * Spine d'un panneau livré : `spines/<nom>/<nom>.{json,atlas}`, repère livré.
 * Chargé PENDANT l'écran de chargement (`preload: false`, barre de
 * progression) : les panneaux ne servent qu'une fois le jeu affiché.
 */
const panelSpine = (name: string) => ({
	type: 'spine' as const,
	src: {
		atlas: runtimeUrl(`spines/${name}/${name}.atlas`),
		skeleton: runtimeUrl(`spines/${name}/${name}.json`),
		scale: 1,
	},
	preload: false,
});

const symbolAssets = Object.fromEntries(
	Object.entries(SYMBOL_ART).flatMap(([symbol, art]): [string, Asset][] => {
		const name = symbol.toLowerCase();
		return [
			[
				art.spine,
				{
					type: 'spine',
					src: {
						atlas: runtimeUrl(`spines/symbols/${name}/${name}.atlas`),
						skeleton: runtimeUrl(`spines/symbols/${name}/${name}.json`),
						scale: 1,
					},
					preload: true,
				},
			],
			[
				art.still,
				{
					type: 'sprite',
					src: runtimeUrl(`sprites/symbols/${name}.webp`),
					preload: true,
				},
			],
			[
				art.glow,
				{
					type: 'sprite',
					src: runtimeUrl(`sprites/symbols/${name}-glow.webp`),
					preload: true,
				},
			],
		];
	}),
);

/**
 * Fumée de transition (`scripts/prepare-transition.py`), une planche par
 * orientation. HORS de la liste du SDK, qui chargerait les deux avant le jeu :
 * `BonusTransition` ne charge que celle de l'écran, une fois le jeu affiché.
 */
export const smokeSheets = {
	wide: runtimeUrl('sprites/transition/smokeWide.json'),
	tall: runtimeUrl('sprites/transition/smokeTall.json'),
};

/**
 * Assets du jeu, chargés par le SDK (`pixi-svelte`, `AssetsLoader`).
 *
 * Scène des pouvoirs (fond, yeux, follets — `src/game/scene/README.md`),
 * symboles et plateau livrés (`scripts/prepare-symbols.py`).
 *
 * Les deux squelettes de la scène partagent `scene.atlas` ; Pixi ne charge
 * l'atlas et ses pages qu'une fois : quatre `yeux-follets-0N.webp` et trois
 * `follets-vfx-<couleur>.webp` (charge, jet et impact des feux follets).
 * Origine des pages : `scene/README.md`. Le fond est une image CODÉE : le shader
 * de la scène la restitue en violet, vert, rouge ou bleu. Ne jamais la
 * recompresser ni lui appliquer de profil sRGB.
 */
export default {
	...gogoldUiAssets,
	// Logo de l'écran de chargement (`scripts/prepare-logo.py`), chargé avant lui.
	logo: {
		type: 'sprite',
		src: runtimeUrl('sprites/logo/logo.webp'),
		preload: true,
	},
	// Fond livré, étoiles retirées ; les étoiles vivent à part, animées
	// (`scripts/extract-stars.py`, `sceneAtmosphere.ts`).
	sceneBackdrop: {
		type: 'sprite',
		src: new URL('../../assets/sprites/scene/fond-ciel.webp', import.meta.url).href,
		preload: true,
	},
	sceneStarMask: {
		type: 'sprite',
		src: new URL('../../assets/sprites/scene/etoiles-masque.webp', import.meta.url).href,
		preload: true,
	},
	// Volutes blanches, teintées par la palette (`scripts/make-smoke.py`).
	sceneSmoke0: {
		type: 'sprite',
		src: new URL('../../assets/sprites/scene/fumee-0.webp', import.meta.url).href,
		preload: true,
	},
	sceneSmoke1: {
		type: 'sprite',
		src: new URL('../../assets/sprites/scene/fumee-1.webp', import.meta.url).href,
		preload: true,
	},
	sceneSmoke2: {
		type: 'sprite',
		src: new URL('../../assets/sprites/scene/fumee-2.webp', import.meta.url).href,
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
	...symbolAssets,
	// Effets de case (DA v2, `scripts/prepare-symbols.py`) : Scission, sceau et
	// chevrons de Contrechamp, badge du multiplicateur (`CellFx.svelte`).
	cellFx: {
		type: 'spine',
		src: {
			atlas: runtimeUrl('spines/cellFx/cellFx.atlas'),
			skeleton: runtimeUrl('spines/cellFx/cellFx.json'),
			scale: 1,
		},
		preload: true,
	},
	// Panneaux livrés (DA v2, `scripts/prepare-panels.py`), VIERGES : les
	// textes sont composés par le jeu sur leurs slots vides (`winFont`).
	winTiers: panelSpine('winTiers'), // gros gain BIG → MAX (`WinTierOverlay`)
	equationCartouche: panelSpine('equationCartouche'), // explication d'une voie (`WinEquation`)
	powerEmblem: panelSpine('powerEmblem'), // annonce d'un pouvoir (`PowerAnnounce`)
	bonusIntroPanel: panelSpine('bonusIntroPanel'), // intro du bonus (`BonusIntro`)
	bonusOutroPanel: panelSpine('bonusOutroPanel'), // fin du bonus (`BonusOutro`)
	tierBanner: panelSpine('tierBanner'), // montée de palier (`TierBanner`)
	modeBanner: panelSpine('modeBanner'), // plaque du haut du cadre : FACE-À-FACE, compteur des free spins
	// Polices bitmap livrées (DA v2, `scripts/prepare-fonts.py`), composées par
	// `BitmapText` (`GlyphText.svelte`). Les trois chaleurs du badge partagent
	// la page `badgeDigits.webp`, chargée une fois.
	winFont: { type: 'font', src: runtimeUrl('fonts/winFont.fnt'), preload: true },
	badgeDigitsEmber: { type: 'font', src: runtimeUrl('fonts/badgeDigitsEmber.fnt'), preload: true },
	badgeDigitsFlame: { type: 'font', src: runtimeUrl('fonts/badgeDigitsFlame.fnt'), preload: true },
	badgeDigitsIncandescent: { type: 'font', src: runtimeUrl('fonts/badgeDigitsIncandescent.fnt'), preload: true },
	// Cadre du plateau, animé (`idle`, 10 s), à l'échelle 1 : origine au centre
	// de la grille de 600 × 600 unités.
	boardFrame: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/board/plateau.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/board/plateau.json', import.meta.url).href,
			scale: 1,
		},
		preload: true,
	},
	// Banque audio (`game/sound.ts`, `audio-sprite.json`).
	sound: {
		type: 'audio',
		src: new URL('../../assets/audio/sounds.json', import.meta.url).href,
		preload: true,
	},
} as const;
