import _ from 'lodash';

import { stateBet } from 'state-shared';
import { checkIsMultipleRevealEvents } from 'utils-book';
import { createPrimaryMachines, createIntermediateMachines, createGameActor } from 'utils-xstate';

import type { RgsBet } from './typesBookEvent';
import { stateXstateDerived } from './stateXstate';
import { playBet, convertToResumableBet } from './utils';
import { stateGameDerived } from './stateGame.svelte';

/**
 * Machine de pari — reprise d'`apps/lines`, sans écart.
 *
 * C'est elle que pilotent les boutons de l'UI Stake : `bet` → requête RGS →
 * `playBet` rejoue le Book reçu avec le même `bookEventHandlerMap` que le
 * panneau de debug. Aucun résultat n'est décidé ici, pas plus qu'ailleurs.
 *
 * Écart unique : pas de `preSpin` à padding. `apps/lines` fait tourner ses
 * rouleaux à vide pendant la requête ; une grille en cascade n'a pas de
 * rouleau à faire tourner, la chute se joue au `reveal`.
 */
const primaryMachines = createPrimaryMachines<RgsBet>({
	onResumeGameActive: (betToResume) => convertToResumableBet(betToResume),
	onResumeGameInactive: (betToResume) => {
		const lastRevealEvent = _.findLast(
			betToResume.state,
			(bookEvent) => bookEvent?.type === 'reveal',
		);

		if (lastRevealEvent) stateGameDerived.enhancedBoard.settle(lastRevealEvent.board);
	},
	onNewGameStart: async () => {
		if ((stateBet.isTurbo && stateXstateDerived.isAutoBetting()) || stateBet.isSpaceHold) return;
		stateBet.winBookEventAmount = 0;
	},
	onNewGameError: () => stateGameDerived.enhancedBoard.settle(),
	onPlayGame: async (bet) => await playBet(bet),
	checkIsBonusGame: (bet) => checkIsMultipleRevealEvents({ bookEvents: bet.state }),
});

const intermediateMachines = createIntermediateMachines(primaryMachines);

export const gameActor = createGameActor(intermediateMachines);
