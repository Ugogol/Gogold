<script lang="ts" module>
	import type { RawSymbol, Position } from '../game/types';

	export type EmitterEventBoard =
		| { type: 'boardSettle'; board: RawSymbol[][] }
		| { type: 'boardShow' }
		| { type: 'boardHide' }
		| {
				type: 'boardWithAnimateSymbols';
				symbolPositions: Position[];
		  }
		/**
		 * Pose les Wild TEMPORAIRES de Wild Split aux cases fournies par le Book.
		 * Le frontend ne choisit aucune position : il transcrit.
		 */
		| { type: 'boardWildSplit'; positions: Position[] }
		/**
		 * Rage : l'ancien plateau saute en vague depuis le Wild (`at`), puis le
		 * plateau du Book atterrit dans le même ordre. Le Wild reste en place.
		 */
		| { type: 'boardRageRenew'; board: RawSymbol[][]; at: Position }
		/**
		 * Fait disparaître les symboles des cases fournies, sur le plateau normal,
		 * et les laisse masqués. Sert à jouer l'effacement AVANT le vol du Wild —
		 * voir le handler `tumbleBoard`.
		 */
		| { type: 'boardClearSymbols'; positions: Position[] }
		/**
		 * Remet au repos les symboles restés en état de gain. Un gain maximal
		 * arrête la cascade : aucun `tumbleBoard` ne vient retirer la dernière
		 * connexion, qui restait à l'écran jusqu'au spin suivant.
		 */
		| { type: 'boardRestore'; resetCharge?: boolean };
</script>

