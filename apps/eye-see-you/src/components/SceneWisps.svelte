<script lang="ts">
	import { Container, SpineProvider } from 'pixi-svelte';

	import { sceneTransform } from '../game/stateScene.svelte';
	import SceneSpineCapture from './SceneSpineCapture.svelte';

	/**
	 * FOLLETS — devant les rouleaux, dans la même transformation que le décor
	 * (`Background`) : leurs cibles sont des centres de case convertis dans le
	 * repère de la scène (`cellToScene`).
	 */
	const scene = $derived(sceneTransform());
</script>

<Container x={scene.x} y={scene.y} scale={scene.scale}>
	<SpineProvider key="sceneWisps">
		<SceneSpineCapture role="wisps" />
	</SpineProvider>
</Container>
