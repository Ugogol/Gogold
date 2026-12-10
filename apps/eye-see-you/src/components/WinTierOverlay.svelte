<script lang="ts" module>
	/** `repeat` : un calque a déjà été montré dans ce bonus, le compteur est raccourci. */
	export type EmitterEventWinTier = { type: 'winTierShow'; amount: number; winLevel: number; repeat?: boolean };
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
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
		WIN_FADE_MS,
		WIN_FONT,
		WIN_MAX_LEVEL,
		WIN_TIER_COUNT_MS,
		WIN_TIER_GUARD_MAX_MS,
		WIN_TIER_GUARD_MS,
		WIN_TIER_HOLD_MS,
		WIN_MAX_LIGHT_DECOR,
		WIN_TIER_LIGHT,
		WIN_TIER_LONG_FROM,
		WIN_TIER_LONG_MS,
		WIN_TIER_MIN_LEVEL,
		WIN_TIER_PANEL,
		WIN_TIER_REPEAT,
		WIN_TIER_SHAKE,
	} from '../game/constants';
	import { getContext } from '../game/context';
	import { tierUpSound } from '../game/sound';
	import { baitMotion, setStageLight } from '../game/stateBait.svelte';
	import { stateScene } from '../game/stateScene.svelte';
	import { shake } from '../game/stateShake.svelte';
	import { planClimb, type Climb } from '../game/winClimb';
	import { winLevelMap, type WinLevel } from '../game/winLevelMap';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';
	import SpineSkin from './SpineSkin.svelte';
	import SpineSlotFollowAlpha from './SpineSlotFollowAlpha.svelte';
	import WinPlateFx from './WinPlateFx.svelte';

	/**
	 * GROS GAIN — panneau livré BIG / SUPER / MEGA / EPIC / MAX (`winTiers`, DA
	 * v2, `scripts/prepare-panels.py`) et compteur qui monte vers le gain.
	 *
	 * MONTÉE (`winClimb.ts`) : le panneau s'ouvre en BIG WIN et change de palier
	 * quand le compteur franchit son seuil, jusqu'au niveau du BOOK
	 * (`setWin.winLevel`) : rien n'est recalculé. À chaque palier : le chiffre se
	 * fige un instant sur le seuil, la skin change (mêmes os, `SpineSkin`) sous un
	 * à-coup d'échelle, l'impact du palier sonne, la salle tremble dès MEGA, les
	 * yeux réagissent. MAX WIN s'ouvre directement, après son rituel (`wincap`).
	 *
	 * La SALLE recule (`setStageLight` : décor et rouleaux), pas les yeux : ils
	 * restent pleins et ouverts, témoins du gain.
	 *
	 * Un tap, un clic ou Espace termine le compteur au palier final ; un second
	 * ferme le calque, après une courte garde (le montant final est toujours vu).
	 * Sinon il se ferme seul. `winTierShow` se termine quand il est fermé.
	 *
	 * Panneau VIERGE : titre et montant sont composés avec la police livrée
	 * `winFont` sur `titleSlot` et `counterSlot` (`SpineSlotFollowAlpha`), réduits
	 * s'ils dépassent la boîte de `winTiersLayout.json`. Devise hors police :
	 * `Caption`. Compteur et appui : primitives Stake.
	 */
	const context = getContext();

	type Shown = {
		amount: number;
		level: number;
		climb: Climb;
		duration: number;
		clip: { name: string; at: number };
	};
	let shown = $state.raw<Shown | null>(null);
	/** Sortie en cours : plus de boucle, plus de légende. */
	let leaving = $state(false);
	let landedAt = $state<number | null>(null);
	let close = () => {};
	let skipHold = () => {};
	const dim = new Tween(0, { duration: WIN_FADE_MS });
	const punch = new Tween(1, { duration: 420, easing: backOut });

	const timeScale = () => stateBetDerived.timeScale();
	const animationOf = (level: number) =>
		(winLevelMap[level as WinLevel] ?? winLevelMap[WIN_MAX_LEVEL]).animation ?? winLevelMap[WIN_MAX_LEVEL].animation;
	const skinOf = (level: number) => animationOf(level).intro.split('_')[0];
	const clipSeconds = (name: string) =>
		(context.stateApp.loadedAssets?.winTiers as { findAnimation?: (n: string) => { duration: number } | null })
			?.findAnimation?.(name)?.duration ?? 0.5;

	const countMs = (amount: number, level: number, repeat: boolean) => {
		const base = level === 9 && amount >= WIN_TIER_LONG_FROM ? WIN_TIER_LONG_MS : WIN_TIER_COUNT_MS[level];
		return ((base ?? WIN_TIER_COUNT_MS[WIN_TIER_MIN_LEVEL]) * (repeat ? WIN_TIER_REPEAT : 1)) / timeScale();
	};

	context.eventEmitter.subscribeOnMount({
		winTierShow: async ({ amount, winLevel, repeat = false }) => {
			const climb = planClimb(amount, winLevel, WIN_MAX_LEVEL);
			const current: Shown = {
				amount,
				level: winLevel,
				climb,
				duration: countMs(amount, winLevel, repeat),
				clip: { name: animationOf(climb.levels[0]).intro, at: performance.now() },
			};
			shown = current;
			leaving = false;
			landedAt = null;
			dim.target = 1;
			baitMotion.held = true;
			setStageLight(
				winLevel === WIN_MAX_LEVEL ? WIN_MAX_LIGHT_DECOR : WIN_TIER_LIGHT.decor,
				WIN_TIER_LIGHT.reels,
				WIN_TIER_LIGHT.ms,
			);
			await waitForResolve((resolve) => (close = resolve));
			context.eventEmitter.broadcast({ type: 'soundMix', level: 'play' });
			// Sortie livrée, la lumière revient avec elle.
			leaving = true;
			shown = { ...current, clip: { name: animationOf(winLevel).outro, at: performance.now() } };
			dim.target = 0;
			setStageLight(1, 1, WIN_TIER_LIGHT.ms * 1.5);
			baitMotion.held = false;
			stateScene.controller?.clearEyeReaction(0.35);
			await waitForTimeout((clipSeconds(animationOf(winLevel).outro) * 1000) / timeScale());
			shown = null;
		},
	});

	/** Un palier s'ouvre : impact, yeux, secousse. Le premier est l'ouverture du panneau. */
	const enterTier = (level: number, opening: boolean) => {
		context.eventEmitter.broadcast({ type: 'soundOnce', name: tierUpSound(level), forcePlay: true });
		if (level < WIN_MAX_LEVEL) stateScene.controller?.react(level >= 8 ? 'dilate' : 'widen');
		const amplitude = WIN_TIER_SHAKE[level];
		if (amplitude) shake(amplitude);
		if (opening) return;
		punch.set(1.16, { duration: 0 });
		punch.target = 1;
	};

	/** Compteur arrivé : tenue, écourtée par un appui (après la garde), puis fermeture. */
	const hold = async (level: number) => {
		landedAt = performance.now();
		punch.set(1.07, { duration: 0 });
		punch.target = 1;
		await Promise.race([
			// Turbo : tenue écourtée comme le compteur, sauf MAX WIN.
			waitForTimeout((WIN_TIER_HOLD_MS[level] ?? 1500) / (level === WIN_MAX_LEVEL ? 1 : timeScale())),
			waitForResolve((resolve) => (skipHold = resolve)),
		]);
		close();
	};
	const guardMs = (level: number) => (level === WIN_MAX_LEVEL ? WIN_TIER_GUARD_MAX_MS : WIN_TIER_GUARD_MS);

	/** Taille de police (canevas des glyphes) pour une hauteur d'encre donnée. */
	const glyphSize = (inkHeight: number) => inkHeight / WIN_TIER_PANEL.inkRatio;
	let titleWidth = $state(0);
	let counterWidth = $state(0);
	const fit = (width: number, maxWidth: number) => (width > maxWidth ? maxWidth / width : 1);

	// Palier affiché, dérivé de la progression du compteur Stake.
	let tierIndex = $state(0);
	const tierLevel = $derived(shown ? shown.climb.levels[Math.min(tierIndex, shown.climb.levels.length - 1)] : 0);
	$effect(() => {
		const level = tierLevel;
		if (level) untrack(() => enterTier(level, tierIndex === 0));
	});
	$effect(() => {
		if (!shown) tierIndex = 0;
	});
