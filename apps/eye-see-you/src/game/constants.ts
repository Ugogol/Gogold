import type { RawSymbol, SymbolState } from './types';

/**
 * EYE SEE YOU — constantes du plateau (repris d'`apps/lines`, grille 5 × 5).
 */
export const SYMBOL_SIZE = 120;

/**
 * Symboles livrés (« Alchimie nocturne », Wild Médaillon, Scatter Grimoire) :
 * clé du Spine et de sa pose fixe dans `assets.ts`, geste livré (`hit`, joué au
 * gain), échelle et nom affiché. Chaque Spine est peint dans une case de 1024
 * unités qui correspond à une case du plateau (`SYMBOL_SIZE`). Au repos, tous
 * jouent `idle`, dérivé du geste par `scripts/prepare-symbols.py`. Le Grimoire
 * est livré FIXE (geste sans mouvement) : voulu par la DA.
 *
 * Les lows sont affichés nettement plus petits que les highs : la hiérarchie
 * des gains se lit d'un coup d'œil (`LOW_SYMBOL_SCALE`).
 */
export const LOW_SYMBOL_SCALE = 0.55;
const art = (symbol: string, hit: string, name: string, scale = 1) => ({
	spine: `symbolSpine${symbol}`,
	still: `symbolStill${symbol}`,
	glow: `symbolGlow${symbol}`,
	hit,
	scale,
	name,
});
export const SYMBOL_ART = {
	H1: art('H1', 'flamme_loop', 'Lantern'),
	H2: art('H2', 'souffle_du_chaudron', 'Cauldron'),
	H3: art('H3', 'esprit_sous_verre', 'Bell jar'),
	H4: art('H4', 'remous_alchimique', 'Potion'),
	L1: art('L1', 'champignon_loop', 'Mushroom', LOW_SYMBOL_SCALE),
	L2: art('L2', 'cire_loop', 'Wax', LOW_SYMBOL_SCALE),
	L3: art('L3', 'mortier_loop', 'Mortar', LOW_SYMBOL_SCALE),
	L4: art('L4', 'fiole_loop', 'Vial', LOW_SYMBOL_SCALE),
	W: art('W', 'loop', 'Wild'),
	// Scatter : au gain (déclenchement, crans de l'Ascension), le livre s'ouvre.
	S: art('S', 'trigger', 'Scatter'),
} as const;

/** Opacité du fond de grille du plateau (slot `grille`, livré opaque). */
export const BOARD_GRID_ALPHA = 0.84;

export const REEL_PADDING = 0.53;

/** Codes payants du document de conception, par famille. */
export const HIGH_SYMBOLS = ['H1', 'H2', 'H3', 'H4'];
export const LOW_SYMBOLS = ['L1', 'L2', 'L3', 'L4'];

// Plateau initial : 5 rouleaux de 5 cases, plus une case de défilement en haut
// et en bas (format du book, `include_padding`). Aucune voie n'y est complète.
const initialReel = (codes: string[]): RawSymbol[] => codes.map((name) => ({ name }) as RawSymbol);
export const INITIAL_BOARD: RawSymbol[][] = [
	initialReel(['L2', 'H1', 'L3', 'H4', 'L1', 'H2', 'L4']),
	initialReel(['H3', 'L4', 'H2', 'L1', 'H4', 'L3', 'H1']),
	initialReel(['L1', 'H4', 'L2', 'S', 'L3', 'H1', 'L2']),
	initialReel(['H2', 'L3', 'H3', 'L4', 'H1', 'L2', 'H3']),
	initialReel(['L4', 'H2', 'L1', 'H3', 'L2', 'H4', 'L1']),
];

export const BOARD_DIMENSIONS = { x: INITIAL_BOARD.length, y: INITIAL_BOARD[0].length - 2 };

export const BOARD_SIZES = {
	width: SYMBOL_SIZE * BOARD_DIMENSIONS.x,
	height: SYMBOL_SIZE * BOARD_DIMENSIONS.y,
};

