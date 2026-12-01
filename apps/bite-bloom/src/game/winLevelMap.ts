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
 * big 8,5 s, super 10,5 s, mega 12,5 s, epic 15 s, max 18,5 s (plus si chaque
 * tranche de décompte tombe sous `WIN_PANEL.climb.minSliceMs`). Les gros gains n'ont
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
	6: { level: 6, alias: 'big', type: 'big', text: 'BIG WIN', presentDuration: 8500, sound: null },
	7: { level: 7, alias: 'super', type: 'big', text: 'SUPER WIN', presentDuration: 10500, sound: null },
	8: { level: 8, alias: 'mega', type: 'big', text: 'MEGA WIN', presentDuration: 12500, sound: null },
	9: { level: 9, alias: 'epic', type: 'big', text: 'EPIC WIN', presentDuration: 15000, sound: null },
	10: { level: 10, alias: 'max', type: 'big', text: 'MAX WIN', presentDuration: 18500, sound: null },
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

/**
 * SEUILS D'ENTRÉE des paliers de gros gain, en multiples de la mise — RECOPIÉS
 * de `get_win_level` du Math SDK (`math/src/config/config.py`) : `standard`
 * pour le gain d'un spin (`setWin`, `wincap`), `endFeature` pour le total d'un
 * Bonus (`freeSpinEnd`). Le Max est le plafond du jeu (`MAX_WIN_MULTIPLIER`).
 *
 * Ils ne décident RIEN : le palier final reste le `winLevel` du Book. Ils
 * disent seulement où le décompte du panneau ralentit et marque une pause
 * avant de passer au palier suivant (`WinPanel`). À resynchroniser si le Math
 * change ses tables.
 */
export type WinLevelKey = 'standard' | 'endFeature';
export const WIN_TIER_ENTRY: Record<WinLevelKey, { super: number; mega: number; epic: number }> = {
	standard: { super: 30, mega: 50, epic: 100 },
	endFeature: { super: 100, mega: 500, epic: 2000 },
};
