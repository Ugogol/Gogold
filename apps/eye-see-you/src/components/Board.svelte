<script lang="ts" module>
	import type { RawSymbol, Position } from '../game/types';

	export type EmitterEventBoard =
		| { type: 'boardSettle'; board: RawSymbol[][] }
		| { type: 'boardShow' }
		| { type: 'boardHide' }
		| {
				type: 'boardWithAnimateSymbols';
				/** Cases qui jouent leur geste ; l'event se termine avec le dernier. */
				symbolPositions: Position[];
				/** Cases mises en avant SANS geste (zoom et lueur), rendues au repos avec les autres. */
				quietPositions?: Position[];
		  }
		/**
		 * Met ces cases en avant SANS geste (zoom et lueur), le reste assombri,
		 * jusqu'au prochain `boardSpotlight` ; `null` : plateau rendu au repos.
		 */
		| { type: 'boardSpotlight'; positions: Position[] | null }
		/** Un reflet traverse les symboles en avant (gain fêté). */
		| { type: 'boardSheen' };
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { sineInOut } from 'svelte/easing';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';
	import { stateBetDerived, stateConfig } from 'state-shared';
	import { BoardContext } from 'components-shared';

	import { BOARD_WIN_DIM_ALPHA, WIN_SHEEN } from '../game/constants';
	import { getContext } from '../game/context';
	import { igniteSound } from '../game/sound';
	import { SheenFilter } from '../game/vfx/sheenFilter';
	import BoardContainer from './BoardContainer.svelte';
	import BoardMask from './BoardMask.svelte';
	import BoardBase from './BoardBase.svelte';

	const context = getContext();
	const symbolAt = (position: Position) => context.stateGame.board[position.reel].reelState.symbols[position.row];

	let show = $state(true);

	// Pendant un gain, les symboles au repos (contexte non animé) s'assombrissent :
	// seuls les symboles gagnants, dans le contexte animé, restent pleins. Compteur
	// et fondu : entre deux gains enchaînés, le plateau ne remonte pas.
	let winning = $state(0);
	/** Cases mises en avant par `boardSpotlight`. */
	let spotlit: ReturnType<typeof symbolAt>[] = [];
	const restAlpha = new Tween(1, { duration: 240 });
	$effect(() => {
		restAlpha.target = winning > 0 ? BOARD_WIN_DIM_ALPHA : 1;
	});

	// Reflet : le filtre n'est posé que pendant son passage, sur le seul conteneur
	// des symboles en avant.
	const sheen = new SheenFilter(WIN_SHEEN.strength);
	const sheenProgress = new Tween(1, { duration: WIN_SHEEN.ms, easing: sineInOut });
	$effect(() => {
		sheen.progress = sheenProgress.current;
	});

	context.eventEmitter.subscribeOnMount({
		// Arrêt rapide (slam stop) : seulement si la juridiction le permet. Le SDK
		// charge `disabledSlamstop` (session RGS) mais ne le respecte nulle part.
		stopButtonClick: () => {
			if (!stateConfig.jurisdiction?.disabledSlamstop) context.stateGameDerived.enhancedBoard.stop();
		},
		boardSettle: ({ board }) => context.stateGameDerived.enhancedBoard.settle(board),
		boardShow: () => (show = true),
		boardHide: () => (show = false),
		boardWithAnimateSymbols: async ({ symbolPositions, quietPositions = [] }) => {
			winning++;
			const quiet = quietPositions.map(symbolAt);
			quiet.forEach((reelSymbol) => (reelSymbol.symbolState = 'winQuiet'));
			const getPromises = () =>
				symbolPositions.map(async (position) => {
					const reelSymbol = symbolAt(position);
					reelSymbol.symbolState = 'win';
					await waitForResolve((resolve) => (reelSymbol.oncomplete = resolve));
					reelSymbol.symbolState = 'postWinStatic';
				});

			await Promise.all(getPromises()).finally(() => {
				quiet.forEach((reelSymbol) => (reelSymbol.symbolState = 'postWinStatic'));
				winning--;
			});
		},
		// Rend la main tout de suite : le reflet accompagne le gain, il ne le retarde pas.
		boardSheen: () => {
			void waitForTimeout(WIN_SHEEN.delayMs / stateBetDerived.timeScale()).then(() => {
				sheenProgress.set(0, { duration: 0 });
				return sheenProgress.set(1, { duration: WIN_SHEEN.ms / stateBetDerived.timeScale() });
			});
		},
		boardSpotlight: ({ positions }) => {
			const next = (positions ?? []).map(symbolAt);
			// Une case commune à deux voies garde sa lueur : pas de clignotement.
			spotlit.filter((symbol) => !next.includes(symbol)).forEach((symbol) => (symbol.symbolState = 'postWinStatic'));
			next.forEach((symbol) => (symbol.symbolState = 'winQuiet'));
			winning += Number(next.length > 0) - Number(spotlit.length > 0);
			spotlit = next;
		},
	});

	// Anticipation du book : le SDK lève `reelState.anticipating` quand le rouleau
	// d'avant s'arrête (`createEnhanceBoardSpin`) mais ne la baisse jamais ;
	// `apps/lines` la baisse à l'arrêt du rouleau (`Anticipations.svelte`). Même
	// règle ici : les Scatters posés jouent `anticipation` pendant ce temps-là.
	$effect(() => {
		context.stateGame.board.forEach((reel) => {
			if (reel.reelState.anticipating && reel.reelState.motion === 'stopped') reel.reelState.anticipating = false;
		});
	});

	/*
	 * Scatter ou Wild du book posé dans la fenêtre : quelques coups de pinceau au
	 * pied de la case (`VfxBoard`) ; chaque Scatter du spin sonne une note plus
	 * haut que le précédent. Les Wilds incrustés, eux, n'ont pas bougé.
	 */
	const landing = context.stateGame.board.map(() => false);
	let scatters = 0;
	$effect(() => {
		context.stateGame.board.forEach((reel, reelIndex) => {
			const lands = reel.reelState.symbols.some((symbol) => symbol.symbolState === 'land');
			untrack(() => {
				if (lands === landing[reelIndex]) return;
				landing[reelIndex] = lands;
				if (!lands) return;
				if (reelIndex === 0) scatters = 0;
				reel.reelState.symbols.slice(1, -1).forEach(({ rawSymbol }, index) => {
					const { name } = rawSymbol;
					if (name === 'W' && !rawSymbol.incrust) {
						context.eventEmitter.broadcast({ type: 'vfxLand', reel: reelIndex, row: index + 1, kind: 'W' });
					}
					if (name !== 'S') return;
					context.eventEmitter.broadcast({ type: 'vfxLand', reel: reelIndex, row: index + 1, kind: 'S' });
					context.eventEmitter.broadcast({ type: 'soundOnce', name: igniteSound(scatters++), forcePlay: true });
				});
			});
		});
	});

	context.stateGameDerived.enhancedBoard.readyToSpinEffect();
</script>

{#if show}
	<BoardContext animate={false}>
		<BoardContainer alpha={restAlpha.current}>
			<BoardMask />
			<BoardBase />
		</BoardContainer>
	</BoardContext>

	<BoardContext animate={true}>
		<BoardContainer filters={sheenProgress.current < 1 ? sheen : null}>
			<BoardBase />
		</BoardContainer>
	</BoardContext>
{/if}
