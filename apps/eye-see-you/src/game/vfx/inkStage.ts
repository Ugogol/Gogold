import { Container, Sprite } from 'pixi.js';

import { INK_CELL, inkTextures, type InkShape } from './inkTextures';

/**
 * SCÈNE D'ENCRE — quelques dizaines de formes dessinées qui vivent moins d'une
 * seconde. Réserve fixe de `Sprite` réutilisés (le `ParticleContainer` de Pixi
 * 8.8.1 plante avec `pixi.js/unsafe-eval`, exigé par la CSP de Stake), une seule
 * texture, aucun état réactif : la boucle écrit directement dans Pixi.
 *
 * Règle de style : entrée franche, tenue, puis sortie ; un trait sort par
 * AMINCISSEMENT (il perd son épaisseur), pas par simple fondu.
 */
export type Ink = {
	shape: InkShape;
	x: number;
	y: number;
	/** Taille de départ et d'arrivée, en unités du plateau (longueur, épaisseur). */
	from: [number, number];
	to: [number, number];
	/** Durée de vie et retard (s). */
	life: number;
	delay?: number;
	vx?: number;
	vy?: number;
	gravity?: number;
	/** Freinage (1/s) : l'élan se perd. */
	drag?: number;
	rotation?: number;
	spin?: number;
	tint: number;
	alpha?: number;
	/** Part de la vie à partir de laquelle la forme s'amincit. */
	fadeFrom?: number;
	/** Lumière : derrière les symboles et cœurs crème seulement. */
	add?: boolean;
};

/** Formes allongées : elles sortent en s'amincissant ; un anneau, une étoile gardent leur dessin. */
const THINS: Partial<Record<InkShape, true>> = { tick: true };

type Live = Ink & { sprite: Sprite; age: number };

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export const createInkStage = (capacity: number) => {
	const container = new Container();
	container.eventMode = 'none';
	const textures = inkTextures();
	const free: Sprite[] = [];
	const live: Live[] = [];

	for (let i = 0; i < capacity; i++) {
		const sprite = new Sprite(textures.star);
		sprite.anchor.set(0.5);
		sprite.visible = false;
		container.addChild(sprite);
		free.push(sprite);
	}

	const spawn = (ink: Ink) => {
		const sprite = free.pop();
		// Réserve pleine : l'effet de trop n'est pas joué, rien d'autre ne change.
		if (!sprite) return;
		sprite.texture = textures[ink.shape];
		sprite.tint = ink.tint;
		sprite.blendMode = ink.add ? 'add' : 'normal';
		sprite.rotation = ink.rotation ?? 0;
		sprite.visible = false;
		live.push({ ...ink, sprite, age: -(ink.delay ?? 0) });
	};

	const recycle = (index: number) => {
		const [item] = live.splice(index, 1);
		item.sprite.visible = false;
		free.push(item.sprite);
	};

	const update = (seconds: number) => {
		for (let i = live.length - 1; i >= 0; i--) {
			const item = live[i];
			item.age += seconds;
			if (item.age < 0) continue;
			const t = item.age / item.life;
			if (t >= 1) {
				recycle(i);
				continue;
			}
			const drag = Math.max(0, 1 - (item.drag ?? 0) * seconds);
			item.vx = (item.vx ?? 0) * drag;
			item.vy = ((item.vy ?? 0) + (item.gravity ?? 0) * seconds) * drag;
			item.x += item.vx * seconds;
			item.y += item.vy * seconds;
			const grown = easeOutCubic(t);
			const fadeFrom = item.fadeFrom ?? 0.5;
			const thin = t <= fadeFrom ? 1 : 1 - (t - fadeFrom) / (1 - fadeFrom);
			const { sprite } = item;
			sprite.visible = true;
			sprite.position.set(item.x, item.y);
			sprite.rotation += (item.spin ?? 0) * seconds;
			sprite.alpha = (item.alpha ?? 1) * Math.min(1, thin * 2);
			sprite.scale.set(
				(item.from[0] + (item.to[0] - item.from[0]) * grown) / INK_CELL,
				((item.from[1] + (item.to[1] - item.from[1]) * grown) * (THINS[item.shape] ? 0.2 + 0.8 * thin : 1)) /
					INK_CELL,
			);
		}
	};

	const clear = () => {
		while (live.length) recycle(live.length - 1);
	};

	return {
		container,
		spawn,
		update,
		clear,
		get busy() {
			return live.length > 0;
		},
		destroy: () => {
			clear();
			container.destroy({ children: true });
		},
	};
};

export type InkStage = ReturnType<typeof createInkStage>;