/** Marge (unités de design) entre le plateau et les bords libres de l'écran. */
export const BOARD_MARGIN = 24;

export const INITIAL_SYMBOL_STATE: SymbolState = 'static';

const SPIN_OPTIONS_SHARED = {
	reelBounceBackSpeed: 0.15,
	reelSpinSpeedBeforeBounce: 4,
	reelPaddingMultiplierNormal: 1.2,
	reelPaddingMultiplierAnticipated: 10,
	reelSpinDelay: 145,
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	reelPreSpinSpeed: 2,
	reelSpinSpeed: 3,
	reelBounceSizeMulti: 0.3,
};

export const SPIN_OPTIONS_FAST = {
	...SPIN_OPTIONS_SHARED,
	reelPreSpinSpeed: 5,
	reelSpinSpeed: 5,
	reelBounceSizeMulti: 0.05,
};

/** Montée du geste de gain par-dessus le repos (ms) : pas de saut de pose. */
export const SYMBOL_HIT_FADE_MS = 120;

/**
 * Mise en avant d'un symbole gagnant : zoom (avec léger dépassement à
 * l'entrée), lueur de sa silhouette derrière lui (`<id>-glow.webp`, fusion
 * additive) et symboles NON gagnants assombris le temps des gains.
 */
export const SYMBOL_WIN_ZOOM = 1.22;
export const SYMBOL_WIN_ZOOM_MS = 320;
export const SYMBOL_WIN_GLOW_ALPHA = 0.9;
export const BOARD_WIN_DIM_ALPHA = 0.4;

/**
 * Pouvoirs sur une case (event `powers`) : Spine `cellFx` livré (DA v2), une
 * instance par skin active (`CellFx.svelte`), à l'échelle d'une case :
 *   Scission     `scission` : `cut` puis `idle`, couture menthe verticale,
 *                entre les deux copies du symbole (SPLIT_*) ;
 *   Contrechamp  `seal` (`land` puis `idle`) sur la case marquée en C5, et
 *                `chevron` (`lightOn` puis `idle`) sur les cases de la même
 *                ligne en C4 et C3 : le sens de lecture (DA v2 § 3.4).
 * Entrée et boucle de chaque skin : notice `cellFx` (`delivery-v2/05 - Gains,
 * pouvoirs et VFX/Cases - Multiplicateurs et pouvoirs/README.md`).
 */
/**
 * Case scindée : le symbole est dessiné DEUX fois (il compte double), côte à
 * côte et réduit ; les copies s'écartent pendant le `cut` (`Symbol.svelte`).
 */
export const SPLIT_SCALE = 0.62;
export const SPLIT_OFFSET = 0.24;
export const CELL_FX_CLIPS = {
	scission: { entry: 'cut', duration: 0.4, loop: 'idle' },
	seal: { entry: 'land', duration: 0.5, loop: 'idle' },
	chevron: { entry: 'lightOn', duration: 0.3, loop: 'idle' },
} as const;
/** Colonnes (index de rouleau) qui montrent le sens de lecture de Contrechamp. */
export const CONTRECHAMP_CHEVRON_REELS = [3, 2];

/**
 * Badge du multiplicateur d'un Wild de Braise (`cellFx`, skin
 * `multiplierBadge`), accroché à l'os `multiplierSlot` du Wild : `land` coupé
 * à 0,35 s (`entry.animationEnd`, notice), puis la boucle de sa chaleur.
 * Chiffres : police `badgeDigits` de la même chaleur, centrés dans la zone
 * utile (~282 × 90 unités du repère de 1024, notice) : canevas de 107 unités,
 * encre des chiffres ≈ 90.
 *
 * Chaleur : CHOIX DE PRÉSENTATION (aucun calcul de résultat), seuils de la
 * commande DA (×2–×5 ember, ×8–×15 flame, ×20–×50 incandescent) et de
 * `heatForMultiplier` de la livraison (`playCellFx.mjs`) : flame dès ×8,
 * incandescent dès ×20.
 */
