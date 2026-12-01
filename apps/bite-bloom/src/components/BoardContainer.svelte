<script lang="ts">
	import type { Snippet } from 'svelte';

	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { stateFx } from '../game/stateFx.svelte';

	type Props = {
		children: Snippet;
		/**
		 * Ordre de dessin entre les calques du plateau.
		 *
		 * `pixi-svelte` appelle `sortChildren()` du parent après chaque ajout : le
		 * zIndex fait donc autorité, et c'est le SEUL moyen fiable d'ordonner les
		 * calques. L'ordre de montage ne suffit pas — un composant qui se démonte
		 * et se remonte (le plateau pendant un tumble) repasserait devant.
		 */
		zIndex?: number;
	};

	const props: Props = $props();

	const context = getContext();
</script>

<!--
	L'offset de secousse est ajouté ICI, donc à TOUS les calques du plateau à la
	fois : plaque, cases, symboles, tumble, multiplicateurs et Wild en vol
	montent chacun leur propre `BoardContainer`. Secouer la machine entière plutôt
	qu'un calque est la seule façon que l'impact se lise comme un choc et non
	comme un élément qui se détache du reste.

	Au repos les deux valeurs sont exactement 0 : la position nominale n'est
	jamais approchée, elle est atteinte.
-->
<Container
	zIndex={props.zIndex ?? 0}
	x={context.stateGameDerived.boardLayout().x + stateFx.offsetX}
	y={context.stateGameDerived.boardLayout().y + stateFx.offsetY}
	scale={stateFx.scale}
	pivot={context.stateGameDerived.boardLayout().pivot}
>
	{@render props.children()}
</Container>
