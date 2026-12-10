<script lang="ts" module>
	import type { BonusTier } from '../game/typesBookEvent';

	export type EmitterEventBonusIntro = { type: 'bonusIntroShow'; tier: BonusTier; totalFs: number };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, SpineProvider, SpineSlot } from 'pixi-svelte';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { stateBetDerived } from 'state-shared';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';

	import { BONUS_TIERS, incrustRule } from '../game/bonusTiers';
	import {
		BOARD_SIZES,
		BONUS_INTRO_AUTO_MS,
		BONUS_INTRO_AUTOPLAY_MS,
		BONUS_INTRO_PANEL,
		CAPTION,
		WIN_FADE_MS,
		WIN_FONT,
		WIN_TIER_LIGHT,
	} from '../game/constants';
	import { getContext } from '../game/context';
	import { setStageLight } from '../game/stateBait.svelte';
	import type { PowerName } from '../game/typesBookEvent';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';
	import SpineSlotFollowAlpha from './SpineSlotFollowAlpha.svelte';

	/**
	 * INTRO DU BONUS — au déclenchement (`freeSpinTrigger`) : le palier, ses free
	 * spins, ses pouvoirs et la règle d'incrustation, en une lecture. Démarre au
	 * tap (ou Espace), sinon seule après BONUS_INTRO_AUTO_MS ; en autoplay (ou
	 * Espace tenu), après BONUS_INTRO_AUTOPLAY_MS : le temps de lire le palier.
	 * `bonusIntroShow` se termine quand le panneau est fermé.
	 *
	 * Le palier vient du book (`updateFreeSpin.tier`), ses règles de
	 * `bonusTiers.ts`, reflet du Math.
	 *
	 * Panneau livré `bonusIntroPanel` (grimoire DA v2, vierge, skin du palier ;
	 * `in`, `idle` en boucle, `out`). Page gauche : nom du palier
	 * (`titleSlot`) et free spins (`freeSpinsSlot`) en `winFont`. Page droite :
	 * les trois emblèmes livrés (`powerEmblem`) dans les puits
	 * (`powerGlyph*Slot`), pouvoirs et règle d'incrustation sur `ruleLineSlot`,
	 * en lignes courtes `winFont`. Tout suit le fondu du livre
	 * (`SpineSlotFollowAlpha`). La salle recule (`setStageLight`), les yeux restent pleins.
	 */
	const context = getContext();

	const POWERS: { slot: string; power: PowerName }[] = [
		{ slot: 'powerGlyphOneSlot', power: 'braise' },
		{ slot: 'powerGlyphTwoSlot', power: 'scission' },
		{ slot: 'powerGlyphThreeSlot', power: 'contrechamp' },
	];
	const TEXT_SLOTS = ['titleSlot', 'freeSpinsSlot', 'ruleLineSlot', ...POWERS.map(({ slot }) => slot)];

	type Shown = { tier: BonusTier; totalFs: number; clip: { name: string; at: number } };
	// `open` monte le panneau ; `shown` garde le dernier contenu, jamais remis à
	// null : les slots peuvent être relus pendant le démontage.
	let open = $state(false);
	let shown = $state<Shown>({ tier: 'eveil', totalFs: 0, clip: { name: 'in', at: 0 } });
	let loop = $state<string | null>(null);
	let start = () => {};
	const dim = new Tween(0, { duration: WIN_FADE_MS });

	const timeScale = () => stateBetDerived.timeScale();
	const clipSeconds = (name: string) =>
		(context.stateApp.loadedAssets?.bonusIntroPanel as { findAnimation?: (n: string) => { duration: number } | null })
			?.findAnimation?.(name)?.duration ?? 0.5;
	const isAutoplay = () => stateBetDerived.hasAutoBetCounter() || stateBetDerived.isContinuousBet();

	context.eventEmitter.subscribeOnMount({
		bonusIntroShow: async ({ tier, totalFs }) => {
			const current: Shown = { tier, totalFs, clip: { name: 'in', at: performance.now() } };
			shown = current;
			open = true;
			loop = 'idle';
			dim.target = 1;
			setStageLight(WIN_TIER_LIGHT.decor, WIN_TIER_LIGHT.reels, WIN_TIER_LIGHT.ms);
			await waitForTimeout((clipSeconds('in') * 1000) / timeScale());
			await Promise.race([
				waitForTimeout(isAutoplay() ? BONUS_INTRO_AUTOPLAY_MS : BONUS_INTRO_AUTO_MS),
				waitForResolve((resolve) => (start = resolve)),
			]);
			start = () => {};
			loop = null;
			shown = { ...current, clip: { name: 'out', at: performance.now() } };
			dim.target = 0;
			setStageLight(1, 1, WIN_TIER_LIGHT.ms * 1.5);
			await waitForTimeout((clipSeconds('out') * 1000) / timeScale());
			open = false;
		},
	});

	const rules = $derived(BONUS_TIERS[shown.tier]);
	const ruleLines = $derived([...rules.powers, incrustRule(shown.tier)]);
	let ruleWidths = $state<number[]>([]);
	const ruleY = (index: number) =>
		BONUS_INTRO_PANEL.rule.y + (index - (ruleLines.length - 1) / 2) * BONUS_INTRO_PANEL.rule.lineHeight;

	const glyphSize = (inkHeight: number) => inkHeight / BONUS_INTRO_PANEL.inkRatio;
	const fit = (width: number, maxWidth: number) => (width > maxWidth ? maxWidth / width : 1);
	let titleWidth = $state(0);
	let countWidth = $state(0);

	const { count, label, gap } = BONUS_INTRO_PANEL.freeSpins;
	const countY = -(count + gap + label) / 2 + count / 2;
	const labelY = (count + gap + label) / 2 - label / 2;
