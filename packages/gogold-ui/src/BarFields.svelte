<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Container, Graphics, Text } from 'pixi-svelte';
	import { stateBetDerived, stateModal } from 'state-shared';
	import { getContextXstate } from 'utils-xstate';
	import { getContextEventEmitter } from 'utils-event-emitter';

	import BetSlider from './BetSlider.svelte';
	import FitWidth from './FitWidth.svelte';
	import SpecialBetFrame from './SpecialBetFrame.svelte';
	import { fieldLines, KIT, type BarPlacement } from './geometry';
	import { ICONS, hex, iconSvg } from './icons';
	import { BODY_FILL, GOLD_LINE, gloss, slant } from './draw';
	import { FONTS, THEME, textShadow, word } from './theme';

	/**
	 * BALANCE · WIN · BET du kit : libellé en capitales au-dessus du montant de
	 * Stake (`LabelBalance`, `LabelWin`, `LabelBet`, animés par le SDK). La mise
	 * est dans une pastille inclinée à chevron qui ouvre le menu des mises de
	 * Stake (`betAmountMenu`), avec la jauge par paliers dessous (`BetSlider`).
	 */
	type Props = {
		place: BarPlacement;
		amountBalance: Snippet<[{ stacked?: boolean }]>;
		amountWin: Snippet<[{ stacked?: boolean }]>;
		amountBet: Snippet<[{ stacked?: boolean }]>;
	};
	const props: Props = $props();

	const { stateXstateDerived } = getContextXstate();
	const { eventEmitter } = getContextEventEmitter<{ type: 'soundPressGeneral' }>();

	/**
	 * Centre du montant sous l'origine de son snippet : `UiLabel` habillé écrit la
	 * valeur à 47,5 (police de 45), boîte de texte Pixi ≈ 1,25 × la taille.
	 */
	const VALUE_CENTER = 47.5 + 45 * 0.62;
	const VALUE_FONT = 45;
	const LINE = 1.15;

	const u = $derived(props.place.u);
	const px = $derived(props.place.px);
	const text = $derived(props.place.text);
	const lines = $derived(fieldLines(text, props.place.bet.slider));

	const labelStyle = $derived({
		fontFamily: FONTS.title,
		fontWeight: '800' as const,
		fontSize: text.label * u,
		letterSpacing: text.label * u * 0.03,
		fill: THEME.ink,
		dropShadow: textShadow(text.label * u),
	});

	/** Mode de spin à activer en cours (Wild Spins, x32…) : la case BET le signale. */
	const specialMode = $derived.by(() => {
		const mode = stateBetDerived.activeBetMode();
		return mode?.type === 'activate' ? mode : null;
	});
	const specialLabel = $derived(specialMode?.text.betAmountLabel || specialMode?.text.title || '');
	const betTint = $derived(specialMode ? THEME.accent : 0xffffff);

	const fields = $derived(
		(['balance', 'win'] as const).map((key) => {
			const field = props.place[key];
			const top = field.y - (lines.field / 2) * u;
			return {
				key,
				field,
				label: key === 'balance' ? 'Balance' : 'Win',
				labelY: top + ((text.label * LINE) / 2) * u,
				amountY: top + (text.label * LINE + (text.amount * LINE) / 2) * u,
			};
		}),
	);

	const bet = $derived.by(() => {
		const field = props.place.bet;
		const top = field.y - (lines.bet / 2) * u;
		const pillH = (text.bet * LINE + 0.2) * u;
		const pillW = Math.min(KIT.bet.pill * u, field.w);
		const pillY = top + text.label * LINE * u + pillH / 2;
		const caret = 1.05 * u;
		return {
			field,
			labelY: top + ((text.label * LINE) / 2) * u,
			pill: { x: field.x, y: pillY, w: pillW, h: pillH },
			caret: { x: field.x + pillW / 2 - 0.55 * u - caret / 2, size: caret },
			amountX: field.x - caret / 2 - 0.1 * u,
			amountMax: pillW - caret - 1.5 * u,
			sliderY: pillY + pillH / 2 + 0.3 * u + (KIT.bet.thumb / 2) * u,
			frame: { x: field.x, y: field.y, width: field.w * 1.04, height: (lines.bet + 0.5) * u },
		};
	});

	/** Plaque derrière les trois champs, des bords de BALANCE aux bords de BET. */
	const plate = $derived.by(() => {
		if (props.place.kind === 'split') return null;
		const P = THEME.plate;
		const edges = [props.place.balance, props.place.win, props.place.bet].map((field) =>
			field.align === 'left' ? [field.x, field.x + field.w] : [field.x - field.w / 2, field.x + field.w / 2],
		);
		const left = Math.min(...edges.map((e) => e[0])) - P.padX * u;
		const right = Math.max(...edges.map((e) => e[1])) + P.padX * u;
		const tops = [...fields.map((item) => item.labelY), bet.labelY].map((y) => y - text.label * u * 0.75);
		const bottoms = [
			...fields.map((item) => item.amountY + text.amount * u * 0.62),
			bet.pill.y + bet.pill.h / 2,
			props.place.bet.slider ? bet.sliderY + (KIT.bet.thumb / 2) * u : -Infinity,
		];
		const top = Math.min(...tops) - P.padY * u;
		const bottom = Math.max(...bottoms) + P.padY * u;
		return { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top, r: P.radius * u };
	});

	const betMenuOpen = $derived(stateModal.modal?.name === 'betAmountMenu');
	const betLocked = $derived(!stateXstateDerived.isIdle());
	let pillHover = $state(false);
	const openBetMenu = () => {
		if (betLocked) return;
		eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateModal.modal = { name: 'betAmountMenu' };
	};
