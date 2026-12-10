<script lang="ts">
	import type { Snippet } from 'svelte';

	import type { Filter } from 'pixi.js';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';

	type Props = {
		children: Snippet;
		alpha?: number;
		/** Teinte (lumière du bait d'anticipation, `BoardFrame`). */
		tint?: number;
		/** Filtre temporaire ; absent : liste vide, car pixi-svelte ignore `undefined` et le garderait. */
		filters?: Filter | null;
	};

	const props: Props = $props();

	const context = getContext();
</script>

<Container
	x={context.stateGameDerived.boardLayout().x}
	y={context.stateGameDerived.boardLayout().y}
	pivot={context.stateGameDerived.boardLayout().pivot}
	scale={context.stateGameDerived.boardLayout().scale}
	alpha={props.alpha ?? 1}
	tint={props.tint ?? 0xffffff}
	filters={props.filters ? [props.filters] : []}
>
	{@render props.children()}
</Container>
