import type { WinLevelAlias } from './winLevelMap';

/**
 * CÉLÉBRATION DES GROS GAINS — poses du pack « Bite Bloom — Floraison des
 * gains » (`source-assets/bite-bloom/win-celebrations-v1/design.json`), et leur
 * évaluation reprise de son évaluateur de référence (`runtime/canvas-renderer.js`).
 *
 * Purement visuel : le palier final, le montant et la durée viennent du Book
 * (`winLevelMap`). Ce module dit seulement À QUOI RESSEMBLE un palier, et
 * comment on passe de l'un au suivant.
 *
 * Repère : plan logique 1920 × 1080 du pack, origine au centre de la
 * composition. Le halo elliptique, l'anneau d'impact et les rayons du pack ne
 * sont PAS repris (forme ovale refusée à la demande) : seuls les calques peints.
 */

export const WIN_TIERS = ['big', 'super', 'mega', 'epic', 'max'] as const;
export type WinTier = (typeof WIN_TIERS)[number];

type TierPose = {
	coreWidth: number;
	coreHeight: number;
	titleWidth: number;
	titleY: number;
	amountSize: number;
	amountY: number;
	amountMaxWidth: number;
	wingSize: number;
	wingX: number;
	wingY: number;
	wingAngle: number;
	wingAlpha: number;
	bloomWidth: number;
	bloomY: number;
	bloomAlpha: number;
	veil: number;
};

/**
 * `design.json` du pack, recopié (champs dessinés seulement). Seul écart :
 * ailes (Super) et floraison (Epic) à pleine opacité au lieu de 0,9 — à 0,9 on
 * voyait le plateau et les contours des calques à travers. Elles apparaissent
 * toujours en fondu pendant la montée.
 */
const POSES: Record<WinTier, TierPose> = {
	big: { coreWidth: 890, coreHeight: 550, titleWidth: 600, titleY: -43, amountSize: 122, amountY: 76, amountMaxWidth: 690, wingSize: 325, wingX: 345, wingY: 68, wingAngle: -0.25, wingAlpha: 0, bloomWidth: 740, bloomY: 5, bloomAlpha: 0, veil: 0.42 },
	super: { coreWidth: 990, coreHeight: 590, titleWidth: 735, titleY: -49, amountSize: 137, amountY: 82, amountMaxWidth: 770, wingSize: 400, wingX: 350, wingY: 66, wingAngle: -0.12, wingAlpha: 1, bloomWidth: 820, bloomY: 25, bloomAlpha: 0, veil: 0.47 },
	mega: { coreWidth: 1090, coreHeight: 650, titleWidth: 810, titleY: -54, amountSize: 150, amountY: 87, amountMaxWidth: 850, wingSize: 500, wingX: 380, wingY: 63, wingAngle: 0.04, wingAlpha: 1, bloomWidth: 950, bloomY: 20, bloomAlpha: 0, veil: 0.52 },
	epic: { coreWidth: 1170, coreHeight: 690, titleWidth: 870, titleY: -59, amountSize: 164, amountY: 95, amountMaxWidth: 920, wingSize: 560, wingX: 365, wingY: 62, wingAngle: 0.1, wingAlpha: 1, bloomWidth: 1190, bloomY: 90, bloomAlpha: 1, veil: 0.57 },
	max: { coreWidth: 1270, coreHeight: 735, titleWidth: 980, titleY: -66, amountSize: 180, amountY: 102, amountMaxWidth: 1020, wingSize: 600, wingX: 350, wingY: 66, wingAngle: 0.16, wingAlpha: 1, bloomWidth: 1440, bloomY: 110, bloomAlpha: 1, veil: 0.64 },
};

/** Hauteur / largeur des calques (toiles entières du pack). */
export const WIN_ASPECT = {
	core: 1024 / 1536,
	bloom: 1024 / 1536,
	wing: 1,
	title: { big: 222 / 995, super: 222 / 1304, mega: 222 / 1264, epic: 222 / 1102, max: 219 / 1152 } as Record<WinTier, number>,
};

export const isWinTier =(alias: WinLevelAlias): alias is WinTier => (WIN_TIERS as readonly string[]).includes(alias);

