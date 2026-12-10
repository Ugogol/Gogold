<script lang="ts" module>
	import type { Position } from '../game/types';

	export type EmitterEventWinOutline =
		| { type: 'winOutlineShow'; positions: Position[]; color: number }
		| { type: 'winOutlineHide' };
</script>

<script lang="ts">
	import { Graphics } from 'pixi-svelte';

	import { SYMBOL_SIZE } from '../game/constants';
	import { getContext } from '../game/context';
	import { getSymbolX } from '../game/utils';
	import BoardContainer from './BoardContainer.svelte';

	/**
	 * LISERÉ des cases d'un gain, sans aucune célébration : gain inférieur à la
	 * mise (montré, jamais fêté), y compris ses voies expliquées. Un gain fêté
	 * passe par `boardSpotlight` (`Board`). Lignes au format du book (0 = padding
	 * haut), comme `winInfo`.
	 */
	const context = getContext();

	let outline = $state<{ positions: Position[]; color: number } | null>(null);

	context.eventEmitter.subscribeOnMount({
		winOutlineShow: ({ positions, color }) => (outline = { positions, color }),
		winOutlineHide: () => (outline = null),
	});

	const INSET = 6;
</script>

{#if outline}
	{@const { positions, color } = outline}
	<BoardContainer>
		<Graphics
			draw={(g) => {
				g.clear();
				for (const position of positions) {
					const x = getSymbolX(position.reel) - SYMBOL_SIZE / 2 + INSET;
					const y = (position.row - 1) * SYMBOL_SIZE + INSET;
					g.roundRect(x, y, SYMBOL_SIZE - INSET * 2, SYMBOL_SIZE - INSET * 2, 14).stroke({
						color,
						width: 3,
						alpha: 0.8,
					});
				}
			}}
		/>
	</BoardContainer>
{/if}
