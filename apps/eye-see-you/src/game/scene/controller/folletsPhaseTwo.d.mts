// Types de la livraison DA v2 (`folletsPhaseTwo.mjs`), limités à ce que le jeu appelle.
import type { EyeReaction } from './folletsPhaseOne.mjs';

export function addPhaseTwoBonus<T extends { update: (seconds: number) => unknown }>(
	existing: T,
	skeleton: unknown,
	tones: unknown,
	spine?: unknown,
): Omit<T, 'react'> & {
	/** `ascend` rend sa durée (1,3 s). */
	react: (name: EyeReaction | 'ascend' | null) => number | void;
	notch: (count: 0 | 1 | 2 | 3, options?: { instant?: boolean }) => void;
	setEclipse: (active: boolean, options?: { duration?: number }) => void;
};
