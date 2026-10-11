import _ from 'lodash';

import { stateBet, stateBetDerived } from 'state-shared';
import { waitForTimeout } from 'utils-shared/wait';
import type { BookEventHandlerMap } from 'utils-book';

import { eventEmitter } from './eventEmitter';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import type { BookEvent, BookEventOfType, BookEventContext } from './typesBookEvent';
import type { Position } from './types';
import { winLevelDataFor } from './winLevelMap';
import { WILD_MAX_CHARGE } from './config';
import { SYMBOL_NAMES, WILD_SYMBOL_NAMES } from './constants';
import { playBookEvent } from './utils';

/**
 * Traduction bookEvent → emitterEvents.
 *
 * Aucun handler ne décide quoi que ce soit : les positions gagnantes, les
 * positions qui explosent et les symboles qui arrivent viennent tous du book.
 * Le frontend ne cherche aucun cluster.
 *
 * Les events du contrat encore sans handler (`wildFeature`, `freeSpin*`…)
 * arriveront avec leurs mécaniques. Le map Stake
 * n'est pas exhaustif : un event sans handler ne casse rien.
 */
/**
 * Contrôle de COHÉRENCE DE FIXTURE, développement uniquement.
 *
 * La destination du Wild doit faire partie des cases libérées par la connexion
 * qui vient d'être résolue. Ce n'est pas un moteur de règles : rien n'est
 * décidé, calculé ni corrigé ici — on signale une fixture ou un payload
 * incohérent, et le playback continue.
 *
 * Vite replie `import.meta.env.DEV` à `false` en production : la fonction y
 * devient un corps vide que Rollup élimine.
 */
const assertWildDestinationIsReleased = (
	bookEvent: BookEventOfType<'wildMove'>,
	bookEvents: BookEvent[],
) => {
	if (!import.meta.env.DEV) return;

	const previous = bookEvents.slice(0, bookEvents.indexOf(bookEvent));
	const lastWinInfo = _.findLast(previous, (event) => event.type === 'winInfo') as
		| BookEventOfType<'winInfo'>
		| undefined;

	if (!lastWinInfo) return;

	const released = _.flatten(lastWinInfo.wins.map((win) => win.positions));
	const isReleased = released.some(
		(position) => position.reel === bookEvent.to.reel && position.row === bookEvent.to.row,
	);

	if (!isReleased) {
		console.error(
			'wildMove : destination hors des cases libérées par la connexion.',
			{ to: bookEvent.to, released },
		);
	}
};

/**
 * Mise en évidence de cases, reprise de `apps/cluster`.
 *
 * Les cases sont DÉDOUBLONNÉES avant d'être animées. Un `winInfo` peut citer la
 * même case dans deux connexions : le Wild qui complète deux groupes à la fois
 * appartient légitimement aux deux, et les books Math en produisent. Sans ce
 * filtre, deux attentes viseraient le même symbole, la seconde écraserait le
 * `oncomplete` de la première, et le playback se figerait — constaté.
 *
 * Ce n'est pas une correction de Book : aucune connexion, aucun montant, aucune
 * position n'est modifié. Une case ne peut simplement pas s'allumer deux fois.
 */
const animateSymbols = async ({ positions }: { positions: Position[] }) => {
	eventEmitter.broadcast({ type: 'boardShow' });
	await eventEmitter.broadcastAsync({
		type: 'boardWithAnimateSymbols',
		symbolPositions: _.uniqWith(positions, _.isEqual),
	});
};

/**
 * ── ORDRE DE LECTURE : EFFACEMENT → WILD → CASCADE ──────────────────────────
 *
 * Le Book range `wildMove` AVANT le `tumbleBoard` qui efface la connexion et
 * fait tomber les nouveaux symboles. Joué dans cet ordre, le Wild s'envolait
 * alors que les symboles connectés étaient encore à l'écran, et se posait sur
 * une case encore occupée.
 *
 * L'ordre d'AFFICHAGE est donc : la connexion disparaît, le Wild rejoint sa
 * case — désormais vide —, puis la cascade. Pour cela `wildMove` ne joue rien
 * quand un `tumbleBoard` le suit directement : il se met en attente, et c'est
 * `tumbleBoard` qui le joue entre l'effacement et la chute.
 *
 * Le RÉSULTAT ne change pas d'un symbole. Le Book décrit l'état APRÈS l'échange
 * Wild ↔ destination : la case de départ y figure parmi `explodingSymbols`, la
 * destination non (vérifié sur les 106 `wildMove` des books de dev). Avant
 * l'échange, c'est donc la destination qu'il faut effacer à l'écran, et la case
 * de départ qu'il faut épargner — elle porte encore le Wild. `clearedBeforeMove`
 * ne fait que cette transposition ; le plateau qui arrive au `boardSettle` est
 * exactement celui du Book.
 */
