<script lang="ts">
	import { untrack } from 'svelte';

	import { getContext } from '../game/context';
	import { loadedTextureSources, uploadToGpu } from '../game/gpuUpload';

	/**
	 * TEXTURES RÉSIDENTES — repris de BITE BLOOM
	 * (`apps/bite-bloom/src/components/KeepTexturesResident.svelte`).
	 *
	 * Pixi 8 retire de la carte graphique une image qui n'a pas servi pendant
	 * ~3 600 images rendues (≈ 1 min). Les panneaux (gros gain, intro et fin du
	 * bonus, paliers) et les follets de pouvoir ne servent que de temps en temps :
	 * chacun était RENVOYÉ en pleine animation, un à-coup au premier gros gain.
	 * Le jeu tient en mémoire graphique (~200 Mo, toutes planches comprises) : on
	 * garde tout.
	 *
	 * Et on ENVOIE tout d'avance, dès le chargement fini, pendant l'écran
	 * « PRESS TO PLAY » (`gpuUpload.ts`). À monter avant cet écran.
	 */
	const context = getContext();
	const renderer = $derived(context.stateApp.pixiApplication?.renderer);

	$effect(() => {
		if (renderer) renderer.textureGC.active = false;
	});

	let sent = false;
	$effect(() => {
		if (sent || !context.stateApp.loaded || !renderer) return;
		sent = true;
		uploadToGpu(renderer, loadedTextureSources(untrack(() => context.stateApp.loadedAssets)));
	});
</script>
