<script lang="ts" module>
	import type { BonusTier } from '../game/typesBookEvent';

	/**
	 * Œil plein en free spins : montée de palier (`tierUp`, `from` → `tier`), ou
	 * free spins seuls quand le palier ne monte plus (`freeSpinRetrigger`,
	 * `from` = `tier`).
	 */
	export type EmitterEventTierBanner = {
		type: 'tierBanner';
		extraSpins: number;
		from: BonusTier;
		tier: BonusTier;
		tierUp: boolean;
	};
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { Container, Graphics, SpineProvider, SpineSlot } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import { BONUS_TIERS } from '../game/bonusTiers';
	import { BOARD_SIZES, TIER_BANNER_PANEL, WIN_FONT } from '../game/constants';
	import { getContext } from '../game/context';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';

	/**
	 * BANNIÈRE DE MONTÉE — l'œil s'est rempli. Bannière livrée `tierBanner`
	 * (DA v2, vierge, skins `eveil` / `convergence` / `eclipse`).
	 *
	 *   montée    skin du palier quitté, `tierUp` (1,3 s) : la plaque s'ouvre ;
	 *             à l'événement livré `tierSwitch` (0,55 s), skin du nouveau
	 *             palier, sans remise en pose de setup (notice) ; le nom du
	 *             palier n'apparaît qu'à la fin du clip. Puis `idle`.
	 *   relance   le palier ne monte plus : skin du palier, `idle`.
	 *
	 * Sous la bannière : free spins gagnés et pouvoirs du palier. Le handler
	 * l'attend (`broadcastAsync`) avant la suite du spin. Tout vient du book
	 * (`tierUp`, `freeSpinRetrigger`) et de `bonusTiers.ts`.
	 */
	const context = getContext();

	type Shown = EmitterEventTierBanner & { clip?: { name: string; at: number } };
	// `open` monte la bannière ; `shown` garde le dernier contenu (relu au démontage).
	let open = $state(false);
	let shown = $state<Shown>({ type: 'tierBanner', extraSpins: 0, from: 'eveil', tier: 'eveil', tierUp: false });
	const alpha = new Tween(0, { duration: TIER_BANNER_PANEL.fadeMs });
	const titleAlpha = new Tween(0);
	/** À-coup des free spins gagnés, quand ils apparaissent. */
	const spinsPunch = new Tween(1, { duration: 380, easing: backOut });

	const timeScale = () => stateBetDerived.timeScale();

	context.eventEmitter.subscribeOnMount({
		tierBanner: async (event) => {
			const { title } = TIER_BANNER_PANEL;
			shown = event.tierUp ? { ...event, clip: { name: 'tierUp', at: performance.now() } } : event;
			titleAlpha.set(event.tierUp ? 0 : 1, { duration: 0 });
			open = true;
			alpha.target = 1;
			if (event.tierUp) {
				await waitForTimeout((title.from * 1000) / timeScale());
				titleAlpha.set(1, { duration: ((title.to - title.from) * 1000) / timeScale() });
				await waitForTimeout(((title.to - title.from) * 1000) / timeScale());
			}
			spinsPunch.set(1.25, { duration: 0 });
			spinsPunch.target = 1;
			await waitForTimeout(TIER_BANNER_PANEL.holdMs / timeScale());
			alpha.target = 0;
			await waitForTimeout(TIER_BANNER_PANEL.fadeMs);
			open = false;
		},
	});

	const title = $derived(BONUS_TIERS[shown.tier].title);
	const spins = $derived(`+${shown.extraSpins} FREE SPINS`);
	const lines = $derived(shown.tierUp ? BONUS_TIERS[shown.tier].powers : ['THE EYE IS FULL']);

	const glyphSize = (inkHeight: number) => inkHeight / TIER_BANNER_PANEL.inkRatio;
	let titleWidth = $state(0);
	const fit = (width: number, maxWidth: number) => (width > maxWidth ? maxWidth / width : 1);
</script>

{#if open}
	<BoardContainer>
		<Container x={BOARD_SIZES.width / 2} y={BOARD_SIZES.height / 2} alpha={alpha.current}>
			<!-- Voile du plateau, comme l'annonce d'un pouvoir : le texte reste lisible. -->
			<Graphics
				draw={(g) => {
					g.clear();
					g.rect(-BOARD_SIZES.width / 2, -BOARD_SIZES.height / 2, BOARD_SIZES.width, BOARD_SIZES.height).fill({
						color: 0x05020a,
						alpha: TIER_BANNER_PANEL.veil,
					});
				}}
			/>
			<SpineProvider key="tierBanner" scale={TIER_BANNER_PANEL.scale}>
				<SpineSequence
					skin={shown.from}
					entry={shown.clip}
					loop="idle"
					timeScale={timeScale()}
					onevent={(name, spine) => {
						if (name === 'tierSwitch') spine.skeleton.setSkinByName(shown.tier);
					}}
				/>
				<SpineSlot slotName="tierTitle">
					<Container alpha={titleAlpha.current} scale={fit(titleWidth, TIER_BANNER_PANEL.title.maxWidth)}>
						{#if fontCovers(WIN_FONT, title)}
							<GlyphText
								font={WIN_FONT}
								text={title}
								size={glyphSize(TIER_BANNER_PANEL.title.maxHeight * 0.85)}
								middle
								onresize={({ width }) => (titleWidth = width)}
							/>
						{:else}
							<Caption text={title} size={52} onresize={({ width }) => (titleWidth = width)} />
						{/if}
					</Container>
				</SpineSlot>
			</SpineProvider>

			<Container y={TIER_BANNER_PANEL.spinsY} alpha={titleAlpha.current} scale={spinsPunch.current}>
				<GlyphText font={WIN_FONT} text={spins} size={glyphSize(TIER_BANNER_PANEL.spinsSize)} middle />
			</Container>
			{#each lines as text, index (index)}
				<Container y={TIER_BANNER_PANEL.lineY + index * TIER_BANNER_PANEL.lineGap} alpha={titleAlpha.current}>
					<GlyphText font={WIN_FONT} {text} size={glyphSize(TIER_BANNER_PANEL.lineSize)} middle />
				</Container>
			{/each}
		</Container>
	</BoardContainer>
{/if}