let pendingWildMove: BookEventOfType<'wildMove'> | null = null;

const samePosition = (a: Position, b: Position) => a.reel === b.reel && a.row === b.row;

const clearedBeforeMove = (exploding: Position[], move: BookEventOfType<'wildMove'>) =>
	exploding.map((position) => (samePosition(position, move.from) ? move.to : position));

const playWildMove = async (bookEvent: BookEventOfType<'wildMove'>) => {
	eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_hop' });
	await eventEmitter.broadcastAsync({
		type: 'boardWildMove',
		from: bookEvent.from,
		to: bookEvent.to,
		charge: bookEvent.charge,
	});
	// L'éclosion du bourgeon a ses propres sons, joués par `ChargeMeter` au
	// rythme de son animation (départ de l'étincelle, ouverture).
	eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_land' });

	// Appât : le plateau s'approche à chaque charge — voir `WildTension`. À une
	// charge du Bonus, la phrase d'anticipation annonce la transe.
	if (bookEvent.charge === WILD_MAX_CHARGE - 1) {
		// 3e CONNEXION — moment de tension ATTENDU : le jeu retient son souffle
		// sur le Wild avant de reprendre. C'est l'appât du Bonus.
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_anticipation' });
		await eventEmitter.broadcastAsync({ type: 'wildChargeBait', charge: bookEvent.charge, at: bookEvent.to });
	} else if (bookEvent.charge > 0) {
		eventEmitter.broadcast({ type: 'wildChargeBait', charge: bookEvent.charge, at: bookEvent.to });
	}
};

/**
 * Super Bonus en cours — choisit la musique intense. Le drapeau vient du Book
 * (`freeSpinTrigger.super`) ; il n'est qu'un souvenir pour les `reveal` qui
 * suivent, remis à zéro à la sortie du Bonus.
 */
let superBonus = false;

/**
 * Le prochain `updateGrid` est la grille DOUBLÉE de l'entrée en Super Bonus —
 * annoncée par le Math juste après `freeSpinTrigger`. Elle se joue en moment à
 * part : le joueur a cliqué, le x2 s'applique, puis le premier spin part.
 */
let superDoublePending = false;

/** Temps laissé pour lire la grille doublée avant le premier Free Spin. */
const SUPER_BONUS_DOUBLE_HOLD_MS = 1600;

/**
 * Dernier TOTAL de Free Spins lu dans le Book (`freeSpinTrigger.totalFs`,
 * `updateFreeSpin.total`). Il ne sert qu'à l'AFFICHAGE du retrigger : « +5 »
 * est l'écart entre deux totaux du Book, aucun tour n'est compté ici.
 */
let freeSpinTotal = 0;




const musicForMode = (gameType: string) => {
	if (gameType !== 'freegame') return 'music_base' as const;
	return superBonus ? ('music_bonus_intense' as const) : ('music_bonus' as const);
};

/**
 * Dernière grille de multiplicateurs reçue — pour ne jouer `multiplier_up` que
 * quand une case MONTE. Le Book renvoie la grille entière à chaque cascade, et
 * une grille remise à zéro ou inchangée ne doit pas sonner comme une hausse.
 */
let previousGrid: number[][] = [];

/**
 * Présentation d'un gain par son NIVEAU de Book : jingle, puis panneau attendu
 * si le niveau en porte un. Partagée par `setWin` et `freeSpinEnd` — comme
 * `apps/lines`, qui présente aussi le `winLevel` de `freeSpinEnd`. Retourne
 * `true` si un panneau a été joué.
 */
