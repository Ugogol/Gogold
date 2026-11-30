import { stateConfig, stateI18nDerived, stateUrlDerived } from 'state-shared';

// [DIVERGENCE GOGOLD] Mode social (règle Engine #77) : l'URL (`social=true`) OU
// la juridiction (`socialCasino`) — l'URL seule laissait BET / BUY BONUS /
// PAYTABLE quand Stake.US ne le signale que par la juridiction.
const social = () => stateUrlDerived.social() || Boolean(stateConfig.jurisdiction?.socialCasino);

export const i18nDerived = {
	audio: () => stateI18nDerived.translate('AUDIO'),
	balance: () => stateI18nDerived.translate('BALANCE'),
	win: () => stateI18nDerived.translate('WIN'),
	bet: () => social() ? 'SPIN' : stateI18nDerived.translate('BET'),
	stop: () => stateI18nDerived.translate('STOP'),
	buyBonus: () => social() ? 'PLAY BONUS' : stateI18nDerived.translate('BUY BONUS'),
	disable: () => stateI18nDerived.translate('DISABLE'),
	freeSpins: () => stateI18nDerived.translate('FREE SPINS'),
	//
	decrease: () => stateI18nDerived.translate('-'),
	increase: () => stateI18nDerived.translate('+'),
	menu: () => stateI18nDerived.translate('MENU'),
	turbo: () => stateI18nDerived.translate('TURBO'),
	autoSpin: () => stateI18nDerived.translate('AUTO SPIN'),
	// [DIVERGENCE GOGOLD] « pay » est réservé en mode social (règle Engine #77).
	payTable: () => (social() ? 'WIN TABLE' : stateI18nDerived.translate('PAYTABLE')),
	info: () => stateI18nDerived.translate('INFO'),
	settings: () => stateI18nDerived.translate('SETTINGS'),
	soundOn: () => stateI18nDerived.translate('SOUND ON'),
	soundOff: () => stateI18nDerived.translate('SOUND OFF'),
	menuExit: () => stateI18nDerived.translate('EXIT'),
};
