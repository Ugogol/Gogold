<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { onMount } from 'svelte';
	import { BitmapText, Circle, Container, Sprite } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { CELL_SIZE, MULTIPLIER_BADGE, VICTORY_FONT } from '../game/constants';
	import { MAX_CELL_MULTIPLIER } from '../game/config';

	/**
	 * Un multiplicateur de case : l'anneau vierge du pack et sa valeur.
	 *
	 * Monté à neuf à chaque NOUVELLE valeur (le parent l'indexe par case ET par
	 * valeur) : c'est ce qui rejoue l'apparition quand une case passe de ×2 à ×4,
	 * le seul moment où le joueur doit la remarquer.
	 */
	type Props = { x: number; y: number; multiplier: number };
	const props: Props = $props();

	const size = CELL_SIZE * MULTIPLIER_BADGE.sizeRatio;
	const text = $derived(`x${props.multiplier}`);

	/**
	 * Les glyphes de la police font environ 0,6 × leur taille de large ; au-delà
	 * de trois caractères la taille se réduit pour rester dans l'anneau.
	 */
	const fontSize = $derived(
		Math.min(MULTIPLIER_BADGE.fontSize, (size * MULTIPLIER_BADGE.fitWidth) / (text.length * 0.6)),
	);

	/** Position de la valeur sur la rampe, 0 pour ×2, 1 pour le plafond. */
	const level = $derived(
		Math.min(1, Math.max(0, (Math.log2(props.multiplier) - 1) / (Math.log2(MAX_CELL_MULTIPLIER) - 1))),
	);

	const mix = (a: number, b: number, t: number) => {
		const channel = (shift: number) =>
			Math.round(((a >> shift) & 0xff) * (1 - t) + ((b >> shift) & 0xff) * t);
		return (channel(16) << 16) | (channel(8) << 8) | channel(0);
	};

	const tint = $derived.by(() => {
		const stops = MULTIPLIER_BADGE.colorStops;
		const scaled = level * (stops.length - 1);
		const index = Math.min(stops.length - 2, Math.floor(scaled));
		return mix(stops[index], stops[index + 1], scaled - index);
	});

	/** Lueur lente, seulement pour les grosses valeurs — voir `glowFrom`. */
	let now = $state(0);
	onMount(() => {
		// La valeur est fixe pour cette instance (voir l'en-tête) : pas de lueur,
		// pas d'horloge.
		if (level < MULTIPLIER_BADGE.glowFrom) return;
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	const glow = $derived.by(() => {
		if (level < MULTIPLIER_BADGE.glowFrom) return 0;
		const strength = (level - MULTIPLIER_BADGE.glowFrom) / (1 - MULTIPLIER_BADGE.glowFrom);
		const pulse = 0.5 + 0.5 * Math.sin((now / MULTIPLIER_BADGE.glowPulseMs) * Math.PI * 2);
		return (0.25 + 0.35 * pulse) * (0.4 + 0.6 * strength);
	});

	/** Courbe `pop` de `fx-motion.js` : amortie, avec un léger dépassement. */
	const progress = new Tween(0);
	onMount(() => {
		progress.set(1, { duration: MULTIPLIER_BADGE.popDuration / stateBetDerived.timeScale() });
	});
	const pop = $derived.by(() => {
		const p = progress.current;
		const ease = 1 - Math.pow(1 - p, 3);
		return {
			scale: 0.7 + 0.3 * ease + 0.075 * Math.sin(Math.PI * p) ** 2,
			alpha: Math.min(1, p * 4),
		};
	});
</script>

<Container x={props.x} y={props.y} scale={{ x: pop.scale, y: pop.scale }} alpha={pop.alpha}>
	{#if glow > 0}
		<Circle
			anchor={{ x: 0.5, y: 0.5 }}
			diameter={size * 1.1}
			backgroundColor={tint}
			backgroundAlpha={glow}
		/>
	{/if}
	<Sprite key="multiplier-ring" anchor={{ x: 0.5, y: 0.5 }} width={size} height={size} {tint} />
	<!-- `fill` blanc obligatoire : la couleur est peinte dans la police. -->
	<BitmapText
		anchor={{ x: 0.5, y: 0.5 }}
		{text}
		style={{ fontFamily: VICTORY_FONT.family, fontSize, fill: VICTORY_FONT.fill }}
	/>
</Container>
