<script lang="ts">
	import { SvelteDate } from 'svelte/reactivity';
	import { Text, REM } from 'pixi-svelte';

	import { UI_SKIN } from '../game/constants';

	/**
	 * Heure, en haut à gauche — l'emplacement `gameName` de l'UI Stake, rempli
	 * par le jeu.
	 *
	 * Comme `UiGameName` du SDK, mais SANS le nom du jeu : le logo l'affiche
	 * déjà. Contour prune des montants : en blanc seul, le texte disparaissait
	 * sur le ciel lavande du décor.
	 */

	const date = new SvelteDate();
	const clock = $derived(
		date.toLocaleTimeString('en-US', { hour: 'numeric', minute: 'numeric', hour12: false }),
	);

	$effect(() => {
		const interval = setInterval(() => date.setTime(Date.now()), 1000);
		return () => clearInterval(interval);
	});

	const style = {
		...UI_SKIN.labelStyle,
		fontSize: REM * 1.5,
		lineHeight: REM * 2,
		stroke: { color: 0x5a1638, width: 5, join: 'round' },
	} as const;
</script>

<Text text={clock} {style} />
