import type * as PIXI from 'pixi.js';
// Enregistre le `PrepareSystem` (`renderer.prepare`) : facultatif dans Pixi 8,
// absent sans cet import. Évalué avant la création du renderer (`Game.svelte`).
import 'pixi.js/prepare';

/**
 * ENVOI À LA CARTE GRAPHIQUE AVANT LA LECTURE — pour les séquences image par
 * image chargées à la demande (`multiplierAnimations.svelte.ts`).
 *
 * `PIXI.Assets` décode une planche, mais Pixi ne l'envoie à la carte graphique
 * qu'au premier rendu qui la dessine. Une séquence de plusieurs planches de
 * ~13 Mio s'envoyait donc page par page EN PLEINE ANIMATION : un gel de
 * plusieurs dizaines de millisecondes à chaque changement de planche, vu comme
 * une saccade (hit du Super Wild). On passe par le `PrepareSystem` de Pixi
 * (`renderer.prepare`), qui envoie les textures d'avance, quelques-unes par
 * image : la séquence n'est déclarée prête qu'une fois envoyée.
 *
 * Le renderer est fourni par `KeepTexturesResident` (seul composant qui le lit
 * déjà). Sans renderer — avant le montage du jeu, ou dans un test — rien n'est
 * envoyé d'avance et Pixi retombe sur l'envoi au premier rendu.
 */
let renderer: PIXI.Renderer | undefined;

export const bindGpuUpload = (value: PIXI.Renderer | undefined) => {
	renderer = value;
};

// `prepare` absent (renderer créé sans le système) : Pixi retombe sur l'envoi au premier rendu.
export const uploadToGpu = (sources: PIXI.TextureSource[]): Promise<void> =>
	renderer?.prepare ? renderer.prepare.upload(sources) : Promise.resolve();

/** Ce que la région d'un attachement Spine porte : une `SpineTexture` qui enveloppe une texture Pixi. */
type SpineRegion = { region?: { texture?: { texture?: PIXI.Texture } } };
type SpineSkins = { skins: { attachments: Record<string, unknown>[] }[] };

const isTexture = (value: unknown): value is PIXI.Texture =>
	typeof value === 'object' && value !== null && 'source' in value && 'frame' in value;

/**
 * Pages de texture de tout ce que le loader du SDK a chargé (`stateApp.loadedAssets`) :
 * `sprite` → une texture, `sprites` → une texture par image, `spriteSheet` → un
 * tableau, `spine` → les régions de ses attachements. Une page partagée par
 * plusieurs images n'est comptée qu'une fois.
 */
export const loadedTextureSources = (loadedAssets: Record<string, unknown> | undefined) => {
	const sources = new Set<PIXI.TextureSource>();
	for (const asset of Object.values(loadedAssets ?? {})) {
		if (isTexture(asset)) sources.add(asset.source);
		else if (Array.isArray(asset)) asset.filter(isTexture).forEach((texture) => sources.add(texture.source));
		else if (typeof asset === 'object' && asset !== null && 'skins' in asset) {
			for (const skin of (asset as SpineSkins).skins)
				for (const slot of skin.attachments)
					for (const attachment of Object.values(slot ?? {})) {
						const source = (attachment as SpineRegion).region?.texture?.texture?.source;
						if (source) sources.add(source);
					}
		}
	}
	return [...sources];
};
