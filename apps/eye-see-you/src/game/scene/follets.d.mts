// Types de la livraison (`follets.mjs`), limités à ce que le jeu appelle.
export type ScenePowerName = 'menthe' | 'corail' | 'bleu_or';
export type SceneImpact = { id: string | number; power: ScenePowerName; batch: number; x: number; y: number };

export function createStareBackController(
	background: unknown,
	config: unknown,
	options?: { overlay?: unknown; onImpact?: (impact: SceneImpact) => void; spine?: unknown },
): {
	activate: (
		power: ScenePowerName,
		cells: { id?: string | number; x: number; y: number; eye?: 'gauche' | 'droit' }[],
	) => number;
	release: () => void;
	update: (seconds: number) => void;
	readonly busy: boolean;
};
