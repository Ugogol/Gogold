<script lang="ts">
	import { onMount } from 'svelte';
	import { stateBet, stateBetDerived, stateConfig, stateModal } from 'state-shared';
	import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';

	import { getContext } from '../game/context';
	import { playBookEvents } from '../game/utils';
	import { loadBasePool, loadBuyPool, loadSuperBuyPool, loadWildSpinsPool, loadX32Pool, type RealBook } from './debugScenarios';

	/**
	 * PILOTE DE PARI LOCAL — DÉVELOPPEMENT UNIQUEMENT (`?book=true`).
	 *
	 * Les boutons de l'UI Stake émettent `bet` et `autoBet` ; en production c'est
	 * la machine de pari (`EnableGameActor`) qui les reçoit et interroge le RGS.
	 * En local il n'y a ni session ni RGS — et le client du SDK n'appelle que des
	 * adresses `https://`, qu'un serveur de dev ne sert pas. Ce composant répond
	 * donc à sa place, le temps du développement :
	 *
	 *   solde et niveaux de mise    une session fictive, posée au montage
	 *   spin                        un VRAI book Base du Math, tiré du stock
	 *   Bonus Buy                   un VRAI book du mode Bonus
	 *   gain                        `payoutMultiplier` du book × la mise
	 *
	 * Il ne décide d'aucun résultat : il lit des books produits par le Math,
	 * dans l'ordre d'un échantillon tiré une fois pour toutes. Le rejeu passe par
	 * `playBookEvents`, le même chemin que `playBet` en production. Monté à la
	 * place de `EnableGameActor`, jamais à côté.
	 */
	const context = getContext();

	/**
	 * Session fictive. Réglable par l'URL pour tester l'affichage :
	 *   `currency=XSC`   devise de la session ;
	 *   `levels=long`    une longue liste de mises, comme certaines sessions
	 *                    Stake (0.10 → 1000, 58 niveaux) ;
	 *   `balance=50`     solde de départ.
	 */
	const param = (name: string) => new URLSearchParams(window.location.search).get(name);
	const LONG_LEVELS = [
		0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12,
		14, 16, 18, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 350, 400, 450, 500,
		600, 700, 800, 900, 1000,
	];
	const LOCAL_SESSION = {
		currency: param('currency') || 'USD',
		balance: Number(param('balance')) || 10_000,
		betAmount: 1,
		betLevels: param('levels') === 'long' ? LONG_LEVELS : [0.1, 0.2, 0.4, 0.6, 0.8, 1, 2, 4, 5, 8, 10, 20, 50, 100],
	};

	onMount(() => {
		// Accès des scripts de capture (Playwright) aux fenêtres du SDK — DEV.
		(window as unknown as { __gogoldDev: unknown }).__gogoldDev = { stateModal, stateBet };
		stateBet.currency = LOCAL_SESSION.currency;
		stateBet.balanceAmount = LOCAL_SESSION.balance;
		stateBet.betAmount = LOCAL_SESSION.betAmount;
		stateConfig.betAmountOptions = LOCAL_SESSION.betLevels;
		stateConfig.betMenuOptions = LOCAL_SESSION.betLevels;
		context.stateXstate.value = 'idle';
	});

	type PoolKind = 'base' | 'buy' | 'superbuy' | 'x32' | 'wild';
	const pools: Record<PoolKind, { books: RealBook[]; next: number }> = {
		base: { books: [], next: 0 },
		buy: { books: [], next: 0 },
		superbuy: { books: [], next: 0 },
		x32: { books: [], next: 0 },
		wild: { books: [], next: 0 },
	};
	const loaders: Record<PoolKind, () => Promise<RealBook[]>> = {
		base: loadBasePool,
		buy: loadBuyPool,
		superbuy: loadSuperBuyPool,
		x32: loadX32Pool,
		wild: loadWildSpinsPool,
	};
	/** Réserve de books du mode actif — un mode par réserve, comme le RGS. */
	const poolFor = (key: string): PoolKind =>
		({ SUPER_BONUS: 'superbuy', BONUS: 'buy', SPIN_X32: 'x32', WILD_SPINS: 'wild' } as Record<string, PoolKind>)[
			key
		] ?? 'base';

	const draw = async (kind: PoolKind) => {
		const pool = pools[kind];
		if (pool.books.length === 0) pool.books = await loaders[kind]();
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
