<script lang="ts">
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { getContext } from '../game/context';
	import { createInkStage, type InkStage } from '../game/vfx/inkStage';

	/**
	 * Calque d'effets d'encre (`game/vfx/inkStage.ts`) posé dans le conteneur
	 * parent, à sa place dans l'ordre des enfants. Un seul battement, au rythme du
	 * turbo ; rien n'est calculé quand aucun effet ne vit.
	 */
	type Props = { capacity?: number; onready: (stage: InkStage) => void };
	const props: Props = $props();
	const context = getContext();
	const { parent } = getContextParent();

	onMount(() => {
		const stage = createInkStage(props.capacity ?? 64);
		parent.addChild(stage.container);
		props.onready(stage);
		const ticker = context.stateApp.pixiApplication?.ticker;
		const tick = () => {
			if (stage.busy) stage.update(Math.min(0.05, (ticker?.deltaMS ?? 16) / 1000) * stateBetDerived.timeScale());
		};
		ticker?.add(tick);
		return () => {
			ticker?.remove(tick);
			stage.destroy();
		};
	});
</script>
