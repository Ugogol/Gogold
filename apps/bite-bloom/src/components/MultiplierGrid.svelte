<script lang="ts" module>
	/**
	 * Mêmes noms d'events que `apps/cluster` : la grille s'affiche, se met à jour,
	 * se vide, se cache. Aucun event inventé — `updateGrid` suffit côté Book.
	 */
	export type EmitterEventMultiplierGrid =
		| { type: 'multiplierGridShow' }
		| { type: 'multiplierGridHide' }
		| { type: 'multiplierGridUpdate'; grid: number[][] }
		/**
		 * Mise à jour CASE PAR CASE, en vague partant du centre — l'entrée en Super
		 * Bonus, où toute la grille double. Les valeurs sont celles du Book.
		 */
		| { type: 'multiplierGridSweep'; grid: number[][] }
		| { type: 'multiplierGridClear' };
</script>

<script lang="ts">
	import _ from 'lodash';
	import { Rectangle } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import BoardContainer from './BoardContainer.svelte';
	import MultiplierBadge from './MultiplierBadge.svelte';
	import { getSymbolX, getSymbolY } from '../game/utils';
	import { getContext } from '../game/context';
	import { BOARD_DIMENSIONS, CELL_SIZE, MULTIPLIER_BADGE, MULTIPLIER_SWEEP, zIndexes } from '../game/constants';

	/**
	 * Multiplicateurs de case.
	 *
	 * Le multiplicateur appartient à LA POSITION, jamais au symbole : ce calque
	 * est indexé par la case et ne connaît rien du contenu du plateau. Un symbole
	 * peut exploser, tomber, être remplacé — la valeur reste.
	 *
	 * ⚠️ INDEXATION — `grid[reel][row]` utilise les LIGNES VISIBLES (0 à 4), pas
	 * l'indexation paddée du board. `getSymbolY` attend précisément un index de
	 * ligne visible : la valeur s'y branche donc sans conversion. Voir
	 * `boardRowToGridRow` dans `game/utils.ts` pour la frontière entre les deux.
	 *
	 * Le frontend ne calcule aucune progression : il affiche la grille reçue.
	 */
	const context = getContext();

	/** Grille neutre : que des zéros, donc aucun badge. */
	const emptyGrid = () =>
		_.range(BOARD_DIMENSIONS.x).map(() => _.range(BOARD_DIMENSIONS.y).map(() => 0));

	let show = $state(false);
	let grid = $state(emptyGrid());

	context.eventEmitter.subscribeOnMount({
		multiplierGridShow: () => (show = true),
		multiplierGridHide: () => (show = false),
		multiplierGridUpdate: (emitterEvent) => (grid = emitterEvent.grid),
		multiplierGridClear: () => (grid = emptyGrid()),
		multiplierGridSweep: async ({ grid: target }) => {
			const pace = stateBetDerived.timeScale();
			const centre = { reel: (BOARD_DIMENSIONS.x - 1) / 2, row: (BOARD_DIMENSIONS.y - 1) / 2 };
			const cells = _.sortBy(
				_.range(BOARD_DIMENSIONS.x).flatMap((reel) =>
					_.range(BOARD_DIMENSIONS.y).map((row) => ({ reel, row })),
				),
				(c) => Math.hypot(c.reel - centre.reel, c.row - centre.row),
			);
			for (const cell of cells) {
				const next = grid.map((column) => [...column]);
				next[cell.reel][cell.row] = target[cell.reel][cell.row];
				grid = next;
				flashes = [...flashes, { key: `${cell.reel}-${cell.row}-${flashSeq++}`, ...cell, born: performance.now() }];
				await waitForTimeout(MULTIPLIER_SWEEP.stepMs / pace);
			}
			grid = target;
			await waitForTimeout(MULTIPLIER_SWEEP.flashMs / pace);
			flashes = [];
		},
	});

	/** Éclat doré posé sur chaque case au moment où elle double. */
	type Flash = { key: string; reel: number; row: number; born: number };
	let flashes = $state<Flash[]>([]);
	let flashSeq = 0;
	let now = $state(0);
	$effect(() => {
		if (flashes.length === 0) return;
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	const flashAlpha = (flash: Flash) =>
		Math.max(0, 1 - (now - flash.born) / MULTIPLIER_SWEEP.flashMs) * MULTIPLIER_SWEEP.flashAlpha;

	/**
	 * `0` comme `1` valent le x1 implicite : rien n'est dessiné. Les books Stake
	 * réels envoient `0` pour une case neutre ; on accepte les deux.
	 */
	const badges = $derived(
		grid.flatMap((reel, reelIndex) =>
			reel.flatMap((multiplier, gridRow) =>
				multiplier > 1
					? [{ key: `${reelIndex}-${gridRow}`, reelIndex, gridRow, multiplier }]
					: [],
			),
		),
	);

</script>

{#if show}
	<BoardContainer zIndex={zIndexes.multiplierGrid}>
		<!-- Clé = case ET valeur : une valeur qui change remonte le badge et rejoue son apparition. -->
		{#each flashes as flash (flash.key)}
			<Rectangle
				anchor={0.5}
				x={getSymbolX(flash.reel)}
				y={getSymbolY(flash.row)}
				width={CELL_SIZE}
				height={CELL_SIZE}
				borderRadius={CELL_SIZE * 0.18}
				backgroundColor={MULTIPLIER_SWEEP.flashColor}
				backgroundAlpha={flashAlpha(flash)}
			/>
		{/each}
		{#each badges as badge (`${badge.key}-${badge.multiplier}`)}
			<MultiplierBadge
				x={getSymbolX(badge.reelIndex) + CELL_SIZE * MULTIPLIER_BADGE.offsetRatio.x}
				y={getSymbolY(badge.gridRow) + CELL_SIZE * MULTIPLIER_BADGE.offsetRatio.y}
				multiplier={badge.multiplier}
			/>
		{/each}
	</BoardContainer>
{/if}