<script lang="ts">
	import _ from 'lodash';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';
	import { stateBetDerived } from 'state-shared';
	import { powerPace } from '../game/statePower.svelte';
	import { BoardContext } from 'components-shared';

	import { getContext } from '../game/context';
	import { FEATURE_FX, WILD_SYMBOL_NAMES, WIN_FX, zIndexes } from '../game/constants';
	import SymbolDepth from './SymbolDepth.svelte';
	import { stateWinFx, winFxKey } from '../game/stateWinFx.svelte';
	import { RAGE_END_AT, RAGE_SWAP_AT, rageElapsed, stateRageFx } from '../game/stateRageFx.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import BoardMask from './BoardMask.svelte';
	import BoardBase from './BoardBase.svelte';
	import BoardLight from './BoardLight.svelte';

	const context = getContext();

	let show = $state(true);

	context.eventEmitter.subscribeOnMount({
		stopButtonClick: () => context.stateGameDerived.enhancedBoard.stop(),
		boardSettle: ({ board }) => context.stateGameDerived.enhancedBoard.settle(board),
		boardShow: () => (show = true),
		boardRestore: ({ resetCharge }) => {
			show = true;
			for (const reel of context.stateGame.board) {
				for (const reelSymbol of reel.reelState.symbols) {
					if (reelSymbol.symbolState === 'win' || reelSymbol.symbolState === 'postWinStatic') {
						reelSymbol.symbolState = 'static';
					}
					// Après un gain maximal, la jauge de charge se referme : le round
					// est clos et aucun Bonus ne viendra de cette charge.
					if (resetCharge && reelSymbol.rawSymbol.charge) {
						reelSymbol.rawSymbol = { ...reelSymbol.rawSymbol, charge: 0 };
					}
				}
			}
		},
		boardHide: () => {
			show = false;
			stateWinFx.active = false;
		},
		/** La connexion quitte l'écran : fin de la mise au point. */
		winFramesHide: () => (stateWinFx.active = false),
		boardRageRenew: async ({ board, at }) => {
			const pace = powerPace();
			const symbolAt = (p: Position) => context.stateGame.board[p.reel]?.reelState.symbols[p.row];
			// Cases VISIBLES (lignes paddées 1 à 5), le Wild recentré excepté.
			const cells: Position[] = context.stateGame.board.flatMap((_reel, reel) =>
				_.range(1, 6)
					.map((row) => ({ reel, row }))
					.filter((p) => p.reel !== at.reel || p.row !== at.row),
			);
			const distance = (p: Position) => Math.hypot(p.reel - at.reel, p.row - at.row);

			/*
			 * TRAMPOLINE (`FEATURE_FX.rage.trampoline`) : l'ancien plateau rebondit
			 * vers l'écran en vague depuis le Wild, retombe, et chaque case reçoit
			 * son symbole du Book au moment où l'ancien a disparu. Un seul rAF pilote
			 * l'horloge des poses ET les échanges : un échange ne peut donc jamais
			 * arriver en retard sur la pose qui l'attend.
			 */
			const pending = new Map(cells.map((p) => [winFxKey(p.reel, p.row), p]));
			stateRageFx.delays = Object.fromEntries(
				cells.map((p) => [winFxKey(p.reel, p.row), distance(p) * FEATURE_FX.rage.trampoline.stagger]),
			);
			stateRageFx.pace = pace;
			stateRageFx.startedAt = stateRageFx.now = performance.now();
			for (const p of cells) {
				const reelSymbol = symbolAt(p);
				if (reelSymbol) reelSymbol.symbolState = 'rageBounce';
			}

			// Un `rawSymbol` affecté devient un proxy Svelte : l'identité ne dit pas
			// si la case a déjà reçu son symbole, ce Set si.
			const swapped = new Set<string>();
			await new Promise<void>((resolve) => {
				const step = (time: number) => {
					stateRageFx.now = time;
					for (const [key, p] of pending) {
						const elapsed = rageElapsed(key);
						const reelSymbol = symbolAt(p);
						if (elapsed >= RAGE_SWAP_AT && reelSymbol && !swapped.has(key)) {
							if (!swapped.size) context.eventEmitter.broadcast({ type: 'soundOnce', name: 'cascade_land' });
							swapped.add(key);
							reelSymbol.rawSymbol = board[p.reel][p.row];
						}
						if (elapsed >= RAGE_END_AT) {
							if (reelSymbol) reelSymbol.symbolState = 'static';
							pending.delete(key);
						}
					}
					if (pending.size) requestAnimationFrame(step);
					else resolve();
				};
				requestAnimationFrame(step);
			});

			// Le plateau du Book, padding compris : chaque case visible le porte déjà.
			context.stateGameDerived.enhancedBoard.settle(board);
		},
		boardWildSplit: async ({ positions }) => {
			// LA DIVISION : les Wild temporaires partent UN PAR UN du Wild d'origine
			// et volent jusqu'aux cases du Book (`boardWildPop`, `FEATURE_FX.split.fly`),
			// puis prennent leur place et jouent leur atterrissage. `temporary` : pas
			// de charge, usage unique, et `wildMove` ne les suit jamais. Le Wild
			// d'origine se relit sur le plateau (affichage seulement : le Book a déjà
			// placé les copies).
			const origin = context.stateGame.board
				.flatMap((reel, reelIndex) =>
					reel.reelState.symbols.map((symbol, row) => ({ symbol, at: { reel: reelIndex, row } })),
				)
				.find(({ symbol }) => WILD_SYMBOL_NAMES.has(symbol.rawSymbol.name) && !symbol.rawSymbol.temporary)?.at;
			for (const [index, position] of positions.entries()) {
				const reelSymbol = context.stateGame.board[position.reel]?.reelState.symbols[position.row];
				if (!reelSymbol) {
					console.error('boardWildSplit : position hors plateau', position);
					continue;
				}
				if (index > 0) await waitForTimeout(FEATURE_FX.split.pop.gap / powerPace());
				reelSymbol.symbolState = 'hidden';
				await context.eventEmitter.broadcastAsync({ type: 'boardWildPop', at: position, from: origin });
				reelSymbol.rawSymbol = { name: 'W', temporary: true };
				reelSymbol.symbolState = 'land';
			}
		},
		boardClearSymbols: async ({ positions }) => {
			const getPromises = () =>
				positions.map(async (position) => {
					const reelSymbol = context.stateGame.board[position.reel]?.reelState.symbols[position.row];
					if (!reelSymbol) return;
					reelSymbol.symbolState = 'explosion';
					await waitForResolve((resolve) => (reelSymbol.oncomplete = resolve));
					reelSymbol.symbolState = 'hidden';
				});

			await Promise.all(getPromises());
		},
		boardWithAnimateSymbols: async ({ symbolPositions }) => {
			// Vague de connexion (`WIN_FX.wave`) : un symbole après l'autre, de gauche
			// à droite puis de haut en bas. C'est l'ÉTAT `win` qui part en décalé :
			// rig, zoom, halo et hit suivent tous ensemble.
			const ordered = _.sortBy(symbolPositions, ['reel', 'row']);
			const { stepMs, maxSpanMs } = WIN_FX.wave;
			const step = ordered.length > 1 ? Math.min(stepMs, maxSpanMs / (ordered.length - 1)) : 0;
			stateWinFx.delays = Object.fromEntries(ordered.map((p, rank) => [winFxKey(p.reel, p.row), rank * step]));
			stateWinFx.active = true;
			stateWinFx.calm = true;
			const pace = stateBetDerived.timeScale();
			const getPromises = () =>
				ordered.map(async (position, rank) => {
					const reelSymbol = context.stateGame.board[position.reel].reelState.symbols[position.row];
					if (rank) await waitForTimeout((rank * step) / pace);
					reelSymbol.symbolState = 'win';					await waitForResolve((resolve) => (reelSymbol.oncomplete = resolve));
					reelSymbol.symbolState = 'postWinStatic';
				});

			await Promise.all(getPromises());
		},
	});

	context.stateGameDerived.enhancedBoard.readyToSpinEffect();
</script>

{#if show}
	<BoardContext animate={false}>
		<BoardContainer zIndex={zIndexes.board}>
			<BoardMask />
			<SymbolDepth>
				<BoardLight>
					<BoardBase />
				</BoardLight>
			</SymbolDepth>
		</BoardContainer>
	</BoardContext>

	<BoardContext animate={true}>
		<BoardContainer zIndex={zIndexes.board}>
			<SymbolDepth>
				<BoardBase />
			</SymbolDepth>
		</BoardContainer>
	</BoardContext>
{/if}
