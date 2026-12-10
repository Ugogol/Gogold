/**
 * Instant où chaque case du plateau s'est posée, pour caler la boucle de son
 * symbole (`components/SymbolIdleSync.svelte`).
 *
 * Le plateau rend chaque symbole deux fois (`BoardContext` repos et animé,
 * pattern d'`apps/lines`) : au passage en `win`, l'instance est RECRÉÉE dans
 * l'autre contexte. Une boucle qui repartirait de zéro sauterait de pose à
 * chaque gain. Chaque instance lit donc sa pose sur le temps écoulé depuis la
 * pose de la case : l'instance recréée montre la même pose.
 *
 * Clé : l'objet `ReelSymbol` du plateau (stable d'un spin à l'autre).
 */
const landed = new WeakMap<object, number>();

/** La case vient de se poser : sa boucle repart de la pose fixe. */
export const markLanded = (cell: object) => landed.set(cell, performance.now());

/** Instant (ms, `performance.now`) de la pose de la case. */
export const landedAt = (cell: object) => {
	let since = landed.get(cell);
	if (since === undefined) {
		since = performance.now();
		landed.set(cell, since);
	}
	return since;
};