export const BADGE_LAND_END = 0.35;
export const BADGE_HEAT_MIN = { Flame: 8, Incandescent: 20 } as const;
export type BadgeHeat = 'Ember' | 'Flame' | 'Incandescent';
export const badgeHeat = (multiplier: number): BadgeHeat =>
	multiplier >= BADGE_HEAT_MIN.Incandescent ? 'Incandescent' : multiplier >= BADGE_HEAT_MIN.Flame ? 'Flame' : 'Ember';
export const BADGE_DIGITS_SIZE = 107;
/**
 * Place du badge sur le médaillon (repère 1024) : livré à ~35 px sur une case de
 * 108, illisible au téléphone. Agrandi et descendu sous le mot WILD. `boneY` :
 * os `multiplierSlot` du Wild, pour le badge partagé d'un Wild scindé.
 */
export const BADGE_PLACE = { scale: 1.75, y: 74, boneY: 230 } as const;

/**
 * Wild Médaillon livré (DA v2) : durée de ses gestes (s, clips livrés), mix
 * depuis le milieu d'une boucle (notice : 0,06 s `revive`, 0,08 s `release` ;
 * `incrust` part de notre `idle` dérivé, même mix que `release`), boucle qui
 * suit, et instants (s) des événements livrés qui pilotent le badge.
 *   spawn    une Braise pose le Wild (impact `powers`) ; badge à `wildSeated` ;
 *   incrust  il s'incruste (event `incrust`, `new`) ; `idleIncrust` ensuite ;
 *   revive   une Braise le ravive (impact `revive`) ; compteur à `reviveBadge` ;
 *   release  il cède sa place (`released`, fin du bonus) ; badge masqué à
 *            `releaseBadge`, case vide à `releaseDone`.
 */
export const WILD_GESTURES = {
	spawn: { duration: 0.7, mix: 0, next: 'idle' },
	incrust: { duration: 0.8, mix: 0.08, next: 'idleIncrust' },
	revive: { duration: 0.9, mix: 0.06, next: 'idleIncrust' },
	release: { duration: 0.6, mix: 0.08, next: null },
} as const;
export const WILD_EVENT_TIME = { wildSeated: 0.7, reviveBadge: 0.31, releaseBadge: 0.28, releaseDone: 0.6 } as const;

/**
 * Case d'un Wild incrusté (`StickyMarks`) : griffes de laiton aux quatre coins,
 * couleurs du cadre livré, unités du plateau. Elles se ferment sur la durée du
 * geste `incrust`, décalées de `stagger` (part de cette durée).
 */
export const STICKY_MARK = {
	inset: 5,
	arm: 30,
	thickness: 8,
	tip: 3,
	travel: 16,
	stagger: 0.14,
	brass: 0xc8924a,
	light: 0xffe2a6,
	ink: 0x1a0f22,
} as const;

/**
 * Lumière du Grimoire (`trigger`, slot `triggerLight`, livrée blanche) : le jeu
 * ne règle que son RGB (notice). Teinte : `irisNotchOn` de la palette en cours
 * (`delivery-v2/01 - Scène et yeux/palette/eyeAndHaloTones.json`), la couleur
 * d'un cran allumé de l'œil — le Grimoire déclenche le bonus ou allume un cran.
 */
export const SCATTER_TRIGGER_LIGHT = {
	base: [1, 0.83, 0.5],
	bonus: [1, 0.87, 0.68],
	eclipse: [1, 0.73, 0.3],
} as const;

/**
 * Police de gain livrée (`winFont`, `scripts/prepare-fonts.py`) : taille du
 * CANEVAS du glyphe en unités du jeu (encre des chiffres ≈ 64 %).
 */
export const WIN_FONT = 'winFont';
export const WIN_AMOUNT_FONT_SIZE = 72;
/** Plaque du montant (`WinAmount`) : pleine, cerclée du laiton du cadre. */
export const WIN_AMOUNT_PLATE = {
	minHalfWidth: 130,
	margin: 34,
	halfHeight: 40,
	radius: 18,
	fill: 0x160c22,
	brass: 0xc8924a,
	light: 0xffe2a6,
} as const;

