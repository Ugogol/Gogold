import type { PowerName } from '../typesBookEvent';
import type { InkStage } from './inkStage';

/**
 * EFFETS D'ENCRE du jeu, composés avec `inkStage`. Chacun répond à UN événement
 * réel du book. Rampe commune : couleur du pouvoir (ou or du gain), cœur crème.
 * Les tirages au hasard sont décoratifs : ils ne disent rien du résultat.
 */
export const INK_COLOR = {
	cream: 0xfff3dc,
	gold: 0xf2cd74,
	bronze: 0xb8742a,
	braise: 0xff8a66,
	scission: 0x7ff2cf,
	contrechamp: 0xf2cd74,
} as const;

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Éclats effilés projetés depuis un point, pointe en avant. */
const burst = (
	stage: InkStage,
	options: {
		x: number;
		y: number;
		count: number;
		radius: number;
		speed: [number, number];
		length: [number, number];
		thickness: number;
		life: [number, number];
		tint: number;
		/** Secteur (rad) : départ et ouverture ; tout le cercle par défaut. */
		arc?: [number, number];
		gravity?: number;
		delay?: number;
		/** Ellipse : le panneau est plus large que haut. */
		squash?: number;
		stars?: number;
	},
) => {
	const [start, span] = options.arc ?? [0, Math.PI * 2];
	const squash = options.squash ?? 1;
	for (let i = 0; i < options.count; i++) {
		const angle = start + ((i + between(0.15, 0.85)) / options.count) * span;
		const speed = between(...options.speed);
		const length = between(...options.length);
		const dx = Math.cos(angle);
		const dy = Math.sin(angle) * squash;
		const isStar = options.stars !== undefined && i % Math.round(1 / options.stars) === 0;
		stage.spawn({
			shape: isStar ? 'star' : 'tick',
			x: options.x + dx * options.radius,
			y: options.y + dy * options.radius,
			vx: dx * speed,
			vy: dy * speed,
			drag: 3.2,
			gravity: options.gravity ?? 0,
			rotation: isStar ? between(0, 0.6) : Math.atan2(dy, dx),
			spin: isStar ? between(-2, 2) : 0,
			from: isStar ? [length * 0.5, length * 0.5] : [length * 0.45, options.thickness],
			to: isStar ? [length * 0.85, length * 0.85] : [length, options.thickness],
			life: between(...options.life),
			delay: (options.delay ?? 0) + between(0, 0.05),
			tint: i % 3 === 0 ? INK_COLOR.cream : options.tint,
			fadeFrom: 0.35,
		});
	}
};

/**
 * UN FOLLET TOUCHE SA CASE — étoile crème, anneau de pinceau qui s'ouvre jusqu'au
 * bord de la case, puis le geste du pouvoir : flammèches qui montent (Braise),
 * entaille verticale et croissants qui s'écartent (Scission), chevrons qui
 * remontent vers la gauche (Contrechamp). `size` : côté d'une case.
 */
