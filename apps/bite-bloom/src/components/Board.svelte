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
		 * Fait disparaître les symboles des cases fournies, sur le plateau normal,
		 * et les laisse masqués. Sert à jouer l'effacement AVANT le vol du Wild —
		 * voir le handler `tumbleBoard`.
		 */
		| { type: 'boardClearSymbols'; positions: Position[] };
</script>

<script lang="ts">
	import { waitForResolve } from 'utils-shared/wait';
	import { BoardContext } from 'components-shared';

	import { getContext } from '../game/context';
	import { zIndexes } from '../game/constants';
	import BoardContainer from './BoardContainer.svelte';
	import BoardMask from './BoardMask.svelte';
	import BoardBase from './BoardBase.svelte';

	const context = getContext();

	let show = $state(true);

	context.eventEmitter.subscribeOnMount({
		stopButtonClick: () => context.stateGameDerived.enhancedBoard.stop(),
		boardSettle: ({ board }) => context.stateGameDerived.enhancedBoard.settle(board),
		boardShow: () => (show = true),
		boardHide: () => (show = false),
		boardWildSplit: async ({ positions }) => {
			/**
			 * Case du Wild PERMANENT, cherchée sur le plateau.
			 *
			 * Le Book ne la transmet pas : `wildSplit` ne porte que les destinations.
			 * La relire ici n'est pas une décision de jeu — elle ne change ni le
			 * résultat, ni les cases, ni la suite de la séquence. Elle ne sert qu'à
			 * savoir d'où partent les éclats. Le Wild permanent est le seul `W` sans
			 * drapeau `temporary` ; s'il est introuvable, on renonce simplement au vol
			 * et les Wild temporaires apparaissent sans lui.
			 */
			const permanentWild = context.stateGame.board.reduce<Position | undefined>(
				(found, reel, reelIndex) =>
					found ??
					reel.reelState.symbols.reduce<Position | undefined>(
						(inner, symbol, rowIndex) =>
							inner ??
							(symbol.rawSymbol.name === 'W' && !symbol.rawSymbol.temporary
								? { reel: reelIndex, row: rowIndex }
								: undefined),
						undefined,
					),
				undefined,
			);

			if (permanentWild) {
				await context.eventEmitter.broadcastAsync({
					type: 'featureSplitBurst',
					from: permanentWild,
					to: positions,
				});
			}

			const getPromises = () =>
				positions.map(async (position) => {
					const reelSymbol = context.stateGame.board[position.reel]?.reelState.symbols[position.row];
					if (!reelSymbol) {
						console.error('boardWildSplit : position hors plateau', position);
						return;
					}
					// `temporary` est ce qui les distingue du Wild permanent : pas de
					// charge, usage unique, et `wildMove` ne les suit jamais.
					reelSymbol.rawSymbol = { name: 'W', temporary: true };
					reelSymbol.symbolState = 'win';
					await waitForResolve((resolve) => (reelSymbol.oncomplete = resolve));
					reelSymbol.symbolState = 'static';
				});

			await Promise.all(getPromises());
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
			const getPromises = () =>
				symbolPositions.map(async (position) => {
					const reelSymbol = context.stateGame.board[position.reel].reelState.symbols[position.row];
					reelSymbol.symbolState = 'win';
					await waitForResolve((resolve) => (reelSymbol.oncomplete = resolve));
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
			<BoardBase />
		</BoardContainer>
	</BoardContext>

	<BoardContext animate={true}>
		<BoardContainer zIndex={zIndexes.board}>
			<BoardBase />
		</BoardContainer>
	</BoardContext>
{/if}
