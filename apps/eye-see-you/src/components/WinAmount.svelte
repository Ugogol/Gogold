<script lang="ts" module>
	import type { Position } from '../game/types';

	/** `positions` : cases gagnantes du spin, que la plaque évite. `sober` : gain sous la mise. */
	export type EmitterEventWinAmount =
		| { type: 'winAmountShow'; amount: number; duration: number; positions?: Position[]; sober?: boolean }
		| { type: 'winAmountHide' };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { backOut, cubicOut } from 'svelte/easing';
	import { Container, Graphics } from 'pixi-svelte';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { waitForTimeout } from 'utils-shared/wait';

	import {
		BOARD_SIZES,
		SYMBOL_SIZE,
		WIN_AMOUNT_FONT_SIZE,
		WIN_AMOUNT_PLATE,
		WIN_FADE_MS,
		WIN_FONT,
		WIN_SOBER_COLOR,
	} from '../game/constants';
	import { getContext } from '../game/context';
	import { quietestRow } from '../game/winPresentation';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';

	/**
	 * MONTANT DU SPIN, sur une plaque pleine cerclée de laiton (matière du
	 * cadre), posée sur la rangée qui porte le moins de cases gagnantes : le
	 * montant ne cache pas ce qui l'a payé. `winAmountShow` le fait monter de 0
	 * au gain du book en `duration` ms (0 : posé d'un coup, pour un gain
	 * inférieur à la mise) et se termine quand le compteur est arrivé.
	 *
	 * Montant composé avec la police livrée `winFont` (`GlyphText`), chiffres à
	 * avance fixe : le compteur ne bouge pas. Devise hors police : `Caption`.
	 */
	const context = getContext();

	let shown = $state(false);
	let sober = $state(false);
	let row = $state(3);
	const amount = new Tween(0, { easing: cubicOut });
	const alpha = new Tween(0, { duration: WIN_FADE_MS });
	/** À-coup de l'arrivée du compteur (gain fêté seulement). */
	const punch = new Tween(1, { duration: 260, easing: backOut });
	const text = $derived(bookEventAmountToCurrencyString(amount.current));
	/** Demi-largeur de la plaque : celle du montant, plus la marge. */
	let halfWidth = $state<number>(WIN_AMOUNT_PLATE.minHalfWidth);
	const resized = ({ width }: { width: number }) =>
		(halfWidth = Math.max(WIN_AMOUNT_PLATE.minHalfWidth, width / 2 + WIN_AMOUNT_PLATE.margin));

	context.eventEmitter.subscribeOnMount({
		winAmountShow: async (event) => {
			sober = event.sober ?? false;
			row = quietestRow(event.positions ?? []);
			shown = true;
			await amount.set(0, { duration: 0 });
			alpha.target = 1;
			await amount.set(event.amount, { duration: event.duration });
			if (sober) return;
			punch.set(1.12, { duration: 0 });
			punch.target = 1;
		},
		winAmountHide: async () => {
			alpha.target = 0;
			await waitForTimeout(WIN_FADE_MS);
			shown = false;
		},
	});
</script>

{#if shown}
	<BoardContainer>
		<Container
			x={BOARD_SIZES.width / 2}
			y={(row - 0.5) * SYMBOL_SIZE}
			alpha={alpha.current}
			scale={punch.current}
		>
			<Graphics
				draw={(g) => {
					const { halfHeight: h, radius, fill, brass, light } = WIN_AMOUNT_PLATE;
					g.clear();
					g.roundRect(-halfWidth - 5, -h - 5, halfWidth * 2 + 10, h * 2 + 10, radius + 5).fill({ color: 0x07030c });
					g.roundRect(-halfWidth, -h, halfWidth * 2, h * 2, radius)
						.fill({ color: fill })
						.stroke({ color: sober ? WIN_SOBER_COLOR : brass, width: 3, alpha: sober ? 0.55 : 1 });
					if (sober) return;
					g.roundRect(-halfWidth + 6, -h + 6, halfWidth * 2 - 12, h * 2 - 12, radius - 6).stroke({
						color: light,
						width: 1,
						alpha: 0.35,
					});
				}}
			/>
			{#if fontCovers(WIN_FONT, text)}
				<GlyphText font={WIN_FONT} {text} size={WIN_AMOUNT_FONT_SIZE} middle onresize={resized} />
			{:else}
				<Caption {text} size={46} onresize={resized} />
			{/if}
		</Container>
	</BoardContainer>
{/if}
