import _ from 'lodash';

import { recordBookEvent, checkIsMultipleRevealEvents, type BookEventHandlerMap } from 'utils-book';
import { stateBet, stateBetDerived, stateUi } from 'state-shared';
import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';
import { waitForTimeout } from 'utils-shared/wait';

import { eventEmitter } from './eventEmitter';
import { isLocalBookMode } from './devBookMode';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { cellToScene, POWER_SCENE_NAME, stateScene, waitImpact } from './stateScene.svelte';
import { resetBonus, stateBonus } from './stateBonus.svelte';
import { baitMotion, setStageLight, stateBait } from './stateBait.svelte';
import { clearAura, clearAuras, powerMarks, showAuras } from './stateAura.svelte';
import { igniteSound, IMPACT_SOUND, winHitSound } from './sound';
import type {
	BookEvent,
	BookEventOfType,
	BookEventContext,
	BonusTier,
	IncrustWild,
	PowerImpact,
	PowerName,
	WinInfoWin,
} from './typesBookEvent';
import type { Position, RawSymbol, WildGesture } from './types';
import config from './config';
import { FACEAFACE_TITLE, isFaceAFaceRound } from './betModes';
import { word } from './wording';
import {
	BAIT_AFTER_MS,
	BONUS_OUTRO_COUNT_MIN_MS,
	BONUS_OUTRO_COUNT_MS,
	CONTRECHAMP_CHEVRON_REELS,
	EYE_NOTCH_MS,
	MAX_WIN_RITUAL,
	POWER_ANNOUNCE_FIRST_MS,
	POWER_ANNOUNCE_MS,
	POWER_FIRST_PAUSE_MS,
	POWER_SETTLE_MS,
	ROLLUP_TICK_MIN_MS,
	WIN_AMOUNT_HOLD_MS,
	WIN_AMOUNT_HOLD_STRONG_MS,
	WIN_EXPLAIN_MS,
	WIN_FADE_MS,
	WIN_MAX_LEVEL,
	WIN_QUIET_HOLD_MS,
	WIN_QUIET_MAX_LEVEL,
	WIN_SHEEN,
	WIN_SOBER_COLOR,
	WIN_SOBER_HOLD_MS,
	WIN_TIER_MIN_LEVEL,
	WILD_GESTURES,
} from './constants';
import { winLevelMap, type WinLevel } from './winLevelMap';
import {
	explainColor,
	isCelebrated,
	isRoundCelebrated,
	readRoundTotal,
	readSpinOutcome,
	showsTierPlate,
	splitWinCells,
	totalBefore,
	winsToExplain,
} from './winPresentation';

/**
 * EYE SEE YOU — repris d'`apps/lines` : rouleaux, pouvoirs, voies gagnantes,
 * gains, compteur de free spins de l'UI Stake. Les sons, transitions et écrans
 * d'intro du sample sont retirés avec ses assets ; ils reviendront avec ceux du
 * jeu.
 *
 * Les pouvoirs (Braise, Scission, Contrechamp) arrivent par l'event `powers` du
 * Math : cibles et multiplicateurs y sont déjà décidés, le frontend les rejoue.
 *
 * Gains (`winInfo`, `setWin`, `wincap`) : montants, niveaux et explications
 * viennent du book ; `winPresentation.ts` choisit seulement comment les montrer,
 * sans jamais célébrer un gain inférieur à ce que le joueur a payé.
 *
 * Bonus et progression (free spins) : intro au déclenchement, compteur
 * (`FreeSpinsCounter`, état `stateBonus`), Ascension (`eyeMeter`, `tierUp`),
 * Wilds incrustés (`incrust`, `revive` des impacts de Braise), outro sobre
 * quand le round n'a pas remboursé ce que le joueur a payé. Tout vient des
 * events du Math (`math/games/0_0_eye_see_you/game_events.py`).
 *
 * FACE-À-FACE (achat d'un spin) : aucun event propre ; le mode actif de Stake
 * dit que le round en est un (`isFaceAFaceRound`). Bandeau au `reveal`, outro
 * « coût → gain » au `finalWin`, sobre sous le prix.
 */

/** Ordre de résolution du document de conception. */
const POWER_ORDER: PowerName[] = ['braise', 'scission', 'contrechamp'];
/** Filet de sécurité : la case change même si son follet ne la touche jamais. */
const IMPACT_TIMEOUT_MS = 15000;

