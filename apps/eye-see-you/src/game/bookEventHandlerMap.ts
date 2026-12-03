import _ from 'lodash';

import { recordBookEvent, checkIsMultipleRevealEvents, type BookEventHandlerMap } from 'utils-book';
import { stateBet, stateUi } from 'state-shared';
import { sequence } from 'utils-shared/sequence';

import { eventEmitter } from './eventEmitter';
import { playBookEvent } from './utils';
import { isLocalBookMode } from './devBookMode';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import type { BookEvent, BookEventOfType, BookEventContext } from './typesBookEvent';
import type { Position } from './types';
import config from './config';

/**
 * EYE SEE YOU — SQUELETTE. Repris d'`apps/lines`, réduit à ce que le jeu
 * affiche aujourd'hui : rouleaux, voies gagnantes, gains, compteur de free
 * spins de l'UI Stake. Les sons, transitions et écrans d'intro du sample sont
 * retirés avec ses assets ; ils reviendront avec ceux du jeu.
 *
 * Les pouvoirs (Braise, Scission, Contrechamp) arriveront par leurs propres
 * bookEvents, produits par le Math — jamais décidés ici.
 */

const animateSymbols = async ({ positions }: { positions: Position[] }) => {
	eventEmitter.broadcast({ type: 'boardShow' });
	await eventEmitter.broadcastAsync({
		type: 'boardWithAnimateSymbols',
		symbolPositions: positions,
	});
};

const showFreeSpinCounter = (current: number | undefined, total: number) => {
	stateUi.freeSpinCounterShow = true;
	if (current !== undefined) stateUi.freeSpinCounterCurrent = current;
	stateUi.freeSpinCounterTotal = total;
};

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	reveal: async (bookEvent: BookEventOfType<'reveal'>, { bookEvents }: BookEventContext) => {
		const isBonusGame = checkIsMultipleRevealEvents({ bookEvents });
		if (isBonusGame) {
			eventEmitter.broadcast({ type: 'stopButtonEnable' });
			// Progression du round enregistrée côté RGS, pour la reprise (`/bet/event`).
			// Sauté en mode local `?book=true` (DEV) : aucun RGS à qui l'envoyer.
			if (!isLocalBookMode()) recordBookEvent({ bookEvent });
		}

		stateGame.gameType = bookEvent.gameType;
		await stateGameDerived.enhancedBoard.spin({
			revealEvent: bookEvent,
			paddingBoard: config.paddingReels[bookEvent.gameType],
		});
	},
	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		await sequence(bookEvent.wins, async (win) => {
			await animateSymbols({ positions: win.positions });
		});
	},
	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
	},
	freeSpinTrigger: async (bookEvent: BookEventOfType<'freeSpinTrigger'>) => {
		await animateSymbols({ positions: bookEvent.positions });
		stateGame.gameType = 'freegame';
		showFreeSpinCounter(undefined, bookEvent.totalFs);
	},
	freeSpinRetrigger: async (bookEvent: BookEventOfType<'freeSpinRetrigger'>) => {
		await animateSymbols({ positions: bookEvent.positions });
		stateUi.freeSpinCounterTotal = bookEvent.totalFs;
	},
	updateFreeSpin: async (bookEvent: BookEventOfType<'updateFreeSpin'>) => {
		showFreeSpinCounter(bookEvent.amount + 1, bookEvent.total);
	},
	freeSpinEnd: async () => {
		stateGame.gameType = 'basegame';
		stateUi.freeSpinCounterShow = false;
	},
	setWin: async () => {
		// Le montant est porté par `setTotalWin` ; l'écran de gain viendra avec la DA.
	},
	finalWin: async () => {
		// Rien à afficher de plus : le gain total est déjà posé.
	},
	// Reprise d'un round interrompu : on rejoue seulement l'état utile du bonus.
	createBonusSnapshot: async (bookEvent: BookEventOfType<'createBonusSnapshot'>) => {
		const { bookEvents } = bookEvent;

		function findLastBookEvent<T>(type: T) {
			return _.findLast(bookEvents, (bookEvent) => bookEvent.type === type) as
				| BookEventOfType<T>
				| undefined;
		}

		const lastFreeSpinTriggerEvent = findLastBookEvent('freeSpinTrigger' as const);
		const lastUpdateFreeSpinEvent = findLastBookEvent('updateFreeSpin' as const);
		const lastSetTotalWinEvent = findLastBookEvent('setTotalWin' as const);

		if (lastFreeSpinTriggerEvent) await playBookEvent(lastFreeSpinTriggerEvent, { bookEvents });
		if (lastUpdateFreeSpinEvent) playBookEvent(lastUpdateFreeSpinEvent, { bookEvents });
		if (lastSetTotalWinEvent) playBookEvent(lastSetTotalWinEvent, { bookEvents });
	},
};