</script>

<!--
	Plaque commune derrière BALANCE · WIN · BET (`THEME.plate`) : les montants
	ne flottent plus sur le décor. Pas en petite scène couchée, où les champs
	sont répartis de part et d'autre du plateau.
-->
{#if plate}
	<Graphics
		x={plate.x}
		y={plate.y}
		draw={(g) => {
			g.clear();
			const { w, h, r } = plate;
			slant(g, w, h, r).fill({ fill: BODY_FILL.plate });
			gloss(g, w, h, r, px);
			slant(g, w, h, r).stroke({ fill: GOLD_LINE.off, width: px });
		}}
	/>
{/if}

{#each fields as item (item.key)}
	<Text
		x={item.field.x}
		y={item.labelY}
		anchor={{ x: item.field.align === 'left' ? 0 : 0.5, y: 0.5 }}
		text={item.label.toUpperCase()}
		style={labelStyle}
	/>
	<FitWidth
		x={item.field.x}
		y={item.amountY}
		scale={(text.amount * u) / VALUE_FONT}
		maxWidth={item.field.w}
		align={item.field.align}
	>
		<Container y={-VALUE_CENTER}>
			{#if item.key === 'balance'}
				{@render props.amountBalance({ stacked: true })}
			{:else}
				{@render props.amountWin({ stacked: true })}
			{/if}
		</Container>
	</FitWidth>
{/each}

<Container tint={betTint}>
	<Text x={bet.field.x} y={bet.labelY} anchor={0.5} text={word('Bet', 'Play').toUpperCase()} style={labelStyle} />
	<!-- Pastille de la mise : toute sa surface ouvre le menu des mises de Stake. -->
	<Container
		x={bet.pill.x}
		y={bet.pill.y}
		eventMode="static"
		cursor={betLocked ? 'default' : 'pointer'}
		onpointerover={() => (pillHover = true)}
		onpointerout={() => (pillHover = false)}
		onpointerup={openBetMenu}
	>
		<Graphics
			draw={(g) => {
				g.clear();
				const { w, h } = bet.pill;
				g.rect(-w / 2, -Math.max(h, 32 * px) / 2, w, Math.max(h, 32 * px)).fill({ color: 0xffffff, alpha: 0.001 });
				slant(g, w, h, 0.55 * u).fill({ color: THEME.fill, alpha: pillHover && !betLocked ? THEME.fillHoverAlpha : 0.22 });
				slant(g, w, h, 0.55 * u).stroke({
					color: betMenuOpen ? THEME.accent : THEME.line,
					alpha: betMenuOpen || (pillHover && !betLocked) ? THEME.lineAlpha : 0.38,
					width: px,
				});
			}}
		/>
	</Container>
	<FitWidth x={bet.amountX} y={bet.pill.y} scale={(text.bet * u) / VALUE_FONT} maxWidth={bet.amountMax}>
		<Container y={-VALUE_CENTER}>
			{@render props.amountBet({ stacked: true })}
		</Container>
	</FitWidth>
	<Container x={bet.caret.x} y={bet.pill.y} rotation={betMenuOpen ? Math.PI : 0} alpha={betLocked ? 0.35 : 0.85}>
		<Graphics
			x={-bet.caret.size / 2}
			y={-bet.caret.size / 2}
			scale={bet.caret.size / 12}
			draw={(g) => {
				g.clear();
				g.svg(iconSvg(ICONS.caret, hex(THEME.ink)));
			}}
		/>
	</Container>
</Container>
{#if props.place.bet.slider}
	<BetSlider x={bet.field.x} y={bet.sliderY} width={Math.min(KIT.bet.slider * u, bet.field.w)} {u} {px} />
{/if}
<!-- Après les montants : la croix du mode de spin reste cliquable. -->
{#if specialMode}
	<SpecialBetFrame {...bet.frame} {px} label={specialLabel} />
{/if}
