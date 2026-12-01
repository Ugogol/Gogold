/**
 * État de la CONNEXION en cours — voir `WIN_FX`.
 *
 * `active`  une connexion est à l'écran : les symboles qui ne gagnent pas
 *           s'assombrissent. Levé par `boardWithAnimateSymbols`, baissé quand
 *           les cadres de gain partent (`winFramesHide`) ou au tour suivant.
 * `calm`    des hits ont eu lieu dans ce tirage : les symboles au repos restent
 *           immobiles (`WIN_FX.calm`). Levé avec `active`, baissé au tirage
 *           suivant (`reveal`) et au retour au repos du jeu (`IdleShowcase`).
 * `delays`  retard de la vague par case gagnante (`reel-row` du plateau, lignes
 *           paddées) — `WIN_FX.wave`. Une case présente gagne : elle ne
 *           s'assombrit pas en attendant son tour.
 *
 * Purement visuel : les cases viennent du Book, rien n'est décidé ici.
 */
export const stateWinFx = $state({
	active: false,
	calm: false,
	delays: {} as Record<string, number>,
});

export const winFxKey = (reel: number, row: number) => `${reel}-${row}`;