/**
 * Transforme la case touchée, telle que le Math l'a décidé. Une Braise qui
 * RAVIVE un Wild incrusté (`revive`) porte le multiplicateur obtenu : le
 * badge se met à jour à l'impact, la case reste incrustée (`incrust` gardé).
 *
 * Présentation (`rawSymbol.fx`, départ des effets) : la Braise fait jouer au
 * Wild `spawn`, ou `revive` s'il ravive un incrusté (le badge passe de
 * l'ancien multiplicateur au nouveau à `reviveBadge`) ; la Scission ouvre sa
 * couture (`cellFx` `scission`) ; Contrechamp pose son sceau en C5 et allume
 * les chevrons de la même ligne en C4 et C3 (`seal`, `chevron`).
 */
const applyImpact = (impact: PowerImpact) => {
	const reelSymbol = stateGame.board[impact.reel].reelState.symbols[impact.row];
	const raw = reelSymbol.rawSymbol;
	const at = performance.now();
	if (impact.power === 'braise') {
		const wild = impact.revive
			? { kind: 'revive' as const, at, from: raw.multiplier }
			: { kind: 'spawn' as const, at };
		reelSymbol.rawSymbol = { ...raw, name: 'W', multiplier: impact.multiplier, fx: { ...raw.fx, wild } };
	}
	if (impact.power === 'scission') reelSymbol.rawSymbol = { ...raw, split: true, fx: { ...raw.fx, split: at } };
	if (impact.power === 'contrechamp') {
		reelSymbol.rawSymbol = { ...raw, marked: true, fx: { ...raw.fx, seal: at } };
		CONTRECHAMP_CHEVRON_REELS.forEach((reel) => {
			const cell = stateGame.board[reel].reelState.symbols[impact.row];
			cell.rawSymbol = { ...cell.rawSymbol, fx: { ...cell.rawSymbol.fx, chevron: at } };
		});
	}
};

/**
 * Pouvoirs déjà annoncés dans la SESSION (mémoire du module, perdue au
 * rechargement : voulu). Le premier passage d'un pouvoir laisse le temps de
 * lire sa légende ; les suivants vont au rythme validé.
 */
const announcedPowers = new Set<PowerName>();

const announceMs = (power: PowerName) => {
	const first = !announcedPowers.has(power);
	announcedPowers.add(power);
	return (first ? POWER_ANNOUNCE_FIRST_MS : POWER_ANNOUNCE_MS) / stateBetDerived.timeScale();
};

/**
 * Un pouvoir, au rythme du joueur : annonce (`PowerAnnounce`), follets allumés
 * un par un puis partis un par un vers leurs cases (scène livrée), chaque case
 * change à l'instant de son impact, puis une pause de lecture avant la suite.
 * Sans scène (chargement), les cases changent tout de suite. En turbo, annonce
 * et pause sont divisées par `timeScale()` ; les follets aussi (`SceneDirector`).
 */
const playPower = async (power: PowerName, impacts: PowerImpact[]) => {
	await eventEmitter.broadcastAsync({
		type: 'powerAnnounce',
		power,
		count: impacts.length,
		duration: announceMs(power),
	});
	await launchPower(power, impacts);
	await waitForTimeout(POWER_SETTLE_MS[power] / stateBetDerived.timeScale());
};

/** Numéro d'activation : un follet en retard ne touche jamais la case d'un spin suivant. */
let activation = 0;

const launchPower = async (power: PowerName, impacts: PowerImpact[]) => {
	const controller = stateScene.controller;
	if (!controller) {
		impacts.forEach(applyImpact);
		return;
	}
	activation++;
	const targets = impacts.map((impact) => ({
		id: `${activation}-${power}-${impact.reel}-${impact.row}`,
		// Ligne du book : 0 = padding haut ; la scène vise les lignes visibles.
		...cellToScene(impact.reel, impact.row - 1),
	}));
	const arrivals = impacts.map((impact, index) =>
		Promise.race([waitImpact(targets[index].id), waitForTimeout(IMPACT_TIMEOUT_MS)]).then(() => {
			clearAura(targets[index].id);
			applyImpact(impact);
			eventEmitter.broadcast({ type: 'vfxImpact', power, reel: impact.reel, row: impact.row });
			eventEmitter.broadcast({ type: 'soundOnce', name: IMPACT_SOUND[power], forcePlay: true });
		}),
	);
	// Les cases d'arrivée s'allument dès l'allumage des follets (`CellAura`).
	showAuras(impacts.map((impact, index) => ({ id: targets[index].id, reel: impact.reel, row: impact.row, power })));
	eventEmitter.broadcast({ type: 'soundOnce', name: 'aura_on' });
	controller.activate(POWER_SCENE_NAME[power], targets);
	await Promise.all(arrivals);
};

