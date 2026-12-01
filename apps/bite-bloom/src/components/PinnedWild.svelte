<script lang="ts">
	import { Container } from 'pixi-svelte';

	import BoardContainer from './BoardContainer.svelte';
	import Symbol from './Symbol.svelte';
	import { getSymbolX, getSymbolY } from '../game/utils';
	import { stateGame } from '../game/stateGame.svelte';
	import { zIndexes } from '../game/constants';

	/**
	 * WILD FIXE pendant la chute des rouleaux, entre deux Free Spins — voir
	 * `stateGame.pinnedWild`. Dessiné sur sa case, au-dessus du plateau ; les
	 * Wild des rouleaux sont masqués pendant ce temps (`ReelSymbol`).
	 */
</script>

{#if stateGame.pinnedWild}
	{@const pin = stateGame.pinnedWild}
	<BoardContainer zIndex={zIndexes.pinnedWild}>
		<Container x={getSymbolX(pin.reel)} y={getSymbolY(pin.row - 1)}>
			<Symbol reel={pin.reel} state="static" rawSymbol={pin.rawSymbol} />
		</Container>
	</BoardContainer>
{/if}
