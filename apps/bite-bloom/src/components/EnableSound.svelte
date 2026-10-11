<script lang="ts">
	import { onMount } from 'svelte';
	import type { LoadedAudio } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { sound, type SoundName } from '../game/sound';

	/**
	 * Branche la banque audio chargée sur l'instance `createSound` du SDK.
	 *
	 * Repris tel quel d'`apps/lines` : le SDK possède déjà le chargement, le
	 * volume, le mute et la mise en veille quand l'onglet passe en arrière-plan.
	 * Rien de tout cela n'est réimplémenté.
	 *
	 * Le navigateur n'autorise l'audio qu'après une interaction de l'utilisateur.
	 * Ce composant se contente donc de préparer les lecteurs ; c'est `Sound` qui
	 * lance la musique, et seulement une fois le jeu en main.
	 */
	const context = getContext();

	onMount(() => {
		const loadedAudio = $state.snapshot(
			context.stateApp.loadedAssets['sound'],
		) as LoadedAudio<SoundName>;
		const { destroy } = sound.load(loadedAudio);

		return () => {
			destroy();
		};
	});

	sound.enableEffect();
	sound.volumeEffect();
</script>
