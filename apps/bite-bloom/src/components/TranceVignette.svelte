<script lang="ts">
	import Vignette from './Vignette.svelte';
	import { stateFx } from '../game/stateFx.svelte';
	import { zIndexes } from '../game/constants';

	/**
	 * Vignettage de transe — une ombre colorée qui monte des bords de l'écran et
	 * bat avec `stateFx.beat`. Rouge quand le Bonus approche, doré pendant un
	 * gros gain. Absent au repos (`vignette` à 0). Le dégradé : `Vignette`.
	 */
	/** Profondeur de l'ombre, en part du plus petit côté de l'écran. */
	const DEPTH = 0.27;
	/** Opacité au ras du bord. */
	const EDGE_ALPHA = 0.2;
</script>

<Vignette depth={DEPTH} alpha={EDGE_ALPHA * stateFx.vignette} color={stateFx.vignetteColor} zIndex={zIndexes.trance} />
