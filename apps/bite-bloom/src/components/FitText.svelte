<script lang="ts">
	import { BitmapText, Container } from 'pixi-svelte';

	import { VICTORY_FONT } from '../game/constants';

	/**
	 * Bloc de texte (police peinte) EMPILÉ, CENTRÉ et RÉDUIT pour tenir dans une
	 * boîte : chaque ligne est mesurée telle que Pixi la rend, puis le bloc entier
	 * est mis à l'échelle si sa largeur ou sa hauteur dépasse `maxWidth` /
	 * `maxHeight`. Jamais agrandi.
	 *
	 * Sert aux cadres de l'écran de chargement : des tailles de police fixes
	 * débordaient de leur zone intérieure selon la longueur du texte.
	 */
	type Line = { text: string; size: number };
	type Props = {
		x: number;
		y: number;
		maxWidth: number;
		maxHeight: number;
		lines: Line[];
		gap?: number;
		/** Largeur RÉELLE du bloc à l'écran, après réduction (pour centrer un groupe autour). */
		onfit?: (width: number) => void;
	};
	const props: Props = $props();

	/**
	 * Dans la police peinte, les capitales sont dessinées 9,8 % de la taille plus
	 * BAS que le centre de leur ligne (encre 43 → 139 pour une ligne de 160,
	 * taille 112, relevé dans `BiteBloomVictory.fnt`). Sans correction, tout bloc
	 * centré sur sa boîte paraît trop bas.
	 */
	const INK_OFFSET = 0.098;

	let sizes = $state<{ width: number; height: number }[]>([]);
	const measured = $derived(props.lines.every((_, i) => (sizes[i]?.height ?? 0) > 0));

	const gap = $derived(props.gap ?? 0);
	const blockWidth = $derived(Math.max(0, ...props.lines.map((_, i) => sizes[i]?.width ?? 0)));
	const blockHeight = $derived(
		props.lines.reduce((sum, _, i) => sum + (sizes[i]?.height ?? 0), 0) + gap * (props.lines.length - 1),
	);
	const scale = $derived(
		measured ? Math.min(1, props.maxWidth / Math.max(1, blockWidth), props.maxHeight / Math.max(1, blockHeight)) : 1,
	);
	$effect(() => {
		if (measured) props.onfit?.(blockWidth * scale);
	});

	/** Centre vertical de chaque ligne dans le bloc (bloc centré sur 0). */
	const centers = $derived.by(() => {
		let top = -blockHeight / 2;
		return props.lines.map((_, i) => {
			const height = sizes[i]?.height ?? 0;
			const center = top + height / 2;
			top += height + gap;
			return center;
		});
	});
</script>

<Container x={props.x} y={props.y} scale={scale} alpha={measured ? 1 : 0}>
	{#each props.lines as line, i (i)}
		<!-- `fill` blanc obligatoire : la couleur est peinte dans la police. -->
		<BitmapText
			anchor={0.5}
			y={(centers[i] ?? 0) - line.size * INK_OFFSET}
			text={line.text}
			style={{ fontFamily: VICTORY_FONT.family, fontSize: line.size, fill: VICTORY_FONT.fill, align: 'center' }}
			onresize={(size) => {
				const current = sizes[i];
				if (!current || current.width !== size.width || current.height !== size.height) sizes[i] = size;
			}}
		/>
	{/each}
</Container>