const presentWinLevel = async (amount: number, winLevel: number): Promise<boolean> => {
	const winLevelData = winLevelDataFor(winLevel);

	/* Un seul jingle par gain : celui que le niveau désigne, jamais plusieurs. */
	if (winLevelData?.sound) {
		eventEmitter.broadcast({ type: 'soundOnce', name: winLevelData.sound });
	}

	if (winLevelData?.text) {
		/*
		 * LE GAIN PASSE DEVANT — règle de mix du pack. Pendant un panneau,
		 * l'ambiance s'efface complètement et la musique recule : le jingle, le
		 * décompte et le montant qui défile doivent tenir l'écran seuls.
		 *
		 * LE FOND N'EST PAS REMONTÉ ICI. Les points de remise à plat sont le
		 * `reveal` du spin suivant et le `finalWin` de fin de pari — jamais la
		 * fin du panneau. Remonter ici faisait remonter puis redescendre le fond
		 * en moins d'un dixième de seconde quand un `freeSpinEnd` suivait, et ce
		 * va-et-vient s'entendait.
		 */
		eventEmitter.broadcast({ type: 'soundMix', level: 'win' });

		/*
		 * La boucle de décompte accompagne le panneau et s'arrête AVEC lui. Le
		 * pack insiste là-dessus : une boucle laissée ouverte continuerait sous
		 * le reste du jeu.
		 */
		await eventEmitter.broadcastAsync({
			type: 'winPanelShow',
			text: winLevelData.text,
			presentDuration: winLevelData.presentDuration,
			amount,
			alias: winLevelData.alias,
		});

		eventEmitter.broadcast({ type: 'soundOnce', name: 'win_end' });
	}
	return Boolean(winLevelData?.text);
};

