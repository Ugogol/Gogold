<script lang="ts" module>
	import type { Position } from '../game/types';

	/**
	 * Montant rapporté par CHAQUE connexion d'un `winInfo`, posé sur la case que
	 * le Math désigne pour l'afficher (`meta.overlay`). Montants et cases viennent
	 * du Book : rien n'est calculé ici.
	 */
	export type EmitterEventConnectionWinText = {
		type: 'connectionWinText';
		wins: { amount: number; at: Position }[];
	};
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Text } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';
	import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';

	import BoardContainer from './BoardContainer.svelte';
	import { getContext } from '../game/context';
	import { formatWinAmount } from '../game/currency';
	import { boardRowToGridRow, getSymbolX, getSymbolY } from '../game/utils';
	import { CONNECTION_WIN_TEXT, SYMBOL_SIZE, zIndexes } from '../game/constants';

	/**
	 * Le texte apparaît d'un coup (petit rebond), reste lisible, puis s'envole
	 * en s'effaçant. Sa COULEUR et sa TAILLE disent l'importance du gain : blanc
	 * pour un gain minime, jaune, orange, rouge pour un gain énorme — échelle
	 * logarithmique en multiple de la mise (`CONNECTION_WIN_TEXT.ramp`).
	 *
	 * Décoratif : la cascade n'attend pas ce texte.
	 */
	const context = getContext();
	const C = CONNECTION_WIN_TEXT;

	type Item = { id: number; x: number; y: number; text: string; color: number; size: number; start: number; pace: number };
	let items = $state<Item[]>([]);
	let now = $state(performance.now());
	let nextId = 0;

	const mix = (a: number, b: number, t: number) => {
		const ch = (shift: number) => Math.round(((a >> shift) & 0xff) + (((b >> shift) & 0xff) - ((a >> shift) & 0xff)) * t);
		return (ch(16) << 16) | (ch(8) << 8) | ch(0);
	};
	/** 0 (gain minime) → 1 (gain énorme), en multiple de la mise, échelle log. */
	const weight = (amount: number) => {
		const multiple = amount / BOOK_AMOUNT_MULTIPLIER;
		const t = Math.log(multiple / C.ramp.min) / Math.log(C.ramp.max / C.ramp.min);
		return Math.min(1, Math.max(0, t));
	};
	const colorFor = (t: number) => {
		const stops = C.colors;
		const scaled = t * (stops.length - 1);
		const i = Math.min(stops.length - 2, Math.floor(scaled));
		return mix(stops[i], stops[i + 1], scaled - i);
	};

	context.eventEmitter.subscribeOnMount({
		connectionWinText: ({ wins }) => {
			const pace = stateBetDerived.timeScale();
			const start = performance.now() + C.delayMs / pace;
			const fresh = wins.map((win) => {
				const t = weight(win.amount);
				return {
					id: nextId++,
					x: getSymbolX(win.at.reel),
					y: getSymbolY(boardRowToGridRow(win.at.row)) - SYMBOL_SIZE * C.lift,
					text: formatWinAmount(win.amount),
					color: colorFor(t),
					size: C.size.min + (C.size.max - C.size.min) * t,
					start,
					pace,
				};
			});
			items = [...items, ...fresh];
		},
	});

	onMount(() => {
		let frame = 0;
		const step = (time: number) => {
			now = time;
			if (items.some((item) => time - item.start > C.lifeMs / item.pace)) {
				items = items.filter((item) => time - item.start <= C.lifeMs / item.pace);
			}
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	/** Pose d'un texte à l'instant courant : rebond d'apparition, tenue, envol et fondu. */
	const pose = (item: Item) => {
		const elapsed = (now - item.start) * item.pace;
		if (elapsed < 0) return null;
		const pop = Math.min(1, elapsed / C.popMs);
		const back = 1 + 1.6 * (pop - 1) ** 3 + 0.6 * (pop - 1) ** 2;
		const flight = Math.max(0, (elapsed - C.holdMs) / (C.lifeMs - C.holdMs));
		const ease = 1 - (1 - flight) ** 2;
		return { scale: back, y: -C.rise * ease, alpha: Math.min(1, pop * 3) * (1 - flight ** 1.6) };
	};
</script>

{#if items.length}
	<BoardContainer zIndex={zIndexes.featureFx + 1}>
		{#each items as item (item.id)}
			{@const p = pose(item)}
			{#if p}
				<Container x={item.x} y={item.y + p.y} scale={{ x: p.scale, y: p.scale }} alpha={p.alpha}>
					<Text
						anchor={0.5}
						text={item.text}
						style={{
							// Montserrat (police de l'UI) en 700 : moins grasse que Lilita One.
							fontFamily: 'proxima-nova',
							fontWeight: '800',
							fontSize: item.size,
							fill: item.color,
							stroke: { color: C.stroke, width: item.size * 0.22, join: 'round' },
							dropShadow: { color: 0x000000, alpha: 0.45, blur: 3, distance: item.size * 0.07, angle: Math.PI / 2 },
						}}
					/>
				</Container>
			{/if}
		{/each}
	</BoardContainer>
{/if}
