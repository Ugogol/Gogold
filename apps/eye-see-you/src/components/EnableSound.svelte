<script lang="ts">
	import { onMount } from 'svelte';

	import type { LoadedAudio } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { sound, type SoundName } from '../game/sound';

	// Repris d'`apps/lines` : charge la banque dans les lecteurs du SDK, et suit
	// le volume, le mute et la mise en veille de l'onglet.
	const context = getContext();

	onMount(() => {
		const loadedAudio = $state.snapshot(context.stateApp.loadedAssets['sound']) as LoadedAudio<SoundName>;
		const { destroy } = sound.load(loadedAudio);

		return () => {
			destroy();
		};
	});

	sound.enableEffect();
	sound.volumeEffect();
</script>
