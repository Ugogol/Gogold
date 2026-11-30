<script lang="ts">
	import type * as PIXI from 'pixi.js';
	import { Container, Graphics } from 'pixi-svelte';
	import { stateBet, stateBetDerived, stateConfig } from 'state-shared';
	import { getContextXstate } from 'utils-xstate';
	import { getContextEventEmitter } from 'utils-event-emitter';

	import { THEME } from './theme';

	/**
	 * JAUGE DE MISE du kit (`.bet-slider`) : rail discret, portion turquoise,
	 * curseur blanc. Elle avance PAR PALIERS de la session
	 * (`stateConfig.betAmountOptions`) et pose la mise comme les boutons + / −
	 * de Stake (`stateBetDerived.setBetAmount`). Verrouillée pendant un tour et
	 * pendant l'Auto, comme eux.
	 *
	 * Centrée en (x, y), unités standard ; `u` = unité du kit.
	 */
	type Props = { x: number; y: number; width: number; u: number; px: number };
	const props: Props = $props();

	const { stateXstateDerived } = getContextXstate();
	const { eventEmitter } = getContextEventEmitter<{ type: 'soundPressGeneral' }>();

	const options = $derived([...stateConfig.betAmountOptions].sort((a, b) => a - b));
	const index = $derived(Math.max(0, options.filter((option) => option <= stateBet.betAmount).length - 1));
	const progress = $derived(options.length > 1 ? index / (options.length - 1) : 1);
	const disabled = $derived(!stateXstateDerived.isIdle() || stateBetDerived.hasAutoBetCounter());

	const track = $derived(0.5 * props.u);
	const thumb = $derived(1.35 * props.u);
	let dragging = $state(false);

	const pick = (event: PIXI.FederatedPointerEvent) => {
		const target = event.currentTarget as PIXI.Container | null;
		if (!target || disabled || options.length < 2) return;
		const local = target.toLocal(event.global);
		const k = Math.min(1, Math.max(0, (local.x + props.width / 2) / props.width));
		const next = options[Math.round(k * (options.length - 1))];
		if (next === stateBet.betAmount) return;
		eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateBetDerived.setBetAmount(next);
	};
	const release = () => (dragging = false);
</script>

<Container
	x={props.x}
	y={props.y}
	alpha={disabled ? 0.5 : 1}
	eventMode="static"
	cursor={disabled ? 'default' : 'pointer'}
	onpointerdown={(event: PIXI.FederatedPointerEvent) => {
		if (disabled) return;
		dragging = true;
		pick(event);
	}}
	onglobalpointermove={(event: PIXI.FederatedPointerEvent) => {
		if (dragging) pick(event);
	}}
	onpointerup={release}
	onpointerupoutside={release}
>
	<Graphics
		draw={(g) => {
			g.clear();
			const w = props.width;
			// Zone d'appui : toute la jauge, curseur compris (≥ 32 px de haut).
			const hitH = Math.max(thumb, 32 * props.px);
			g.rect(-w / 2 - thumb / 2, -hitH / 2, w + thumb, hitH).fill({ color: 0xffffff, alpha: 0.001 });
			g.roundRect(-w / 2, -track / 2, w, track, track / 2).fill({ color: THEME.rail, alpha: THEME.railAlpha });
			if (progress > 0) g.roundRect(-w / 2, -track / 2, w * progress, track, track / 2).fill({ color: THEME.accent });
			const cx = -w / 2 + w * progress;
			g.circle(cx, 0, (thumb / 2) * (dragging ? 1.12 : 1) + props.px).fill({ color: 0x000000, alpha: 0.25 });
			g.circle(cx, 0, (thumb / 2) * (dragging ? 1.12 : 1)).fill({ color: 0xffffff });
		}}
	/>
</Container>
