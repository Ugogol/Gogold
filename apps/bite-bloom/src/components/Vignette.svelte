<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import * as PIXI from 'pixi.js';
	import { BaseSprite } from 'pixi-svelte';

	import { getContext } from '../game/context';

	/**
	 * Ombre qui monte des bords de l'écran — partagée par le vignettage de
	 * transe (`TranceVignette`) et le vignettage d'ambiance du décor
	 * (`SCENE_VIGNETTE`).
	 *
	 * Le dégradé est PEINT pixel par pixel dans une texture basse résolution,
	 * blanche, que la couleur teinte (`tint`). Il était dessiné en anneaux
	 * rectangulaires empilés : leurs recouvrements traçaient des traits et un
	 * rectangle visibles. Ici l'ombre suit la distance au bord, coins arrondis,
	 * sans aucune arête.
	 *
	 * PERFORMANCE — la texture ne dépend que de la taille du canevas et de la
	 * profondeur : elle n'est repeinte que si l'une change. Opacité et couleur
	 * passent par `alpha` et `tint`.
	 */
	type Props = {
		/** Profondeur de l'ombre, en part du plus petit côté de l'écran. */
		depth: number;
		/** Opacité au ras du bord. */
		alpha: number;
		color: number;
		zIndex: number;
	};
	const props: Props = $props();
	const context = getContext();
	/** Résolution de la texture : un dégradé n'a pas de détail à perdre. */
	const RESOLUTION = 0.25;

	const paint = (width: number, height: number, share: number) => {
		const w = Math.max(1, Math.round(width * RESOLUTION));
		const h = Math.max(1, Math.round(height * RESOLUTION));
		const depth = Math.min(w, h) * share;
		const canvas = document.createElement('canvas');
		canvas.width = w;
		canvas.height = h;
		const g = canvas.getContext('2d')!;
		const image = g.createImageData(w, h);
		for (let y = 0; y < h; y++) {
			// Distance au rectangle intérieur (bords rentrés de `depth`) : nulle au
			// centre, `depth` au ras du bord, arrondie dans les coins.
			const dy = Math.max(0, depth - (y + 0.5), y + 0.5 - (h - depth));
			for (let x = 0; x < w; x++) {
				const dx = Math.max(0, depth - (x + 0.5), x + 0.5 - (w - depth));
				const t = Math.min(1, Math.hypot(dx, dy) / depth);
				const i = (y * w + x) * 4;
				image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
				image.data[i + 3] = Math.round(255 * t * t);
			}
		}
		g.putImageData(image, 0, 0);
		return PIXI.Texture.from(canvas);
	};

	const size = $derived(context.stateLayoutDerived.canvasSizes());
	let texture = $state<PIXI.Texture | null>(null);
	$effect(() => {
		const next = paint(size.width, size.height, props.depth);
		untrack(() => texture?.destroy(true));
		texture = next;
	});
	onDestroy(() => texture?.destroy(true));
</script>

{#if texture && props.alpha > 0.002}
	<BaseSprite
		{texture}
		zIndex={props.zIndex}
		width={size.width}
		height={size.height}
		tint={props.color}
		alpha={props.alpha}
	/>
{/if}
