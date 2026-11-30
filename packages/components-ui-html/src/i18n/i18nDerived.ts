import { stateConfig, stateI18nDerived, stateUrlDerived } from 'state-shared';

// [DIVERGENCE GOGOLD] Vocabulaire social (`social=true`, règles Engine #77) pour
// les libellés qui emploient un mot réservé — même procédé que
// `components-ui-pixi/src/i18n/i18nDerived.ts` (`bet`, `buyBonus`). Le mode
// social vient de l'URL OU de la juridiction (`socialCasino`), comme dans le jeu.
const social = () => stateUrlDerived.social() || Boolean(stateConfig.jurisdiction?.socialCasino);

export const i18nDerived = {
	bet: () => (social() ? 'PLAY' : stateI18nDerived.translate('BET')),
	max: () => stateI18nDerived.translate('MAX'),
	betMenu: () => (social() ? 'PLAY AMOUNT' : stateI18nDerived.translate('BET MENU')),
	selectYourBet: () => (social() ? 'SELECT YOUR PLAY AMOUNT' : stateI18nDerived.translate('SELECT YOUR BET')),
	confirm: () => stateI18nDerived.translate('CONFIRM'),
	masterVolume: () => stateI18nDerived.translate('MASTER VOLUME'),
	musicVolume: () => stateI18nDerived.translate('MUSIC VOLUME'),
	soundEffectVolume: () => stateI18nDerived.translate('SOUND EFFECT VOLUME'),
	autoSpins: () => stateI18nDerived.translate('AUTO SPINS'),
	numberOfRounds: () => stateI18nDerived.translate('NUMBER OF ROUNDS'),
	advanced: () => stateI18nDerived.translate('ADVANCED'),
	singleWinLimit: () => stateI18nDerived.translate('SINGLE WIN LIMIT'),
	lossLimit: () => stateI18nDerived.translate('LOSS LIMIT'),
	startAutoplay: () => stateI18nDerived.translate('START AUTOPLAY'),
	notification: () => stateI18nDerived.translate('NOTIFICATION'),
	autoSpinsStopInfo: () => stateI18nDerived.translate('AUTO PLAY HAS STOPPED DUE TO'),
	insufficientFunds: () =>
		social()
			? 'NOT ENOUGH BALANCE FOR THIS PLAY. PLEASE GET COINS OR LOWER THE PLAY AMOUNT.'
			: stateI18nDerived.translate('INSUFFICIENT FUNDS TO PLACE THIS BET. PLEASE ADD FUNDS TO YOUR ACCOUNT OR LOWER THE BET LEVEL.'),
	lossLimitReached: () => stateI18nDerived.translate('LOSS LIMIT REACHED'),
	singleWinLimitReached: () => stateI18nDerived.translate('SINGLE WIN LIMIT REACHED'),
	settings: () => stateI18nDerived.translate('SETTINGS'),
};
