<script lang="ts">
	import { Container } from 'pixi-svelte';

	import Symbol from './Symbol.svelte';
	import SymbolWrap from './SymbolWrap.svelte';
	import { getSymbolX } from '../game/utils';
	import { stateGame, type ReelSymbol } from '../game/stateGame.svelte';
	import { WILD_SYMBOL_NAMES } from '../game/constants';

	type Props = {
		reelIndex: number;
		reelSymbol: ReelSymbol;
	};

	const props: Props = $props();

	/** Wild épinglé : celui des rouleaux est masqué, `PinnedWild` le dessine fixe. */
	const masked = $derived(
		stateGame.pinnedWild !== null &&
			WILD_SYMBOL_NAMES.has(props.reelSymbol.rawSymbol.name) &&
			!props.reelSymbol.rawSymbol.temporary,
	);
</script>

<Container alpha={masked ? 0 : 1}>

<SymbolWrap
	x={getSymbolX(props.reelIndex)}
	y={props.reelSymbol.symbolY.current}
	animating={props.reelSymbol.symbolState === 'land' || props.reelSymbol.symbolState === 'win'}
>
	<Symbol
		state={props.reelSymbol.symbolState}
		rawSymbol={props.reelSymbol.rawSymbol}
		oncomplete={props.reelSymbol.oncomplete}
	/>
</SymbolWrap>
</Container>
