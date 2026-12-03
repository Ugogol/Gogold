<script lang="ts">
	import { onDestroy } from 'svelte';
	import { getContextSpine } from 'pixi-svelte';

	import { stateScene, type SceneSpine } from '../game/stateScene.svelte';

	/**
	 * Remet au directeur de scène l'instance Spine créée par le `SpineProvider`
	 * du SDK qui l'entoure. La mise à jour automatique est coupée : le
	 * contrôleur de la livraison pose les os, puis le directeur appelle
	 * `update(0)` à chaque image (README de la livraison).
	 */
	type Props = { role: 'eyes' | 'wisps' };
	const props: Props = $props();

	const spine = getContextSpine() as unknown as SceneSpine;
	spine.autoUpdate = false;
	stateScene[props.role] = spine;

	onDestroy(() => {
		if (stateScene[props.role] === spine) stateScene[props.role] = null;
	});
</script>
