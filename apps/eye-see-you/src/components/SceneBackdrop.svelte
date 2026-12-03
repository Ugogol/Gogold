<script lang="ts">
	import { onMount } from 'svelte';
	import type { Texture } from 'pixi.js';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { stateScene, type SceneSpine } from '../game/stateScene.svelte';
	import { createPowerBackdrop } from '../game/scene/fond-pixi.mjs';
	import palettes from '../game/scene/palettes.json';

	/**
	 * FOND CODÉ de la livraison : un maillage WebGL dont le shader restitue la
	 * palette en cours (violet au repos, puis la couleur du pouvoir). Il lit ses
	 * poids dans le squelette des yeux, d'où sa création après eux. Inséré tout
	 * au fond du conteneur de la scène, sous les yeux.
	 */
	type Props = { eyes: SceneSpine };
	const props: Props = $props();

	const context = getContext();
	const parent = getContextParent().parent;
	const texture = context.stateApp.loadedAssets.sceneBackdrop as Texture;
	const backdrop = createPowerBackdrop(texture, palettes, props.eyes.skeleton);

	onMount(() => {
		parent.addChildAt(backdrop.mesh, 0);
		stateScene.backdrop = backdrop;
		return () => {
			if (stateScene.backdrop === backdrop) stateScene.backdrop = null;
			parent.removeChild(backdrop.mesh);
			backdrop.destroy();
		};
	});
</script>
