<script lang="ts" module>
	import type { WinInfoWin } from '../game/typesBookEvent';

	/**
	 * `duration` : tenue de lecture (ms) ; l'event se termine à son terme, ou au
	 * tap. `hideTotal` : un calque de gros gain suit, il révélera le montant.
	 */
	export type EmitterEventWinEquation =
		| { type: 'winEquationShow'; win: WinInfoWin; color: number; duration: number; hideTotal?: boolean }
		| { type: 'winEquationHide' };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, Graphics, SpineProvider, SpineSlot } from 'pixi-svelte';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { stateBetDerived } from 'state-shared';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';

	import { BOARD_DIMENSIONS, BOARD_SIZES, SYMBOL_SIZE, WIN_EQUATION_PANEL, WIN_FONT } from '../game/constants';
	import { getContext } from '../game/context';
	import { waysEquation } from '../game/winPresentation';
	import BoardContainer from './BoardContainer.svelte';
	import Caption from './Caption.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';
	import SpineSlotFollowAlpha from './SpineSlotFollowAlpha.svelte';

	/**
	 * EXPLICATION D'UNE VOIE modifiée par un pouvoir, sur la rangée du haut ou du
	 * bas du plateau — celle qui porte le moins de cases de la voie. Deux
	 * écritures (`waysEquation`) :
	 *   exacte      « 4 WAYS × $0.50 ×3 = $6.00 » : l'égalité est vraie ;
	 *   descriptive « 8 WAYS ◆ WILD ×3 ◆ $16.00 » : toutes les voies ne passent
	 *               pas par le Wild, aucune égalité n'est prétendue.
	 * Puis pourquoi (Wilds, cases scindées, lecture inverse). Tous les termes
	 * viennent de `meta` : le cartouche explique un gain déjà calculé par le Math.
	 *
	 * Cartouche livrée (`equationCartouche`, DA v2, `scripts/prepare-panels.py`) :
	 * `in` à l'affichage, `out` au retrait ; l'équation est composée avec
	 * `winFont` sur le slot vide `equationSlot`, réduite si elle dépasse.
	 * Un tap passe à la voie suivante.
	 */
	const context = getContext();

	type Shown = Extract<EmitterEventWinEquation, { type: 'winEquationShow' }> & { clip: { name: string; at: number } };
	let shown = $state<Shown | null>(null);
	let token = 0;
	const band = new Tween(0, { duration: WIN_EQUATION_PANEL.outSeconds * 1000 });
	let next = () => {};

	context.eventEmitter.subscribeOnMount({
		winEquationShow: async (event) => {
			token++;
			band.target = 1;
			shown = { ...event, clip: { name: 'in', at: performance.now() } };
			await Promise.race([waitForTimeout(event.duration), waitForResolve((resolve) => (next = resolve))]);
			next = () => {};
		},
		winEquationHide: async () => {
			if (!shown) return;
			const mine = ++token;
			band.target = 0;
			shown = { ...shown, clip: { name: 'out', at: performance.now() } };
			await waitForTimeout((WIN_EQUATION_PANEL.outSeconds * 1000) / stateBetDerived.timeScale());
			if (mine === token) shown = null;
		},
		stopButtonClick: () => next(),
	});

	const equation = $derived(shown ? waysEquation(shown.win) : null);

	/** Rangée du cartouche : en haut si la voie occupe davantage le bas. */
	const atTop = $derived.by(() => {
		if (!shown) return false;
		const count = (row: number) => shown!.win.positions.filter((position) => position.row === row).length;
		return count(1) < count(BOARD_DIMENSIONS.y);
	});
	const y = $derived(atTop ? SYMBOL_SIZE * 0.5 : BOARD_SIZES.height - SYMBOL_SIZE * 0.62);

	const parts = $derived.by(() => {
		if (!equation || !shown) return [];
		const ways = `${equation.ways} ${equation.ways > 1 ? 'WAYS' : 'WAY'}`;
		const total = bookEventAmountToCurrencyString(equation.win);
		const multipliers = equation.multipliers.map((value) => `×${value}`).join(' ');
		if (!equation.exact) {
			return [ways, multipliers && `WILD ${multipliers}`, !shown.hideTotal && total].filter(
				(part): part is string => Boolean(part),
			);
		}
		const terms = `${ways} × ${bookEventAmountToCurrencyString(equation.base)}${multipliers && ` ${multipliers}`}`;
		return [shown.hideTotal ? terms : `${terms} = ${total}`];
	});

	const box = WIN_EQUATION_PANEL.equation;
	/** Encombrement d'un séparateur (losange de laiton et ses marges). */
	const gap = WIN_EQUATION_PANEL.gap;
	let widths = $state<number[]>([0, 0, 0]);
	const rowWidth = $derived(
		parts.reduce((sum, _part, index) => sum + widths[index], 0) + gap * Math.max(0, parts.length - 1),
	);
	const fit = $derived(rowWidth > box.maxWidth ? box.maxWidth / rowWidth : 1);
	const startOf = (index: number) =>
		-rowWidth / 2 + widths.slice(0, index).reduce((sum, width) => sum + width, 0) + gap * index;
	const setWidth = (index: number) => ({ width }: { width: number }) => {
		if (widths[index] !== width) widths = widths.map((w, i) => (i === index ? width : w));
	};
