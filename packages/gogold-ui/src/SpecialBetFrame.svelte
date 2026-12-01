<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Graphics, Text } from 'pixi-svelte';
	import { stateBet } from 'state-shared';
	import { getContextXstate } from 'utils-xstate';
	import { getContextEventEmitter } from 'utils-event-emitter';

	import { slant } from './draw';
	import { FONTS, THEME } from './theme';

	/**
	 * Case de MISE d'un mode de spin à activer (Wild Spins, x32…) : cadre
	 * turquoise qui respire, étiquette « <MODE> PER SPIN » au-dessus (nom du mode
	 * foncé, PER SPIN plus clair, sans signe de séparation), et une
	 * croix pour COUPER le mode depuis la barre (règle Engine #31 : un mode activé
	 * d'un appui montre son coût et se désactive sur place). Le coût affiché reste
	 * le montant de Stake (mise × coût du mode).
	 *
	 * Posé APRÈS les montants de la barre : la croix passe au-dessus de la zone
	 * cliquable du champ BET. Coordonnées en unités standard ; `px` = 1 px CSS.
	 */
	type Props = { x: number; y: number; width: number; height: number; px: number; label: string };
	const props: Props = $props();

	const { stateXstateDerived } = getContextXstate();
	const { eventEmitter } = getContextEventEmitter<{ type: 'soundPressGeneral' }>();

	let now = $state(0);
	onMount(() => {
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	const pulse = $derived(0.5 + 0.5 * Math.sin((now / 1400) * Math.PI * 2));

	const TAIL = 'PER SPIN';
	/** Largeur estimée d'un glyphe (10.5 px, gras) et espace entre les deux mots. */
	const glyph = $derived(6.4 * props.px);
	const gap = $derived(6 * props.px);
	const pillHeight = $derived(16 * props.px);
	const labelWidth = $derived((props.label.length + TAIL.length) * glyph + gap);
	const pillWidth = $derived(labelWidth + 16 * props.px);
	/** Bord droit du nom du mode, bord gauche de PER SPIN. */
	const split = $derived(-labelWidth / 2 + props.label.length * glyph);
	const textStyle = $derived({ fontFamily: FONTS.title, fontWeight: '800' as const, fontSize: 10.5 * props.px, fill: 0x04161c, letterSpacing: 0.6 * props.px });

	/** Croix de désactivation : disque visible de 18 px, zone d'appui de 32 px. */
	const closeRadius = $derived(9 * props.px);
	const closeHit = $derived(16 * props.px);
	let hovered = $state(false);
	const turnOff = () => {
		if (!stateXstateDerived.isIdle()) return;
		eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateBet.activeBetModeKey = 'BASE';
	};
</script>

<Container x={props.x} y={props.y}>
	<Graphics
		draw={(g) => {
			g.clear();
			const { width: w, height: h, px } = props;
			const k = 10 * px;
			slant(g, w + 12 * px, h + 12 * px, k + 6 * px).fill({ color: THEME.accent, alpha: 0.08 + 0.1 * pulse });
			slant(g, w, h, k).fill({ color: THEME.accent, alpha: 0.06 });
			slant(g, w, h, k).stroke({ color: THEME.accent, width: 2 * px, alpha: 0.75 + 0.25 * pulse });
		}}
	/>
	<!-- Étiquette posée AU-DESSUS du cadre : le mot BET reste lisible. -->
	<Container x={-closeHit * 0.7} y={-props.height / 2 - pillHeight / 2 - 2 * props.px}>
		<Graphics
			draw={(g) => {
				g.clear();
				g.roundRect(-pillWidth / 2, -pillHeight / 2, pillWidth, pillHeight, pillHeight / 2).fill({ color: THEME.accent });
			}}
		/>
		<Text anchor={{ x: 1, y: 0.5 }} x={split} text={props.label} style={textStyle} />
		<Text anchor={{ x: 0, y: 0.5 }} x={split + gap} text={TAIL} style={textStyle} alpha={0.6} />
	</Container>
	<!-- Croix : coupe le mode de spin (au repos seulement). -->
	<Container
		x={props.width / 2}
		y={-props.height / 2}
		eventMode="static"
		cursor="pointer"
		scale={hovered ? 1.12 : 1}
		onpointerover={() => (hovered = true)}
		onpointerout={() => (hovered = false)}
		onpointerup={turnOff}
	>
		<Graphics
			draw={(g) => {
				g.clear();
				const r = closeRadius;
				const a = r * 0.42;
				g.circle(0, 0, closeHit).fill({ color: 0xffffff, alpha: 0.001 });
				g.circle(0, 0, r + props.px * 1.5).fill({ color: 0x04161c });
				g.circle(0, 0, r).fill({ color: THEME.accent });
				g.moveTo(-a, -a).lineTo(a, a).moveTo(a, -a).lineTo(-a, a).stroke({ color: 0x04161c, width: 2.2 * props.px, cap: 'round' });
			}}
		/>
	</Container>
</Container>