</script>

{#if shown}
	{@const { amount, level, climb, duration, clip } = shown}
	<WinCountUpProvider {amount} {duration} oncomplete={() => {}}>
		{#snippet children({ countUpAmount, startCountUp, finishCountUp, countUpCompleted })}
			{@const step = climb.at(countUpCompleted ? 1 : countUpAmount / amount)}
			{@const press = () => {
				if (performance.now() - clip.at < WIN_TIER_GUARD_MS || leaving) return;
				if (!countUpCompleted) finishCountUp();
				else if (landedAt !== null && performance.now() - landedAt > guardMs(level)) skipHold();
			}}
			{@const title = winLevelMap[tierLevel as WinLevel]?.text ?? ''}
			{@const counter = bookEventAmountToCurrencyString(step.value)}
			{@const crowned = tierLevel >= 9 ? WIN_TIER_PANEL.title.crowned : 1}

			{#key step.index}
				<OnMount onmount={() => (tierIndex = step.index)} />
			{/key}
			<OnMount
				onmount={async () => {
					// Son : la musique recule, l'impact du palier (`enterTier`), le tic du
					// compteur jusqu'à son arrivée, puis la note de fin.
					context.eventEmitter.broadcast({ type: 'soundMix', level: 'win' });
					context.eventEmitter.broadcast({ type: 'soundLoop', name: 'rollup_tick' });
					await startCountUp();
					context.eventEmitter.broadcast({ type: 'soundStop', name: 'rollup_tick' });
					context.eventEmitter.broadcast({ type: 'soundOnce', name: 'rollup_end' });
					await hold(level);
				}}
			/>

			<MainContainer>
				<BoardContainer>
					<Container x={BOARD_SIZES.width / 2} y={BOARD_SIZES.height / 2}>
						<WinPlateFx level={tierLevel} alpha={dim.current} landed={countUpCompleted} />
						<Container scale={punch.current}>
							<SpineProvider key="winTiers" scale={WIN_TIER_PANEL.scale}>
								<SpineSequence
									skin={skinOf(climb.levels[0])}
									entry={clip}
									loop={leaving ? null : animationOf(tierLevel || climb.levels[0]).idle}
									timeScale={timeScale()}
								/>
								<SpineSkin skin={skinOf(tierLevel || climb.levels[0])} />
								<SpineSlotFollowAlpha source="body" targets={['titleSlot', 'counterSlot']} />
								<SpineSlot slotName="titleSlot">
									<Container
										y={crowned < 1 ? WIN_TIER_PANEL.title.crownedY : 0}
										scale={fit(titleWidth, WIN_TIER_PANEL.title.maxWidth) * crowned}
									>
										{#if fontCovers(WIN_FONT, title)}
											<GlyphText
												font={WIN_FONT}
												text={title}
												size={glyphSize(WIN_TIER_PANEL.title.maxHeight)}
												middle
												onresize={({ width }) => (titleWidth = width)}
											/>
										{:else}
											<Caption text={title} size={96} />
										{/if}
									</Container>
								</SpineSlot>
								<SpineSlot slotName="counterSlot">
									<Container scale={fit(counterWidth, WIN_TIER_PANEL.counter.maxWidth)}>
										{#if fontCovers(WIN_FONT, counter)}
											<GlyphText
												font={WIN_FONT}
												text={counter}
												size={glyphSize(WIN_TIER_PANEL.counter.maxHeight)}
												middle
												onresize={({ width }) => (counterWidth = width)}
											/>
										{:else}
											<Caption text={counter} size={118} onresize={({ width }) => (counterWidth = width)} />
										{/if}
									</Container>
								</SpineSlot>
							</SpineProvider>
						</Container>
						{#if level === WIN_MAX_LEVEL && countUpCompleted}
							<Caption
								y={WIN_TIER_PANEL.maxLineY}
								text="YOU REACHED THE MAXIMUM WIN"
								size={22}
								alpha={dim.current}
								maxWidth={BOARD_SIZES.width - 40}
							/>
						{/if}
						<Caption
							y={BOARD_SIZES.height / 2 - 26}
							alpha={dim.current * 0.9}
							text={countUpCompleted ? 'TAP TO CONTINUE' : 'TAP TO SKIP'}
							size={18}
							spacing={2}
							color={CAPTION.muted}
						/>
					</Container>
				</BoardContainer>
			</MainContainer>

			<OnPressFullScreen onpress={press} />
			<OnHotkey hotkey="Space" onpress={press} />
		{/snippet}
	</WinCountUpProvider>
{/if}