</script>

{#if shown && equation}
	<MainContainer>
		<BoardContainer>
			<Container x={BOARD_SIZES.width / 2} {y}>
				<!-- Bande sombre : la rangée s'efface derrière la carte, ses symboles ne brouillent plus le texte. -->
				<Graphics
					alpha={band.current}
					draw={(g) => {
						g.clear();
						const { top, bottom, feather, steps, alpha, color } = WIN_EQUATION_PANEL.band;
						const width = BOARD_SIZES.width;
						g.rect(-width / 2, top, width, bottom - top).fill({ color, alpha });
						// Bords fondus par marches fines, vers le plateau.
						for (let step = 0; step < steps; step++) {
							const height = feather / steps;
							const fade = { color, alpha: alpha * (1 - (step + 0.5) / steps) };
							g.rect(-width / 2, top - (step + 1) * height, width, height).fill(fade);
							if (atTop) g.rect(-width / 2, bottom + step * height, width, height).fill(fade);
						}
					}}
				/>
				<SpineProvider key="equationCartouche" scale={WIN_EQUATION_PANEL.scale}>
					<SpineSequence entry={shown.clip} loop={null} timeScale={stateBetDerived.timeScale()} />
					<SpineSlotFollowAlpha source="body" targets={['equationSlot']} />
					<SpineSlot slotName="equationSlot">
						<Container scale={fit}>
							{#each parts as text, index (index)}
								{#if fontCovers(WIN_FONT, text)}
									<GlyphText
										font={WIN_FONT}
										{text}
										x={startOf(index)}
										align={0}
										size={box.maxHeight / WIN_EQUATION_PANEL.inkRatio}
										middle
										onresize={setWidth(index)}
									/>
								{:else}
									<Caption {text} x={startOf(index)} align={0} size={96} onresize={setWidth(index)} />
								{/if}
								{#if index > 0}
									<Graphics
										x={startOf(index) - gap / 2}
										draw={(g) => {
											g.clear();
											g.poly([0, -17, 12, 0, 0, 17, -12, 0]).fill({ color: 0xe9b65c });
										}}
									/>
								{/if}
							{/each}
						</Container>
					</SpineSlot>
				</SpineProvider>
				<Caption
					y={WIN_EQUATION_PANEL.reasonsY}
					text={equation.reasons.join(' · ')}
					size={WIN_EQUATION_PANEL.reasonsSize}
					maxWidth={WIN_EQUATION_PANEL.reasonsMaxWidth}
					color={shown.color}
					alpha={band.current}
				/>
			</Container>
		</BoardContainer>
	</MainContainer>
	<OnPressFullScreen onpress={() => next()} />
	<OnHotkey hotkey="Space" onpress={() => next()} />
{/if}
