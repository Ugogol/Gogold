<script lang="ts">
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Règle le RGB d'un slot du `SpineProvider` parent, SANS toucher à son alpha
	 * animé (ex. `triggerLight` du Grimoire : la notice ne permet que le RGB).
	 * Même pattern que `SpineSlotAlpha`. Valable pour un slot dont les
	 * animations ne clefent que l'alpha (timeline `alpha`, pas `rgba`).
	 */
	type Props = { slotName: string; rgb: readonly [number, number, number] };

	const props: Props = $props();
	const spine = getContextSpine();

	$effect(() => {
		const slot = spine.skeleton.findSlot(props.slotName);
		if (!slot) {
			console.error(`SpineSlotTint: slot "${props.slotName}" introuvable`);
			return;
		}
		const [r, g, b] = props.rgb;
		for (const color of [slot.color, slot.data.color]) {
			color.r = r;
			color.g = g;
			color.b = b;
		}
	});
</script>
