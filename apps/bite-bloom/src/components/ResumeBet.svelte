<script lang="ts">
	import { onMount } from 'svelte';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';

	/** Reprise d'un pari interrompu au chargement — repris d'`apps/lines`. */
	const context = getContext();

	onMount(() => {
		if (stateBet.betToResume?.active && stateBet.betToResume.mode) {
			stateBet.activeBetModeKey = stateBet.betToResume.mode;
		}
		context.eventEmitter.broadcast({ type: 'resumeBet' });
	});
</script>
