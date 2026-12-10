import { Tween } from 'svelte/motion';

import type { PowerName } from './typesBookEvent';

/**
 * AURA D'ARRIVÉE — avant qu'un follet touche sa case, la case s'allume dans la
 * couleur de son pouvoir : le joueur devine où il va et ce qu'il va faire
 * (`CellAura.svelte`). Les cases sont celles des impacts du book (`powers`) :
 * l'aura annonce, elle ne décide rien. Elle s'éteint à l'impact.
 *
 * Lignes au format du book (0 = padding haut), comme `winInfo`.
 */
export type CellAura = { id: string; reel: number; row: number; power: PowerName; at: number };

export const stateAura = $state({ cells: [] as CellAura[] });

export const showAuras = (auras: Omit<CellAura, 'at'>[]) => {
	const at = performance.now();
	stateAura.cells = [...stateAura.cells, ...auras.map((aura) => ({ ...aura, at }))];
};

export const clearAura = (id: string) => {
	stateAura.cells = stateAura.cells.filter((aura) => aura.id !== id);
};

export const clearAuras = () => {
	stateAura.cells = [];
};

/**
 * Marques de lecture de Contrechamp (sceaux de C5, chevrons) : pleines tant que
 * le spin se joue, elles s'effacent à la fin du round (`finalWin`) au lieu de
 * rester allumées sur le plateau au repos.
 */
export const powerMarks = { alpha: new Tween(1, { duration: 450 }) };
