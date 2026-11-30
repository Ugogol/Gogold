/**
 * Assets runtime de BITE BLOOM — direction artistique « Bite Bloom ».
 *
 * Chemins et types suivent le pattern des sample games Stake
 * (`type` ∈ spine | sprite | sprites | spriteSheet | font | audio, cf.
 * `packages/pixi-svelte/src/lib/types.ts`).
 *
 * ── CE QUI VIENT DU PACK BITE BLOOM ─────────────────────────────────────────
 * `symbols` est l'atlas des 17 symboles, tous normalisés sur un canvas de 384
 * px, sans trim ni rotation. Ses frames portent les identifiants visuels du
 * pack — `diamond`, `pod`, `wild`… — SANS extension de fichier. La table qui
 * les relie aux symboles du math est `SYMBOL_ASSET_MAP` dans constants.ts ; le
 * math n'en consomme que 10, les autres restent en réserve.
 *
 * `worldDay` et `worldNight` sont les décors animés (Spine, corbeau et ver
 * compris), 1672 × 941 dans leur repère. Un seul décor par mode : le portrait reprend le même art en crop
 * « cover », il n'existe pas de master debout.
 *
 * `vorax` (le personnage) : voir `voraxAssets` plus bas.
 *
 * Le pack livre aussi un conteneur de présentation Pixi (`integration/pixi-scene.js`)
 * qui n'est VOLONTAIREMENT PAS repris : il rejouerait les résultats en parallèle
 * de la chaîne Stake `book → bookEvent → handler → composant`. Le pack le
 * présente lui-même comme une route alternative au SDK, à ne pas cumuler.
 *
 * Rappel : `adapter-static` copie `static/` en bloc sans élaguer ce qu'`assets.ts`
 * ne déclare pas. Un fichier posé là mais non déclaré partirait dans le build
 * sans jamais être chargé.
 *
 * Le son vient du pack audio v1, chargé en sprite — voir `sound.ts`.
 */
/**
 * PRÉCHARGEMENT — sémantique du SDK (`AssetsLoader` de pixi-svelte) : les
 * entrées `preload: true` sont chargées AVANT l'écran de chargement, les autres
 * pendant, et ce sont elles qui font avancer sa barre. On ne précharge donc que
 * ce que l'écran affiche — décor, logo, rail, police — plus la banque son, que
 * `EnableSound` lit dès son montage. Tout précharger, comme avant, laissait la
 * barre sans rien à suivre.
 */
import { gogoldUiAssets } from 'gogold-ui';

