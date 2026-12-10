<script lang="ts">
	import { Container, Text } from 'pixi-svelte';

	import { CAPTION } from '../game/constants';

	/**
	 * LÉGENDE du plateau (règle d'un pouvoir, « TAP TO CONTINUE », montant dans
	 * une devise hors `winFont`…) : Montserrat, celle de l'UI (`game/fonts.ts`). Les titres et les montants fêtés sont en `winFont`
	 * (`GlyphText`). Aucun texte du plateau n'emploie une police système.
	 *
	 * `maxWidth` : la légende est réduite pour tenir, jamais coupée. L'échelle est
	 * portée par le conteneur : le `Text` mesure toujours sa largeur naturelle.
	 */
	type Props = {
		text: string;
		size?: number;
		x?: number;
		y?: number;
		/** Ancrage horizontal (0 gauche, 0,5 centre). */
		align?: number;
		alpha?: number;
		color?: number;
		maxWidth?: number;
		spacing?: number;
		onresize?: (sizes: { width: number; height: number }) => void;
	};

	const {
		text,
		size = 20,
		x = 0,
		y = 0,
		align = 0.5,
		alpha = 1,
		color = CAPTION.color,
		maxWidth,
		spacing = 1,
		onresize,
	}: Props = $props();

	let width = $state(0);
	const fit = $derived(maxWidth && width > maxWidth ? maxWidth / width : 1);
</script>

<Container {x} {y} {alpha} scale={fit}>
	<Text
		anchor={{ x: align, y: 0.5 }}
		{text}
		style={{
			fontFamily: CAPTION.fontFamily,
			fontSize: size,
			fontWeight: '800',
			letterSpacing: spacing,
			fill: color,
			stroke: { color: CAPTION.ink, width: size * 0.22, join: 'round' },
			align: 'center',
		}}
		onresize={(sizes) => {
			width = sizes.width;
			onresize?.(sizes);
		}}
	/>
</Container>
