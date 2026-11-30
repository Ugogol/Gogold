<script lang="ts">
	import * as PIXI from 'pixi.js';
	import { Graphics } from 'pixi-svelte';

	import { THEME } from './theme';

	/**
	 * VOILE SOUS LA BARRE — dégradé sombre du bas de l'écran vers le haut,
	 * transparent à son sommet. Le kit posait ses commandes sur un flou
	 * d'arrière-plan (`backdrop-filter`) que Pixi n'a pas : sur un décor clair,
	 * le texte blanc et les boutons translucides s'y perdaient. Aucun dessin :
	 * un simple dégradé, sous toutes les pièces de la barre.
	 *
	 * `screen` : l'écran réel en unités standard ; `bottom` : son bord bas ;
	 * `band` : hauteur occupée par la barre (0 = pas de voile).
	 */
	type Props = { screen: { x: number; width: number }; bottom: number; band: number };
	const props: Props = $props();

	const fill = new PIXI.FillGradient({
		type: 'linear',
		start: { x: 0, y: 0 },
		end: { x: 0, y: 1 },
		textureSpace: 'local',
		colorStops: THEME.scrim.stops.map(([offset, alpha]) => ({
			offset,
			color: new PIXI.Color(THEME.scrim.color).setAlpha(alpha).toRgbaString(),
		})),
	});
	const height = $derived(props.band * THEME.scrim.reach);
</script>

{#if props.band > 0}
	<!-- Dessiné à l'origine puis posé : le dégradé `local` se cale sur la forme. -->
	<Graphics
		x={props.screen.x}
		y={props.bottom - height}
		draw={(g) => {
			g.clear();
			g.rect(0, 0, props.screen.width, height).fill(fill);
		}}
	/>
{/if}
