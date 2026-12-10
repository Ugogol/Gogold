<script lang="ts">
	import type { Graphics as PixiGraphics } from 'pixi.js';
	import { untrack } from 'svelte';
	import { backOut, cubicIn } from 'svelte/easing';
	import { Graphics } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { STICKY_MARK, SYMBOL_SIZE, WILD_GESTURES } from '../game/constants';
	import { getContext } from '../game/context';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import { stateBonus } from '../game/stateBonus.svelte';
	import type { IncrustWild } from '../game/typesBookEvent';
	import { getSymbolX } from '../game/utils';
	import BoardContainer from './BoardContainer.svelte';

	/**
	 * WILD COLLANT — la case d'un Wild incrusté est SERTIE : quatre griffes de
	 * laiton (matière du cadre), une par coin. Elles se referment l'une après
	 * l'autre pendant le geste `incrust` du Wild, tiennent pendant tous les spins
	 * qui suivent (rotation comprise : le joueur voit quelle case est gardée) et
	 * s'ouvrent quand le Wild cède sa place ou que le bonus finit.
	 *
	 * Seuls les coins sont occupés : le médaillon est rond, rien ne passe devant
	 * lui, même agrandi au gain. Les cases viennent de `stateBonus.incrusted`,
	 * écrit par l'event `incrust` du book ; rien n'est décidé ici.
	 */
	type Mark = { key: string; reel: number; row: number; at: number; leavingAt: number | null };

	const context = getContext();
	const keyOf = ({ reel, row }: { reel: number; row: number }) => `${reel}-${row}`;

	let marks = $state.raw<Mark[]>([]);
	let clock = $state(0);

	const sync = (wilds: IncrustWild[]) => {
		const now = performance.now();
		const held = new Set(wilds.map(keyOf));
		const known = new Map(marks.filter((mark) => mark.leavingAt === null).map((mark) => [mark.key, mark]));
		marks = [
			// Reprise d'un round (Wild ni nouveau, ni connu) : griffes déjà fermées.
			...wilds.map(
				(wild) =>
					known.get(keyOf(wild)) ?? {
						key: keyOf(wild),
						reel: wild.reel,
						row: wild.row,
						at: wild.new ? now : Number.NEGATIVE_INFINITY,
						leavingAt: null,
					},
			),
			...marks
				.filter((mark) => !held.has(mark.key))
				.map((mark) => ({ ...mark, leavingAt: mark.leavingAt ?? now })),
		];
		clock = now;
	};
	$effect(() => {
		const wilds = stateBonus.incrusted;
		untrack(() => sync(wilds));
	});

	const closeMs = $derived((WILD_GESTURES.incrust.duration * 1000) / stateBetDerived.timeScale());
	const openMs = $derived((WILD_GESTURES.release.duration * 1000) / stateBetDerived.timeScale());

	// L'horloge ne tourne que pendant une fermeture ou une ouverture.
	$effect(() => {
		const ticker = context.stateApp.pixiApplication?.ticker;
		const moving = marks.some((mark) => mark.leavingAt !== null || performance.now() - mark.at < closeMs);
		if (!ticker || !moving) return;
		const tick = () => {
			clock = performance.now();
			const kept = marks.filter((mark) => mark.leavingAt === null || clock - mark.leavingAt < openMs);
			if (kept.length < marks.length) marks = kept;
			else if (kept.every((mark) => mark.leavingAt === null && clock - mark.at >= closeMs)) ticker.remove(tick);
		};
		ticker.add(tick);
		return () => {
			ticker.remove(tick);
		};
	});

	const clamp = (value: number) => Math.min(1, Math.max(0, value));
	const CORNERS = [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	] as const;

	const drawClaw = (g: PixiGraphics, x: number, y: number, sx: number, sy: number, alpha: number) => {
		const { arm, thickness, tip } = STICKY_MARK;
		// Équerre effilée, pointe de losange au coin : le dessin des coins du cadre.
		const outline = [
			[x + sx * tip, y + sy * tip],
			[x - sx * arm, y],
			[x - sx * (arm - thickness), y - sy * thickness],
			[x - sx * thickness, y - sy * thickness],
			[x - sx * thickness, y - sy * (arm - thickness)],
			[x, y - sy * arm],
		].flat();
		g.poly(outline)
			.fill({ color: STICKY_MARK.brass, alpha })
			.stroke({ color: STICKY_MARK.ink, width: 3, alpha, join: 'round' });
		// Arête éclairée, toujours côté extérieur du haut : lumière unique.
		g.moveTo(x - sx * (arm - 5), y - sy * 2)
			.lineTo(x - sx * 2, y - sy * 2)
			.lineTo(x - sx * 2, y - sy * (arm - 5))
			.stroke({ color: STICKY_MARK.light, width: 2, alpha: alpha * 0.9, join: 'round', cap: 'round' });
	};

	const draw = (g: PixiGraphics) => {
		g.clear();
		for (const mark of marks) {
			const cx = getSymbolX(mark.reel);
			const cy = (mark.row - 0.5) * SYMBOL_SIZE;
			CORNERS.forEach(([sx, sy], index) => {
				const started = clamp(
					((clock - mark.at) / closeMs - index * STICKY_MARK.stagger) / (1 - 3 * STICKY_MARK.stagger),
				);
				const closed = backOut(started);
				const opened = mark.leavingAt === null ? 0 : cubicIn(clamp((clock - mark.leavingAt) / openMs));
				const gap = (1 - closed) * STICKY_MARK.travel + opened * STICKY_MARK.travel;
				const alpha = clamp(started * 3) * (1 - opened);
				if (alpha <= 0) return;
				const half = SYMBOL_SIZE / 2 - STICKY_MARK.inset + gap;
				drawClaw(g, cx + sx * half, cy + sy * half, sx, sy, alpha);
			});
		}
	};
</script>

{#if marks.length}
	<!-- Même lumière que les rouleaux (calque de gros gain, bait). -->
	<BoardContainer tint={grey(baitMotion.reels[0].current)}>
		<Graphics {draw} />
	</BoardContainer>
{/if}
