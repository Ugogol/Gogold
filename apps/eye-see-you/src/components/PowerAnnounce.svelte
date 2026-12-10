<script lang="ts" module>
	import type { PowerName } from '../game/typesBookEvent';

	/** `duration` : tenue de l'annonce (ms), choisie par le handler `powers` (rythme adaptatif). */
	export type EmitterEventPowerAnnounce = { type: 'powerAnnounce'; power: PowerName; count: number; duration: number };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, Graphics, SpineProvider } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import { BOARD_SIZES, POWER_ANNOUNCE_PANEL, WIN_FONT } from '../game/constants';
	import { getContext } from '../game/context';
	import { POWER_TITLES } from '../game/rulesData';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';

	/**
	 * ANNONCE D'UN POUVOIR — avant que ses follets partent, le joueur lit quel
	 * pouvoir arrive et combien de cases il touche. Le handler `powers` l'attend
	 * (`broadcastAsync`). Sa durée vient du handler : plus longue à la première
	 * apparition du pouvoir dans la session, le temps de lire la légende,
	 * divisée en turbo (`POWER_ANNOUNCE_*`).
	 *
	 * Emblème livré du pouvoir (`powerEmblem`, DA v2, skins `braise`,
	 * `scission`, `contrechamp` ; `in`, `idle` en boucle, `out`), puis son nom
	 * composé avec `winFont` et la légende. Le voile sombre du plateau garde le
	 * texte lisible sur les symboles.
	 */
	const context = getContext();

	/** Légende par pouvoir ; `count` : cases touchées. */
	const LINE: Record<PowerName, (count: number) => string> = {
		braise: (n) => (n > 1 ? `${n} cells become Wilds with a multiplier` : 'A cell becomes a Wild with a multiplier'),
		scission: (n) => (n > 1 ? `${n} cells split in two` : 'A cell splits in two'),
		contrechamp: (n) => (n > 1 ? `${n} ways read back from column 5` : 'A way reads back from column 5'),
	};

	type Shown = { power: PowerName; count: number; clip: { name: string; at: number } };
	let shown = $state<Shown | null>(null);
	let loop = $state<string | null>(null);
	const alpha = new Tween(0, { duration: 220 });

	context.eventEmitter.subscribeOnMount({
		powerAnnounce: async ({ power, count, duration }) => {
			const scale = stateBetDerived.timeScale();
			const current: Shown = { power, count, clip: { name: 'in', at: performance.now() } };
			shown = current;
			loop = 'idle';
			alpha.target = 1;
			await waitForTimeout(duration);
			loop = null;
			shown = { ...current, clip: { name: 'out', at: performance.now() } };
			alpha.target = 0;
			await waitForTimeout((POWER_ANNOUNCE_PANEL.outSeconds * 1000) / scale);
			shown = null;
		},
	});

	/** Largeur non réduite du nom : « CONTRECHAMP » dépasserait le cadre. */
	let titleWidth = $state(0);
	const titleFit = $derived(
		titleWidth > POWER_ANNOUNCE_PANEL.titleMaxWidth ? POWER_ANNOUNCE_PANEL.titleMaxWidth / titleWidth : 1,
	);
</script>

{#if shown}
	<BoardContainer>
		<Container x={BOARD_SIZES.width / 2} y={BOARD_SIZES.height / 2}>
			<!-- Voile du plateau : le texte reste lisible sur les symboles. -->
			<Graphics
				alpha={alpha.current}
				draw={(g) => {
					g.clear();
					g.rect(-BOARD_SIZES.width / 2, -BOARD_SIZES.height / 2, BOARD_SIZES.width, BOARD_SIZES.height).fill({
						color: 0x05020a,
						alpha: POWER_ANNOUNCE_PANEL.veil,
					});
				}}
			/>
			<Container y={POWER_ANNOUNCE_PANEL.emblemY}>
				<SpineProvider key="powerEmblem" scale={POWER_ANNOUNCE_PANEL.emblemScale}>
					<SpineSequence skin={shown.power} entry={shown.clip} {loop} timeScale={stateBetDerived.timeScale()} />
				</SpineProvider>
			</Container>
			<Container alpha={alpha.current} y={POWER_ANNOUNCE_PANEL.titleY}>
				<Container scale={titleFit}>
					<GlyphText
						font={WIN_FONT}
						text={POWER_TITLES[shown.power]}
						size={POWER_ANNOUNCE_PANEL.titleSize}
						middle
						onresize={({ width }) => (titleWidth = width)}
					/>
				</Container>
				<Caption
					y={POWER_ANNOUNCE_PANEL.lineY}
					text={LINE[shown.power](shown.count)}
					size={POWER_ANNOUNCE_PANEL.lineSize}
					maxWidth={POWER_ANNOUNCE_PANEL.titleMaxWidth}
				/>
			</Container>
		</Container>
	</BoardContainer>
{/if}
