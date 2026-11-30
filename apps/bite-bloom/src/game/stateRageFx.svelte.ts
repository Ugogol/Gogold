import { FEATURE_FX } from './constants';

/**
 * TRAMPOLINE DU RAGE — état d'AFFICHAGE partagé, voir `FEATURE_FX.rage.trampoline`.
 *
 * `startedAt` / `now`  horloge commune du rebond, avancée par `Board` (un seul
 *                      rAF pour tout le plateau) ;
 * `delays`             retard de la vague par case (`reel-row` paddé, comme
 *                      `stateWinFx`), en ms de design ;
 * `pace`               rythme des pouvoirs (`powerPace`) figé au départ.
 *
 * Chaque symbole en `rageBounce` lit sa pose ici (`ragePose`) : une instance
 * recréée en cours de route (changement de calque, de skin) reprend au même
 * point. Purement visuel : le plateau du Book est posé par `Board`.
 */
export const stateRageFx = $state({
	startedAt: 0,
	now: 0,
	pace: 1,
	delays: {} as Record<string, number>,
});

const fx = FEATURE_FX.rage.trampoline;

/** Instant (ms de design, depuis le départ de SA case) où l'ancien symbole a disparu. */
export const RAGE_SWAP_AT = fx.crouchMs + fx.riseMs + fx.hangMs + fx.fallMs;
/** Fin du rebond d'une case. */
export const RAGE_END_AT = RAGE_SWAP_AT + fx.arriveMs;

/** Temps écoulé pour la case `key`, en ms de design (négatif : pas encore atteinte). */
export const rageElapsed = (key: string) =>
	(stateRageFx.now - stateRageFx.startedAt) * stateRageFx.pace - (stateRageFx.delays[key] ?? 0);

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;
const clamp = (t: number) => Math.min(1, Math.max(0, t));

export type RagePose = { sx: number; sy: number; y: number; rotation: number; alpha: number };
export const RAGE_REST: RagePose = { sx: 1, sy: 1, y: 0, rotation: 0, alpha: 1 };

/**
 * Pose d'une case à `t` ms de son départ. `side` (±1) alterne le sens de
 * l'inclinaison d'une case à l'autre.
 */
export const ragePose = (t: number, side: number): RagePose => {
	if (t <= 0) return RAGE_REST;
	let u = t;
	// L'impact arrive : la case encaisse, écrasée.
	if (u < fx.crouchMs) {
		const k = Math.sin((Math.PI / 2) * (u / fx.crouchMs)) * 0.1;
		return { sx: 1 + k, sy: 1 - k * 1.3, y: 0, rotation: 0, alpha: 1 };
	}
	u -= fx.crouchMs;
	// Elle bondit vers le joueur, étirée par l'élan.
	if (u < fx.riseMs) {
		const p = easeOut(u / fx.riseMs);
		const s = 1 + (fx.peak - 1) * p;
		const q = 0.12 * (1 - p);
		return { sx: s * (1 - q), sy: s * (1 + q), y: -fx.lift * p, rotation: fx.tilt * side * p, alpha: 1 };
	}
	u -= fx.riseMs;
	// Suspendue : on la lit.
	if (u < fx.hangMs) {
		const f = Math.sin(Math.PI * (u / fx.hangMs)) * 0.02;
		return { sx: fx.peak + f, sy: fx.peak + f, y: -fx.lift, rotation: fx.tilt * side, alpha: 1 };
	}
	u -= fx.hangMs;
	// Elle retombe DANS le plateau et s'y résorbe, OPAQUE jusqu'au bout : aucun
	// fondu croisé avec le symbole suivant.
	if (u < fx.fallMs) {
		const p = easeIn(u / fx.fallMs);
		const s = fx.peak + (fx.fallTo - fx.peak) * p;
		return {
			sx: s * (1 - 0.06 * p),
			sy: s * (1 + 0.06 * p),
			y: -fx.lift * (1 - p),
			rotation: fx.tilt * side * (1 - p),
			alpha: 1 - clamp((p - 0.85) / 0.15),
		};
	}
	u -= fx.fallMs;
	// Le nouveau symbole tombe d'au-dessus de sa case, s'écrase au contact, se pose.
	if (u < fx.arriveMs) {
		const v = u / fx.arriveMs;
		const contact = 0.42;
		if (v < contact) {
			const f = v / contact;
			const stretch = 0.08 * f;
			return { sx: 1 - stretch, sy: 1 + stretch, y: -fx.drop * (1 - f * f), rotation: 0, alpha: clamp(v / 0.1) };
		}
		const d = (v - contact) / (1 - contact);
		const k = fx.squash * Math.cos(d * Math.PI * 1.5) * (1 - d) ** 2;
		return { sx: 1 + k, sy: 1 - k, y: 0, rotation: 0, alpha: 1 };
	}
	return RAGE_REST;
};