const animateSymbols = async ({
	positions,
	quietPositions,
}: {
	positions: Position[];
	quietPositions?: Position[];
}) => {
	eventEmitter.broadcast({ type: 'boardShow' });
	await eventEmitter.broadcastAsync({
		type: 'boardWithAnimateSymbols',
		symbolPositions: positions,
		quietPositions,
	});
};

/**
 * Compteur du montant sur le plateau : `presentDuration` du niveau SDK, plafonné
 * au dernier niveau sans calque (un gros gain sans calque ne compte pas 6 à
 * 32 s), accéléré en turbo. Sans niveau lisible : celui d'un petit gain.
 */
const rollupMs = (winLevel: number | undefined) => {
	const level = Math.min(Math.max(winLevel ?? 3, 1), WIN_TIER_MIN_LEVEL - 1) as WinLevel;
	return winLevelMap[level].presentDuration / stateBetDerived.timeScale();
};

/**
 * Gain inférieur à la mise : montré, jamais fêté. Aucun zoom, aucune lueur,
 * aucun geste, aucun son ; un liseré neutre et le montant posé, le temps de
 * les lire.
 */
const presentSoberWin = async (positions: Position[], amount: number) => {
	eventEmitter.broadcast({ type: 'winOutlineShow', positions, color: WIN_SOBER_COLOR });
	eventEmitter.broadcast({ type: 'winAmountShow', amount, duration: 0, positions, sober: true });
	await waitForTimeout(WIN_SOBER_HOLD_MS / stateBetDerived.timeScale());
	eventEmitter.broadcast({ type: 'winOutlineHide' });
	await eventEmitter.broadcastAsync({ type: 'winAmountHide' });
};

/** Petit gain fêté : cases en avant (zoom, lueur), sans le geste de 2,4 s des symboles. */
const presentQuietWin = async (positions: Position[]) => {
	eventEmitter.broadcast({ type: 'boardSpotlight', positions });
	await waitForTimeout(WIN_QUIET_HOLD_MS / stateBetDerived.timeScale());
	eventEmitter.broadcast({ type: 'boardSpotlight', positions: null });
};

/**
 * Phase B : les voies modifiées par un pouvoir, expliquées une par une, de la
 * plus petite à la plus grosse (au plus WIN_EXPLAIN_MAX) : ses cases en avant,
 * le reste assombri, et le cartouche. Un tap passe à la suivante. Les autres
 * gains n'ont rien à expliquer.
 *
 * `plate` : un calque de gros gain suit. Une seule voie, la plus grosse, SANS
 * son montant : c'est le calque qui le révèle.
 * `sober` : gain sous le prix payé (FACE-À-FACE). Même explication, sans zoom ni
 * lueur ni son : un liseré neutre.
 */
const explainWays = async (wins: WinInfoWin[], { plate = false, sober = false } = {}) => {
	const ranked = winsToExplain(wins);
	const explained = plate ? ranked.slice(0, 1) : ranked.reverse();
	for (const win of explained) {
		const color = sober ? WIN_SOBER_COLOR : explainColor(win);
		if (sober) eventEmitter.broadcast({ type: 'winOutlineShow', positions: win.positions, color });
		else {
			eventEmitter.broadcast({ type: 'boardSpotlight', positions: win.positions });
			eventEmitter.broadcast({ type: 'soundOnce', name: 'way_ray', forcePlay: true });
		}
		await eventEmitter.broadcastAsync({
			type: 'winEquationShow',
			win,
			color,
			hideTotal: plate,
			duration: WIN_EXPLAIN_MS / stateBetDerived.timeScale(),
		});
	}
	if (explained.length === 0) return;
	if (sober) eventEmitter.broadcast({ type: 'winOutlineHide' });
	else eventEmitter.broadcast({ type: 'boardSpotlight', positions: null });
	// Carte partie avant la suite : elle ne se lit jamais sous un panneau de gros gain.
	await eventEmitter.broadcastAsync({ type: 'winEquationHide' });
};

/** Case du plateau (ligne au format du book), modifiée sans toucher aux autres. */
const patchCell = (position: Position, patch: Partial<RawSymbol>) => {
	const reelSymbol = stateGame.board[position.reel].reelState.symbols[position.row];
	reelSymbol.rawSymbol = { ...reelSymbol.rawSymbol, ...patch };
};

