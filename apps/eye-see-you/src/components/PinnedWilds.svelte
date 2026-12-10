<script lang="ts">
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { getSymbolX, getSymbolY } from '../game/utils';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import Symbol from './Symbol.svelte';

	/**
	 * WILDS FIXES pendant la rotation, entre deux free spins — voir
	 * `stateGame.pinnedWilds` (pattern `PinnedWild` de BITE BLOOM). Dessinés sur
	 * leurs cases, au-dessus du plateau ; les Wilds incrustés des rouleaux sont
	 * masqués pendant ce temps (`ReelSymbol`). Même symbole que sur le plateau :
	 * `idleIncrust` sur l'horloge commune et badge posé — la relève, au début
	 * comme à la fin de la rotation, ne saute pas.
	 */
	const context = getContext();
</script>

{#if context.stateGame.pinnedWilds.length}
	<BoardContainer>
		{#each context.stateGame.pinnedWilds as pin (`${pin.reel}-${pin.row}`)}
			<Container x={getSymbolX(pin.reel)} y={getSymbolY(pin.row - 1)} tint={grey(baitMotion.reels[pin.reel].current)}>
				<Symbol state="static" rawSymbol={pin.rawSymbol} landedAt={0} />
			</Container>
		{/each}
	</BoardContainer>
{/if}