/**
 * Légendes du plateau (`Caption.svelte`) : Montserrat, enregistrée par le jeu
 * sous le nom `proxima-nova` (`fonts.ts`) avant l'écran de chargement — la même
 * que l'UI Stake, devises comprises. Crème cernée d'encre.
 */
export const CAPTION = { fontFamily: 'proxima-nova', color: 0xfff3dc, muted: 0xcfc3e0, ink: 0x12071c } as const;

/**
 * Rythme des pouvoirs côté plateau (ms) : annonce du pouvoir avant ses follets,
 * puis pause de lecture une fois toutes ses cases touchées, avant le pouvoir
 * suivant ou les gains. Le rythme des follets eux-mêmes est dans
 * `SceneDirector.svelte`.
 *
 * Rythme adaptatif : la PREMIÈRE annonce d'un pouvoir dans la session dure
 * POWER_ANNOUNCE_FIRST_MS, le temps de lire sa légende ; les suivantes,
 * POWER_ANNOUNCE_MS. En turbo Stake, annonce et pause sont divisées par
 * `stateBetDerived.timeScale()`.
 */
export const POWER_ANNOUNCE_FIRST_MS = 2000;
export const POWER_ANNOUNCE_MS = 1300;
/** Braise : la pause comprend la pose du Wild (`spawn`, 0,7 s) et de son badge. */
export const POWER_SETTLE_MS = { braise: 1600, scission: 900, contrechamp: 900 } as const;
/** Respiration entre l'arrêt des rouleaux et la première annonce de pouvoir. */
export const POWER_FIRST_PAUSE_MS = 350;
/** Après un bait joué jusqu'au bout : le temps que la lumière revienne. */
export const BAIT_AFTER_MS = 600;

/**
 * Couleur de chaque pouvoir, celle de ses follets dans la scène : annonce
 * (`PowerAnnounce`) et explication des voies qu'il a modifiées (`WinEquation`).
 */
export const POWER_COLOR = {
	braise: 0xff8a66,
	scission: 0x7ff2cf,
	contrechamp: 0xf2cd74,
} as const;

/**
 * Présentation des gains (`winInfo`, `setWin`, `wincap`) :
 *   WIN_GESTURE_MAX     au-delà, les cases gagnantes de moindre valeur n'ont
 *                       que zoom et lueur, sans geste Spine : 60 fps tenus ;
 *   WIN_SOBER_HOLD_MS   gain inférieur à la mise : liseré et montant posés,
 *                       le temps de les lire, sans aucune célébration ;
 *   WIN_QUIET_*         petit gain fêté (niveau SDK 3 au plus : 1 à 2 × la mise) :
 *                       lueur et zoom tenus, sans geste de 2,4 s ;
 *   WIN_AMOUNT_HOLD_MS  montant tenu une fois le compteur arrivé (STRONG : niveau 5) ;
 *   WIN_EXPLAIN_*       explication des voies modifiées par un pouvoir, une
 *                       par une, au plus trois ;
 *   WIN_TIER_*          calque des gros gains : niveau SDK à partir duquel il
 *                       s'affiche, tenue une fois le compteur arrivé, fondu.
 * Durées des compteurs : `presentDuration` de `winLevelMap.ts`.
 */
