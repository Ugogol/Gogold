// Types de la livraison DA v2 (`folletsPhaseOne.mjs`), limités à ce que le jeu appelle.
export type EyeReaction = 'blink' | 'widen' | 'dilate' | 'stareCamera' | 'eclipse';

export function addPhaseOneEyeReactions<T extends { update: (seconds: number) => unknown }>(
	existing: T,
	skeleton: unknown,
	spine?: unknown,
): T & {
	react: (name: EyeReaction | null) => void;
	look: (column: 3 | 4 | 5 | null) => void;
	clearEyeReaction: (duration?: number, onlyLook?: boolean) => void;
};
