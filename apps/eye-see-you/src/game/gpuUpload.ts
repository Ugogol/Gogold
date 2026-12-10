import * as PIXI from 'pixi.js';
// `renderer.prepare` est facultatif dans Pixi 8 : cet import l'enregistre. Il
// doit être évalué AVANT la création du renderer, donc depuis `Game.svelte`.
import 'pixi.js/prepare';

import assets from './assets';

/**
 * ENVOI À LA CARTE GRAPHIQUE AVANT LE PREMIER DESSIN — repris de BITE BLOOM
 * (`apps/bite-bloom/src/game/gpuUpload.ts`).
 *
 * `PIXI.Assets` décode une image, mais Pixi ne l'envoie à la carte graphique
 * qu'au premier rendu qui la dessine : la première célébration, la première
 * intro de bonus ou la première annonce d'un pouvoir payait l'envoi de ses
 * planches (plusieurs Mio chacune) en pleine animation.
 *
 * GOGOLD : UNE texture par image au lieu de quatre (défaut de Pixi). La scène
 * vit déjà sur l'écran de chargement ; une quarantaine de planches y passent en
 * moins d'une seconde, sans à-coup. Les polices bitmap s'ajoutent à la liste de
 * BITE BLOOM (elles ne sont pas dans `loadedAssets`).
 */
PIXI.PrepareBase.uploadsPerFrame = 1;

/** `prepare` absent (renderer créé sans le système) : Pixi retombe sur l'envoi au premier dessin. */
export const uploadToGpu = (renderer: PIXI.Renderer, sources: PIXI.TextureSource[]): Promise<void> =>
	renderer.prepare ? renderer.prepare.upload(sources) : Promise.resolve();

/** Ce que la région d'un attachement Spine porte : une `SpineTexture` qui enveloppe une texture Pixi. */
type SpineRegion = { region?: { texture?: { texture?: PIXI.Texture } } };
type SpineSkins = { skins: { attachments: Record<string, unknown>[] }[] };

const isTexture = (value: unknown): value is PIXI.Texture =>
	typeof value === 'object' && value !== null && 'source' in value && 'frame' in value;

/** Pages des polices bitmap : le SDK ne les range pas dans `loadedAssets`, Pixi les garde dans son cache. */
const fontSources = () =>
	Object.values(assets).flatMap((asset) => {
		if (asset.type !== 'font' || !PIXI.Cache.has(asset.src)) return [];
		const font = PIXI.Cache.get<PIXI.BitmapFont>(asset.src);
		return font.pages.map((page) => page.texture.source);
	});

/**
 * Pages de texture de tout ce que le loader du SDK a chargé
 * (`stateApp.loadedAssets`) : `sprite` → une texture, `spriteSheet` → un
 * tableau, `spine` → les régions de ses attachements ; plus les polices. Une
 * page partagée par plusieurs images n'est comptée qu'une fois.
 */
export const loadedTextureSources = (loadedAssets: Record<string, unknown> | undefined) => {
	const sources = new Set<PIXI.TextureSource>(fontSources());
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
