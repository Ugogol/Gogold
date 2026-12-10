// Types de la livraison (`follets.mjs`), limités à ce que le jeu appelle.
export type ScenePowerName = 'menthe' | 'corail' | 'bleu_or';
export type SceneImpact = { id: string | number; power: ScenePowerName; batch: number; x: number; y: number };
/** GOGOLD : un follet s'allume ; `step` = son rang dans l'activation (0, 1, 2…). */
export type SceneIgnition = SceneImpact & {
	wisp: string;
	step: number;
	/** GOGOLD : dernier allumage de l'activation (tous les follets sont allumés). */
	last: boolean;
};
/** GOGOLD : un follet quitte sa place vers sa case. */
export type SceneDeparture = SceneImpact & { wisp: string };

export function createStareBackController(
	background: unknown,
	config: unknown,
	options?: {
		overlay?: unknown;
		onImpact?: (impact: SceneImpact) => void;
		onIgnite?: (ignition: SceneIgnition) => void;
		onDepart?: (departure: SceneDeparture) => void;
		/** Écart entre deux allumages, en secondes ; 0 = comportement livré. */
		ignition?: number;
		/** Écart entre deux départs vers les cases, en secondes ; 0 = ensemble. */
		departure?: number;
		/** Temps où tous les follets restent allumés ensemble avant le premier départ (s). */
		hold?: number;
		spine?: unknown;
	},
): {
	activate: (
		power: ScenePowerName,
		cells: { id?: string | number; x: number; y: number; eye?: 'gauche' | 'droit' }[],
	) => number;
	/** Pose de pouvoir visée par œil (`[x, y]` en coordonnées oracle), relayée par les couches P1–P3. */
	setPower: (
		power: ScenePowerName,
		targets?: { gauche?: [number, number]; droit?: [number, number]; commun?: [number, number] },
	) => number;
	release: () => void;
	/** `eyesSeconds` : GOGOLD, pas de temps des yeux seuls (regard tenu). */
	update: (seconds: number, eyesSeconds?: number) => void;
	/** GOGOLD : règle à chaud `ignition`, `departure` et `hold` des follets pris ensuite. */
	pace: (options: { ignition?: number; departure?: number; hold?: number }) => void;
	/** GOGOLD : 0 = flottement livré, 1 = follets au repos immobiles (bait d'anticipation). */
	still: (amount: number) => void;
	readonly busy: boolean;
};
