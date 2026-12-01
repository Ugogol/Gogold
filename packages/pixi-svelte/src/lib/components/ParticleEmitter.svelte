<script lang="ts" module>
	import {
		Emitter,
		upgradeConfig,
		type EmitterConfigV3,
		type EmitterConfigV2,
		type EmitterConfigV1,
	} from '@barvynkoa/particle-emitter';

	import type { LoadedSpriteSheet } from '../types';

	export type Props = Partial<Emitter> & {
		key: string;
		emitSpeed?: number;
		config: EmitterConfigV3 | EmitterConfigV2 | EmitterConfigV1;
	};
</script>

<script lang="ts">
	import { onDestroy } from 'svelte';
	import { getContextApp, getContextParent } from '../context.svelte';
	import { propsSyncEffect } from '../utils.svelte';

	const props: Props = $props();
	const context = getContextApp();
	const parentContext = getContextParent();
	const textures = $derived(context.stateApp.loadedAssets?.[props.key] as LoadedSpriteSheet);
	const updatedConfig = $derived(upgradeConfig(props.config, textures));
	// svelte-ignore state_referenced_locally
	const emitter = new Emitter(parentContext.parent, updatedConfig);

	propsSyncEffect({ props, target: emitter, ignore: ['emit'] });

	// [DIVERGENCE GOGOLD] `emit={false}` arrête l'émission (les particules en
	// vol finissent leur vie) ; auparavant, une fois lancé, l'émetteur ne
	// s'arrêtait qu'au démontage.
	$effect(() => {
		if (props.emit) emitter.init(updatedConfig);
		else emitter.emit = false;
	});

	// [DIVERGENCE GOGOLD] La mise à jour est RETIRÉE du ticker au démontage.
	// Sans cela, chaque émetteur détruit restait appelé à chaque image : les
	// rappels s'accumulaient au fil de la partie (un par bait, par bandeau…) et
	// le framerate baissait progressivement.
	const ticker = context.stateApp.pixiApplication?.ticker;
	const update = () => {
		if (ticker) emitter.update(ticker.deltaMS * (props.emitSpeed || 0.00234));
	};
	ticker?.add(update);

	onDestroy(() => {
		ticker?.remove(update);
		emitter.emit = false;
		emitter.destroy();
	});
</script>
