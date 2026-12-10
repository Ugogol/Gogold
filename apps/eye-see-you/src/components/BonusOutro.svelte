<script lang="ts" module>
	/**
	 * Fin du bonus, ou d'un round FACE-À-FACE. `amount` : gain des free spins
	 * (`freeSpinEnd.amount`) ou du round (`finalWin.amount`). `sober` : le total
	 * du round ne dépasse pas ce que le joueur a payé — décidé par le handler
	 * (`winPresentation.isRoundCelebrated`). `countMs` : durée du compteur, 0
	 * quand le montant a déjà été compté par un calque. `detail` : ligne sous le
	 * panneau (prix de l'achat et gain, en mises).
	 */
	export type EmitterEventBonusOutro = {
		type: 'bonusOutroShow';
		amount: number;
		sober: boolean;
		title: string;
		detail?: string;
		countMs: number;
	};
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, SpineProvider, SpineSlot } from 'pixi-svelte';
	import { WinCountUpProvider } from 'components-pixi';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey, OnMount } from 'components-shared';
	import { stateBetDerived } from 'state-shared';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';

	import {
		BOARD_SIZES,
		CAPTION,
		BONUS_OUTRO_HOLD_MS,
		BONUS_OUTRO_PANEL,
		BONUS_OUTRO_SOBER_HOLD_MS,
		WIN_FADE_MS,
		WIN_FONT,
		WIN_SOBER_COLOR,
		WIN_TIER_LIGHT,
	} from '../game/constants';
	import { getContext } from '../game/context';
	import { setStageLight } from '../game/stateBait.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';
	import SpineSlotFollowAlpha from './SpineSlotFollowAlpha.svelte';

	/**
	 * OUTRO DU BONUS — au `freeSpinEnd`, panneau livré `bonusOutroPanel` (DA
	 * v2, vierge ; `in`, `idle` en boucle, `out`), deux variantes :
	 *   normale  skin `triumph` : le gain du bonus monte (compteur Stake
	 *            `WinCountUpProvider`) en `winFont` ; un tap termine le
	 *            compteur, un second ferme ; sinon fermeture seule après
	 *            BONUS_OUTRO_HOLD_MS ;
	 *   sobre    skin `sober` : le round n'a pas remboursé ce que le joueur a
	 *            payé (achat : le prix du mode ; bonus naturel : la mise) :
	 *            montant posé, sans compteur ni couleur de fête (légende sobre,
	 *            pas la police dorée), le temps de le lire
	 *            (BONUS_OUTRO_SOBER_HOLD_MS, écourté par un tap).
	 * Titre et total sur `titleSlot` / `totalSlot`, ils suivent le fondu du
	 * registre (`SpineSlotFollowAlpha`). `bonusOutroShow` se termine quand le
	 * panneau est fermé. La salle recule (`setStageLight`), les yeux restent pleins.
	 */
	const context = getContext();

	type Shown = Omit<EmitterEventBonusOutro, 'type'> & { clip: { name: string; at: number } };
	// `open` monte le panneau ; `shown` garde le dernier contenu (relu au démontage).
	let open = $state(false);
	let shown = $state<Shown>({
		amount: 0,
		sober: false,
		title: '',
		countMs: 0,
		clip: { name: 'in', at: 0 },
	});
	let loop = $state<string | null>(null);
	let close = () => {};
	let skipHold = () => {};
	const dim = new Tween(0, { duration: WIN_FADE_MS });

	const timeScale = () => stateBetDerived.timeScale();
	const clipSeconds = (name: string) =>
		(context.stateApp.loadedAssets?.bonusOutroPanel as { findAnimation?: (n: string) => { duration: number } | null })
			?.findAnimation?.(name)?.duration ?? 0.5;

	context.eventEmitter.subscribeOnMount({
		bonusOutroShow: async ({ type: _type, ...event }) => {
			const current: Shown = { ...event, clip: { name: 'in', at: performance.now() } };
			shown = current;
			loop = 'idle';
			open = true;
			dim.target = 1;
			setStageLight(WIN_TIER_LIGHT.decor, WIN_TIER_LIGHT.reels, WIN_TIER_LIGHT.ms);
			await waitForResolve((resolve) => (close = resolve));
			loop = null;
			shown = { ...current, clip: { name: 'out', at: performance.now() } };
			dim.target = 0;
			setStageLight(1, 1, WIN_TIER_LIGHT.ms * 1.5);
			await waitForTimeout((clipSeconds('out') * 1000) / timeScale());
			open = false;
		},
	});

	/** Tenue (écourtée par un appui), puis fermeture. */
	const hold = async (ms: number) => {
		await Promise.race([waitForTimeout(ms / timeScale()), waitForResolve((resolve) => (skipHold = resolve))]);
		skipHold = () => {};
		close();
	};

	const glyphSize = (inkHeight: number) => inkHeight / BONUS_OUTRO_PANEL.inkRatio;
	const fit = (width: number, maxWidth: number) => (width > maxWidth ? maxWidth / width : 1);
	let titleWidth = $state(0);
	let totalWidth = $state(0);
