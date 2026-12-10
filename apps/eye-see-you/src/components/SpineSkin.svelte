<script lang="ts">
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Change la skin du `SpineProvider` parent en cours de route, sans remise en
	 * pose de setup : pour un panneau dont toutes les skins partagent os et slots
	 * (`winTiers`, montée BIG → EPIC). Ailleurs : une instance par skin
	 * (`SpineSequence`).
	 */
	const props: { skin: string } = $props();
	const spine = getContextSpine();

	$effect(() => {
		spine.skeleton.setSkinByName(props.skin);
	});
</script>
