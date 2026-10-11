<script lang="ts">
	import { Graphics } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { stateFx } from '../game/stateFx.svelte';
	import { zIndexes } from '../game/constants';

	/**
	 * Vignettage de transe — un halo coloré qui monte des bords de l'écran et
	 * bat avec `stateFx.beat`. Rouge quand le Bonus approche, doré pendant un
	 * gros gain. Absent au repos (`vignette` à 0).
	 *
	 * Le dégradé est DESSINÉ en anneaux superposés : un `FillGradient` ne
	 * rendait rien dans ce pipeline.
	 *
	 * PERFORMANCE — la géométrie ne dépend que de la taille du canevas et de la
	 * couleur : elle n'est retracée que si elles changent. Le battement anime
	 * seulement l'opacité (`alpha`). Lire `stateFx.vignette` dans `draw`
	 * retessellait les 14 anneaux à chaque image, pile pendant le bait.
	 */
	const context = getContext();
	const RINGS = 14;
</script>

{#if stateFx.vignette > 0.01}
	<Graphics
		zIndex={zIndexes.trance}
		alpha={stateFx.vignette}
		draw={(graphics) => {
			graphics.clear();
			const { width, height } = context.stateLayoutDerived.canvasSizes();
			const depth = Math.min(width, height) * 0.27;
			const band = depth / RINGS;
			for (let i = 0; i < RINGS; i++) {
				const falloff = (1 - i / RINGS) ** 2;
				const inset = i * band;
				graphics
					.rect(inset, inset, width - inset * 2, height - inset * 2)
					.stroke({ width: band + 1, color: stateFx.vignetteColor, alpha: 0.2 * falloff, alignment: 1 });
			}
		}}
	/>
{/if}