</script>

{#if open}
	<MainContainer>
		<BoardContainer>
			<Container x={BOARD_SIZES.width / 2} y={BOARD_SIZES.height / 2}>
				<SpineProvider key="bonusIntroPanel" scale={BONUS_INTRO_PANEL.scale}>
					<SpineSequence skin={shown.tier} entry={shown.clip} {loop} timeScale={timeScale()} />
					<SpineSlotFollowAlpha source="bookSpread" targets={TEXT_SLOTS} />

					<SpineSlot slotName="titleSlot">
						<Container scale={fit(titleWidth, BONUS_INTRO_PANEL.title.maxWidth)}>
							{#if fontCovers(WIN_FONT, rules.title)}
								<GlyphText
									font={WIN_FONT}
									text={rules.title}
									size={glyphSize(BONUS_INTRO_PANEL.title.maxHeight * 0.85)}
									middle
									onresize={({ width }) => (titleWidth = width)}
								/>
							{:else}
								<Caption text={rules.title} size={76} onresize={({ width }) => (titleWidth = width)} />
							{/if}
						</Container>
					</SpineSlot>

					<SpineSlot slotName="freeSpinsSlot">
						<Container scale={fit(countWidth, BONUS_INTRO_PANEL.freeSpins.maxWidth)}>
							<Container y={countY}>
								<GlyphText
									font={WIN_FONT}
									text={`${shown.totalFs}`}
									size={glyphSize(count)}
									middle
									onresize={({ width }) => (countWidth = width)}
								/>
							</Container>
							<Container y={labelY}>
								<GlyphText font={WIN_FONT} text="FREE SPINS" size={glyphSize(label)} middle />
							</Container>
						</Container>
					</SpineSlot>

					{#each POWERS as { slot, power } (slot)}
						<SpineSlot slotName={slot}>
							<SpineProvider key="powerEmblem" scale={BONUS_INTRO_PANEL.emblemScale}>
								<SpineSequence skin={power} loop="idle" />
							</SpineProvider>
						</SpineSlot>
					{/each}

					<SpineSlot slotName="ruleLineSlot">
						{#each ruleLines as text, index (index)}
							<Container y={ruleY(index)} scale={fit(ruleWidths[index] ?? 0, BONUS_INTRO_PANEL.rule.maxWidth)}>
								<GlyphText
									font={WIN_FONT}
									{text}
									size={glyphSize(BONUS_INTRO_PANEL.rule.ink)}
									middle
									onresize={({ width }) => (ruleWidths[index] = width)}
								/>
							</Container>
						{/each}
					</SpineSlot>
				</SpineProvider>
				<Caption
					y={BOARD_SIZES.height / 2 - 24}
					alpha={dim.current * 0.9}
					text="TAP TO START"
					size={18}
					spacing={2}
					color={CAPTION.muted}
				/>
			</Container>
		</BoardContainer>
	</MainContainer>

	<OnPressFullScreen onpress={() => start()} />
	<OnHotkey hotkey="Space" onpress={() => start()} />
{/if}
