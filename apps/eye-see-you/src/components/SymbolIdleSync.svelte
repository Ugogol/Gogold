<script lang="ts" module>
	/**
	 * Une seule boucle d'images pour tous les symboles au repos : chaque image,
	 * chaque piste est recalée sur l'horloge commune.
	 */
	const synced = new Set<() => void>();
	let frame = 0;
	const tick = () => {
		synced.forEach((sync) => sync());
		frame = synced.size ? requestAnimationFrame(tick) : 0;
	};
	const register = (sync: () => void) => {
		synced.add(sync);
		if (!frame) frame = requestAnimationFrame(tick);
		return () => synced.delete(sync);
	};
</script>

<script lang="ts">
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Cale la boucle du `SpineProvider` parent sur le temps écoulé depuis la
	 * pose de la case (`game/symbolIdle.ts`). Même pattern qu'`IdleSync` de
	 * BITE BLOOM : lit le squelette par `getContextSpine()`, agit dessus, ne
	 * rend rien.
	 *
	 * Recalée à CHAQUE image, pas seulement au départ : PixiJS plafonne le temps
	 * qui avance entre deux images (100 ms). Sur un appareil qui rame, la piste
	 * prenait du retard sur l'horloge, et l'instance recréée au gain sautait de
	 * pose (mesuré : 0,29 s en médiane, jusqu'à 1,1 s, sur un rendu logiciel).
	 */
	type Props = { animation: string; since: number };

	const props: Props = $props();
	const spine = getContextSpine();

	$effect(() => {
		const { animation, since } = props;
		const sync = () => {
			const entry = spine.state.tracks[0];
			if (!entry || entry.animation?.name !== animation) return;
			entry.trackTime = (performance.now() - since) / 1000;
		};
		sync();
		return register(sync);
	});
</script>
