<script lang="ts">
	import { Container } from 'pixi-svelte';

	import Symbol from './Symbol.svelte';
	import SymbolWrap from './SymbolWrap.svelte';
	import { getSymbolX } from '../game/utils';
	import { landedAt, markLanded } from '../game/symbolIdle';
	import type { ReelSymbol } from '../game/stateGame.svelte';
	import { getContext } from '../game/context';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import { impulseOffset } from '../game/stateImpulse.svelte';

	type Props = {
		reelIndex: number;
		reelSymbol: ReelSymbol;
	};

	const props: Props = $props();
	const context = getContext();

	/** Wilds épinglés pendant la rotation : ceux des rouleaux sont masqués, `PinnedWilds` les dessine fixes. */
	const masked = $derived(
		context.stateGame.pinnedWilds.length > 0 &&
			props.reelSymbol.rawSymbol.name === 'W' &&
			Boolean(props.reelSymbol.rawSymbol.incrust),
	);

	/**
	 * Bait d'anticipation : la lumière du rouleau (`baitMotion.reels`, réglée
	 * par `BaitDirector`), sauf pour un Scatter posé, qui reste plein. Sous un
	 * panneau, la salle entière recule, Scatters compris (`setStageLight`).
	 */
	const light = $derived(
		props.reelSymbol.rawSymbol.name === 'S' &&
			context.stateGame.board[props.reelIndex].reelState.motion !== 'spinning'
			? baitMotion.scatters.current
			: baitMotion.reels[props.reelIndex].current,
	);

	/** Écart au passage de l'onde d'un impact (`stateImpulse`). */
	const impulse = $derived(impulseOffset(props.reelIndex, props.reelSymbol.symbolY()));

	// La case se pose : sa boucle repartira de la pose fixe du sprite.
	$effect(() => {
		if (props.reelSymbol.symbolState === 'land') markLanded(props.reelSymbol);
	});
</script>

<!-- `SymbolWrap` dehors : il ne monte rien hors du cadre. Au départ d'un tour,
     les rouleaux comptent plus de cent symboles ; un conteneur pour chacun
     figeait l'image. -->
<SymbolWrap
	x={getSymbolX(props.reelIndex) + impulse.x}
	y={props.reelSymbol.symbolY() + impulse.y}
	animating={['land', 'win', 'winQuiet'].includes(props.reelSymbol.symbolState)}
>
	<Container alpha={masked ? 0 : 1} tint={grey(light)}>
		<Symbol
			state={props.reelSymbol.symbolState}
			rawSymbol={props.reelSymbol.rawSymbol}
			landedAt={landedAt(props.reelSymbol)}
			oncomplete={() => {
				if (props.reelSymbol.symbolState === 'win') props.reelSymbol.oncomplete();
				if (props.reelSymbol.symbolState === 'land') props.reelSymbol.symbolState = 'static';
			}}
		/>
	</Container>
</SymbolWrap>