const cellKey = (position: Position) => `${position.reel}-${position.row}`;

/** Palier des free spins qui commencent : le premier `updateFreeSpin` qui suit (book). */
const upcomingTier = (bookEvent: BookEvent, bookEvents: BookEvent[]): BonusTier | null => {
	const at = bookEvents.indexOf(bookEvent);
	const next = at < 0 ? undefined : bookEvents.slice(at + 1).find((event) => event.type === 'updateFreeSpin');
	return next?.type === 'updateFreeSpin' ? next.tier : null;
};

/**
 * Gestes d'incrustation, joués par le Wild livré sur sa case (`rawSymbol.fx`,
 * `Symbol.svelte`) : nouveaux incrustés (`incrust`), ravivés — déjà incrustés
 * au spin précédent, multiplicateur changé — et ceux qui cèdent leur place
 * (`release`). Un ravivé a déjà flambé à l'impact de sa Braise (`revive`,
 * `applyImpact`) : il ne rejoue que si ce n'est pas le cas. Se termine avec le
 * plus long geste (accéléré en turbo, comme les Spines). Le plateau garde
 * l'état : `idleIncrust` et badge des incrustés.
 */
const playIncrust = async (wilds: IncrustWild[], released: Position[]) => {
	const before = new Map(stateBonus.incrusted.map((wild) => [cellKey(wild), wild.multiplier]));
	const rawAt = (position: Position) => stateGame.board[position.reel].reelState.symbols[position.row].rawSymbol;
	const kindOf = (wild: IncrustWild): WildGesture | null => {
		if (wild.new) return 'incrust';
		const previous = before.get(cellKey(wild));
		const revived = previous !== undefined && previous !== wild.multiplier;
		return revived && rawAt(wild).fx?.wild?.kind !== 'revive' ? 'revive' : null;
	};
	const at = performance.now();
	const played: WildGesture[] = [];
	const gesture = (position: Position, kind: WildGesture | null) => {
		if (!kind) return {};
		played.push(kind);
		const from = kind === 'revive' ? before.get(cellKey(position)) : undefined;
		return { fx: { ...rawAt(position).fx, wild: { kind, at, from } } };
	};
	wilds.forEach((wild) =>
		patchCell(wild, { name: 'W', multiplier: wild.multiplier, incrust: true, ...gesture(wild, kindOf(wild)) }),
	);
	released.forEach((cell) => patchCell(cell, { incrust: false, ...gesture(cell, 'release') }));
	stateBonus.incrusted = wilds;
	if (played.length === 0) return;
	const span = Math.max(...played.map((kind) => WILD_GESTURES[kind].duration));
	await waitForTimeout((span * 1000) / stateBetDerived.timeScale());
};

