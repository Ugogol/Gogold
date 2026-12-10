<script lang="ts">
	import { Container, Rectangle, SpineProvider, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { cameraTransform, sceneTransform, stateScene } from '../game/stateScene.svelte';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import SceneBackdrop from './SceneBackdrop.svelte';
	import SceneRays from './SceneRays.svelte';
	import SceneSpineCapture from './SceneSpineCapture.svelte';

	/**
	 * DÉCOR — la scène des pouvoirs livrée : fond codé et yeux, DERRIÈRE les
	 * rouleaux. Les follets sont dessinés devant (`SceneWisps`), dans un
	 * conteneur de même transformation. Espace ÉCRAN, hors de `MainContainer` :
	 * la scène couvre le canvas comme un fond (`sceneTransform`).
	 *
	 * L'aplat sous la scène reprend le violet de repos : il ne se voit qu'en
	 * portrait, où la scène tient la largeur sans couvrir la hauteur.
	 *
	 * Bait d'anticipation : la caméra (`cameraTransform`) enveloppe la scène,
	 * l'aplat suit la lumière du décor (`baitMotion.decor`).
	 */
	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const scene = $derived(sceneTransform());
	const camera = $derived(cameraTransform());

	/**
	 * LOGO en portrait : entre les deux yeux, au-dessus du plateau, seul endroit
	 * vide de la scène. Ailleurs, le plateau occupe cette place. Repère de la
	 * scène ; coins intérieurs des yeux en x 503 et 1167. Il suit la lumière du
	 * décor. L'écran de chargement montre déjà le logo : absent pendant ce temps.
	 * Écran peu élevé (tablette debout) : il rétrécit pour rester entier.
	 */
	const LOGO = { x: 835, bottom: 556, height: 477, ratio: 720 / 537, margin: 14 };
	const logoHeight = $derived(Math.min(LOGO.height, LOGO.bottom - (LOGO.margin - scene.y) / scene.scale));
	const logo = $derived(
		context.stateLayoutDerived.layoutType() === 'portrait' && !context.stateLayout.showLoadingScreen,
	);
</script>

<Container tint={grey(baitMotion.decor.current)}>
	<Rectangle width={canvas.width} height={canvas.height} backgroundColor={0x1a0d2b} />
</Container>

<Container x={camera.x} y={camera.y} scale={camera.scale}>
	<Container x={scene.x} y={scene.y} scale={scene.scale}>
		{#if stateScene.eyes}
			<SceneBackdrop eyes={stateScene.eyes} />
			<SceneRays />
		{/if}
		<SpineProvider key="sceneEyes">
			<SceneSpineCapture role="eyes" />
		</SpineProvider>
	</Container>
	{#if logo}
		<Container x={scene.x} y={scene.y} scale={scene.scale} tint={grey(baitMotion.decor.current)}>
			<Sprite key="logo" anchor={0.5} x={LOGO.x} y={LOGO.bottom - logoHeight / 2} width={logoHeight * LOGO.ratio} height={logoHeight} />
		</Container>
	{/if}
</Container>
