<script lang="ts">
	import { onMount, untrack } from 'svelte';

	import { WIN_PLATE_FX } from '../game/constants';
	import { getContext } from '../game/context';
	import { INK_COLOR, inkGlint, inkPlate } from '../game/vfx/inkPresets';
	import { stateRays } from '../game/stateRays.svelte';
	import type { InkStage } from '../game/vfx/inkStage';
	import InkLayer from './InkLayer.svelte';

	/**
	 * EFFETS D'UN GROS GAIN, DERRIÈRE le panneau (les rayons, eux, dans le décor,
	 * derrière les yeux : `SceneRays`) : rien ne passe jamais devant le
	 * titre ni le montant. Chaque palier ajoute UNE famille (`WIN_PLATE_FX`) :
	 *   BIG     éclats d'or à l'ouverture ;
	 *   SUPER   davantage d'éclats ;
	 *   MEGA    rayons d'encre qui se déploient et tournent lentement ;
	 *   EPIC    rayons jusqu'aux bords de l'écran ;
	 *   MAX     rayons de l'Éclipse.
	 * Compteur arrivé (`landed`) : une seconde gerbe, puis quelques éclats du
	 * laiton, un à la fois, tant que le panneau tient.
	 */
	type Props = { level: number; alpha: number; landed: boolean };
	const props: Props = $props();
	const context = getContext();

	const look = $derived(WIN_PLATE_FX[props.level] ?? WIN_PLATE_FX[6]);

	let stage = $state.raw<InkStage | null>(null);
	$effect(() => {
		const { level } = props;
		if (!level || !stage) return;
		untrack(() => {
			inkPlate(stage!, level, look.reach);
			if (look.rays) stateRays.show(look.rays, level);
		});
	});
	$effect(() => {
		if (!props.landed || !stage) return;
		untrack(() => inkPlate(stage!, props.level, look.reach));
	});

	onMount(() => {
		const ticker = context.stateApp.pixiApplication?.ticker;
		let sinceGlint = 0;
		const tick = () => {
			if (!props.landed || !stage || props.alpha < 1) return;
			sinceGlint += Math.min(0.05, (ticker?.deltaMS ?? 16) / 1000);
			if (sinceGlint < 0.42) return;
			sinceGlint = 0;
			// Sur le bord du panneau, jamais au-dessus du texte.
			const angle = Math.random() * Math.PI * 2;
			inkGlint(stage, Math.cos(angle) * look.reach * 1.02, Math.sin(angle) * look.reach * 0.5, 34, INK_COLOR.cream);
		};
		ticker?.add(tick);
		return () => {
			ticker?.remove(tick);
			stateRays.hide();
		};
	});
</script>

<InkLayer capacity={96} onready={(ready) => (stage = ready)} />
