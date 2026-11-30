<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { DropShadowFilter } from 'pixi-filters';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_DEPTH, SYMBOL_FILTER_MARGIN, SYMBOL_SIZE } from '../game/constants';

	/**
	 * PROFONDEUR — ombre douce sous tout ce que la couche contient (les
	 * symboles du plateau, ceux qui chutent). Voir `SYMBOL_DEPTH`.
	 *
	 * UN filtre pour toute la couche, pas un par symbole : un seul passage de
	 * flou, quel que soit le nombre de symboles. Aucun élément graphique ajouté :
	 * l'ombre est la silhouette du symbole lui-même. Décoratif.
	 */
	type Props = { children: Snippet };
	const props: Props = $props();

	const filter = new DropShadowFilter({
		offset: { ...SYMBOL_DEPTH.offset },
		blur: SYMBOL_DEPTH.blur,
		quality: SYMBOL_DEPTH.quality,
		alpha: SYMBOL_DEPTH.alpha,
		color: SYMBOL_DEPTH.color,
	});
	// Résolution de l'écran : à 1, toute la couche de symboles serait pixelisée sur Retina.
	filter.resolution = 'inherit';
	// Marge en pixels d'écran : voir `SYMBOL_FILTER_MARGIN`.
	const context = getContext();
	$effect(() => {
		filter.padding = SYMBOL_SIZE * SYMBOL_FILTER_MARGIN * context.stateLayoutDerived.mainLayout().scale;
	});
	onDestroy(() => filter.destroy());
</script>

<Container filters={[filter]}>
	{@render props.children()}
</Container>