export const WIN_GESTURE_MAX = 10;
/** Reflet sur les symboles gagnants (`SheenFilter`) : à partir de ce niveau SDK, une passe. */
export const WIN_SHEEN = { minLevel: 4, delayMs: 320, ms: 620, strength: 0.42 } as const;
/** Onde d'impact d'un follet (`stateImpulse`) : unités du plateau, portée en cases. */
export const IMPACT_IMPULSE = { ms: 380, amplitude: 8, reach: 3 } as const;
/** Liseré d'un gain inférieur à la mise : neutre, hors des couleurs de fête. */
export const WIN_SOBER_COLOR = 0xcfc6b8;
export const WIN_SOBER_HOLD_MS = 900;
export const WIN_QUIET_MAX_LEVEL = 3;
export const WIN_QUIET_HOLD_MS = 1400;
export const WIN_AMOUNT_HOLD_MS = 400;
export const WIN_AMOUNT_HOLD_STRONG_MS = 700;
export const WIN_EXPLAIN_MAX = 3;
export const WIN_EXPLAIN_MS = 1600;
export const WIN_TIER_MIN_LEVEL = 6;
export const WIN_MAX_LEVEL = 10;
/** Seuil de chaque palier, en montant du book (mise = 100) : bornes des niveaux du SDK. */
export const WIN_TIER_FROM: Record<number, number> = { 6: 1500, 7: 3000, 8: 5000, 9: 10000 };
/**
 * Compteur du calque par niveau du book (ms) : la montée entière, paliers
 * compris. `WIN_TIER_LONG_*` : un EPIC de 1 000 × et plus prend son temps.
 * `WIN_TIER_REPEAT` : raccourci des calques suivants d'un même bonus.
 */
export const WIN_TIER_COUNT_MS: Record<number, number> = { 6: 4000, 7: 7000, 8: 10000, 9: 14000, 10: 9000 };
export const WIN_TIER_LONG_FROM = 100000;
export const WIN_TIER_LONG_MS = 18000;
export const WIN_TIER_REPEAT = 0.65;
/** Tenue une fois le compteur arrivé ; garde contre le tap qui la couperait sans le voir. */
export const WIN_TIER_HOLD_MS: Record<number, number> = { 6: 1200, 7: 1500, 8: 1800, 9: 2500, 10: 8000 };
export const WIN_TIER_GUARD_MS = 400;
export const WIN_TIER_GUARD_MAX_MS = 1000;
/** Lumière de la salle pendant le calque : décor et rouleaux reculent, les yeux restent pleins. */
export const WIN_TIER_LIGHT = { decor: 0.42, reels: 0.26, ms: 320 } as const;
/** MAX WIN : l'Éclipse se montre davantage derrière son panneau. */
export const WIN_MAX_LIGHT_DECOR = 0.7;
/** Secousse à l'ouverture d'un palier (px d'écran) : MEGA et plus. */
export const WIN_TIER_SHAKE: Record<number, number> = { 8: 4, 9: 5, 10: 6 };
/**
 * Effets d'encre derrière le panneau (`WinPlateFx`), unités du plateau : `reach`,
 * demi-largeur du panneau livré ; `rays`, rayon et opacité des rayons (MEGA et
 * plus), dans le décor, derrière les yeux (`SceneRays`).
 */
export const WIN_PLATE_FX: Record<number, { reach: number; rays?: { radius: number; alpha: number } }> = {
	6: { reach: 290 },
	7: { reach: 300 },
	8: { reach: 320, rays: { radius: 1000, alpha: 0.3 } },
	9: { reach: 310, rays: { radius: 1400, alpha: 0.38 } },
	10: { reach: 330, rays: { radius: 1700, alpha: 0.32 } },
};
/**
 * RITUEL DU MAX WIN (ms), avant son panneau : les yeux se ferment, le noir, puis
 * ils s'ouvrent dans l'Éclipse.
 */
export const MAX_WIN_RITUAL = { closeMs: 600, darkMs: 1000, openMs: 1300 } as const;
export const WIN_FADE_MS = 240;

/**
 * Panneau de gros gain livré (`winTiers`, repère 2400 × 1200 unités) : échelle
 * sur le plateau (600 unités) — BIG ≈ 630, MAX ≈ 710 unités de large. Boîtes
 * du titre et du montant : `winTiersLayout.json` livré (unités du panneau).
 * Hauteur d'encre de `winFont` : 62 % du canevas des glyphes (metrics.json :
 * capitales 93–411, chiffres 89–415 sur 512).
 */
export const WIN_TIER_PANEL = {
	scale: 0.4,
	title: { maxWidth: 740, maxHeight: 112, crowned: 0.86, crownedY: 8 },
	counter: { maxWidth: 1030, maxHeight: 150 },
	inkRatio: 0.62,
	/** Ligne sous le panneau MAX WIN (unités du plateau). */
	maxLineY: 178,
} as const;

