<script lang="ts" module>
	import type { PowerName } from '../game/typesBookEvent';

	export type EmitterEventVfx =
		/** Un follet vient de transformer sa case (ligne au format du book). */
		| { type: 'vfxImpact'; power: PowerName; reel: number; row: number }
		/** Un symbole spécial vient de se poser. */
		| { type: 'vfxLand'; reel: number; row: number; kind: 'S' | 'W' };
</script>

<script lang="ts">
	import { CONTRECHAMP_CHEVRON_REELS, SYMBOL_SIZE } from '../game/constants';
	import { getContext } from '../game/context';
	import { impulseAt } from '../game/stateImpulse.svelte';
	import { getSymbolX } from '../game/utils';
	import { INK_COLOR, inkImpact, inkLand, inkReverse } from '../game/vfx/inkPresets';
	import type { InkStage } from '../game/vfx/inkStage';
	import BoardContainer from './BoardContainer.svelte';
	import InkLayer from './InkLayer.svelte';

	/**
	 * EFFETS D'ENCRE DU PLATEAU : traduit un événement réel (impact d'un follet,
	 * Scatter ou Wild posé) en formes dessinées. Tout dure moins d'une seconde et
	 * disparaît au spin suivant ou à l'arrêt rapide.
	 */
	const context = getContext();
	let stage: InkStage | null = null;

	const centre = (reel: number, row: number) => ({ x: getSymbolX(reel), y: (row - 0.5) * SYMBOL_SIZE });

	context.eventEmitter.subscribeOnMount({
		vfxImpact: ({ power, reel, row }) => {
			if (!stage) return;
			const { x, y } = centre(reel, row);
			inkImpact(stage, power, x, y, SYMBOL_SIZE);
			impulseAt(reel, row);
			if (power === 'contrechamp') {
				inkReverse(stage, [reel, ...CONTRECHAMP_CHEVRON_REELS].map(getSymbolX), y, SYMBOL_SIZE);
			}
		},
		vfxLand: ({ reel, row, kind }) => {
			if (!stage) return;
			const { x, y } = centre(reel, row);
			inkLand(stage, x, y, SYMBOL_SIZE, kind === 'S' ? INK_COLOR.gold : INK_COLOR.braise);
		},
		stopButtonClick: () => stage?.clear(),
	});
</script>

<BoardContainer>
	<InkLayer capacity={64} onready={(ready) => (stage = ready)} />
</BoardContainer>
