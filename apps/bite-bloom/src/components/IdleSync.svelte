<script lang="ts" module>
	/**
	 * Une seule boucle d'images pour TOUS les symboles au repos : chaque image,
	 * chaque piste de repos est recalée sur l'horloge commune.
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

	import { rhythmClock, type IdleRhythm } from '../game/symbolRhythm';

	/**
	 * Cale la boucle de repos du `SpineProvider` parent sur l'horloge commune —
	 * voir `symbolRhythm`. Même pattern que `SpineSkin` : il lit le squelette par
	 * `getContextSpine()`, agit dessus et ne rend rien.
	 *
	 * Recalée à CHAQUE image, pas seulement au départ : PixiJS plafonne le temps
	 * qui avance entre deux images (100 ms). Sur un appareil qui rame, la piste
	 * prenait du retard sur l'horloge, et l'instance suivante — recréée calée —
	 * sautait d'un coup (mesuré : jusqu'à 0,4 boucle d'écart). Aucun fondu
	 * d'entrée : deux instances qui lisent la même horloge montrent la même pose.
	 */
	type Props = { animation: string | null; looping: boolean; rhythm: IdleRhythm };

	const props: Props = $props();
	const spine = getContextSpine();

	$effect(() => {
		const { animation, looping, rhythm } = props;
		if (!animation || !looping) return;
		const sync = () => {
			const entry = spine.state.tracks[0];
			if (!entry || entry.animation?.name !== animation) return;
			entry.timeScale = rhythm.rate;
			entry.trackTime = rhythmClock() * rhythm.rate + rhythm.phase * (entry.animation.duration || 1);
		};
		sync();
		return register(sync);
	});
</script>
