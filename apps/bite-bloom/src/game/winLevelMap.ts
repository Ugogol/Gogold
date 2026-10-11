/**
 * Niveaux de gain — table de PRÉSENTATION indexée par le niveau du Book.
 *
 * ── LE NIVEAU VIENT DU MATH, PAS D'UN SEUIL FRONTEND ────────────────────────
 * `setWin` et `freeSpinEnd` portent un champ `winLevel`, exactement comme dans
 * `apps/lines`. Les books générés en contiennent de 2 à 9. Le frontend ne
 * compare donc AUCUN montant à AUCUN seuil : il lit le niveau et choisit la
 * présentation correspondante.
 *
 * C'est la différence entre configurer un affichage et décider d'un résultat.
 * Déduire « ceci est un big win » d'un multiplicateur reviendrait à réinventer
 * une règle que le Math possède déjà, avec le risque qu'elles divergent.
 *
 * ── `sound` SUIT LE MÊME PRINCIPE ───────────────────────────────────────────
 * Le jingle de gain est choisi par le NIVEAU, pas par le montant. Le pack livre
 * cinq paliers (`win_small` à `win_max`) et prévient de ne jamais les déclencher
 * ensemble : un seul par gain, celui que le niveau désigne.
 *
 * ── `text: null` SIGNIFIE « PAS DE PANNEAU » ────────────────────────────────
 * Les petits gains n'interrompent pas le jeu. Seuls les niveaux porteurs d'un
 * texte ouvrent le panneau, et `presentDuration` dit combien de temps il tient
 * l'écran — décompte compris.
 *
 * Les durées croissent fortement avec le palier — un Max Win doit se savourer :
 * big 7,5 s, super 8,5 s, mega 10 s, epic 12 s, max 16 s. Les gros gains n'ont
 * plus de jingle propre (retiré à la demande) : seulement le tic du décompte et
 * le son de fin (`win_end`). Les durées sont en MILLISECONDES — `lines`
 * passe par `constants-shared/time`, que cette app n'a pas en dépendance, et
 * ajouter un package entier pour la constante 1000 serait disproportionné.
 */
export const winLevelMap = {
	1: { level: 1, alias: 'zero', type: 'small', text: null, presentDuration: 0, sound: null },
	2: { level: 2, alias: 'standard', type: 'small', text: null, presentDuration: 0, sound: null },
	3: { level: 3, alias: 'small', type: 'small', text: null, presentDuration: 0, sound: null },
	4: { level: 4, alias: 'nice', type: 'medium', text: null, presentDuration: 0, sound: 'win_end' },
	5: { level: 5, alias: 'substantial', type: 'medium', text: null, presentDuration: 0, sound: 'win_end' },
	6: { level: 6, alias: 'big', type: 'big', text: 'BIG WIN', presentDuration: 7500, sound: null },
	7: { level: 7, alias: 'super', type: 'big', text: 'SUPER WIN', presentDuration: 8500, sound: null },
	8: { level: 8, alias: 'mega', type: 'big', text: 'MEGA WIN', presentDuration: 10000, sound: null },
	9: { level: 9, alias: 'epic', type: 'big', text: 'EPIC WIN', presentDuration: 12000, sound: null },
	10: { level: 10, alias: 'max', type: 'big', text: 'MAX WIN', presentDuration: 16000, sound: null },
} as const;

export type WinLevelMap = typeof winLevelMap;
export type WinLevel = keyof typeof winLevelMap;
export type WinLevelData = WinLevelMap[WinLevel];
export type WinLevelAlias = WinLevelData['alias'];

/**
 * Données de présentation pour un niveau de Book. Retourne `undefined` si le
 * niveau est inconnu — mieux vaut ne rien présenter qu'inventer un panneau.
 */
export const winLevelDataFor = (winLevel: number): WinLevelData | undefined =>
	winLevelMap[winLevel as WinLevel];