/**
 * Cartouche de calcul livrée (`equationCartouche`, repère 1600 × 260) : 580
 * unités de large sur le plateau. Boîte de l'équation : layout livré ; le
 * pourquoi commence juste sous la cartouche (205 × 0,4 / 2 ≈ 41).
 */
export const WIN_EQUATION_PANEL = {
	scale: 0.4,
	equation: { maxWidth: 930, maxHeight: 92 },
	inkRatio: 0.62,
	reasonsY: 56,
	reasonsSize: 19,
	reasonsMaxWidth: 560,
	/** Bande sombre derrière la carte (unités du plateau, depuis le centre de la carte). */
	band: { top: -40, bottom: 74, feather: 30, steps: 10, alpha: 0.86, color: 0x0c0714 },
	/** Écart entre deux morceaux, losange compris (unités du panneau). */
	gap: 84,
	outSeconds: 0.2,
} as const;

/**
 * Compteur des free spins (`FreeSpinsCounter`), sur la plaque `modeBanner`
 * (`MODE_BANNER_PANEL`). À-coup du texte à chaque changement : échelle `pulse`
 * (`pulseStrong` pour « LAST SPIN » et les spins ajoutés) ramenée à 1 en
 * `pulseMs`. « +N FREE SPINS » reste `extraMs`.
 */
export const FREE_SPINS_COUNTER = {
	pulse: 1.12,
	pulseStrong: 1.25,
	pulseMs: 320,
	extraMs: 1600,
} as const;

/**
 * Intro du bonus livrée (`bonusIntroPanel`, grimoire, repère 2400 × 1600, livre
 * visible ~1440 unités) : ~650 unités du plateau. Boîtes de la notice
 * (`bonusIntroPanelLayout.json`), en unités du panneau : titre 556 × 101
 * (ramené à 420, entre les fermoirs du livre),
 * free spins 517 × 168, puits des pouvoirs 107, ligne de règle 510 × 72.
 * `rule` : trois lignes `winFont` (pouvoirs, règle d'incrustation), encre
 * `ink`, chacune ramenée à `maxWidth`, centrées sous le slot (vers le bas de la
 * page) et dans la partie sombre de la page (la tranche crème est à ±255).
 * `emblemScale` : emblème livré (repère 1254) dans un puits, relatif au panneau.
 */
export const BONUS_INTRO_PANEL = {
	scale: 0.45,
	title: { maxWidth: 420, maxHeight: 101 },
	freeSpins: { maxWidth: 517, count: 92, label: 44, gap: 14 },
	rule: { maxWidth: 440, ink: 24, lineHeight: 50, y: 8 },
	emblemScale: 0.095,
	inkRatio: 0.62,
} as const;

/**
 * Bannière de montée de palier livrée (`tierBanner`, repère 2000 × 500) :
 * ~560 unités du plateau. Titre (`tierTitle`, 445 × 70 unités du panneau)
 * réservé à la fin de `tierUp` (notice : opacité 0 à 0,95 s puis 1 à 1,3 s).
 * Sous la bannière : free spins gagnés et lignes des pouvoirs, en `winFont`.
 */
export const TIER_BANNER_PANEL = {
	scale: 0.42,
	title: { maxWidth: 400, maxHeight: 70, from: 0.95, to: 1.3 },
	inkRatio: 0.62,
	spinsY: 112,
	spinsSize: 42,
	lineY: 168,
	lineSize: 23,
	lineGap: 38,
	veil: 0.76,
	holdMs: 1800,
	fadeMs: 220,
} as const;

/**
 * Fin du bonus livrée (`bonusOutroPanel`, repère 2400 × 1600, registre visible
 * ~1490 unités) : ~640 unités du plateau. Skins `triumph` et `sober` (sobre :
 * ni lumière de fête, ni mouvement en `idle`). Boîtes de la notice : titre
 * 860 × 90, total 880 × 154 unités du panneau.
 */
