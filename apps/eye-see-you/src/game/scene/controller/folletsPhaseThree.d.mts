// Types de la livraison DA v2 (`folletsPhaseThree.mjs`), limités à ce que le jeu appelle.
export type StareCue = 'open' | 'hold' | 'closeSlow' | 'closeSnap' | 'clear' | null;

export const stareDurations: Readonly<{ stareOpen: number; stareHold: number; stareCloseSlow: number; stareCloseSnap: number }>;

export function addFaceAFaceVisuals<T extends { update: (seconds: number) => unknown }>(
	existing: T,
	skeleton: unknown,
	spine?: unknown,
): T & {
	stare: (mode: StareCue, options?: { mix?: number }) => void;
	readonly stareState: { clip: string | null; time: number; terminal: boolean } | null;
};
