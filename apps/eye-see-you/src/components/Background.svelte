<script lang="ts">
	import { Container, Rectangle, SpineProvider } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { sceneTransform, stateScene } from '../game/stateScene.svelte';
	import SceneBackdrop from './SceneBackdrop.svelte';
	import SceneSpineCapture from './SceneSpineCapture.svelte';

	/**
	 * DÉCOR — la scène des pouvoirs livrée : fond codé et yeux, DERRIÈRE les
	 * rouleaux. Les follets sont dessinés devant (`SceneWisps`), dans un
	 * conteneur de même transformation. Espace ÉCRAN, hors de `MainContainer` :
	 * la scène couvre le canvas comme un fond (`sceneTransform`).
	 *
	 * L'aplat sous la scène reprend le violet de repos : il ne se voit qu'en
	 * portrait, où la scène tient la largeur sans couvrir la hauteur.
	 */
	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const scene = $derived(sceneTransform());
</script>

<Rectangle width={canvas.width} height={canvas.height} backgroundColor={0x1a0d2b} />

<Container x={scene.x} y={scene.y} scale={scene.scale}>
	{#if stateScene.eyes}
		<SceneBackdrop eyes={stateScene.eyes} />
	{/if}
	<SpineProvider key="sceneEyes">
		<SceneSpineCapture role="eyes" />
	</SpineProvider>
</Container>
