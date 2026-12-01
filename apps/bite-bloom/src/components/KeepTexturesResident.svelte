<script lang="ts">
	import { untrack } from 'svelte';
	import { getContextApp } from 'pixi-svelte';

	import { bindGpuUpload, loadedTextureSources, uploadToGpu } from '../game/gpuUpload';

	/**
	 * TEXTURES RÉSIDENTES — désactive le ramasse-miettes de textures de Pixi.
	 *
	 * Pixi 8 marque chaque image chargée `autoGarbageCollect` et la retire de la
	 * carte graphique après ~3 600 images rendues sans servir (≈ 1 min). Dans une
	 * slot, c'est contre-productif : les réactions de Vorax, le panneau de gros
	 * gain ou les bandeaux de Bonus ne servent que de temps en temps, et chacun
	 * était RENVOYÉ à la carte graphique en pleine animation — des à-coups à
	 * chaque gain. Le jeu tient en mémoire graphique (~78 Mo sur mobile, ~215 Mo
	 * sur desktop avec Vorax) : on garde tout.
	 *
	 * Et on ENVOIE tout d'avance : Pixi n'envoie une texture qu'au premier rendu
	 * qui la dessine, donc le premier hit du Wild, le premier Bonus (décor de
	 * nuit, rideau) ou la première célébration gelaient le temps de l'envoi. Dès
	 * le chargement fini, tout part à la carte graphique pendant l'écran
	 * « PRESS TO PLAY » (`gpuUpload.ts`, `PrepareSystem` de Pixi).
	 */
	const { stateApp } = getContextApp();

	$effect(() => {
		const renderer = stateApp.pixiApplication?.renderer;
		if (renderer) renderer.textureGC.active = false;
		// Envoi d'avance des séquences chargées à la demande : voir `gpuUpload.ts`.
		bindGpuUpload(renderer);
		return () => bindGpuUpload(undefined);
	});

	let sent = false;
	$effect(() => {
		if (sent || !stateApp.loaded || !stateApp.pixiApplication?.renderer) return;
		sent = true;
		uploadToGpu(loadedTextureSources(untrack(() => stateApp.loadedAssets)));
	});
</script>