export default {
	/**
	 * DÉCORS ANIMÉS JOUR / NUIT — une scène Spine chacun (`spines/world`) : la
	 * peinture, le nuage, les feuilles et le corbeau dans un seul rig (le ver
	 * est retiré, voir `drop_worm` dans `rig/world.py`).
	 * Deux animations jouées ensemble, une piste chacune (`WORLD_TRACKS`,
	 * constants.ts) : `sky` (le nuage, 36 s) et `life` (12 s). Jour = jeu de base,
	 * nuit = Bonus ; la nuit a ses étoiles et son pollen, donc son propre
	 * squelette. Textures agrandies ×1,5 (Real-ESRGAN), voir `docs/ASSETS.md`.
	 * Le jour est préchargé : l'écran de chargement s'affiche dessus.
	 */
	worldDay: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/world/world-day.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/world/world-day.json', import.meta.url).href,
		},
		preload: true,
	},
	worldNight: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/world/world-night.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/world/world-night.json', import.meta.url).href,
		},
	},
	/**
	 * HIT DU WILD — séquence image par image livrée (`Bite_Bloom_Wild_Symbol_Hit`),
	 * jouée au gain du Wild ordinaire. Type Stake `sprites` : chaque image est
	 * exposée par son nom (`wildhit-hit-NNN`). Voir `WILD_HIT`.
	 */
	'wildhit-0': {
		type: 'sprites',
		src: new URL('../../assets/sprites/wild-hit/wildhit-0.json', import.meta.url).href,
	},
	'wildhit-1': {
		type: 'sprites',
		src: new URL('../../assets/sprites/wild-hit/wildhit-1.json', import.meta.url).href,
	},
	'wildhit-2': {
		type: 'sprites',
		src: new URL('../../assets/sprites/wild-hit/wildhit-2.json', import.meta.url).href,
	},
	/** Rideau de feuillage de l'entrée en Bonus — `BonusTransition`. */
	bonusTransition: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/transition/transition-bloom.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/transition/transition-bloom.json', import.meta.url).href,
		},
	},
	symbols: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/symbols/symbols.json', import.meta.url).href,
		},
	},
	/**
	 * SYMBOLES PREMIUM — un squelette Spine par symbole (pack « premium »), avec
	 * son `hit` dessiné et `idle` / `land` / `clear` ajoutés par
	 * `tooling/assets/premium-spine.py`. Voir `PREMIUM_SPINES`.
	 */
	/** Super Wild animé (idle, land, hit, clear) — `PREMIUM_SPINES.SW`. */
	'super-wild-spine': {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/super-wild/super-wild.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/super-wild/super-wild.json', import.meta.url).href,
		},
	},
	'premium-pod': {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/premium/pod/premium-pod.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/premium/pod/premium-pod.json', import.meta.url).href,
		},
	},
	'premium-orchid': {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/premium/orchid/premium-orchid.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/premium/orchid/premium-orchid.json', import.meta.url).href,
		},
	},
	'premium-bloom': {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/premium/bloom/premium-bloom.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/premium/bloom/premium-bloom.json', import.meta.url).href,
		},
	},
	'premium-beetle': {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/premium/beetle/premium-beetle.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/premium/beetle/premium-beetle.json', import.meta.url).href,
		},
	},
	/**
	 * Éléments d'habillage du pack, encodés en WebP q92 : 4,15 Mo de PNG livrés
	 * deviennent 1,04 Mo, sans perte visible sur des aplats dessinés.
	 *
	 * `multiplier-cells` porte les dalles (neutre et à cartouche) et tous les
	 * calques des multiplicateurs, `frame` le cadre organique autour du plateau,
	 * `cell-win-frame` le cadre de gain — un par case désignée, jamais un contour
	 * de cluster : le pack n'en dessine aucun.
	 */
	/**
	 * CASES ET MULTIPLICATEURS v8 — poses fixes (2048 × 1030, 0,3 Mo) : case
	 * classique et pierres colorées ×2 → ×4096 (`mcell-back-<v>`), rebords et
	 * chiffres (`mcell-front-<v>`), masque et lumière de la vague. Générée par
	 * `rig/multiplier_cells.py`, voir `MultiplierCell`. Les montées animées sont
	 * chargées à la demande (`multiplierAnimations.svelte.ts`), pas ici.
	 */
	'multiplier-cells': {
		type: 'sprites',
		src: new URL('../../assets/sprites/multiplier-cells/multiplier-cells.json', import.meta.url).href,
	},
	/**
	 * CADRE du plateau, fixe : lianes et plantes carnivores dans les coins. C'est
	 * la page du Spine livré (un seul maillage sur toute la toile, agrandie
	 * ×1,5) : sans son animation, l'image seule suffit. Voir `BoardFrame`.
	 */
	boardFrame: {
		type: 'sprite',
		src: new URL('../../assets/sprites/board/board-frame.webp', import.meta.url).href,
	},
	/** Lumières du cadre bioluminescent — `BoardLights` (`rig/board_bioluminescent.py`). */
	boardRim: {
		type: 'sprite',
		src: new URL('../../assets/sprites/board/board-rim.webp', import.meta.url).href,
	},
	boardHalo: {
		type: 'sprite',
		src: new URL('../../assets/sprites/board/board-halo.webp', import.meta.url).href,
	},
	boardLamps: {
		type: 'sprites',
		src: new URL('../../assets/sprites/board/board-lamps.json', import.meta.url).href,
	},
	'cell-win-frame': {
		type: 'sprite',
		// Version au trait doublé, dérivée du cadre du pack — voir `WIN_FRAME`.
		src: new URL('../../assets/sprites/ui/cell-win-frame-thick.webp', import.meta.url).href,
	},
	/** Anneau vierge du multiplicateur de case — la valeur est du texte vivant. */
	/** Case ×256 du pack des multiplicateurs (rose) — carte MULTIPLIERS de l'écran de chargement. */
	'multiplier-cell-card': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/multiplier-cell-x256.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	/** Liane du compteur de charge, dérivée de l'illustration `meter` — voir `CHARGE_METER`. */
	'charge-vine': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/charge-vine.webp', import.meta.url).href,
	},
	/**
	 * FLEUR DU COMPTEUR DE CHARGE — rig « Floraison v5 » traduit en Spine par
	 * `rig/charge_flower.py` : `closed`, `open` (2,4 s), `open_idle`, `close`.
	 * Remplace le fondu `bud-closed` → `bud-open` de `ChargeMeter`. Page de
	 * 587 × 1104 (2,5 Mio décodés). `bud-closed.webp` reste pour les règles (HTML).
	 */
	chargeFlower: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/charge-flower/charge-flower.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/charge-flower/charge-flower.json', import.meta.url).href,
		},
	},
	'bud-open': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/bud-open.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	/**
	 * Police BITMAP de victoire — 226 glyphes peints (crème/corail/bordeaux,
	 * ombre comprise) dans la texture elle-même.
	 *
	 * ⚠️ Les textes qui l'utilisent DOIVENT avoir `fill: 0xffffff`. Pixi teinte
	 * le glyphe par la couleur du style, et son noir par défaut éteindrait la
	 * texture peinte. C'est la seule contrainte du pack à son sujet.
	 *
	 * Le `.fnt` est au format BMFont XML et référence sa page lui-même ; elle a
	 * été réencodée en WebP, et le descripteur mis à jour en conséquence.
	 */
	/** Barre de contrôle GoGold (Spin, BUY, libellés) — textures du package `gogold-ui`. */
	...gogoldUiAssets,
	/**
	 * Logo Bite Bloom ANIMÉ (`spines/logo`, `bloom`, 16 s) : pétales et feuilles
	 * qui oscillent, reflet sur les lettres. Écran de chargement et colonne de
	 * gauche. Préchargé : l'écran de chargement l'affiche.
	 */
	'logo': {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/logo/logo.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/logo/logo.json', import.meta.url).href,
		},
		preload: true,
	},
	/** Rail de chargement à quatre bourgeons ; la progression est un masque vivant. */
	'loading': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/loading.webp', import.meta.url).href,
		preload: true,
	},
	/** Cadres de l'écran de chargement : présentation du jeu, et « PRESS TO PLAY ». */
	'loading-card': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/loading-card.webp', import.meta.url).href,
		preload: true,
	},
	'loading-prompt': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/loading-prompt.webp', import.meta.url).href,
		preload: true,
	},
	/** Illustrations des pouvoirs de Combius — annonce des features. */
	'rage-start': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/rage-start.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	'snake-start': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/snake-start.webp', import.meta.url).href,
	},
	'split-start': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/split-start.webp', import.meta.url).href,
	},
	/** Panneau vierge du pack pour les annonces de Bonus et de pouvoirs. */
	'bonus-panel-blank': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/bonus-panel-blank.webp', import.meta.url).href,
	},
	/**
	 * SUPER WILD — pose fixe du Spine livré (`rig/super_wild.py`), canevas 384 :
	 * vol (`WildFlight`), règles, chargement, menu d'achat. Sur la grille, le
	 * symbole est le Spine `super-wild-spine`.
	 */
	'super-wild': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/super-wild.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	/** Pétales et pollen (vectoriels) : panneaux de gain, bandeau, effacement des symboles. */
	petals: {
		type: 'spriteSheet',
		src: new URL('../../assets/sprites/fx/petals.json', import.meta.url).href,
	},
	victoryFont: {
		type: 'font',
		src: new URL('../../assets/fonts/BiteBloomVictory.fnt', import.meta.url).href,
		preload: true,
	},
	/**
	 * CÉLÉBRATION DES GROS GAINS — calques peints du pack « Floraison des
	 * gains » (`rig/win_celebrations.py`) : couronne, floraison arrière, ailes et
	 * les cinq titres (pas de fond sombre ovale sous le montant). Voir `WinPanel` et `winCelebration.ts`.
	 */
	'win-core': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/core.webp', import.meta.url).href,
	},
	'win-bloom': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/bloom.webp', import.meta.url).href,
	},
	'win-wings': {
		type: 'sprites',
		src: new URL('../../assets/sprites/win-celebrations/wings.json', import.meta.url).href,
	},
	'win-title-big': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/title-big.webp', import.meta.url).href,
	},
	'win-title-super': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/title-super.webp', import.meta.url).href,
	},
	'win-title-mega': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/title-mega.webp', import.meta.url).href,
	},
	'win-title-epic': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/title-epic.webp', import.meta.url).href,
	},
	'win-title-max': {
		type: 'sprite',
		src: new URL('../../assets/sprites/win-celebrations/title-max.webp', import.meta.url).href,
	},
	/**
	 * Banque audio complète, en SPRITE : 129 cues dans un seul fichier, décliné
	 * en OGG (préféré) et MP3 (secours), les deux sources étant déclarées dans le
	 * JSON. Le pack livre aussi les cues séparés — ne jamais charger les deux
	 * routes, ce serait la banque en double.
	 */
	sound: {
		type: 'audio',
		src: new URL('../../assets/audio/sounds.json', import.meta.url).href,
		preload: true,
	},
} as const;

/**
 * VORAX — le personnage, en SPINE (`spines/vorax`) : un squelette, une page
 * 2048 (~16 Mio décodés au lieu des ~49 de l'ancien idle image par image).
 * Deux animations livrées (`idle_curieux`, `video_rebuild`) réunies dans un même
 * squelette, plus une respiration `breathe`, par
 * `tooling/assets/merge-spine-packs.py` (voir `docs/ASSETS.md`).
 */
export const voraxAssets = {
	vorax: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/vorax/vorax.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/vorax/vorax.json', import.meta.url).href,
		},
	},
} as const;
