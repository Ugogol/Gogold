export type EmitterEventModal =
	| { type: 'soundPressGeneral' }
	| { type: 'buyBonusConfirm' }
	| { type: 'bet' }
	| { type: 'autoBet' };

/**
 * [DIVERGENCE GOGOLD] Ce que reçoit le contenu de modale d'achat propre au jeu
 * (`Modals` → `buyBonus`) : les modes achetables et la sélection, qui ouvre la
 * confirmation du SDK.
 */
export type BuyBonusContent = {
	list: import('state-shared').BetModeData[];
	/** Modes à activer (`type: 'activate'`), affichés par le SDK dans le même panneau. */
	activateList: import('state-shared').BetModeData[];
	select: (mode: string) => void;
};
