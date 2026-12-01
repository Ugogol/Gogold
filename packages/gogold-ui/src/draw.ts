import * as PIXI from 'pixi.js';

import { THEME } from './theme';

/**
 * Formes du kit : rectangle arrondi incliné (`::before` + `skewX(-10deg)` de
 * `barre.css`). Le contenu reste droit : seule la forme est inclinée.
 */
const TAN = Math.tan((THEME.skew * Math.PI) / 180);
const ARC_STEPS = 6;

/** Contour d'un rectangle arrondi w × h centré, incliné comme le kit. */
export const slantPoints = (w: number, h: number, r: number) => {
	const k = Math.max(0, Math.min(r, w / 2, h / 2));
	const corners: [number, number, number][] = [
		[w / 2 - k, -h / 2 + k, -Math.PI / 2],
		[w / 2 - k, h / 2 - k, 0],
		[-w / 2 + k, h / 2 - k, Math.PI / 2],
		[-w / 2 + k, -h / 2 + k, Math.PI],
	];
	const points: number[] = [];
	for (const [cx, cy, from] of corners) {
		for (let i = 0; i <= ARC_STEPS; i++) {
			const a = from + (i / ARC_STEPS) * (Math.PI / 2);
			const y = cy + k * Math.sin(a);
			points.push(cx + k * Math.cos(a) + TAN * y, y);
		}
	}
	return points;
};

export const slant = (g: PIXI.Graphics, w: number, h: number, r: number) => g.poly(slantPoints(w, h, r), true);

/** Étendue horizontale de la forme à la hauteur y (coins arrondis compris). */
const extent = (w: number, h: number, r: number, y: number) => {
	const k = Math.min(r, w / 2, h / 2);
	const over = Math.abs(y) - (h / 2 - k);
	const inset = over > 0 ? k - Math.sqrt(Math.max(0, k * k - over * over)) : 0;
	return [-w / 2 + inset + TAN * y, w / 2 - inset + TAN * y];
};

/**
 * Reflet qui traverse le BUY (`bb-buy-shine`) : bande inclinée centrée en
 * `center`, de largeur `width`, découpée à la forme du bouton.
 */
export const shineBand = (g: PIXI.Graphics, w: number, h: number, r: number, center: number, width: number) => {
	const tilt = Math.tan((-28 * Math.PI) / 180);
	const rows = 10;
	const left: [number, number][] = [];
	const right: [number, number][] = [];
	for (let i = 0; i <= rows; i++) {
		const y = -h / 2 + (i / rows) * h;
		const [a, b] = extent(w, h, r, y);
		const lo = Math.max(a, center + tilt * y - width / 2);
		const hi = Math.min(b, center + tilt * y + width / 2);
		if (hi <= lo) continue;
		left.push([lo, y]);
		right.push([hi, y]);
	}
	if (left.length < 2) return false;
	g.poly([...left, ...right.reverse()].flat(), true);
	return true;
};

/** Dégradés du BUY (haut → bas), en repère local de la forme. */
const gradient = (stops: number[], alpha: number) =>
	new PIXI.FillGradient({
		type: 'linear',
		start: { x: 0, y: 0 },
		end: { x: 0, y: 1 },
		textureSpace: 'local',
		colorStops: stops.map((color, i) => ({
			offset: i / (stops.length - 1),
			color: new PIXI.Color(color).setAlpha(alpha).toRgbaString(),
		})),
	});

/**
 * FINITION MATIÈRE des boutons — voir `THEME.body` … `THEME.gold`. Remplit et
 * cercle la forme inclinée : ombre portée, corps en dégradé, reflet du haut,
 * contour or (ou turquoise quand le bouton est actif).
 */
export const BODY_FILL = {
	normal: gradient([THEME.body.top, THEME.body.bottom], THEME.body.alpha),
	hover: gradient([THEME.bodyHover.top, THEME.bodyHover.bottom], THEME.bodyHover.alpha),
	plate: gradient([THEME.plate.top, THEME.plate.bottom], THEME.plate.alpha),
};
export const GOLD_LINE = {
	on: gradient([...THEME.gold], 1),
	off: gradient([...THEME.gold], THEME.goldOffAlpha),
};

/** Filet clair juste sous le bord haut de la forme. */
export const gloss = (g: PIXI.Graphics, w: number, h: number, r: number, px: number) => {
	const y = -h / 2 + px * 1.6;
	const [a, b] = extent(w, h, r, y);
	g.moveTo(a + r * 0.6, y)
		.lineTo(b - r * 0.6, y)
		.stroke({ color: THEME.gloss.color, alpha: THEME.gloss.alpha, width: px * 1.2 });
};

export type MaterialState = { hovered: boolean; pressed: boolean; disabled: boolean; accent: boolean };

export const material = (g: PIXI.Graphics, w: number, h: number, r: number, px: number, state: MaterialState) => {
	const drop = THEME.drop.offset * px;
	g.poly(slantPoints(w, h, r).map((v, i) => (i % 2 ? v + drop : v)), true).fill({
		color: THEME.drop.color,
		alpha: state.disabled ? THEME.drop.alpha / 2 : THEME.drop.alpha,
	});
	slant(g, w, h, r).fill({ fill: state.hovered && !state.disabled ? BODY_FILL.hover : BODY_FILL.normal });
	if (state.pressed) slant(g, w, h, r).fill({ color: THEME.pressColor, alpha: THEME.pressAlpha });
	if (!state.disabled) gloss(g, w, h, r, px);
	if (state.accent) slant(g, w, h, r).stroke({ color: THEME.accent, alpha: 1, width: 2 * px });
	else slant(g, w, h, r).stroke({ fill: state.disabled ? GOLD_LINE.off : GOLD_LINE.on, width: 1.5 * px });
};

/** Corps doré du Spin — voir `THEME.spin`. */
export const SPIN_FILL = {
	normal: gradient([THEME.spin.top, THEME.spin.mid, THEME.spin.bottom], 1),
	hover: gradient([THEME.spin.hoverTop, THEME.spin.hoverMid, THEME.spin.hoverBottom], 1),
	off: gradient([THEME.spin.top, THEME.spin.mid, THEME.spin.bottom], THEME.spin.offAlpha),
};

export const BUY_FILL = {
	normal: gradient([THEME.buyTop, THEME.buyMid, THEME.buyBottom], 0.92),
	hover: gradient([THEME.buyHoverTop, THEME.buyHoverMid, THEME.buyHoverBottom], 0.95),
	pressed: gradient([THEME.buyMid, THEME.buyBottom], 0.95),
};
