<script lang="ts">
	import { onMount } from 'svelte';
	import { getContextSpine } from 'pixi-svelte';

	import { MAIN_CHARACTER } from '../game/constants';

	/**
	 * Pilote les animations du personnage (`SpineProvider` parent) — même
	 * pattern que `SpineSkin` : il lit le squelette par `getContextSpine()` et ne
	 * rend rien.
	 *
	 *   repos     `idle` en boucle : l'idle continu corrigé de la livraison v4
	 *             (respiration douce et mouvements secondaires décalés, tête
	 *             fermée). Il remplace `breathe` et les « curiosités »
	 *             (`idle_curieux`), qui jouaient de temps en temps l'ancien idle
	 *             à pose ouverte brutale — `idle_curieux` est désormais ce même
	 *             idle.
	 *
	 * Il ne réagit plus aux gains (le croc `video_rebuild` est retiré).
	 */
	const spine = getContextSpine();
	const { animations, mixSeconds } = MAIN_CHARACTER.spine;

	const rest = () => {
		const entry = spine.state.setAnimation(0, animations.rest, true);
		entry.mixDuration = mixSeconds;
	};

	// Plus de réaction aux gains (2026-11-27, à la demande) : le croc
	// `video_rebuild` sur les connexions était mal animé. Vorax reste au repos.

	onMount(rest);
</script>
