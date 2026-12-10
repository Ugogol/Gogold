<script lang="ts">
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Fixe l'opacité d'un slot du `SpineProvider` parent. Même pattern que
	 * `SpineSkin` de BITE BLOOM : lit le squelette par `getContextSpine()`, agit
	 * dessus, ne rend rien. Valable pour un slot sans clé de couleur dans ses
	 * animations (sinon l'animation la réécrit à chaque image).
	 */
	type Props = { slotName: string; alpha: number };

	const props: Props = $props();
	const spine = getContextSpine();

	$effect(() => {
		const slot = spine.skeleton.findSlot(props.slotName);
		if (!slot) {
			console.error(`SpineSlotAlpha: slot "${props.slotName}" introuvable`);
			return;
		}
		slot.color.a = props.alpha;
		slot.data.color.a = props.alpha;
	});
</script>
