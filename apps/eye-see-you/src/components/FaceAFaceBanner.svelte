<script lang="ts" module>
	/**
	 * Rappel du mode pendant un round FACE-À-FACE. `cost` : prix de l'achat en
	 * mises (`costMultiplier` du mode, donc du Math).
	 */
	export type EmitterEventFaceAFaceBanner =
		| { type: 'faceAFaceBannerShow'; cost: number }
		| { type: 'faceAFaceBannerHide' };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, SpineProvider, SpineSlot } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { FACEAFACE_TITLE } from '../game/betModes';
	import { BOARD_SIZES, MODE_BANNER_PANEL, WIN_FADE_MS, WIN_FONT } from '../game/constants';
	import { getContext } from '../game/context';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';

	/**
	 * BANDEAU FACE-À-FACE — « FACE-À-FACE 2,000× » au-dessus du plateau, du
	 * début du spin acheté à son outro (`BonusOutro`) : le joueur sait quel
	 * mode il joue et ce qu'il a payé. Montré par le handler `reveal`, retiré
	 * par `finalWin` ; rien n'est décidé ici.
	 *
	 * Plaque livrée `modeBanner` (DA v2, vierge, 2000 × 220 ; `in` 0,4 s puis
	 * `idle`), titre en `winFont` sur `modeTitle` (650 × 79 unités du panneau).
	 * Place : à cheval sur le haut du cadre du plateau (`PLATE_ROOM` de
	 * `stateGame.boardLayout`).
	 */
	const context = getContext();

	const times = (value: number) => `${value.toLocaleString('en-US')}×`;

	let cost = $state<number | null>(null);
	let clip = $state({ name: 'in', at: 0 });
	const alpha = new Tween(0, { duration: WIN_FADE_MS });

	context.eventEmitter.subscribeOnMount({
		faceAFaceBannerShow: (event) => {
			cost = event.cost;
			clip = { name: 'in', at: performance.now() };
			alpha.set(1, { duration: 0 });
		},
		faceAFaceBannerHide: () => {
			alpha.target = 0;
		},
	});

	const title = $derived(cost === null ? '' : `${FACEAFACE_TITLE} ${times(cost)}`);
	let titleWidth = $state(0);
	const fit = (width: number) => (width > MODE_BANNER_PANEL.title.maxWidth ? MODE_BANNER_PANEL.title.maxWidth / width : 1);
</script>

{#if cost !== null && alpha.current > 0}
	<BoardContainer>
		<Container x={BOARD_SIZES.width / 2} y={MODE_BANNER_PANEL.y} alpha={alpha.current} tint={grey(baitMotion.decor.current)}>
			<SpineProvider key="modeBanner" scale={MODE_BANNER_PANEL.scale}>
				<SpineSequence entry={clip} loop="idle" timeScale={stateBetDerived.timeScale()} />
				<SpineSlot slotName="modeTitle">
					<Container scale={fit(titleWidth)}>
						{#if fontCovers(WIN_FONT, title)}
							<GlyphText
								font={WIN_FONT}
								text={title}
								size={(MODE_BANNER_PANEL.title.maxHeight * 0.8) / MODE_BANNER_PANEL.inkRatio}
								middle
								onresize={({ width }) => (titleWidth = width)}
							/>
						{:else}
							<Caption text={title} size={64} onresize={({ width }) => (titleWidth = width)} />
						{/if}
					</Container>
				</SpineSlot>
			</SpineProvider>
		</Container>
	</BoardContainer>
{/if}