export const BONUS_OUTRO_PANEL = {
	scale: 0.43,
	title: { maxWidth: 860, maxHeight: 90 },
	total: { maxWidth: 880, maxHeight: 154 },
	inkRatio: 0.62,
	detailY: 168,
	footerY: 206,
} as const;

/**
 * Bandeau FACE-À-FACE livré (`modeBanner`, repère 2000 × 220) : ~520 × 57
 * unités du plateau, à cheval sur le haut du cadre (qui déborde de 24 unités
 * au-dessus de la grille). Titre : `modeTitle`, 650 × 79 unités du panneau.
 */
export const MODE_BANNER_PANEL = {
	scale: 0.26,
	y: -14,
	title: { maxWidth: 650, maxHeight: 79 },
	inkRatio: 0.62,
} as const;

/**
 * Annonce d'un pouvoir : emblème livré (`powerEmblem`, repère 1254 unités,
 * médaillon ~980) à ~175 unités, au-dessus du nom (`winFont`) et de la légende.
 */
export const POWER_ANNOUNCE_PANEL = {
	emblemScale: 0.18,
	emblemY: -62,
	titleY: 70,
	titleSize: 96,
	titleMaxWidth: 520,
	lineY: 66,
	lineSize: 26,
	veil: 0.72,
	outSeconds: 0.25,
} as const;

/**
 * Bonus et progression (free spins). Même
 * structure que les pouvoirs : annoncer, montrer la montée, résoudre une étape
 * à la fois, laisser lire.
 *   (incrustation : gestes du Wild livré, `WILD_GESTURES`) ;
 *   EYE_NOTCH_MS          allumage d'un cran de l'œil, comme celui d'un follet ;
 *   BONUS_INTRO_AUTO*_MS  l'intro démarre seule après ce délai (au tap avant) ;
 *                         temps de lecture : le turbo ne l'écourte pas ;
 *   BONUS_OUTRO_*         compteur du gain du bonus, tenue une fois arrivé ;
 *                         variante sobre : montant posé, tenue de lecture.
 */
export const EYE_NOTCH_MS = 700;
export const BONUS_INTRO_AUTO_MS = 5000;
/** En autoplay : assez pour lire le palier et les free spins, sans tap. */
export const BONUS_INTRO_AUTOPLAY_MS = 1800;
/** Compteur de l'outro, par niveau SDK du gain du bonus (`freeSpinEnd.winLevel`). */
export const BONUS_OUTRO_COUNT_MS: Record<number, number> = { 6: 3500, 7: 4500, 8: 5500, 9: 7000, 10: 8000 };
export const BONUS_OUTRO_COUNT_MIN_MS = 2500;
export const BONUS_OUTRO_HOLD_MS = 2000;
export const BONUS_OUTRO_SOBER_HOLD_MS = 1600;

/** Compteur du plateau plus court : pas de tic (il ne s'entendrait qu'à peine). */
export const ROLLUP_TICK_MIN_MS = 900;

/**
 * MIXAGE — facteur appliqué à la MUSIQUE selon ce qui se joue devant
 * (`soundMix`, appliqué par `Sound.svelte`). Convention Gogold réglée à
 * l'oreille, pas une exigence Stake. `1` = le niveau de la banque, intact.
 *
 *   play   jeu normal
 *   bait   anticipation : la musique recule loin, la tension passe devant
 *   win    calque de gros gain : la musique recule (−6 dB environ)
 *
 * Durées jamais nulles : Howler divise par la durée d'un fondu (`NaN`).
 */
export const AUDIO_MIX = {
	levels: { play: 1, bait: 0.22, win: 0.5 },
	fadeDuration: 320,
	/** Remontée plus lente que la descente : la musique ne surgit pas. */
	riseDuration: 1100,
	/** Changement de musique : l'ancienne s'efface, puis la nouvelle monte. */
	musicOutMs: 700,
	musicInMs: 1800,
	snapDuration: 30,
} as const;

export type AudioMixLevel = keyof typeof AUDIO_MIX.levels;
