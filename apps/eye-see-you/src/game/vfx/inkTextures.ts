import { Rectangle, Texture } from 'pixi.js';

/**
 * VOCABULAIRE D'ENCRE — les formes dessinées des effets, dans la main de la
 * scène livrée : étoile à quatre branches, trait de pinceau effilé, croissant,
 * anneau de pinceau interrompu, chevron, flammèche. Blanches, teintées à la
 * pose : couleur du pouvoir, or des gains, crème du cœur. Aucun rond flou,
 * aucun halo photographique.
 *
 * Dessinées une fois sur un canevas : une seule texture, donc un seul lot de
 * dessin pour tous les effets.
 */
export type InkShape = 'star' | 'tick' | 'crescent' | 'ring' | 'chevron' | 'ember';

const CELL = 256;
const SHAPES: InkShape[] = ['star', 'tick', 'crescent', 'ring', 'chevron', 'ember'];

const draw: Record<InkShape, (c: CanvasRenderingContext2D) => void> = {
	star: (c) => {
		const [long, waist] = [118, 15];
		c.beginPath();
		for (let i = 0; i < 4; i++) {
			const a = (i * Math.PI) / 2 - Math.PI / 2;
			const b = a + Math.PI / 4;
			const next = a + Math.PI / 2;
			const [x, y] = [Math.cos(a) * long, Math.sin(a) * long];
			if (i === 0) c.moveTo(x, y);
			// Flancs creusés vers la taille : l'étoile des yeux et du cadre.
			c.quadraticCurveTo(Math.cos(b) * waist, Math.sin(b) * waist, Math.cos(next) * long, Math.sin(next) * long);
		}
		c.fill();
	},
	tick: (c) => {
		// Trait de pinceau : attaque pleine, sortie en pointe.
		c.beginPath();
		// Dessiné sur toute la hauteur de la case : l'épaisseur demandée à la pose
		// (`from[1]`, `to[1]`) est celle de l'encre, à peu de chose près.
		c.moveTo(-112, 4);
		c.bezierCurveTo(-104, -70, -70, -108, -30, -96);
		c.bezierCurveTo(30, -76, 80, -24, 120, 0);
		c.bezierCurveTo(80, 16, 26, 74, -34, 92);
		c.bezierCurveTo(-84, 104, -110, 60, -112, 4);
		c.fill();
	},
	crescent: (c) => {
		c.beginPath();
		c.moveTo(58, -100);
		c.bezierCurveTo(-60, -96, -108, 60, 26, 108);
		c.bezierCurveTo(-46, 46, -38, -48, 58, -100);
		c.fill();
	},
	ring: (c) => {
		// Cinq coups de pinceau inégaux, épaisseur qui vit, deux vides francs.
		const arcs = [
			[0.1, 1.15, 15],
			[1.32, 2.5, 11],
			[2.62, 3.5, 17],
			[3.8, 5.1, 12],
			[5.24, 6.1, 9],
		];
		for (const [from, to, width] of arcs) {
			c.beginPath();
			const steps = 26;
			const edge = (side: number, i: number) => {
				const t = i / steps;
				const a = from + (to - from) * t;
				const w = width * Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.5;
				const r = 106 + side * w;
				return [Math.cos(a) * r, Math.sin(a) * r] as const;
			};
			for (let i = 0; i <= steps; i++) c.lineTo(...edge(1, i));
			for (let i = steps; i >= 0; i--) c.lineTo(...edge(-1, i));
			c.fill();
		}
	},
	chevron: (c) => {
		// Pointe vers la gauche : le sens de lecture de Contrechamp.
		c.beginPath();
		c.moveTo(62, -108);
		c.quadraticCurveTo(-6, -58, -70, 0);
		c.quadraticCurveTo(-6, 58, 62, 108);
		c.quadraticCurveTo(22, 50, -18, 0);
		c.quadraticCurveTo(22, -50, 62, -108);
		c.fill();
	},
	ember: (c) => {
		// Flammèche des follets : goutte, pointe qui se recourbe.
		c.beginPath();
		c.moveTo(22, -112);
		c.bezierCurveTo(16, -50, 70, -10, 52, 46);
		c.bezierCurveTo(40, 92, -34, 104, -54, 48);
		c.bezierCurveTo(-72, -10, -6, -44, 22, -112);
		c.fill();
	},
};

let textures: Record<InkShape, Texture> | null = null;

export const inkTextures = (): Record<InkShape, Texture> => {
	if (textures) return textures;
	const canvas = document.createElement('canvas');
	canvas.width = CELL * 3;
	canvas.height = CELL * 2;
	const c = canvas.getContext('2d')!;
	c.fillStyle = '#ffffff';
	SHAPES.forEach((shape, index) => {
		c.save();
		c.translate((index % 3) * CELL + CELL / 2, Math.floor(index / 3) * CELL + CELL / 2);
		draw[shape](c);
		c.restore();
	});
	const source = Texture.from(canvas).source;
	source.autoGenerateMipmaps = true;
	textures = Object.fromEntries(
		SHAPES.map((shape, index) => [
			shape,
			new Texture({ source, frame: new Rectangle((index % 3) * CELL, Math.floor(index / 3) * CELL, CELL, CELL) }),
		]),
	) as Record<InkShape, Texture>;
	return textures;
};

/** Côté d'une forme dans la texture : diviseur pour une taille en unités du plateau. */
export const INK_CELL = CELL;
