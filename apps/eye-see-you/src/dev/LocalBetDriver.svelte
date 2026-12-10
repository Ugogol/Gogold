<script lang="ts">
	import { onMount } from 'svelte';
	import { stateBet, stateBetDerived, stateConfig, stateMeta, stateModal } from 'state-shared';
	import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';

	import { getContext } from '../game/context';
	import { playBookEvents } from '../game/utils';
	import type { BookEvent } from '../game/typesBookEvent';
	import { realPools } from './real-books';

	/**
	 * PILOTE DE PARI LOCAL — DÉVELOPPEMENT UNIQUEMENT (`?book=true`).
	 * Repris de BITE BLOOM (`apps/bite-bloom/src/dev/LocalBetDriver.svelte`).
	 *
	 * Les boutons de l'UI Stake émettent `bet` et `autoBet` ; en production c'est
	 * la machine de pari (`EnableGameActor`) qui les reçoit et interroge le RGS.
	 * En local il n'y a ni session ni RGS : ce composant répond à sa place.
	 *
	 *   solde et niveaux de mise    une session fictive, posée au montage
	 *   spin                        un VRAI book Base du Math, tiré du stock
	 *   achat (Éveil…Éclipse,       un VRAI book du mode acheté
	 *   FACE-À-FACE)
	 *   mode activé (ŒIL OUVERT)    un VRAI book `chance`, au coût du mode
	 *   gain                        `payoutMultiplier` du book × la mise
	 *
	 * Il ne décide d'aucun résultat. ⚠️ Écart aux règles du panneau de debug,
	 * comme dans BITE BLOOM : il pose un solde fictif et écrit
	 * `stateXstate.value`. Monté à la place de `EnableGameActor`, jamais à côté,
	 * et absent du build de production.
	 *
	 * Stock : `pnpm --filter=eye-see-you run sync:real-books` après chaque
	 * simulation Math.
	 */
	const context = getContext();

	const param = (name: string) => new URLSearchParams(window.location.search).get(name);
	const LONG_LEVELS = [
		0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12,
		14, 16, 18, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 350, 400, 450, 500,
		600, 700, 800, 900, 1000,
	];
	/** Session fictive, réglable par l'URL : `currency=EUR`, `levels=long`, `balance=50`. */
	const LOCAL_SESSION = {
		currency: param('currency') || 'USD',
		balance: Number(param('balance')) || 100_000,
		betAmount: 1,
		betLevels: param('levels') === 'long' ? LONG_LEVELS : [0.1, 0.2, 0.4, 0.6, 0.8, 1, 2, 4, 5, 8, 10, 20, 50, 100],
	};

	onMount(() => {
		// Accès des scripts de capture (Playwright) aux fenêtres du SDK — DEV.
		// `play('eclipse' | 'chance' | 'faceaface' | …)` rejoue un vrai book d'un
		// mode donné, sans débit (`playMode`).
		(window as unknown as { __gogoldDev: unknown }).__gogoldDev = {
			stateModal,
			stateBet,
			play: playMode,
			// Un moment isolé (`emit({ type: 'winTierShow', … })`), sans jouer un round.
			emit: (event: Parameters<typeof context.eventEmitter.broadcastAsync>[0]) =>
				context.eventEmitter.broadcastAsync(event),
			stateGame: context.stateGame,
		};
		stateBet.currency = LOCAL_SESSION.currency;
		stateBet.balanceAmount = LOCAL_SESSION.balance;
		stateBet.betAmount = LOCAL_SESSION.betAmount;
		stateConfig.betAmountOptions = LOCAL_SESSION.betLevels;
		stateConfig.betMenuOptions = LOCAL_SESSION.betLevels;
		context.stateXstate.value = 'idle';
	});

	type RealBook = { id: number; events: BookEvent[]; payoutMultiplier: number };
	type PoolKind = keyof typeof realPools;

	const pools = Object.fromEntries(
		Object.keys(realPools).map((kind) => [kind, { books: [] as RealBook[], next: 0 }]),
	) as Record<PoolKind, { books: RealBook[]; next: number }>;

	/** Clé du mode Stake (`EVEIL`) → réserve du mode Math (`eveil`). */
	const poolFor = (key: string): PoolKind => {
		const kind = key.toLowerCase();
		return kind in realPools ? (kind as PoolKind) : 'base';
	};

	const draw = async (kind: PoolKind, index?: number) => {
		const pool = pools[kind];
		if (pool.books.length === 0) pool.books = (await realPools[kind]()) as unknown as RealBook[];
		if (index !== undefined) pool.next = index;
		const book = pool.books[pool.next % pool.books.length];
		pool.next += 1;
		return book;
	};

	/** Un pari complet : débit, rejeu du book, crédit. `false` si le solde manque. */
	const playOne = async () => {
		const mode = stateBetDerived.activeBetMode();
		const buying = mode?.type === 'buy';
		// `betCost()` du SDK ne multiplie que les modes « activate » : un ACHAT est
		// facturé par le RGS, au coût du mode. Le pilote joue le rôle du RGS.
		const cost = buying ? stateBet.betAmount * mode.costMultiplier : stateBetDerived.betCost();
		if (cost <= 0 || cost > stateBet.balanceAmount) return false;

		stateBet.balanceAmount -= cost;
		stateBet.wageredBetAmount = stateBet.betAmount;
		stateBet.winBookEventAmount = 0;

		const book = await draw(poolFor(mode?.mode ?? 'BASE'));
		await playBookEvents(book.events);

		stateBet.balanceAmount += (stateBet.betAmount * book.payoutMultiplier) / BOOK_AMOUNT_MULTIPLIER;
		// Un achat ne vaut que pour un pari : on revient au jeu de base.
		if (buying) stateBet.activeBetModeKey = 'BASE';
		context.eventEmitter.broadcast({ type: 'stopButtonEnable' });
		return true;
	};

	/**
	 * DEV : rejoue un book du mode `kind`, sans débit ni crédit. Le mode Stake
	 * correspondant (`FACEAFACE`, `CHANCE`…) est actif le temps du rejeu, comme
	 * pendant un vrai round : seuils de célébration au prix du mode
	 * (`winPresentation`), bandeau et outro du FACE-À-FACE. Puis le mode
	 * précédent revient. Un nom de réserve inconnu est refusé. `index` : rejoue
	 * ce book de la réserve (sinon le suivant, dans l'ordre).
	 */
	async function playMode(kind: PoolKind, index?: number) {
		if (!(kind in realPools)) throw new Error(`Réserve inconnue : ${kind} (${Object.keys(realPools).join(', ')})`);
		if (!context.stateXstateDerived.isIdle()) return;
		const previousKey = stateBet.activeBetModeKey;
		const key = kind.toUpperCase();
		context.stateXstate.value = 'bet';
		try {
			if (stateMeta.betModeMeta?.[key]) stateBet.activeBetModeKey = key;
			stateBet.winBookEventAmount = 0;
			const book = await draw(kind, index);
			await playBookEvents(book.events);
			return book.id;
		} finally {
			stateBet.activeBetModeKey = previousKey;
			context.stateXstate.value = 'idle';
		}
	}

	context.eventEmitter.subscribeOnMount({
		bet: async () => {
			if (!context.stateXstateDerived.isIdle()) return;
			context.stateXstate.value = 'bet';
			await playOne();
			context.stateXstate.value = 'idle';
		},
		autoBet: async () => {
			if (!context.stateXstateDerived.isIdle()) return;
			context.stateXstate.value = 'autoBet';
			while (stateBet.autoSpinsCounter > 0) {
				stateBet.autoSpinsCounter -= 1;
				if (!(await playOne())) break;
			}
			stateBet.autoSpinsCounter = 0;
			context.stateXstate.value = 'idle';
		},
	});
</script>
