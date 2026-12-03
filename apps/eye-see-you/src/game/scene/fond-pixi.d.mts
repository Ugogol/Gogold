// Types de la livraison (`fond-pixi.mjs`), limités à ce que le jeu appelle.
import type { Mesh, Texture } from 'pixi.js';

export function createPowerBackdrop(
	texture: Texture,
	palettes: unknown,
	skeleton: unknown,
): { mesh: Mesh; update: () => void; destroy: () => void };
