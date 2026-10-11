import type { Filter } from 'pixi.js';
import {
	AdjustmentFilter,
	AdvancedBloomFilter,
	GodrayFilter,
	KawaseBlurFilter,
} from 'pixi-filters';

/**
 * Presets de filtres GPU appliqués au décor EXISTANT — DÉVELOPPEMENT UNIQUEMENT.
 *
 * `pixi-filters` 6.1.0 est déjà une dépendance de `pixi-svelte` : rien de neuf
 * n'entre dans le lockfile, la version est celle que le SDK résout déjà. Le
 * paquet est simplement déclaré dans `apps/bite-bloom/package.json` pour être
 * résolvable depuis l'app, comme cela avait été fait pour `pixi.js`.
 *
 * ── POURQUOI DES PRESETS ET PAS DES RÉGLAGES LIBRES ─────────────────────────
 * La question posée est comparative : « le décor livré peut-il être relevé sans
 * nouvel asset ? ». On y répond en regardant les MÊMES pixels sous plusieurs
 * traitements, pas en tâtonnant curseur par curseur. Chaque preset est donc une
 * intention complète, et `off` est le témoin sans lequel rien n'est comparable.
 *
 * ── L'ORDRE DE LA PILE ──────────────────────────────────────────────────────
 * Les filtres s'appliquent dans l'ordre du tableau, chacun sur le résultat du
 * précédent. L'ordre retenu pour `full` suit celui d'un étalonnage vidéo :
 *   flou      — recule le décor AVANT toute mesure de luminosité
 *   étalonnage— fixe contraste et saturation, donc ce qui comptera comme « clair »
 *   bloom     — ne déborde que sur ce que l'étalonnage a laissé brillant
 *   godrays   — se pose en dernier, comme une lumière ajoutée à l'image finie
 * Inverser bloom et étalonnage donnerait un halo sur des pixels qui ne sont pas
 * ceux que l'œil perçoit comme lumineux.
 */
export type FxLayer = {
	filters: Filter[];
	/** Appelé à chaque image, en secondes depuis le montage. */
	animate?: (elapsedSeconds: number) => void;
};

export type FxPreset = {
	id: string;
	label: string;
	/** Ce que le preset cherche à démontrer, affiché à l'écran. */
	note: string;
	build: () => FxLayer;
};

/**
 * Recule le décor pour que la grille passe au premier plan.
 *
 * C'est le geste le plus banal du secteur et le plus rentable : un fond
 * légèrement flou, désaturé et assombri cesse de rivaliser avec les symboles.
 * Volontairement mesuré — au-delà, le travail du graphiste disparaît.
 */
const buildDepth = (): FxLayer => ({
	filters: [
		new KawaseBlurFilter({ strength: 3, quality: 3 }),
		new AdjustmentFilter({ saturation: 0.82, brightness: 0.88, contrast: 1.05 }),
	],
});

/**
 * Fait rayonner les parties déjà lumineuses du décor.
 *
 * `threshold` à 0.55 est le réglage clé : seuls les pixels au-dessus de ce
 * niveau débordent. Plus bas, toute l'image se voile ; plus haut, rien ne se
 * passe. C'est ce qui distingue un bloom d'un flou blanchâtre.
 */
const buildBloom = (): FxLayer => ({
	filters: [
		new AdvancedBloomFilter({
			threshold: 0.55,
			bloomScale: 1.2,
			brightness: 1,
			blur: 6,
			quality: 4,
		}),
	],
});

/**
 * Rais de lumière traversant la canopée.
 *
 * `parallel` à `true` donne des rayons parallèles, comme un soleil lointain ;
 * un point source donnerait un éventail, trop théâtral ici. Le `time` DOIT être
 * avancé à chaque image, sinon les rayons sont figés et se lisent comme une
 * texture posée sur l'image.
 */
const buildRays = (): FxLayer => {
	const godray = new GodrayFilter({
		angle: 25,
		gain: 0.4,
		lacunarity: 2.2,
		alpha: 0.5,
		parallel: true,
	});
	return {
		filters: [godray],
		animate: (elapsed) => {
			godray.time = elapsed;
		},
	};
};

/**
 * Étalonnage colorimétrique, sans flou ni halo.
 *
 * Le biais `red`/`blue` réchauffe très légèrement l'image vers la palette du
 * jeu. Les valeurs restent proches de 1 : un étalonnage qui se voit est un
 * étalonnage raté.
 */
const buildGrade = (): FxLayer => ({
	filters: [
		new AdjustmentFilter({
			gamma: 1.02,
			contrast: 1.15,
			saturation: 1.18,
			brightness: 1,
			red: 1.02,
			blue: 0.96,
		}),
	],
});

/** La pile complète, celle qu'on garderait en production. */
const buildFull = (): FxLayer => {
	const rays = buildRays();
	return {
		filters: [
			// Flou plus léger qu'en preset isolé : les trois autres étages ajoutent
			// déjà de la douceur, et les cumuler empâterait le décor.
			new KawaseBlurFilter({ strength: 2, quality: 3 }),
			new AdjustmentFilter({
				gamma: 1.02,
				contrast: 1.12,
				saturation: 1.05,
				brightness: 0.94,
				red: 1.02,
				blue: 0.96,
			}),
			// Seuil relevé après capture : à 0.58 la bouche de la plante, déjà la
			// zone la plus claire du décor, saturait en blanc et perdait son dessin.
			new AdvancedBloomFilter({
				threshold: 0.72,
				bloomScale: 0.85,
				brightness: 1,
				blur: 6,
				quality: 4,
			}),
			...rays.filters,
		],
		animate: rays.animate,
	};
};

export const FX_PRESETS: FxPreset[] = [
	{ id: 'off', label: 'Témoin', note: 'Decor livre, aucun filtre', build: () => ({ filters: [] }) },
	{ id: 'depth', label: 'Profondeur', note: 'Flou + desaturation : la grille passe devant', build: buildDepth },
	{ id: 'grade', label: 'Etalonnage', note: 'Contraste et saturation, sans flou', build: buildGrade },
	{ id: 'bloom', label: 'Bloom', note: 'Les zones lumineuses rayonnent', build: buildBloom },
	{ id: 'rays', label: 'Godrays', note: 'Rais de lumiere animes dans la canopee', build: buildRays },
	{ id: 'full', label: 'Pile complete', note: 'Profondeur + etalonnage + bloom + godrays', build: buildFull },
];

export const findFxPreset = (id: string | null): FxPreset =>
	FX_PRESETS.find((preset) => preset.id === id) ?? FX_PRESETS[FX_PRESETS.length - 1];
