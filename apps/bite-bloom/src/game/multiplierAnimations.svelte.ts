import * as PIXI from 'pixi.js';

import { MULTIPLIER_CELL } from './constants';
import { uploadToGpu } from './gpuUpload';

/**
 * MONTÉES DES MULTIPLICATEURS v8 — animations image par image de l'artiste,
 * chargées À LA DEMANDE.
 *
 * Écart volontaire au chargement d'assets du jeu (`assets.ts`, tout chargé au
 * démarrage) : les douze montées pèsent ~10 Mo décodés chacune, ~125 Mo en
 * tout — trop pour un téléphone, et la plupart des parties n'en voient que
 * trois ou quatre. Le pack demande lui-même un chargement à la demande. On
 * passe par `PIXI.Assets`, le chargeur qu'utilise déjà `pixi-svelte` : pas de
 * second système, seulement un cache borné (`MULTIPLIER_CELL.animCache`, les
 * plus anciennes libérées si aucune case ne les joue).
 *
 * Une montée pas encore prête n'attend rien : la case joue la transition
 * dessinée (vague + fondu, `MultiplierCell`) et la montée sera prête la fois
 * suivante. Purement visuel — aucune valeur n'en dépend.
 */

/** Écrites en toutes lettres, comme dans `assets.ts` : Vite les résout au build. */
const URLS: Record<string, string> = {
	upgrade_neutral_to_x0002: new URL('../../assets/sprites/multiplier-anim/upgrade_neutral_to_x0002.json', import.meta.url).href,
	upgrade_x0002_to_x0004: new URL('../../assets/sprites/multiplier-anim/upgrade_x0002_to_x0004.json', import.meta.url).href,
	upgrade_x0004_to_x0008: new URL('../../assets/sprites/multiplier-anim/upgrade_x0004_to_x0008.json', import.meta.url).href,
	upgrade_x0008_to_x0016: new URL('../../assets/sprites/multiplier-anim/upgrade_x0008_to_x0016.json', import.meta.url).href,
	upgrade_x0016_to_x0032: new URL('../../assets/sprites/multiplier-anim/upgrade_x0016_to_x0032.json', import.meta.url).href,
	upgrade_x0032_to_x0064: new URL('../../assets/sprites/multiplier-anim/upgrade_x0032_to_x0064.json', import.meta.url).href,
	upgrade_x0064_to_x0128: new URL('../../assets/sprites/multiplier-anim/upgrade_x0064_to_x0128.json', import.meta.url).href,
	upgrade_x0128_to_x0256: new URL('../../assets/sprites/multiplier-anim/upgrade_x0128_to_x0256.json', import.meta.url).href,
	upgrade_x0256_to_x0512: new URL('../../assets/sprites/multiplier-anim/upgrade_x0256_to_x0512.json', import.meta.url).href,
	upgrade_x0512_to_x1024: new URL('../../assets/sprites/multiplier-anim/upgrade_x0512_to_x1024.json', import.meta.url).href,
	upgrade_x1024_to_x2048: new URL('../../assets/sprites/multiplier-anim/upgrade_x1024_to_x2048.json', import.meta.url).href,
	upgrade_x2048_to_x4096: new URL('../../assets/sprites/multiplier-anim/upgrade_x2048_to_x4096.json', import.meta.url).href,
};
const url = (id: string) => URLS[id];

/** Les douze montées livrées, neutre → ×2 … ×2048 → ×4096. */
const UPGRADES = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
const pad = (value: number) => String(value).padStart(4, '0');

/** Identifiant de la montée `from` → `to` du pack, ou `null` (saut de plusieurs paliers, retour). */
export const upgradeId = (from: number, to: number) => {
	if (to !== from * 2 || !UPGRADES.includes(from)) return null;
	return `upgrade_${from === 1 ? 'neutral' : `x${pad(from)}`}_to_x${pad(to)}`;
};

export type UpgradeFrames = { back: PIXI.Texture[]; front: PIXI.Texture[] };

let ready = $state.raw<Record<string, UpgradeFrames>>({});
const loading = new Set<string>();
/** Ordre d'usage, du plus ancien au plus récent. */
let order: string[] = [];
const playing = new Map<string, number>();

const touch = (id: string) => {
	order = [...order.filter((other) => other !== id), id];
};

const touchScreen = () =>
	typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

const evict = () => {
	const limit = touchScreen() ? MULTIPLIER_CELL.animCache.touch : MULTIPLIER_CELL.animCache.desktop;
	while (order.length > limit) {
		const victim = order.find((id) => !playing.get(id));
		if (!victim) return;
		order = order.filter((id) => id !== victim);
		const { [victim]: _gone, ...rest } = ready;
		ready = rest;
		PIXI.Assets.unload(url(victim)).catch(() => {});
	}
};

/** Images de la montée si elle est en mémoire (réactif), sinon `undefined`. */
export const upgradeFrames = (id: string | null) => (id ? ready[id] : undefined);

/** Demande la montée : sans effet si elle est prête ou en cours de chargement. */
export const requestUpgrade = (id: string | null) => {
	if (!id) return;
	if (ready[id]) return touch(id);
	if (loading.has(id)) return;
	loading.add(id);
	PIXI.Assets.load<PIXI.Spritesheet>(url(id))
		// Prête une fois à la carte graphique : sinon envoyée au premier rendu,
		// en pleine montée (`gpuUpload.ts`).
		.then((sheet) => uploadToGpu([sheet.textureSource]).then(() => sheet))
		.then((sheet) => {
			const pick = (tag: 'b' | 'f') =>
				Object.keys(sheet.textures)
					.filter((key) => key.startsWith(`${id}-${tag}-`))
					.sort()
					.map((key) => sheet.textures[key]);
			ready = { ...ready, [id]: { back: pick('b'), front: pick('f') } };
			touch(id);
			evict();
		})
		.catch((error) => console.error('multiplier animation', id, error))
		.finally(() => loading.delete(id));
};

/** Une case commence / finit de jouer la montée : jamais libérée pendant ce temps. */
export const holdUpgrade = (id: string) => playing.set(id, (playing.get(id) ?? 0) + 1);
export const releaseUpgrade = (id: string) => {
	playing.set(id, Math.max(0, (playing.get(id) ?? 1) - 1));
	evict();
};

/** Les montées les plus fréquentes, chargées tôt (`MULTIPLIER_CELL.preload`). */
export const preloadUpgrades = () =>
	MULTIPLIER_CELL.preload.forEach((to) => requestUpgrade(upgradeId(to === 2 ? 1 : to / 2, to)));
