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
 * `background` et `backgroundBonus` sont les décors opaques, en JPEG 1672×941.
 * Un seul décor par mode : le portrait reprend le même art en crop « cover »,
 * il n'existe pas de master debout. C'est ce qui a remplacé les quatre fonds
 * de l'ancienne DA et le fond Spine animé.
 *
 * `vorax` (le personnage) n'est PAS dans cette table : voir `voraxAssets`
 * plus bas, chargés seulement là où il peut s'afficher.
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
export default {
	/** Décor Base en couches — voir `BACKGROUND_MOTION`. Ciel et premier plan préchargés : l'écran de chargement s'affiche dessus. */
	worldSky: {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/world/sky.webp', import.meta.url).href,
		preload: true,
	},
	worldFront: {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/world/front.webp', import.meta.url).href,
		preload: true,
	},
	'cloud-top-right': {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/world/cloud-top-right.webp', import.meta.url).href,
		preload: true,
	},
	'cloud-top-center': {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/world/cloud-top-center.webp', import.meta.url).href,
		preload: true,
	},
	'cloud-top-center-small': {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/world/cloud-top-center-small.webp', import.meta.url).href,
		preload: true,
	},
	'cloud-mid-left': {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/world/cloud-mid-left.webp', import.meta.url).href,
		preload: true,
	},
	backgroundBonus: {
		type: 'sprite',
		src: new URL('../../assets/sprites/background/bonus-world.webp', import.meta.url).href,
	},
	symbols: {
		type: 'spine',
		src: {
			atlas: new URL('../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL('../../assets/spines/symbols/symbols.json', import.meta.url).href,
		},
	},
	/**
	 * Éléments d'habillage du pack, encodés en WebP q92 : 4,15 Mo de PNG livrés
	 * deviennent 1,04 Mo, sans perte visible sur des aplats dessinés.
	 *
	 * `cell` est la dalle de fond, `frame` le cadre organique autour du plateau,
	 * `cell-win-frame` le cadre de gain — un par case désignée, jamais un contour
	 * de cluster : le pack n'en dessine aucun.
	 */
	cell: {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/cell.webp', import.meta.url).href,
	},
	frame: {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/frame.webp', import.meta.url).href,
	},
	'cell-win-frame': {
		type: 'sprite',
		// Version au trait doublé, dérivée du cadre du pack — voir `WIN_FRAME`.
		src: new URL('../../assets/sprites/ui/cell-win-frame-thick.webp', import.meta.url).href,
	},
	/** Anneau vierge du multiplicateur de case — la valeur est du texte vivant. */
	'multiplier-ring': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/multiplier-ring.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	/** Liane du compteur de charge, dérivée de l'illustration `meter` — voir `CHARGE_METER`. */
	'charge-vine': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/charge-vine.webp', import.meta.url).href,
	},
	'bud-closed': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/bud-closed.webp', import.meta.url).href,
	},
	'bud-open': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/bud-open.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	buy: {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/buy.webp', import.meta.url).href,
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
	/** Bouton spin du pack, quatre états — habillage de l'UI Stake, voir `GameUiSkin`. */
	'spin-idle': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/spin-idle.webp', import.meta.url).href,
	},
	'spin-hover': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/spin-hover.webp', import.meta.url).href,
	},
	'spin-pressed': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/spin-pressed.webp', import.meta.url).href,
	},
	'spin-disabled': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/spin-disabled.webp', import.meta.url).href,
	},
	/** Fleur vierge dérivée de `spin-idle`, icône effacée : base des boutons sans art dédié (turbo, auto, ±…). Voir docs/ASSETS.md. */
	/**
	 * Interface du site (onglet « Interface ») : les trois pastilles du HUD,
	 * découpées dans le bandeau CREDIT / BET / WIN (mots peints, montants vivants),
	 * et le bouton Menu de la barre de commandes. Voir docs/ASSETS.md.
	 */
	'hud-rail': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/hud-rail.webp', import.meta.url).href,
	},
	'ui-button-blank': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/ui-button-blank.webp', import.meta.url).href,
	},
	/** Logo Bite Bloom — écran de chargement. */
	'logo': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/logo.webp', import.meta.url).href,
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
	 * SUPER WILD — le pack n'en livre pas. On utilise le « Guaranteed Wild » du
	 * site (catégorie « Bonus & plante ») : même Combius, cadre organique charnu
	 * et spores, au même cadrage que le Wild. À remplacer si un visuel dédié
	 * arrive.
	 */
	'super-wild': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/super-wild.webp', import.meta.url).href,
		/** Préchargé : présentation des bonus de l'écran de chargement. */
		preload: true,
	},
	/** Pétales et pollen des gros gains — textures de l'émetteur du SDK. */
	petals: {
		type: 'spriteSheet',
		src: new URL('../../assets/sprites/fx/petals.json', import.meta.url).href,
	},
	victoryFont: {
		type: 'font',
		src: new URL('../../assets/fonts/BiteBloomVictory.fnt', import.meta.url).href,
		preload: true,
	},
	'win-panel-blank': {
		type: 'sprite',
		src: new URL('../../assets/sprites/ui/win-panel-blank.webp', import.meta.url).href,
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
 * VORAX — le personnage, en idle IMAGE PAR IMAGE (pack « idle », repacké par
 * `tooling/assets/pack-frame-animation.py`, rogné à son enveloppe), version HD
 * 512 à 24 i/s. Quatre pages, ~49 Mio de textures décodées : le personnage n'apparaît que sur le layout `desktop`
 * (voir `MainCharacter`), un téléphone ne doit donc ni les télécharger ni les
 * décoder — `stateApp.ts` ne les ajoute qu'hors téléphone.
 *
 * Type Stake `sprites` : chaque image est exposée par son nom
 * (`vorax-<clip>-<NNN>`) dans `loadedAssets`.
 */
// URL littérales : Vite ne résout pas un `new URL` construit par gabarit.
export const voraxAssets = {
	'vorax-0': {
		type: 'sprites',
		src: new URL('../../assets/sprites/vorax/vorax-0.json', import.meta.url).href,
	},
	'vorax-1': {
		type: 'sprites',
		src: new URL('../../assets/sprites/vorax/vorax-1.json', import.meta.url).href,
	},
	'vorax-2': {
		type: 'sprites',
		src: new URL('../../assets/sprites/vorax/vorax-2.json', import.meta.url).href,
	},
	'vorax-3': {
		type: 'sprites',
		src: new URL('../../assets/sprites/vorax/vorax-3.json', import.meta.url).href,
	},
} as const;
