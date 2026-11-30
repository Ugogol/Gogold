import { stateBetDerived } from 'state-shared';

/**
 * POUVOIR EN COURS (Rage, Wild Surf, Wild Split) — et son accélération.
 *
 * Pendant un pouvoir, un clic ou Espace (`PowerSkip`) ferme l'annonce et joue
 * la suite `POWER_SKIP_PACE` fois plus vite. Seul le RYTHME change : chaque
 * étape est jouée, dans l'ordre, avec les données du Book. Le turbo du SDK
 * s'applique en plus.
 */
export const POWER_SKIP_PACE = 4;

export const statePower = $state({ active: false, skip: false });

let skipWaiters: (() => void)[] = [];

/** Rythme des animations de pouvoir : turbo du SDK × accélération demandée. */
export const powerPace = () => stateBetDerived.timeScale() * (statePower.skip ? POWER_SKIP_PACE : 1);

export const startPower = () => {
	statePower.active = true;
	statePower.skip = false;
};

export const endPower = () => {
	statePower.active = false;
	statePower.skip = false;
	skipWaiters = [];
};

/** Le joueur demande d'accélérer : réveille ce qui attend (l'annonce). */
export const skipPower = () => {
	if (!statePower.active || statePower.skip) return;
	statePower.skip = true;
	const waiters = skipWaiters;
	skipWaiters = [];
	waiters.forEach((resolve) => resolve());
};

/** Résolue dès que le joueur accélère (immédiatement si c'est déjà fait). */
export const waitPowerSkip = () =>
	new Promise<void>((resolve) => {
		if (statePower.skip) resolve();
		else skipWaiters.push(resolve);
	});
