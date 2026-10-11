<script lang="ts">
	import { onMount } from 'svelte';

	import { gameActor } from '../game/actor';
	import { getContext } from '../game/context';

	/**
	 * Démarre la machine de pari et la relie aux boutons de l'UI Stake —
	 * repris d'`apps/lines`. Les boutons n'appellent jamais l'acteur
	 * directement : ils émettent `bet`, `autoBet`, `resumeBet`.
	 */
	const context = getContext();

	onMount(() => {
		const { unsubscribe } = gameActor.subscribe((snapshot) => {
			context.stateXstate.value = snapshot.value;
		});

		gameActor.start();
		gameActor.send({ type: 'RENDERED' });

		return () => {
			unsubscribe();
			gameActor.stop();
		};
	});

	context.eventEmitter.subscribeOnMount({
		bet: () => gameActor.send({ type: 'BET' }),
		autoBet: () => gameActor.send({ type: 'AUTO_BET' }),
		resumeBet: () => gameActor.send({ type: 'RESUME_BET' }),
	});
</script>
