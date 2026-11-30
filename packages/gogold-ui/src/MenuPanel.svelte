<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ButtonProps } from 'components-pixi';

	/**
	 * Ligne d'un bouton de Stake : `snippet` (le bouton du SDK, sa logique
	 * intacte), `keys` (ses clés d'habillage — le son en a deux), `base` (taille
	 * de son bouton, `UI_BASE_SIZE` ou 1,3 ×).
	 */
	export type MenuRow = {
		keys: string[];
		label: string;
		base: number;
		snippet: Snippet<[Partial<ButtonProps>]>;
	};
</script>

<script lang="ts">
	import { Container, Graphics, Rectangle, Text } from 'pixi-svelte';
	import { stateConfig, stateUi } from 'state-shared';
	import { getContextEventEmitter } from 'utils-event-emitter';

	import RowFace from './RowFace.svelte';
	import { stateBar } from './stateBar.svelte';
	import { FONTS, THEME } from './theme';

	/**
	 * FENÊTRE du kit (`.bar-pop`) : noir translucide, contour blanc fin, titre,
	 * une ligne inclinée par entrée. Les lignes SONT les boutons de Stake
	 * (Turbo, son, réglages, table des gains, règles) dessinés en ligne : leur
	 * logique ne change pas. Seule « Full screen » est propre au kit — masquée si
	 * la juridiction l'interdit (`disabledFullscreen`) ou si le navigateur ne le
	 * permet pas (Safari iPhone).
	 *
	 * Coordonnées en unités standard ; `px` convertit des px CSS du kit.
	 */
	type Props = {
		/** Bord d'accroche horizontal de la fenêtre et son côté. */
		x: number;
		side: 'left' | 'right';
		bottom: number;
		px: number;
		screen: { x: number; y: number; width: number; height: number };
		title: string;
		rows: MenuRow[];
	};
	const props: Props = $props();

	const { eventEmitter } = getContextEventEmitter<{ type: 'soundPressGeneral' }>();

	let fullscreen = $state(typeof document !== 'undefined' && Boolean(document.fullscreenElement));
	const canFullscreen =
		typeof document !== 'undefined' && document.fullscreenEnabled && !stateConfig.jurisdiction?.disabledFullscreen;
	const toggleFullscreen = async () => {
		eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateUi.menuOpen = false;
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await document.documentElement.requestFullscreen();
		} catch (error) {
			console.error('GoGold fullscreen', error);
		}
		fullscreen = Boolean(document.fullscreenElement);
	};

	const px = $derived(props.px);
	const pad = $derived({ x: 14 * px, top: 12 * px, bottom: 14 * px });
	const titleH = $derived(17 * px);
	const rowH = $derived(40 * px);
	const gap = $derived(8 * px);
	const width = $derived(228 * px);
	const rowW = $derived(width - 2 * pad.x);
	const count = $derived(props.rows.length + (canFullscreen ? 1 : 0));
	const height = $derived(pad.top + titleH + gap + count * rowH + (count - 1) * gap + pad.bottom);
	/**
	 * Petite fenêtre (popout, téléphone couché) : la fenêtre s'ouvre au-dessus
	 * des commandes et sortait par le haut de l'écran (retour Engine
	 * 2026-11-28). Elle se réduit pour tenir entre le haut de l'écran et son
	 * point d'accroche.
	 */
	const fit = $derived(Math.min(1, Math.max(0.4, (props.bottom - props.screen.y - 8 * px) / height)));
	const left = $derived(props.side === 'left' ? props.x : props.x - width * fit);
	const top = $derived(props.bottom - height * fit);
	const rowY = (i: number) => pad.top + titleH + gap + i * (rowH + gap) + rowH / 2;

	// Forme des lignes de Stake, lue par le dessin des pièces (`GoGoldUiSkin`).
	$effect(() => {
		const keys = props.rows.flatMap((row) => row.keys);
		for (const row of props.rows) {
			const scale = rowH / row.base;
			for (const key of row.keys)
				stateBar.shapes[key] = { kind: 'row', aspect: rowW / rowH, px: px / scale, u: px / scale, icon: 0, radius: 0, label: row.label };
		}
		return () => {
			for (const key of keys) delete stateBar.shapes[key];
		};
	});

	let fullscreenHover = $state(false);
</script>

<!-- Clic hors de la fenêtre : fermeture, comme le voile des layouts de Stake. -->
<Rectangle
	{...props.screen}
	backgroundColor={0x000000}
	backgroundAlpha={0.001}
	eventMode="static"
	onpointerup={() => (stateUi.menuOpen = false)}
/>

<Container x={left} y={top} scale={fit}>
	<Graphics
		draw={(g) => {
			g.clear();
			g.roundRect(0, 0, width, height, 10 * px).fill({ color: THEME.popFill, alpha: THEME.popAlpha });
			g.roundRect(0, 0, width, height, 10 * px).stroke({ color: THEME.line, alpha: THEME.lineAlpha, width: px });
		}}
		eventMode="static"
	/>
	<Text
		x={pad.x}
		y={pad.top}
		text={props.title.toUpperCase()}
		style={{ fontFamily: FONTS.title, fontWeight: '800', fontSize: 12 * px, letterSpacing: 0.96 * px, fill: THEME.ink }}
	/>
	{#each props.rows as row, i (row.keys[0])}
		<Container x={width / 2} y={rowY(i)} scale={rowH / row.base}>
			{@render row.snippet({ anchor: 0.5 })}
		</Container>
	{/each}
	{#if canFullscreen}
		<Container
			x={width / 2}
			y={rowY(props.rows.length)}
			eventMode="static"
			cursor="pointer"
			onpointerover={() => (fullscreenHover = true)}
			onpointerout={() => (fullscreenHover = false)}
			onpointerup={toggleFullscreen}
		>
			<RowFace
				w={rowW}
				h={rowH}
				{px}
				label={fullscreen ? 'Exit full screen' : 'Full screen'}
				hovered={fullscreenHover}
				icon={fullscreen ? 'fullscreenExit' : 'fullscreen'}
			/>
		</Container>
	{/if}
</Container>
