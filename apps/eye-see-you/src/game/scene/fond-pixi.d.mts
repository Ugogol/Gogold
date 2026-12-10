// Types de la livraison (`fond-pixi.mjs`), limités à ce que le jeu appelle.
import type { Mesh, Texture } from 'pixi.js';

export function createPowerBackdrop(
	texture: Texture,
	palettes: unknown,
	skeleton: unknown,
	/** GOGOLD : lecteur des douze valeurs de palette (phase 2), sinon celui livré. */
	read?: () => Float32Array | null,
): { mesh: Mesh; update: () => void; destroy: () => void };
