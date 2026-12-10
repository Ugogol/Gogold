import { Tween } from 'svelte/motion';
import { cubicOut } from 'svelte/easing';

import { IMPACT_IMPULSE, SYMBOL_SIZE } from './constants';

/**
 * ONDE D'IMPACT — un follet frappe sa case : les symboles autour s'écartent de
 * quelques unités au passage de l'onde, puis reviennent. Simple décalage de
 * position (`ReelSymbol`) : les dessins restent nets, aucun filtre. Une onde à la
 * fois, la dernière (les impacts sont espacés de ~0,9 s).
 */
const wave = new Tween(1, { duration: IMPACT_IMPULSE.ms, easing: cubicOut });
const origin = $state({ reel: -1, row: -1 });

/** `row` : format du book, comme `impact`. */
export const impulseAt = (reel: number, row: number) => {
	origin.reel = reel;
	origin.row = row;
	wave.set(0, { duration: 0 });
	wave.target = 1;
};

/** Décalage d'une case (unités du plateau), nul au repos. `y` : centre de la case. */
export const impulseOffset = (reel: number, y: number) => {
	const t = wave.current;
	if (t >= 1 || origin.reel < 0) return { x: 0, y: 0 };
	const dx = reel - origin.reel;
	const dy = y / SYMBOL_SIZE + 0.5 - origin.row;
	const distance = Math.hypot(dx, dy);
	if (distance < 0.3 || distance > IMPACT_IMPULSE.reach + 0.5) return { x: 0, y: 0 };
	// Crête de l'onde : elle passe à `distance` quand t × portée l'atteint.
	const crest = 1 - Math.min(1, Math.abs(distance - t * IMPACT_IMPULSE.reach) / 0.9);
	const push = (IMPACT_IMPULSE.amplitude * crest * crest * (3 - 2 * crest)) / Math.max(1, distance * 0.8);
	return { x: (dx / distance) * push, y: (dy / distance) * push };
};
