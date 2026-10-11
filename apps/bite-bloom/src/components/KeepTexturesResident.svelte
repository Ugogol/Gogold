<script lang="ts">
	import { getContextApp } from 'pixi-svelte';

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
	 */
	const { stateApp } = getContextApp();

	$effect(() => {
		const renderer = stateApp.pixiApplication?.renderer;
		if (renderer) renderer.textureGC.active = false;
	});
</script>
