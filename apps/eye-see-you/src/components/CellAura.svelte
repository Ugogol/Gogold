<script lang="ts">
	import type { Graphics as PixiGraphics } from 'pixi.js';
	import { Graphics } from 'pixi-svelte';

	import { POWER_COLOR, SYMBOL_SIZE } from '../game/constants';
	import { getContext } from '../game/context';
	import { stateAura, type CellAura } from '../game/stateAura.svelte';
	import { getSymbolX } from '../game/utils';
	import BoardContainer from './BoardContainer.svelte';

	/**
	 * AURA D'ARRIVÉE (`stateAura`) — demandée par le game design : la case visée
	 * par un follet s'allume dans la couleur de son pouvoir avant l'impact, pour
	 * que le joueur imagine d'avance ce qui va arriver. Lumière peinte dans la
	 * palette (pas de particule) : voile intérieur, bord vif, respiration lente,
	 * et un signe discret de l'effet — rien pour la Braise (la couleur suffit),
	 * la couture de la Scission, le chevron de lecture inverse du Contrechamp.
	 * Dessinée au-dessus des symboles ; s'éteint à l'impact.
	 */
	const context = getContext();

	const AURA = {
		inset: 5,
		radius: 16,
		/** Montée de l'aura (s), puis respiration (Hz). */
		rise: 0.35,
		breath: 1.4,
		/** Voile intérieur : couches concentriques, du bord vers le centre. */
		veil: [0.16, 0.09, 0.05],
		/** Lumière qui déborde de la case : anneaux extérieurs (écart, alpha). */
		glow: [
			[3, 0.45],
			[8, 0.22],
			[14, 0.1],
		],
		edge: { width: 4, alpha: 1 },
		mark: 1,
	} as const;

	let clock = $state(performance.now());

	$effect(() => {
		const ticker = context.stateApp.pixiApplication?.ticker;
		if (!ticker || stateAura.cells.length === 0) return;
		const tick = () => (clock = performance.now());
		ticker.add(tick);
		return () => {
			ticker.remove(tick);
		};
	});

	const smooth = (x: number) => {
		const t = Math.min(1, Math.max(0, x));
		return t * t * (3 - 2 * t);
	};

	const drawAura = (g: PixiGraphics, aura: CellAura) => {
		const age = (clock - aura.at) / 1000;
		const rise = smooth(age / AURA.rise);
		const glow = rise * (0.78 + 0.22 * Math.sin(age * Math.PI * 2 * AURA.breath));
		const color = POWER_COLOR[aura.power];
		const size = SYMBOL_SIZE - AURA.inset * 2;
		const x = getSymbolX(aura.reel) - SYMBOL_SIZE / 2 + AURA.inset;
		const y = (aura.row - 1) * SYMBOL_SIZE + AURA.inset;

		AURA.veil.forEach((alpha, layer) => {
			const shrink = layer * 9;
			g.roundRect(x + shrink, y + shrink, size - shrink * 2, size - shrink * 2, AURA.radius).fill({
				color,
				alpha: alpha * glow,
			});
		});
		AURA.glow.forEach(([spread, alpha]) => {
			g.roundRect(x - spread, y - spread, size + spread * 2, size + spread * 2, AURA.radius + spread).stroke({
				color,
				width: 5,
				alpha: alpha * glow,
			});
		});
		g.roundRect(x, y, size, size, AURA.radius).stroke({
			color,
			width: AURA.edge.width,
			alpha: AURA.edge.alpha * glow,
		});

		const cx = x + size / 2;
		const cy = y + size / 2;
		if (aura.power === 'scission') {
			g.moveTo(cx, y + 12)
				.lineTo(cx, y + size - 12)
				.stroke({ color, width: 3, alpha: AURA.mark * glow });
		}
		if (aura.power === 'contrechamp') {
			const w = size * 0.2;
			g.moveTo(cx + w * 0.5, cy - w)
				.lineTo(cx - w * 0.5, cy)
				.lineTo(cx + w * 0.5, cy + w)
				.stroke({ color, width: 7, alpha: AURA.mark * glow, cap: 'round', join: 'round' });
		}
	};
</script>

{#if stateAura.cells.length}
	<BoardContainer>
		<Graphics
			blendMode="add"
			draw={(g) => {
				g.clear();
				void clock;
				stateAura.cells.forEach((aura) => drawAura(g, aura));
			}}
		/>
	</BoardContainer>
{/if}
