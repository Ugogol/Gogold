import { Texture } from 'pixi.js';

/**
 * Textures de l'ATMOSPHÈRE du décor — voir `BackgroundAtmosphere`. Ce ne sont
 * pas des dessins : deux dégradés de lumière, calculés une fois au premier
 * besoin, que l'on teinte, étire et additionne au décor.
 *
 *   `glow`  point de lumière doux (halo, poussière, brume) : cœur plein, bord
 *           en chute gaussienne, aucun contour
 *   `beam`  rayon de lumière : profil gaussien en largeur, fondu sur la
 *           longueur, plus intense en haut
 */
let cache: { glow: Texture; beam: Texture } | null = null;

const gaussianStops = (gradient: CanvasGradient, peak: number) => {
	for (let i = 0; i <= 12; i++) {
		const t = i / 12;
		gradient.addColorStop(t, `rgba(255,255,255,${(peak * Math.exp(-((t * 2.2) ** 2))).toFixed(4)})`);
	}
};

export const atmosphereTextures = () => {
	if (cache) return cache;

	const glow = document.createElement('canvas');
	glow.width = glow.height = 128;
	const g = glow.getContext('2d')!;
	const radial = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	gaussianStops(radial, 1);
	g.fillStyle = radial;
	g.fillRect(0, 0, 128, 128);

	const beam = document.createElement('canvas');
	beam.width = 128;
	beam.height = 512;
	const b = beam.getContext('2d')!;
	const across = b.createLinearGradient(0, 0, 128, 0);
	for (let i = 0; i <= 12; i++) {
		const t = i / 12;
		across.addColorStop(t, `rgba(255,255,255,${Math.exp(-(((t - 0.5) * 4.2) ** 2)).toFixed(4)})`);
	}
	b.fillStyle = across;
	b.fillRect(0, 0, 128, 512);
	b.globalCompositeOperation = 'destination-in';
	const along = b.createLinearGradient(0, 0, 0, 512);
	along.addColorStop(0, 'rgba(255,255,255,0)');
	along.addColorStop(0.08, 'rgba(255,255,255,1)');
	along.addColorStop(0.45, 'rgba(255,255,255,0.55)');
	along.addColorStop(1, 'rgba(255,255,255,0)');
	b.fillStyle = along;
	b.fillRect(0, 0, 128, 512);

	cache = { glow: Texture.from(glow), beam: Texture.from(beam) };
	return cache;
};