</script>

{#snippet line(text: string, box: { maxWidth: number; maxHeight: number }, width: number, onwidth: (width: number) => void)}
	<Container scale={fit(width, box.maxWidth)}>
		{#if !shown.sober && fontCovers(WIN_FONT, text)}
			<GlyphText
				font={WIN_FONT}
				{text}
				size={glyphSize(box.maxHeight * 0.85)}
				middle
				onresize={({ width }) => onwidth(width)}
			/>
		{:else}
			<Caption
				{text}
				size={box.maxHeight * 0.78}
				color={shown.sober ? WIN_SOBER_COLOR : CAPTION.color}
				onresize={({ width }) => onwidth(width)}
			/>
		{/if}
	</Container>
{/snippet}

{#snippet panel(title: string, total: string, footer: string)}
	<MainContainer>
		<BoardContainer>
			<Container x={BOARD_SIZES.width / 2} y={BOARD_SIZES.height / 2}>
				<SpineProvider key="bonusOutroPanel" scale={BONUS_OUTRO_PANEL.scale}>
					<SpineSequence
						skin={shown.sober ? 'sober' : 'triumph'}
						entry={shown.clip}
						{loop}
						timeScale={timeScale()}
					/>
					<SpineSlotFollowAlpha source="ledgerBody" targets={['titleSlot', 'totalSlot']} />
					<SpineSlot slotName="titleSlot">
						{@render line(title, BONUS_OUTRO_PANEL.title, titleWidth, (width) => (titleWidth = width))}
					</SpineSlot>
					<SpineSlot slotName="totalSlot">
						{@render line(total, BONUS_OUTRO_PANEL.total, totalWidth, (width) => (totalWidth = width))}
					</SpineSlot>
				</SpineProvider>
				{#if shown.detail}
					<Caption
						y={BONUS_OUTRO_PANEL.detailY}
						alpha={dim.current}
						text={shown.detail}
						size={24}
						maxWidth={BOARD_SIZES.width - 40}
					/>
				{/if}
				<Caption
					y={BONUS_OUTRO_PANEL.footerY}
					alpha={dim.current * 0.9}
					text={footer}
					size={18}
					spacing={2}
					color={CAPTION.muted}
				/>
			</Container>
		</BoardContainer>
	</MainContainer>
{/snippet}

{#if open}
	{#if shown.sober}
		<OnMount onmount={() => hold(BONUS_OUTRO_SOBER_HOLD_MS)} />
		{@render panel(shown.title, bookEventAmountToCurrencyString(shown.amount), 'TAP TO CONTINUE')}
		<OnPressFullScreen onpress={() => skipHold()} />
		<OnHotkey hotkey="Space" onpress={() => skipHold()} />
	{:else}
		<WinCountUpProvider
			amount={shown.amount}
			duration={shown.countMs / timeScale()}
			oncomplete={() => {}}
		>
			{#snippet children({ countUpAmount, startCountUp, finishCountUp, countUpCompleted })}
				{@const press = () => (countUpCompleted ? skipHold() : finishCountUp())}
				<OnMount
					onmount={async () => {
						const counted = shown.countMs > 0;
						if (counted) context.eventEmitter.broadcast({ type: 'soundLoop', name: 'rollup_tick' });
						await startCountUp();
						context.eventEmitter.broadcast({ type: 'soundStop', name: 'rollup_tick' });
						if (counted) context.eventEmitter.broadcast({ type: 'soundOnce', name: 'rollup_end' });
						await hold(BONUS_OUTRO_HOLD_MS);
					}}
				/>
				{@render panel(
					shown.title,
					bookEventAmountToCurrencyString(countUpAmount),
					countUpCompleted ? 'TAP TO CONTINUE' : 'TAP TO SKIP',
				)}
				<OnPressFullScreen onpress={press} />
				<OnHotkey hotkey="Space" onpress={press} />
			{/snippet}
		</WinCountUpProvider>
	{/if}
{/if}
