<script lang="ts">
	import { Container, Graphics, Text } from 'pixi-svelte';

	import { ICONS, hex, iconSvg } from './icons';
	import { slant } from './draw';
	import { FONTS, THEME } from './theme';

	/**
	 * Ligne d'une fenêtre du kit (`.bar-pop button`) : forme inclinée claire,
	 * libellé à gauche ; à droite un interrupteur (`toggle`, Turbo et son) ou une
	 * icône. Centrée sur l'origine, en unités locales ; `px` = 1 px CSS.
	 */
	type Props = {
		w: number;
		h: number;
		px: number;
		label: string;
		hovered?: boolean;
		pressed?: boolean;
		disabled?: boolean;
		/** Interrupteur : allumé / éteint. Absent : icône. */
		toggle?: boolean;
		icon?: string;
	};
	const props: Props = $props();

	const textStyle = $derived({
		fontFamily: FONTS.title,
		fontWeight: '800' as const,
		fontSize: 13.5 * props.px,
		fill: THEME.ink,
	});
	const iconSize = $derived(18 * props.px);
</script>

<Container scale={props.pressed ? 0.97 : 1} alpha={props.disabled ? THEME.inkOffAlpha : 1}>
	<Graphics
		draw={(g) => {
			g.clear();
			const { w, h, px } = props;
			slant(g, w, h, 6 * px).fill({ color: THEME.ink, alpha: props.hovered ? THEME.rowFillHoverAlpha : THEME.rowFillAlpha });
			slant(g, w, h, 6 * px).stroke({ color: THEME.line, alpha: props.hovered ? 1 : THEME.rowLineAlpha, width: px });
			if (props.toggle !== undefined) {
				// Interrupteur du kit : 40 × 22 px, rail ou turquoise, pastille blanche.
				const sw = 40 * px;
				const sh = 22 * px;
				const x = w / 2 - 14 * px - sw;
				g.roundRect(x, -sh / 2, sw, sh, sh / 2).fill(props.toggle ? { color: THEME.accent } : { color: THEME.rail, alpha: THEME.railAlpha });
				g.roundRect(x, -sh / 2, sw, sh, sh / 2).stroke({ color: props.toggle ? THEME.accent : THEME.line, alpha: props.toggle ? 1 : 0.5, width: px });
				g.circle(x + (props.toggle ? sw - 11 * px : 11 * px), 0, 8 * px).fill({ color: THEME.ink });
			}
		}}
	/>
	<Text x={-props.w / 2 + 14 * props.px} anchor={{ x: 0, y: 0.5 }} text={props.label} style={textStyle} />
	{#if props.toggle === undefined && props.icon && ICONS[props.icon]}
		<Graphics
			x={props.w / 2 - 14 * props.px - iconSize}
			y={-iconSize / 2}
			scale={iconSize / (ICONS[props.icon].box ?? 24)}
			draw={(g) => {
				g.clear();
				g.svg(iconSvg(ICONS[props.icon!], hex(THEME.ink)));
			}}
		/>
	{/if}
</Container>