/** Les paliers traversés jusqu'au palier du Book : un Max Win passe par les cinq. */
export const tierPath = (alias: WinLevelAlias): WinTier[] =>
	isWinTier(alias) ? WIN_TIERS.slice(0, WIN_TIERS.indexOf(alias) + 1) : ['big'];

export type WinStage = {
	kind: 'enter' | 'upgrade' | 'exit';
	from: WinTier;
	to: WinTier;
	/** Avancement de l'étape, 0 → 1. */
	p: number;
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (x: number) => {
	const t = clamp(x);
	return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Courbe par clés, lissée entre deux clés — `keys` du pack. */
const keys = (p: number, points: [number, number][]) => {
	const t = clamp(p);
	for (let i = 1; i < points.length; i++) {
		if (t <= points[i][0]) {
			const [a, b] = [points[i - 1], points[i]];
			return lerp(a[1], b[1], smooth((t - a[0]) / (b[0] - a[0])));
		}
	}
	return points[points.length - 1][1];
};

export type WinPose = TierPose & {
	/** Échelle de toute la couronne : creux puis rebond à chaque montée. */
	scale: number;
	/** Rebond du montant, décalé sur celui de la couronne. */
	amountScale: number;
	shake: number;
	overlayAlpha: number;
	titleOld: { tier: WinTier; alpha: number; y: number; width: number };
	titleNew: { tier: WinTier; alpha: number; y: number; width: number };
	/** Balancement des ailes. */
	sway: number;
};

/** Pose d'une étape à l'instant `time` (secondes) — `evaluate` du pack. */
export const evaluateWin = ({ kind, from, to, p }: WinStage, time: number): WinPose => {
	const a = POSES[from];
	const b = POSES[to];
	const u = kind === 'upgrade' ? smooth(p) : 1;
	const pose = Object.fromEntries(
		(Object.keys(b) as (keyof TierPose)[]).map((key) => [key, lerp(a[key], b[key], u)]),
	) as TierPose;

	const changing = kind === 'upgrade' && from !== to;
	const progress = changing ? p : 1;
	const impact = changing ? Math.sin(Math.PI * progress) ** 4 : 0;
	// Rebond FRANC à chaque palier (le pack creusait de 3 % et rebondissait de
	// 3,5 % : à peine visible) — creux, envolée, contre-rebond, pose.
	let scale = changing
		? keys(progress, [[0, 1], [0.14, 0.9], [0.42, 1.14], [0.64, 0.96], [0.82, 1.02], [1, 1]])
		: 1;
	const amountScale = changing ? keys(progress, [[0, 1], [0.2, 0.92], [0.46, 1.16], [0.7, 0.97], [1, 1]]) : 1;
	const q = changing ? clamp((progress - 0.23) / 0.77) : 1;
	const titleScale = keys(q, [[0, 0.8], [0.39, 1.095], [0.7, 0.988], [1, 1]]);
	let titleDy = keys(q, [[0, 24], [0.39, -4], [0.7, 1], [1, 0]]);
	let titleNewAlpha = changing ? smooth((progress - 0.23) / 0.19) : 1;
	let overlayAlpha = 1;

	if (kind === 'enter') {
		overlayAlpha = smooth(p / 0.35);
		scale *= keys(p, [[0, 0.78], [0.48, 1.035], [0.78, 0.994], [1, 1]]);
		titleNewAlpha *= smooth((p - 0.15) / 0.3);
		titleDy += 24 * (1 - smooth(p));
	}
	if (kind === 'exit') {
		overlayAlpha = 1 - smooth(p);
		scale *= lerp(1, 0.92, smooth(p));
	}

	return {
		...pose,
		scale,
		amountScale,
		shake: Math.sin(progress * 48) * impact * (to === 'max' ? 4.5 : 1.7),
		overlayAlpha,
		titleOld: {
			tier: from,
			alpha: changing ? 1 - smooth(progress / 0.24) : 0,
			y: pose.titleY - 12 * smooth(progress / 0.24),
			width: a.titleWidth,
		},
		titleNew: { tier: to, alpha: titleNewAlpha, y: pose.titleY + titleDy, width: pose.titleWidth * titleScale },
		sway: Math.sin((time * Math.PI) / 2) * 0.009,
	};
};