/** Crans de l'iris livrés : 0 à 3 (`eyeMeter.of` = 3 dans le Math). */
const eyeNotches = (notches: number) => Math.max(0, Math.min(3, Math.round(notches))) as 0 | 1 | 2 | 3;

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
		// Nouveau spin : les yeux quittent la couleur du pouvoir précédent.
		stateScene.controller?.release();
		// FACE-À-FACE : rappel du mode et de son prix pendant tout le spin acheté ;
		// les yeux s'ouvrent et fixent le joueur (`stareOpen`, puis `stareHold`).
		if (isFaceAFaceRound()) {
			eventEmitter.broadcast({
				type: 'faceAFaceBannerShow',
				cost: stateBetDerived.activeBetMode()?.costMultiplier ?? 1,
			});
			stateScene.controller?.stare('open');
			eventEmitter.broadcast({ type: 'soundOnce', name: 'bait_eyes' });
		}
		// Bait de Scatter : l'anticipation du book, le temps de la rotation
		// (`stateBait.svelte.ts`, `BaitDirector`).
		stateBait.levels = bookEvent.anticipation ?? [];
		stateBait.cut = false;
		/*
		 * Wilds incrustés (dernier `incrust`, ou reprise : `createBonusSnapshot`) :
		 * ceux que le nouveau plateau du book repose EXACTEMENT sur leur case
		 * restent immobiles pendant la rotation (`stateGame.pinnedWilds`).
		 * Simple comparaison de cases lues sur le book — rien n'est décidé.
		 */
		stateGame.pinnedWilds =
			bookEvent.gameType === 'freegame'
				? stateBonus.incrusted.flatMap(({ reel, row }) => {
						const rawSymbol = bookEvent.board[reel]?.[row];
						return rawSymbol?.name === 'W' && rawSymbol.incrust ? [{ reel, row, rawSymbol }] : [];
					})
				: [];
		try {
			await stateGameDerived.enhancedBoard.spin({
				revealEvent: bookEvent,
				paddingBoard: config.paddingReels[bookEvent.gameType],
			});
			// Bait joué jusqu'au bout : la lumière revient avant que la suite commence.
			if (stateBait.levels.some(Boolean) && !stateBait.cut) {
				await waitForTimeout(BAIT_AFTER_MS / stateBetDerived.timeScale());
			}
		} finally {
			stateGame.pinnedWilds = [];
			clearAuras();
			stateBait.levels = [];
		}
	},
	powers: async (bookEvent: BookEventOfType<'powers'>) => {
		powerMarks.alpha.set(1, { duration: 0 });
		// Les rouleaux viennent de s'arrêter : un temps pour lire le plateau.
		await waitForTimeout(POWER_FIRST_PAUSE_MS / stateBetDerived.timeScale());
		for (const power of POWER_ORDER) {
			const impacts = bookEvent.impacts.filter((impact) => impact.power === power);
			if (impacts.length) await playPower(power, impacts);
		}
	},
	/**
	 * Tous les gains du spin d'un coup (union des cases, un seul
	 * `boardWithAnimateSymbols`), au lieu d'une voie après l'autre. Le compteur
	 * monte sur le plateau, sauf quand un calque de gros gain suit (`setWin`,
	 * `wincap`) : il comptera lui-même. Puis l'explication des voies modifiées.
	 */
	winInfo: async (bookEvent: BookEventOfType<'winInfo'>, { bookEvents }: BookEventContext) => {
		const { winLevel, roundTotal } = readSpinOutcome(bookEvent, bookEvents);
		const cells = splitWinCells(bookEvent.wins);
		eventEmitter.broadcast({ type: 'boardShow' });
		if (!isCelebrated(bookEvent.totalWin)) {
			await presentSoberWin(cells.all, bookEvent.totalWin);
			// Achat d'un seul spin : même sous son prix, le joueur voit d'où vient le gain.
			if (isFaceAFaceRound()) await explainWays(bookEvent.wins, { sober: true });
			return;
		}
		const plate = showsTierPlate(bookEvent.totalWin, winLevel, roundTotal);
		// Son : le coup du gain (jamais sous la mise : `isCelebrated` ci-dessus).
		eventEmitter.broadcast({ type: 'soundOnce', name: winHitSound(winLevel) });
		const rollup = async () => {
			if (plate) return;
			const duration = rollupMs(winLevel);
			// Compteur assez long pour s'entendre : tic en boucle, puis la note de fin.
			const ticking = duration >= ROLLUP_TICK_MIN_MS;
			if (ticking) eventEmitter.broadcast({ type: 'soundLoop', name: 'rollup_tick' });
			await eventEmitter.broadcastAsync({
				type: 'winAmountShow',
				amount: bookEvent.totalWin,
				duration,
				positions: cells.all,
			});
			if (ticking) {
				eventEmitter.broadcast({ type: 'soundStop', name: 'rollup_tick' });
				eventEmitter.broadcast({ type: 'soundOnce', name: 'rollup_end' });
			}
			const strong = (winLevel ?? 0) >= WIN_TIER_MIN_LEVEL - 1;
			await waitForTimeout(
				(strong ? WIN_AMOUNT_HOLD_STRONG_MS : WIN_AMOUNT_HOLD_MS) / stateBetDerived.timeScale(),
			);
		};
		const quiet = (winLevel ?? 0) <= WIN_QUIET_MAX_LEVEL;
		if ((winLevel ?? 0) >= WIN_SHEEN.minLevel) eventEmitter.broadcast({ type: 'boardSheen' });
		await Promise.all([
			quiet
				? presentQuietWin(cells.all)
				: animateSymbols({ positions: cells.gesture, quietPositions: cells.quiet }),
			rollup(),
		]);
		if (!plate) await eventEmitter.broadcastAsync({ type: 'winAmountHide' });
		await explainWays(bookEvent.wins, { plate });
	},
	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
	},
	/**
	 * Déclenchement : les Scatters, la fumée qui couvre l'écran le temps de passer
	 * à la scène du bonus, puis l'intro du palier sur cette scène. Le palier est celui du
	 * `updateFreeSpin` qui suit ; le gain du bonus se compte depuis le total du
	 * round à cet instant (dernier `setTotalWin` du book).
	 */
	freeSpinTrigger: async (bookEvent: BookEventOfType<'freeSpinTrigger'>, { bookEvents }: BookEventContext) => {
		await animateSymbols({ positions: bookEvent.positions });
		resetBonus();
		stateScene.controller?.notch(0, { instant: true });
		stateBonus.roundTotalAtTrigger = totalBefore(bookEvent, bookEvents) ?? stateBet.winBookEventAmount;
		const tier = upcomingTier(bookEvent, bookEvents);
		await eventEmitter.broadcastAsync({ type: 'smokeCover' });
		// Sous la fumée : les yeux quittent la couleur d'un pouvoir du spin déclencheur.
		stateScene.controller?.release();
		// Musique du bonus : Éveil pour tous les paliers, en attendant les pistes
		// Convergence et Éclipse (brief musique).
		eventEmitter.broadcast({ type: 'soundMusic', name: 'music_bonus_eveil' });
		stateGame.gameType = 'freegame';
		stateUi.freeSpinCounterCurrent = 0;
		showFreeSpinCounter(undefined, bookEvent.totalFs);
		stateBonus.tier = tier;
		stateBonus.active = true;
		await eventEmitter.broadcastAsync({ type: 'smokeReveal' });
		if (tier) await eventEmitter.broadcastAsync({ type: 'bonusIntroShow', tier, totalFs: bookEvent.totalFs });
	},
	/**
	 * Œil plein sans montée de palier (Ascension) : les Scatters qui l'ont
	 * rempli viennent de jouer (`eyeMeter`) ; bandeau « +N FS », N lu comme
	 * l'écart entre le `totalFs` du book et le total affiché.
	 */
	freeSpinRetrigger: async (bookEvent: BookEventOfType<'freeSpinRetrigger'>) => {
		const extraSpins = bookEvent.totalFs - stateUi.freeSpinCounterTotal;
		if (extraSpins > 0 && stateBonus.tier) {
			eventEmitter.broadcast({ type: 'soundOnce', name: 'rollup_end' });
			await eventEmitter.broadcastAsync({
				type: 'tierBanner',
				extraSpins,
				from: stateBonus.tier,
				tier: stateBonus.tier,
				tierUp: false,
			});
		}
		stateUi.freeSpinCounterTotal = bookEvent.totalFs;
	},
	updateFreeSpin: async (bookEvent: BookEventOfType<'updateFreeSpin'>) => {
		showFreeSpinCounter(bookEvent.amount + 1, bookEvent.total);
		stateBonus.tier = bookEvent.tier;
	},
	/**
	 * Ascension : les Scatters qui allument des crans jouent leur geste, puis
	 * les crans s'allument un par un dans le HUD (EYE_NOTCH_MS chacun). L'œil
	 * qui se vide (0, sans Scatter) se lit d'un fondu.
	 */
	eyeMeter: async (bookEvent: BookEventOfType<'eyeMeter'>) => {
		if (bookEvent.positions.length) await animateSymbols({ positions: bookEvent.positions });
		const rising = bookEvent.notches - stateBonus.notches;
		stateBonus.of = bookEvent.of;
		stateBonus.notches = bookEvent.notches;
		// Crans de l'iris des yeux (P2) ; la note monte avec le cran atteint.
		if (rising > 0) {
			eventEmitter.broadcast({ type: 'soundOnce', name: igniteSound(bookEvent.notches - 1), forcePlay: true });
		}
		stateScene.controller?.notch(eyeNotches(bookEvent.notches));
		await waitForTimeout(rising > 0 ? (rising * EYE_NOTCH_MS) / stateBetDerived.timeScale() : WIN_FADE_MS);
	},
	/**
	 * Montée de palier : bandeau « +3 FS · CONVERGENCE », puis le HUD passe au
	 * nouveau palier (que le `updateFreeSpin` suivant confirme) et au nouveau
	 * total de free spins — les emplacements d'incrustation suivent le palier.
	 */
	tierUp: async (bookEvent: BookEventOfType<'tierUp'>) => {
		// Ascension des yeux (P2, 1,3 s, crans éteints) pendant le bandeau.
		stateScene.controller?.react('ascend');
		eventEmitter.broadcast({ type: 'soundOnce', name: bookEvent.to === 'eclipse' ? 'tier_up_3' : 'tier_up_2' });
		await eventEmitter.broadcastAsync({
			type: 'tierBanner',
			extraSpins: bookEvent.extraSpins,
			from: bookEvent.from,
			tier: bookEvent.to,
			tierUp: true,
		});
		stateBonus.tier = bookEvent.to;
		stateUi.freeSpinCounterTotal = bookEvent.totalFs;
	},
	incrust: async (bookEvent: BookEventOfType<'incrust'>) => {
		await playIncrust(bookEvent.wilds, bookEvent.released);
	},
	/**
	 * Fin du bonus : les incrustés s'éteignent (le Math les libère tous), puis
	 * l'outro — SOBRE si le total du round n'atteint pas ce que le joueur a
	 * payé (prix du mode acheté, ou la mise), sans compteur ni éclat. La fumée
	 * ramène ensuite la scène du jeu de base.
	 */
	freeSpinEnd: async (bookEvent: BookEventOfType<'freeSpinEnd'>, { bookEvents }: BookEventContext) => {
		if (stateBonus.incrusted.length) await playIncrust([], stateBonus.incrusted);
		const countMs = Math.max(BONUS_OUTRO_COUNT_MIN_MS, BONUS_OUTRO_COUNT_MS[bookEvent.winLevel] ?? 0);
		stateScene.controller?.notch(0);
		const roundTotal = readRoundTotal(bookEvent, bookEvents, stateBet.winBookEventAmount);
		await eventEmitter.broadcastAsync({
			type: 'bonusOutroShow',
			amount: bookEvent.amount,
			title: isRoundCelebrated(roundTotal) ? 'BONUS WIN' : 'BONUS COMPLETE',
			sober: !isRoundCelebrated(roundTotal),
			// Max win : son calque vient de compter ce montant, l'outro le pose.
			countMs: stateBonus.capped ? 0 : countMs,
		});
		await eventEmitter.broadcastAsync({ type: 'smokeCover' });
		eventEmitter.broadcast({ type: 'soundMusic', name: 'music_base' });
		stateGame.gameType = 'basegame';
		stateUi.freeSpinCounterShow = false;
		resetBonus();
		await eventEmitter.broadcastAsync({ type: 'smokeReveal' });
	},
	/**
	 * Gros gain : calque du niveau du BOOK (`winLevel` 6 à 10, rien n'est
	 * recalculé), seulement si `showsTierPlate` l'autorise (jamais sous la mise,
	 * ni sous le prix d'un achat). Les autres niveaux ont déjà compté sur le
	 * plateau (`winInfo`).
	 */
	setWin: async (bookEvent: BookEventOfType<'setWin'>, { bookEvents }: BookEventContext) => {
		const { roundTotal } = readSpinOutcome(bookEvent, bookEvents);
		if (!showsTierPlate(bookEvent.amount, bookEvent.winLevel, roundTotal)) return;
		await eventEmitter.broadcastAsync({
			type: 'winTierShow',
			amount: bookEvent.amount,
			winLevel: bookEvent.winLevel,
			repeat: stateBonus.active && stateBonus.platesShown > 0,
		});
		stateBonus.platesShown++;
	},
	/**
	 * Plafond atteint : le Math a clos le round (ni `setWin`, ni autre spin).
	 * Suivent `setTotalWin`, `freeSpinEnd` en free spins, puis `finalWin`, qui
	 * ferment le round.
	 *
	 * RITUEL : les yeux se ferment d'un coup et la salle s'éteint ; un temps dans
	 * le noir ; ils s'ouvrent dans l'Éclipse, seuls dans l'obscurité ; puis le
	 * panneau MAX WIN. Une fois par round, l'événement le plus rare du jeu.
	 */
	wincap: async (bookEvent: BookEventOfType<'wincap'>) => {
		stateBonus.capped = true;
		const scale = stateBetDerived.timeScale();
		const { controller } = stateScene;
		eventEmitter.broadcast({ type: 'soundMix', level: 'bait' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'bait_enter' });
		controller?.stare('closeSnap');
		setStageLight(0, 0, (MAX_WIN_RITUAL.closeMs * 0.8) / scale);
		await waitForTimeout(MAX_WIN_RITUAL.closeMs / scale);
		// Dans le noir : la couleur du dernier pouvoir s'en va, l'Éclipse prend la scène.
		controller?.release();
		controller?.setEclipse(true);
		await waitForTimeout(MAX_WIN_RITUAL.darkMs / scale);
		baitMotion.held = true;
		eventEmitter.broadcast({ type: 'soundOnce', name: 'bait_eyes' });
		controller?.stare('open');
		setStageLight(0.12, 0, MAX_WIN_RITUAL.openMs / scale);
		await waitForTimeout(MAX_WIN_RITUAL.openMs / scale);
		await eventEmitter.broadcastAsync({
			type: 'winTierShow',
			amount: bookEvent.amount,
			winLevel: WIN_MAX_LEVEL,
		});
		controller?.stare('clear');
		controller?.setEclipse(stateBonus.active && stateBonus.tier === 'eclipse');
	},
	/**
	 * Fin du round. FACE-À-FACE : le bandeau se retire et l'outro met le gain
	 * du round en regard du prix de l'achat — SOBRE sous ce prix ; les yeux se
	 * ferment lentement (`closeSlow`) ou d'un coup sur un gain (`closeSnap`),
	 * puis relâchent le regard en sortie (P3). Puis les yeux reviennent au repos.
	 */
	finalWin: async (bookEvent: BookEventOfType<'finalWin'>) => {
		// Sceaux et chevrons de Contrechamp : éteints avec le round.
		powerMarks.alpha.target = 0;
		stateBonus.capped = false;
		if (isFaceAFaceRound()) {
			const sober = !isRoundCelebrated(bookEvent.amount);
			eventEmitter.broadcast({ type: 'faceAFaceBannerHide' });
			stateScene.controller?.stare(sober ? 'closeSlow' : 'closeSnap');
			if (!sober) eventEmitter.broadcast({ type: 'soundOnce', name: 'win_hit_big' });
			const cost = stateBetDerived.activeBetMode()?.costMultiplier ?? 1;
			const times = (value: number) => `${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}×`;
			await eventEmitter.broadcastAsync({
				type: 'bonusOutroShow',
				amount: bookEvent.amount,
				title: FACEAFACE_TITLE,
				detail: `${word('COST', 'PLAY')} ${times(cost)}  ·  WIN ${times(bookEvent.amount / BOOK_AMOUNT_MULTIPLIER)}`,
				sober,
				// Le gain du spin vient d'être compté sur le plateau ou par son calque.
				countMs: 0,
			});
			stateScene.controller?.stare('clear');
		}
		stateScene.controller?.release();
	},
	/**
	 * Reprise d'un round interrompu en plein bonus : l'état atteint est posé sous
	 * la fumée, tel que le book l'a laissé (palier, spins restants, gain, crans,
	 * incrustés). Ni geste de Scatters ni intro : ils appartiennent au
	 * déclenchement, déjà vu, et annonçaient le palier et les spins de départ.
	 */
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

		if (lastSetTotalWinEvent) stateBet.winBookEventAmount = lastSetTotalWinEvent.amount;
		if (!lastFreeSpinTriggerEvent) return;

		await eventEmitter.broadcastAsync({ type: 'smokeCover' });
		resetBonus();
		eventEmitter.broadcast({ type: 'soundMusic', name: 'music_bonus_eveil' });
		stateGame.gameType = 'freegame';
		stateBonus.roundTotalAtTrigger = totalBefore(lastFreeSpinTriggerEvent, bookEvents) ?? 0;
		showFreeSpinCounter(
			lastUpdateFreeSpinEvent ? lastUpdateFreeSpinEvent.amount + 1 : 0,
			lastUpdateFreeSpinEvent?.total ?? lastFreeSpinTriggerEvent.totalFs,
		);
		stateBonus.tier = lastUpdateFreeSpinEvent?.tier ?? null;
		// Crans de l'œil et incrustés, posés sans geste.
		const lastEyeMeterEvent = findLastBookEvent('eyeMeter' as const);
		const lastIncrustEvent = findLastBookEvent('incrust' as const);
		if (lastEyeMeterEvent) {
			stateBonus.of = lastEyeMeterEvent.of;
			stateBonus.notches = lastEyeMeterEvent.notches;
			stateScene.controller?.notch(eyeNotches(lastEyeMeterEvent.notches), { instant: true });
		}
		if (lastIncrustEvent) {
			stateBonus.incrusted = lastIncrustEvent.wilds;
			lastIncrustEvent.wilds.forEach((wild) =>
				patchCell(wild, { name: 'W', multiplier: wild.multiplier, incrust: true }),
			);
		}
		stateBonus.active = true;
		await eventEmitter.broadcastAsync({ type: 'smokeReveal' });
	},
};
