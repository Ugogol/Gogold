<script lang="ts">
	import { onDestroy } from 'svelte';
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Recopie, à chaque image, l'opacité du slot `source` sur les slots
	 * `targets` du `SpineProvider` parent. Pour un texte composé par le jeu sur
	 * un slot vide (`SpineSlot`) : spine-pixi donne à l'objet du slot l'opacité
	 * de CE slot, que les clips livrés ne clé pas ; il suit ainsi le fondu du
	 * panneau (`body`) à l'entrée et à la sortie.
	 *
	 * Hook `afterUpdateWorldTransforms` de spine-pixi : appelé après les clips,
	 * avant la mise à jour des objets de slot. Même pattern que `SpineSlotAlpha`.
	 */
	type Props = { source: string; targets: string[] };

	const props: Props = $props();
	const spine = getContextSpine();
	const previous = spine.afterUpdateWorldTransforms;

	spine.afterUpdateWorldTransforms = (instance) => {
		previous(instance);
		const alpha = spine.skeleton.findSlot(props.source)?.color.a ?? 1;
		for (const name of props.targets) {
			const slot = spine.skeleton.findSlot(name);
			if (slot) slot.color.a = alpha;
		}
	};
	onDestroy(() => (spine.afterUpdateWorldTransforms = previous));
</script>