/** Nom affiché du symbole visé par le Snake (« ORCHIDS »). */
const snakeSymbolName = (symbol: string) => {
	const name = SYMBOL_NAMES[symbol as keyof typeof SYMBOL_NAMES];
	// « Heart Leaf » → « HEART LEAVES », « Orchid » → « ORCHIDS ».
	return name ? name.toUpperCase().replace(/LEAF$/, 'LEAVE') + 'S' : 'ONE SYMBOL';
};

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	reveal: async (bookEvent: BookEventOfType<'reveal'>) => {
		stateGame.gameType = bookEvent.gameType;
		// Un déplacement en attente ne survit jamais à son spin.
		pendingWildMove = null;
		/*
		 * La musique suit le MODE, pas le spin : la relancer à chaque tour la
		 * ferait repartir de zéro. `players.music` est exclusif, rejouer la même
		 * piste ne la redémarre pas.
		 */
		eventEmitter.broadcast({ type: 'soundMusic', name: musicForMode(bookEvent.gameType) });
		/*
		 * Le début de spin est le point de remise à plat du mixage : quoi qu'il se
		 * soit passé au tour précédent, le fond repart à son niveau normal.
		 */
		eventEmitter.broadcast({ type: 'soundMix', level: 'play' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'spin_start' });
		/*
		 * Boucle de rouleaux pendant la chute, coupée à l'arrivée de la grille —
		 * règle du pack. Chaque colonne ajoute son propre arrêt, depuis
		 * `onReelStopping` (voir `stateGame`), comme dans `apps/lines`.
		 */
		eventEmitter.broadcast({ type: 'soundLoop', name: 'reel_loop' });
		// Pas de reels de padding à ce stade : le plateau du book est affiché tel quel.
		/*
		 * Entre deux Free Spins, le Wild garde sa case : s'il est déjà à l'écran
		 * EXACTEMENT là où le nouveau plateau du Book le repose, on l'épingle pour
		 * qu'il ne chute pas avec les rouleaux. Simple comparaison de cases lues
		 * sur le Book et l'écran — rien n'est décidé.
		 */
		const current = stateGameDerived.wildCell();
		const next = bookEvent.board
			.flatMap((reel, reelIndex) => reel.map((symbol, row) => ({ symbol, reel: reelIndex, row })))
			.find(({ symbol, row }) => row >= 1 && row <= 5 && WILD_SYMBOL_NAMES.has(symbol.name) && !symbol.temporary);
		if (bookEvent.gameType === 'freegame' && current && next && current.reel === next.reel && current.row === next.row) {
			stateGame.pinnedWild = { reel: next.reel, row: next.row, rawSymbol: next.symbol };
		}
		try {
			await stateGameDerived.enhancedBoard.spin({ revealEvent: bookEvent });
		} finally {
			stateGame.pinnedWild = null;
			// Dans le `finally` : un spin interrompu ne doit jamais laisser tourner
			// la boucle de rouleaux (voir aussi le filet de `Sound`).
			eventEmitter.broadcast({ type: 'soundStop', name: 'reel_loop' });
		}
	},

	/** Met en évidence les cases désignées par le Math. Il ne les cherche pas. */
	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		const positions = _.flatten(bookEvent.wins.map((win) => win.positions));

		/*
		 * Les cadres s'allument AVANT l'animation des symboles et restent posés
		 * pendant toute sa durée : c'est ce qui donne à lire la forme de la
		 * connexion. Ils sont retirés par `tumbleBoard`, au moment précis où les
		 * symboles concernés quittent le plateau.
		 */
		eventEmitter.broadcast({ type: 'winFramesShow', positions });
		/*
		 * UN son par connexion, pas un par case. Les 25 cases d'un gros cluster
		 * déclencheraient autant de voix simultanées : le pack l'interdit
		 * explicitement, et à l'oreille cela devient un bruit blanc.
		 *
		 * Un premium dans la connexion la fait sonner « premium » : c'est le
		 * symbole indiqué par le Book, pas une valeur estimée ici.
		 */
		const hasPremium = bookEvent.wins.some((win) => win.symbol.startsWith('H'));
		eventEmitter.broadcast({
			type: 'soundVariant',
			family: hasPremium ? 'premium_hit' : 'symbol_hit',
		});
		await animateSymbols({ positions });
	},

	/**
	 * Décomposition en étapes séquentielles, reprise de `apps/cluster` :
	 * le plateau normal se cache, le plateau de tumble prend le relais, explose,
	 * retire, fait chuter, puis reverse le résultat au plateau normal.
	 *
	 * Avec un `wildMove` en attente, l'effacement se joue d'abord sur le plateau
	 * normal, puis le Wild vole, et le plateau de tumble ne fait plus que retirer
	 * et faire chuter — voir `pendingWildMove`.
	 */
	tumbleBoard: async (bookEvent: BookEventOfType<'tumbleBoard'>) => {
		eventEmitter.broadcast({ type: 'winFramesHide' });

		eventEmitter.broadcast({ type: 'soundOnce', name: 'cascade_clear' });

		const wildMove = pendingWildMove;
		pendingWildMove = null;

		if (wildMove) {
			await eventEmitter.broadcastAsync({
				type: 'boardClearSymbols',
				positions: clearedBeforeMove(bookEvent.explodingSymbols, wildMove),
			});
			await playWildMove(wildMove);
		}

		eventEmitter.broadcast({ type: 'boardHide' });
		eventEmitter.broadcast({ type: 'tumbleBoardShow' });
		eventEmitter.broadcast({ type: 'tumbleBoardInit', addingBoard: bookEvent.newSymbols });
		await eventEmitter.broadcastAsync({
			type: 'tumbleBoardExplode',
			explodingPositions: bookEvent.explodingSymbols,
			instant: wildMove !== null,
		});
		eventEmitter.broadcast({ type: 'tumbleBoardRemoveExploded' });

		eventEmitter.broadcast({ type: 'soundOnce', name: 'cascade_fall' });
		await eventEmitter.broadcastAsync({ type: 'tumbleBoardSlideDown' });
		eventEmitter.broadcast({
			type: 'boardSettle',
			board: stateGameDerived
				.tumbleBoardCombined()
				.map((tumbleReel) => tumbleReel.map((tumbleSymbol) => tumbleSymbol.rawSymbol)),
		});
		eventEmitter.broadcast({ type: 'tumbleBoardReset' });
		eventEmitter.broadcast({ type: 'tumbleBoardHide' });

		eventEmitter.broadcast({ type: 'soundOnce', name: 'cascade_land' });
		eventEmitter.broadcast({ type: 'boardShow' });
		// Un Super Wild peut aussi tomber avec la cascade : même signal sonore qu'à
		// l'arrêt des rouleaux (voir `onSymbolLand` dans `stateGame`).
		if (
			stateGame.gameType !== 'freegame' &&
			bookEvent.newSymbols.some((reel) => reel.some((symbol) => symbol.name === 'SW'))
		) {
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_super_wild' });
		}
	},

	/**
	 * Déplacement du Wild vers la case que le Book lui désigne, et montée de sa
	 * charge. Le handler ne choisit ni la destination ni la charge : il les
	 * transmet.
	 *
	 * Placé entre la résolution de la connexion et le refill — la seule contrainte
	 * d'ordre certaine à ce stade (voir typesBookEvent.ts).
	 */
	wildMove: async (bookEvent: BookEventOfType<'wildMove'>, { bookEvents }: BookEventContext) => {
		assertWildDestinationIsReleased(bookEvent, bookEvents);

		// Suivi d'un `tumbleBoard` : c'est lui qui le jouera, après l'effacement.
		const next = bookEvents[bookEvents.indexOf(bookEvent) + 1];
		if (next?.type === 'tumbleBoard') {
			pendingWildMove = bookEvent;
			return;
		}

		await playWildMove(bookEvent);
	},

	/**
	 * État COMPLET de la grille de multiplicateurs, fourni par le Book.
	 *
	 * Le frontend ne calcule aucune progression : il affiche ce qu'il reçoit. La
	 * remise à zéro du Base Game n'est pas une décision d'ici non plus — c'est un
	 * `updateGrid` rempli de zéros que le Math envoie après le `reveal`.
	 */
	updateGrid: async (bookEvent: BookEventOfType<'updateGrid'>) => {
		const grid = bookEvent.gridMultipliers;
		const rose = grid.some((reel, reelIndex) =>
			reel.some((value, row) => value > (previousGrid[reelIndex]?.[row] ?? 0)),
		);
		previousGrid = grid;
		if (rose) eventEmitter.broadcast({ type: 'soundOnce', name: 'multiplier_up' });
		eventEmitter.broadcast({ type: 'multiplierGridShow' });

		if (superDoublePending) {
			// Le x2 du Super Bonus : onde dorée, puis la grille double CASE PAR CASE
			// en vague depuis le centre, puis un temps pour la lire avant le premier
			// Free Spin. Les valeurs viennent du Book.
			superDoublePending = false;
			eventEmitter.broadcast({ type: 'superBonusDouble' });
			await eventEmitter.broadcastAsync({ type: 'multiplierGridSweep', grid: bookEvent.gridMultipliers });
			await waitForTimeout(SUPER_BONUS_DOUBLE_HOLD_MS / stateBetDerived.timeScale());
			return;
		}
		eventEmitter.broadcast({ type: 'multiplierGridUpdate', grid: bookEvent.gridMultipliers });
	},

	freeSpinTrigger: async (bookEvent: BookEventOfType<'freeSpinTrigger'>) => {
		/* Le jingle d'entrée passe devant : le fond lui laisse la place. */
		eventEmitter.broadcast({ type: 'soundMix', level: 'transition' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'bonus_open' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_bonus_trigger' });
		superBonus = bookEvent.super === true;
		superDoublePending = superBonus;
		eventEmitter.broadcast({ type: 'soundVariant', family: 'vorax_bite' });
		await animateSymbols({ positions: bookEvent.positions });

		eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_bonus_transition' });
		eventEmitter.broadcast({ type: 'freeSpinIntroShow' });
		freeSpinTotal = bookEvent.totalFs;
		// C'est le joueur qui lance ses Free Spins — comme l'intro d'`apps/lines`.
		// UN SEUL écran : les tours gagnés, et pour le Super Bonus sa spécificité
		// juste en dessous. Le drapeau `super` vient du Book — rien n'est déduit.
		await eventEmitter.broadcastAsync({
			type: 'freeSpinIntroUpdate',
			totalFreeSpins: bookEvent.totalFs,
			waitForPress: true,
			superBonus: bookEvent.super === true,
		});
		stateGame.gameType = 'freegame';
		/*
		 * Le fond suit le MODE, et le mode change ICI — pas au `reveal` suivant.
		 * L'intro du Bonus dure plusieurs secondes : les laisser sur la musique du
		 * Base Game annonçait un changement qui ne s'entendait pas.
		 */
		eventEmitter.broadcast({ type: 'soundMusic', name: musicForMode('freegame') });
		eventEmitter.broadcast({ type: 'soundMix', level: 'play' });
		eventEmitter.broadcast({ type: 'freeSpinIntroHide' });

		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: 0,
			total: bookEvent.totalFs,
		});
	},

	/**
	 * Retrigger. `totalFs` est le NOUVEAU total, pas l'incrément : le frontend
	 * n'additionne rien. Comme le trigger, il arrive après la fin des cascades.
	 */
	freeSpinRetrigger: async (bookEvent: BookEventOfType<'freeSpinRetrigger'>) => {
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_extra_spins' });
		await animateSymbols({ positions: bookEvent.positions });

		const extraSpins = bookEvent.totalFs - freeSpinTotal;
		freeSpinTotal = bookEvent.totalFs;
		eventEmitter.broadcast({ type: 'freeSpinIntroShow' });
		await eventEmitter.broadcastAsync({
			type: 'freeSpinIntroUpdate',
			totalFreeSpins: bookEvent.totalFs,
			extraSpins: extraSpins > 0 ? extraSpins : undefined,
			// Le joueur relance lui-même la suite de son Bonus.
			waitForPress: true,
		});
		eventEmitter.broadcast({ type: 'freeSpinIntroHide' });

		eventEmitter.broadcast({ type: 'freeSpinCounterUpdate', total: bookEvent.totalFs });
	},

	/** Compteur. Les deux valeurs viennent du Book, rien n'est incrémenté ici. */
	updateFreeSpin: async (bookEvent: BookEventOfType<'updateFreeSpin'>) => {
		freeSpinTotal = bookEvent.total;
		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: bookEvent.amount,
			total: bookEvent.total,
		});
	},

	/**
	 * Sortie du Bonus : retour au mode Base, compteur masqué. Le montant est une
	 * donnée MOCK du book, aucun calcul.
	 */
	freeSpinEnd: async (bookEvent: BookEventOfType<'freeSpinEnd'>) => {
		eventEmitter.broadcast({ type: 'soundMix', level: 'transition' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'bonus_close' });
		/*
		 * Le TOTAL du Bonus porte son propre `winLevel` (jusqu'à 10, Max Win).
		 * Quand il mérite un panneau, c'est le grand écran de gain qui conclut
		 * le Bonus — décompte long, transe, pétales — au lieu du bandeau de
		 * 1,3 s. Sinon, bandeau « BONUS COMPLETE » comme avant.
		 */
		const presented = await presentWinLevel(bookEvent.amount, bookEvent.winLevel);
		if (!presented) {
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_bonus_end' });
			eventEmitter.broadcast({ type: 'freeSpinOutroShow' });
			await eventEmitter.broadcastAsync({
				type: 'freeSpinOutroCountUp',
				amount: bookEvent.amount,
			});
		}
		stateGame.gameType = 'basegame';
		/*
		 * Symétrique du trigger. Sans cela, la musique du Bonus tournait jusqu'au
		 * spin suivant — et indéfiniment si le joueur s'arrêtait là.
		 */
		superBonus = false;
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_return_base' });
		eventEmitter.broadcast({ type: 'soundMusic', name: 'music_base' });
		eventEmitter.broadcast({ type: 'soundMix', level: 'play' });
		eventEmitter.broadcast({ type: 'freeSpinOutroHide' });
		eventEmitter.broadcast({ type: 'freeSpinCounterHide' });
	},

	/**
	 * Reprise d'un Bonus interrompu — voir `convertToResumableBet`. Rejoue les
	 * derniers events d'état, repris d'`apps/lines`.
	 */
	createBonusSnapshot: async (bookEvent: BookEventOfType<'createBonusSnapshot'>) => {
		const { bookEvents } = bookEvent;
		const last = <T extends BookEvent['type']>(type: T) =>
			_.findLast(bookEvents, (event) => event.type === type) as BookEventOfType<T> | undefined;

		const trigger = last('freeSpinTrigger');
		const counter = last('updateFreeSpin');
		const totalWin = last('setTotalWin');
		const grid = last('updateGrid');

		if (trigger) await playBookEvent(trigger, { bookEvents });
		if (counter) playBookEvent(counter, { bookEvents });
		if (totalWin) playBookEvent(totalWin, { bookEvents });
		if (grid) playBookEvent(grid, { bookEvents });
	},

	/** Fin du pari : la grille est vidée et masquée, comme dans `apps/cluster`. */
	finalWin: async (bookEvent: BookEventOfType<'finalWin'>) => {
		/*
		 * Fin de pari : le fond revient à son niveau normal, quoi qu'il se soit
		 * passé. C'est l'autre point de remise à plat avec le `reveal`, et celui
		 * qui compte pour un joueur qui s'arrête juste après un gros gain.
		 */
		eventEmitter.broadcast({ type: 'soundMix', level: 'play' });
		eventEmitter.broadcast({ type: 'multiplierGridClear' });
		eventEmitter.broadcast({ type: 'multiplierGridHide' });
		// Le total final du pari, tel que le Book le donne.
		stateBet.winBookEventAmount = bookEvent.amount;

		// Le pari est clos : le plafond ne doit pas déteindre sur le suivant.
		stateGame.wincapReached = false;
	},

	/**
	 * Features Bonus — Rage, Wild Snake et Wild Split.
	 *
	 * Le handler ne décide rien : ni quelle feature, ni quelles cases, ni le
	 * nouveau plateau. Il transcrit ce que le Book donne et laisse la résolution
	 * normale reprendre ensuite. Aucun mode de jeu n'est créé : `gameType` reste
	 * `freegame` pendant toute la séquence.
	 *
	 * Les trois features sont traitées : Rage, Wild Snake, Wild Split.
	 */
	wildFeature: async (bookEvent: BookEventOfType<'wildFeature'>) => {
		if (bookEvent.feature === 'rage') {
			// Correspondance du site : Rage réveille Vorax, sur la phrase
			// d'anticipation.
			eventEmitter.broadcast({ type: 'soundVariant', family: 'vorax_wake' });
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sting_anticipation' });
			await eventEmitter.broadcastAsync({
				type: 'featureAnnounce',
				title: 'RAGE',
				subtitle: 'THE WILD JUMPS TO THE CENTRE\nAND THE WHOLE BOARD IS REDRAWN',
				art: 'rage-start',
			});

			// Repli AVANT le vol : la machine se ramasse pendant que le Wild
			// s'élance. C'est ce temps retenu qui donne du poids à l'impact — sans
			// lui, le recentrage n'est qu'un déplacement de plus.
			await eventEmitter.broadcastAsync({ type: 'featureWindUp', kind: 'rage' });

			// La charge n'est PAS une donnée de Rage : le Wild se déplace sans
			// gagner de connexion. On rejoue donc celle qu'il porte déjà — la lire
			// n'est pas une décision, c'est de l'affichage.
			const wild =
				stateGame.board[bookEvent.wildFrom.reel]?.reelState.symbols[bookEvent.wildFrom.row];

			await eventEmitter.broadcastAsync({
				type: 'boardWildMove',
				from: bookEvent.wildFrom,
				to: bookEvent.wildTo,
				charge: wild?.rawSymbol.charge ?? 0,
			});

			// L'impact est lancé SANS être attendu, puis le plateau est renouvelé
			// immédiatement : les 24 cases changent donc au tout début de l'onde, et
			// non après elle. Attendre l'impact d'abord ferait apparaître le nouveau
			// plateau une fois le calme revenu — la feature se lirait alors comme
			// deux événements sans rapport plutôt que comme une cause et son effet.
			const impact = eventEmitter.broadcastAsync({
				type: 'featureImpact',
				kind: 'rage',
				at: bookEvent.wildTo,
			});
			// Vorax mord au moment où le plateau se renouvelle — sa morsure est le
			// geste qui « arrache » l'ancienne grille.
			eventEmitter.broadcast({ type: 'soundVariant', family: 'vorax_bite' });

			// Renouvellement SUR PLACE, via l'event Stake `boardSettle` déjà utilisé
			// par la cascade. Pas de `tumbleBoard` : sa physique de chute
			// déplacerait le Wild qu'on vient de recentrer.
			eventEmitter.broadcast({ type: 'boardSettle', board: bookEvent.board });

			await impact;
			// La grille de multiplicateurs n'est pas touchée : Rage ne la modifie
			// jamais.
			return;
		}

		if (bookEvent.feature === 'wildSnake') {
			eventEmitter.broadcast({ type: 'soundVariant', family: 'root_grow' });
			await eventEmitter.broadcastAsync({
				type: 'featureAnnounce',
				// Affiché « Wild Surf » (nom joueur) ; l'identifiant Math reste `wildSnake`.
				title: 'WILD SURF',
				subtitle: `THE WILD SURFS ACROSS THE BOARD\nTURNING ITS TRAIL INTO ${snakeSymbolName(bookEvent.symbol)}`,
				art: 'snake-start',
			});
			await eventEmitter.broadcastAsync({
				type: 'boardWildSnake',
				from: bookEvent.from,
				path: bookEvent.path,
				to: bookEvent.to,
				symbol: bookEvent.symbol,
			});
			// Plateau final fourni par le Book : source de vérité. Le frontend ne
			// reconstruit rien depuis `path`. Les multiplicateurs ne sont pas
			// touchés — Snake n'émet aucun `updateGrid`.
			eventEmitter.broadcast({ type: 'boardSettle', board: bookEvent.board });
			return;
		}

		if (bookEvent.feature === 'wildSplit') {
			eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_hop' });
			await eventEmitter.broadcastAsync({
				type: 'featureAnnounce',
				title: 'WILD SPLIT',
				subtitle: `THE WILD SPLITS INTO ${bookEvent.positions.length} EXTRA WILDS\nFOR THIS SPIN ONLY`,
				art: 'split-start',
			});
			// Même repli que Rage, plus court : le Split est une projection, pas une
			// frappe. La compression suffit à annoncer l'éclatement.
			await eventEmitter.broadcastAsync({ type: 'featureWindUp', kind: 'split' });

			await eventEmitter.broadcastAsync({
				type: 'boardWildSplit',
				positions: bookEvent.positions,
			});
		}
	},

	/**
	 * Montant courant de la cascade en cours.
	 *
	 * Les trois events de gain écrivent le même état partagé, chacun à son
	 * échelle : la cascade, puis le spin, puis le pari. Aucun n'additionne quoi
	 * que ce soit — chaque montant vient du book.
	 *
	 * Rien ne LIT encore cet état : l'affichage du gain (bandeau, compteur,
	 * niveaux de win) viendra avec sa propre étape. Le handler existe pour que
	 * la séquence Stake complète soit consommée plutôt que signalée manquante.
	 */
	updateTumbleWin: async (bookEvent: BookEventOfType<'updateTumbleWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
	},

	/** Gain du spin, cascades comprises. Même remarque que ci-dessus. */
	setWin: async (bookEvent: BookEventOfType<'setWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;

		/*
		 * Panneau de gros gain. Le NIVEAU vient du Book — `winLevel` — et non d'un
		 * seuil calculé ici : le Math sait déjà ce qui mérite un panneau, et deux
		 * règles concurrentes finiraient par diverger.
		 *
		 * Les niveaux sans texte ne présentent rien : un petit gain n'interrompt
		 * pas le jeu. Le panneau est ATTENDU, il tient l'écran le temps de son
		 * décompte.
		 */
		await presentWinLevel(bookEvent.amount, bookEvent.winLevel);
	},

	/**
	 * Fin de résolution du spin. Le montant est une donnée du book, pas un calcul.
	 *
	 * `amount` est le cumul du PARI, pas du spin : il ne bouge pas d'un Free Spin
	 * sans gain au suivant. C'est donc lui — et non `updateTumbleWin`, qui repart
	 * de zéro à chaque spin — qui alimente le TOTAL WIN.
	 */
	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
	},

	/**
	 * Plafond de gain atteint.
	 *
	 * ⚠️ AUCUNE ADDITION. `amount` est le total DÉJÀ écrêté, et le `setTotalWin`
	 * qui suit immédiatement porte la même valeur — additionner doublerait le
	 * gain. On assigne, comme les trois autres handlers de gain : le montant
	 * reste une donnée du book.
	 *
	 * Le frontend ne décide jamais que le plafond est atteint et n'écrête rien :
	 * il reçoit l'annonce et lève un drapeau. Le Book continue ensuite
	 * normalement — les Free Spins restants se jouent.
	 *
	 * Aucun second système de total win n'est créé : `winBookEventAmount` est
	 * celui qu'utilisent déjà `updateTumbleWin`, `setWin` et `setTotalWin`.
	 */
	wincap: async (bookEvent: BookEventOfType<'wincap'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
		stateGame.wincapReached = true;
		// ASSIGNE le total écrêté. Le `setTotalWin` qui suit porte la même valeur :
		// additionner ici doublerait le gain.
	},
};
