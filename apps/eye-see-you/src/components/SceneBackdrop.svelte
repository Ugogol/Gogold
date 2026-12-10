<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Mesh, MeshGeometry, type Texture } from 'pixi.js';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { stateScene, type SceneSpine } from '../game/stateScene.svelte';
	import { createPowerBackdrop } from '../game/scene/fond-pixi.mjs';
	import { createPhaseTwoPaletteReader } from '../game/scene/palette/materialPhaseTwo.mjs';
	import { createSceneAtmosphere } from '../game/sceneAtmosphere';
	import { grey } from '../game/stateBait.svelte';
	import palettes from '../game/scene/palettes.json';
	import graphite from '../game/scene/palette/palettes-bonus.json';

	/**
	 * FOND CODÉ de la livraison : un maillage WebGL dont le shader restitue la
	 * palette en cours (violet au repos, puis la couleur du pouvoir). Il lit ses
	 * poids dans le squelette des yeux, d'où sa création après eux. Inséré tout
	 * au fond du conteneur de la scène, sous les yeux.
	 *
	 * L'atmosphère suit la même palette — `game/sceneAtmosphere.ts` : étoiles
	 * juste au-dessus du fond ; fumée, halos et poussière devant les yeux.
	 *
	 * Palettes de la DA v2 (lecteur de la phase 2, `scene/palette/`) : les quatre
	 * d'origine, Éclipse (`palettes.json`, 5e matrice) et Graphite du bonus
	 * (`palettes-bonus.json`), mélangées d'après les slots `fond_*` des yeux —
	 * `fond_bonus` et `fond_eclipse` réglés par `SceneDirector`.
	 *
	 * `light` : lumière du décor pendant le bait d'anticipation (teinte du fond
	 * et de l'atmosphère ; 1 = normale).
	 */
	type Props = { eyes: SceneSpine };
	const props: Props = $props();

	const context = getContext();
	const parent = getContextParent().parent;
	const texture = context.stateApp.loadedAssets.sceneBackdrop as Texture;
	const backdrop = createPowerBackdrop(
		texture,
		palettes,
		props.eyes.skeleton,
		createPhaseTwoPaletteReader(props.eyes.skeleton, { ...palettes, ...graphite }),
	);
	/**
	 * CIEL PROLONGÉ — en portrait la scène ne couvre pas l'écran : un grand
	 * quadrilatère, derrière elle, avec LE MÊME shader et un seul texel de ciel
	 * uni du fond (centre de `fond-ciel.webp`). Il prend donc la palette en
	 * cours (repos, pouvoir, Graphite, Éclipse) et la lumière du bait, sans
	 * aplat ni bord dur au-dessus ou autour de la scène.
	 */
	const SKY_TEXEL = [0.5, 0.45];
	const SKY_REACH = 5000;
	const skyGeometry = new MeshGeometry({
		positions: new Float32Array([
			-SKY_REACH, -SKY_REACH, 1670 + SKY_REACH, -SKY_REACH,
			1670 + SKY_REACH, 932 + SKY_REACH, -SKY_REACH, 932 + SKY_REACH,
		]),
		uvs: new Float32Array([...SKY_TEXEL, ...SKY_TEXEL, ...SKY_TEXEL, ...SKY_TEXEL]),
		indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
	});
	const sky = new Mesh({ geometry: skyGeometry, shader: backdrop.mesh.shader!, texture });
	/**
	 * FONDU DES BORDS (portrait seulement) : le haut et le bas de la scène
	 * s'effacent dans ce ciel — étoiles, halos et volutes ne s'arrêtent plus net.
	 * Bandes de ciel empilées, d'opacité décroissante vers l'intérieur, devant
	 * tout le contenu de la scène (yeux loin des bords). Même shader : justes
	 * dans toutes les palettes.
	 */
	const EDGE_FADE = { depth: 150, steps: 12 } as const;
	const stripHeight = EDGE_FADE.depth / EDGE_FADE.steps;
	const stripGeometry = new MeshGeometry({
		positions: new Float32Array([
			-SKY_REACH, 0, 1670 + SKY_REACH, 0, 1670 + SKY_REACH, stripHeight, -SKY_REACH, stripHeight,
		]),
		uvs: new Float32Array([...SKY_TEXEL, ...SKY_TEXEL, ...SKY_TEXEL, ...SKY_TEXEL]),
		indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
	});
	const edgeFade = new Container();
	for (let step = 0; step < EDGE_FADE.steps; step++) {
		const alpha = 1 - (step + 0.5) / EDGE_FADE.steps;
		const top = new Mesh({ geometry: stripGeometry, shader: backdrop.mesh.shader!, texture });
		top.y = step * stripHeight;
		top.alpha = alpha * alpha;
		const bottom = new Mesh({ geometry: stripGeometry, shader: backdrop.mesh.shader!, texture });
		bottom.y = 932 - (step + 1) * stripHeight;
		bottom.alpha = alpha * alpha;
		edgeFade.addChild(top, bottom);
	}
	$effect(() => {
		edgeFade.visible = context.stateLayoutDerived.layoutType() === 'portrait';
	});
	const assets = context.stateApp.loadedAssets;
	const atmosphere = createSceneAtmosphere(backdrop, assets.sceneStarMask as Texture, [
		assets.sceneSmoke0 as Texture,
		assets.sceneSmoke1 as Texture,
		assets.sceneSmoke2 as Texture,
	]);

	onMount(() => {
		parent.addChildAt(backdrop.mesh, 0);
		// Étoiles sous les yeux ; fumée et halos devant eux (les yeux sont déjà
		// montés : ce composant n'apparaît qu'une fois leur squelette prêt).
		parent.addChildAt(atmosphere.under, 1);
		parent.addChild(atmosphere.over);
		parent.addChildAt(sky, 0);
		parent.addChild(edgeFade);
		const scene = {
			update: () => {
				backdrop.update();
				atmosphere.update(performance.now());
			},
			light: (amount: number) => {
				const tint = grey(amount);
				backdrop.mesh.tint = tint;
				sky.tint = tint;
				edgeFade.tint = tint;
				atmosphere.under.tint = tint;
				atmosphere.over.tint = tint;
			},
		};
		stateScene.backdrop = scene;
		return () => {
			stateScene.backdrop = null;
			parent.removeChild(sky, edgeFade, backdrop.mesh, atmosphere.under, atmosphere.over);
			sky.destroy();
			edgeFade.destroy({ children: true });
			skyGeometry.destroy();
			stripGeometry.destroy();
			atmosphere.destroy();
			backdrop.destroy();
		};
	});
</script>
