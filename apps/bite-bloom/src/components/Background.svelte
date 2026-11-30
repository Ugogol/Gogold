<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Rectangle, SpineProvider, SpineTrack } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';

	import BackgroundAtmosphere from './BackgroundAtmosphere.svelte';
	import Vignette from './Vignette.svelte';
	import { getContext } from '../game/context';
	import { zIndexes, TRANSITION_DURATION, BACKGROUND_ART, WORLD_TRACKS, SCENE_VIGNETTE } from '../game/constants';
	import { getBackgroundFrame } from '../game/utils';

	const context = getContext();

	/**
	 * Décor de la direction artistique « Bite Bloom », ANIMÉ.
	 *
	 * DEUX scènes Spine, une par mode : JOUR pour le jeu de base (`worldDay`),
	 * NUIT pour le Bonus (`worldNight`). Chacune porte la peinture, le nuage, les
	 * feuilles, le corbeau et le ver ; ses trois animations jouent ensemble, une
	 * piste chacune (`WORLD_TRACKS`) — l'animation vient de l'artiste, rien n'est
	 * découpé ici. Par-dessus : l'atmosphère (halos, rayons, poussière,
	 * `BackgroundAtmosphere`).
	 *
	 * Crop « cover » sur toutes les orientations — il n'existe pas de master
	 * debout. Tout est à l'échelle du décor : un conteneur posé sur le cadre du
	 * fond et mis à son échelle. Le personnage, qui se mesure sur ce même cadre,
	 * reste sur son sol.
	 *
	 * Décoratif uniquement : aucune de ces animations ne dépend d'un résultat.
	 * Le passage Base ↔ Bonus reste un fondu croisé `FadeContainer`, comme dans
	 * `apps/cluster`.
	 */
	const isBonus = $derived(context.stateGame.gameType === 'freegame');

	const backgroundLayout = $derived(
		context.stateLayoutDerived.normalBackgroundLayout({ scale: 1 }),
	);

	/**
	 * Cadre du décor à l'écran. `normalBackgroundLayout` ne fournit qu'une
	 * dimension ; `getBackgroundFrame` complète l'autre au ratio de l'image —
	 * c'est le même cadre que celui sur lequel se pose le personnage.
	 */
	const frame = $derived(getBackgroundFrame({ layout: backgroundLayout, sizes: BACKGROUND_ART }));
	const scale = $derived(frame.width / BACKGROUND_ART.width);
	const left = $derived(
		context.stateLayoutDerived.layoutType() === 'portrait'
			? frame.left * (1 - BACKGROUND_ART.portraitPan)
			: frame.left,
	);

	/** Horloge de l'atmosphère. */
	let now = $state(0);
	onMount(() => {
		let handle = 0;
		const step = (time: number) => {
			now = time;
			handle = requestAnimationFrame(step);
		};
		handle = requestAnimationFrame(step);
		return () => cancelAnimationFrame(handle);
	});
</script>

<Rectangle
	{...context.stateLayoutDerived.canvasSizes()}
	backgroundColor={0x000000}
	zIndex={zIndexes.background.backdrop}
/>

{#each [{ key: 'worldDay', mode: 'base', show: !isBonus, z: zIndexes.background.normal }, { key: 'worldNight', mode: 'bonus', show: isBonus, z: zIndexes.background.bonus }] as world (world.key)}
	<FadeContainer show={world.show} duration={TRANSITION_DURATION.background} zIndex={world.z}>
		<Container x={left} y={frame.top} scale={{ x: scale, y: scale }}>
			<!-- Le squelette a son origine au centre de la peinture. -->
			<SpineProvider
				key={world.key}
				x={BACKGROUND_ART.width / 2}
				y={BACKGROUND_ART.height / 2}
				width={BACKGROUND_ART.width}
				height={BACKGROUND_ART.height}
			>
				{#each WORLD_TRACKS as animationName, trackIndex (animationName)}
					<SpineTrack {trackIndex} {animationName} loop />
				{/each}
			</SpineProvider>
			{#if world.show}
				<BackgroundAtmosphere {now} layer="back" mode={world.mode === 'base' ? 'base' : 'bonus'} />
				<BackgroundAtmosphere {now} layer="front" mode={world.mode === 'base' ? 'base' : 'bonus'} />
			{/if}
		</Container>
	</FadeContainer>
{/each}

<!-- Bords assombris : le regard revient au plateau (`SCENE_VIGNETTE`). -->
<Vignette {...SCENE_VIGNETTE} zIndex={zIndexes.sceneVignette} />