export const inkImpact = (stage: InkStage, power: PowerName, x: number, y: number, size: number) => {
	const tint = INK_COLOR[power];
	stage.spawn({
		shape: 'ring',
		x,
		y,
		rotation: between(0, 6),
		spin: 0.9,
		from: [size * 0.5, size * 0.5],
		to: [size * 1.5, size * 1.5],
		life: 0.46,
		tint,
		fadeFrom: 0.45,
	});
	stage.spawn({
		shape: 'star',
		x,
		y,
		from: [size * 0.5, size * 0.5],
		to: [size * 1.25, size * 1.25],
		life: 0.24,
		tint: INK_COLOR.cream,
		fadeFrom: 0.3,
	});

	if (power === 'braise') {
		burst(stage, {
			x,
			y,
			count: 7,
			radius: size * 0.42,
			speed: [130, 240],
			length: [26, 44],
			thickness: 9,
			life: [0.34, 0.5],
			tint,
		});
		for (let i = 0; i < 6; i++) {
			const side = between(-0.48, 0.48);
			stage.spawn({
				shape: 'ember',
				x: x + side * size,
				y: y + size * between(0.05, 0.4),
				vx: side * 40,
				vy: -between(70, 150),
				rotation: side * 0.5,
				spin: -side,
				from: [size * 0.12, size * 0.16],
				to: [size * 0.17, size * 0.24],
				life: between(0.5, 0.85),
				delay: between(0.02, 0.2),
				tint: i % 3 === 0 ? INK_COLOR.gold : tint,
				fadeFrom: 0.4,
			});
		}
	}

	if (power === 'scission') {
		stage.spawn({
			shape: 'tick',
			x,
			y,
			rotation: Math.PI / 2,
			from: [size * 0.6, 9],
			to: [size * 1.7, 7],
			life: 0.34,
			tint: INK_COLOR.cream,
			fadeFrom: 0.4,
		});
		for (const side of [-1, 1]) {
			stage.spawn({
				shape: 'crescent',
				x: x + side * size * 0.14,
				y,
				vx: side * 210,
				drag: 3.4,
				rotation: side < 0 ? 0 : Math.PI,
				from: [size * 0.5, size * 0.8],
				to: [size * 0.62, size * 1.05],
				life: 0.46,
				delay: 0.03,
				tint,
				fadeFrom: 0.35,
			});
		}
	}
};

/** CONTRECHAMP : la lecture part de C5 et remonte de case en case vers la gauche. */
export const inkReverse = (stage: InkStage, columns: number[], y: number, size: number) =>
	columns.forEach((x, index) => {
		for (const lag of [0, 1]) {
			stage.spawn({
				shape: 'chevron',
				x: x + lag * size * 0.2,
				y,
				vx: -150,
				drag: 2.4,
				from: [size * 0.34, size * 0.62],
				to: [size * 0.4, size * 0.74],
				life: 0.5,
				delay: index * 0.12 + lag * 0.05,
				tint: lag ? INK_COLOR.contrechamp : INK_COLOR.cream,
				alpha: lag ? 0.75 : 1,
				fadeFrom: 0.35,
			});
		}
	});

/**
 * UN PALIER S'OUVRE — éclats d'or qui partent du bord du panneau, jamais devant
 * le montant ; le nombre monte avec le palier. `reach` : demi-largeur du panneau.
 */
export const inkPlate = (stage: InkStage, level: number, reach: number) => {
	const strength = Math.max(0, level - 6);
	burst(stage, {
		x: 0,
		y: 0,
		count: 10 + strength * 6,
		radius: reach * 0.92,
		squash: 0.52,
		speed: [170 + strength * 40, 330 + strength * 70],
		length: [34, 62 + strength * 12],
		thickness: 9 + strength * 1.5,
		life: [0.45, 0.75 + strength * 0.08],
		gravity: 120,
		tint: INK_COLOR.gold,
		stars: 0.25,
	});
};

/** Étoile isolée : un éclat du laiton (ponctuation au repos, panneau tenu). */
export const inkGlint = (stage: InkStage, x: number, y: number, size: number, tint: number = INK_COLOR.cream) =>
	stage.spawn({
		shape: 'star',
		x,
		y,
		rotation: between(-0.2, 0.2),
		spin: 0.5,
		from: [size * 0.2, size * 0.2],
		to: [size, size],
		life: 0.55,
		tint,
		fadeFrom: 0.4,
	});

/** Un Scatter (ou un Wild) se pose : quatre coups de pinceau au pied de la case. */
export const inkLand = (stage: InkStage, x: number, y: number, size: number, tint: number) =>
	burst(stage, {
		x,
		y: y + size * 0.3,
		count: 6,
		radius: size * 0.34,
		squash: 0.5,
		speed: [110, 190],
		length: [20, 34],
		thickness: 7,
		life: [0.28, 0.42],
		tint,
		arc: [0.1, Math.PI - 0.2],
	});
