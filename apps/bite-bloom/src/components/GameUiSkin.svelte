<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Circle, Container, Graphics, Sprite } from 'pixi-svelte';
	import { setContextUiSkin, type UiSkinPart } from 'components-ui-pixi';

	import { UI_SKIN } from '../game/constants';
	import GameBarWide from './GameBarWide.svelte';
	import GameBarTall from './GameBarTall.svelte';

	/**
	 * Habillage de l'UI Stake aux couleurs de Bite Bloom.
	 *
	 * L'UI reste CELLE DE STAKE — mêmes boutons, mêmes layouts, même machine de
	 * pari, mêmes raccourcis. Ce composant ne fait que dessiner les pièces que
	 * `components-ui-pixi` lui confie (voir son `skin.ts`) :
	 *
	 *   bet          la fleur Spin du pack, ses quatre états peints
	 *   buyBonus     le bandeau « BUY BONUS » du pack
	 *   le reste     la fleur vierge du pack (`ui-button-blank`) portant une
	 *                icône vectorielle — le pack ne livre d'icône peinte que pour
	 *                Spin, Menu, Historique et Replay, et Menu y est mal recadré
	 *
	 * Les icônes sont tracées dans la couleur des icônes peintes du pack, sur le
	 * disque crème de la fleur. Le libellé texte de Stake est masqué pour ces
	 * pièces : l'icône le remplace, comme sur la maquette du site.
	 */
	type Props = { children: Snippet };
	const props: Props = $props();

	const ICON_KEYS = new Set([
		'menu',
		'menuExit',
		'turbo',
		'autoSpin',
		'increase',
		'decrease',
		'info',
		'settings',
		'payTable',
		'soundOn',
		'soundOff',
	]);

	const spinArt = (part: UiSkinPart) => {
		if (part.disabled) return 'spin-disabled';
		if (part.pressed) return 'spin-pressed';
		if (part.hovered) return 'spin-hover';
		return 'spin-idle';
	};

	/** Survol et appui : une réaction franche mais courte, sans animation continue. */
	const pressScale = (part: UiSkinPart) => (part.pressed ? 0.93 : part.hovered ? 1.06 : 1);

	/** Montants : leur fond est le rail du HUD (mot peint) — voir les barres du jeu. */
	const HUD_ART: Record<string, true> = { ticker_balance: true, ticker_bet: true, ticker_win: true };

	setContextUiSkin({
		handles: (key) =>
			key === 'bet' ||
			key === 'buyBonus' ||
			key === 'base_ticker' ||
			key in HUD_ART ||
			ICON_KEYS.has(key),
		hidesLabel: (key) => key === 'bet' || key === 'buyBonus' || key in HUD_ART || ICON_KEYS.has(key),
		// Le jeu a son propre Buy Bonus, plus grand, à côté de la grille.
		hides: (key) => key === 'buyBonus',
		labelStyle: UI_SKIN.hudValueStyle,
		// Les barres du jeu placent elles-mêmes les montants.
		labelOffsetY: 0,
		layouts: {
			desktop: GameBarWide,
			landscape: GameBarWide,
			tablet: GameBarWide,
			portrait: GameBarTall,
		},
		part,
	});
</script>

{#snippet icon(key: string, size: number, active: boolean)}
	{@const s = size * 0.5}
	{@const color = active ? UI_SKIN.activeIconColor : UI_SKIN.iconColor}
	<Graphics
		draw={(g) => {
			g.clear();
			const stroke = { width: s * 0.16, color, cap: 'round' as const, join: 'round' as const };
			switch (key) {
				case 'menu':
					for (const y of [-0.38, 0, 0.38]) g.moveTo(-s * 0.5, y * s).lineTo(s * 0.5, y * s);
					g.stroke(stroke);
					break;
				case 'menuExit':
					g.moveTo(-s * 0.42, -s * 0.42).lineTo(s * 0.42, s * 0.42);
					g.moveTo(s * 0.42, -s * 0.42).lineTo(-s * 0.42, s * 0.42);
					g.stroke(stroke);
					break;
				case 'increase':
					g.moveTo(-s * 0.48, 0).lineTo(s * 0.48, 0).moveTo(0, -s * 0.48).lineTo(0, s * 0.48);
					g.stroke(stroke);
					break;
				case 'decrease':
					g.moveTo(-s * 0.48, 0).lineTo(s * 0.48, 0);
					g.stroke(stroke);
					break;
				case 'turbo':
					g.poly([0.12, -0.62, -0.42, 0.08, -0.02, 0.08, -0.14, 0.62, 0.42, -0.1, 0.02, -0.1].map((v) => v * s));
					g.fill({ color });
					break;
				case 'autoSpin':
					g.arc(0, 0, s * 0.45, -Math.PI * 0.35, Math.PI * 1.35);
					g.stroke(stroke);
					g.poly([0.18, -0.62, 0.55, -0.35, 0.12, -0.18].map((v) => v * s));
					g.fill({ color });
					g.circle(0, 0, s * 0.1).fill({ color });
					break;
				case 'info':
					g.circle(0, -s * 0.42, s * 0.11).fill({ color });
					g.moveTo(0, -s * 0.14).lineTo(0, s * 0.5);
					g.stroke({ ...stroke, width: s * 0.2 });
					break;
				case 'settings': {
					for (let i = 0; i < 8; i++) {
						const a = (i / 8) * Math.PI * 2;
						g.moveTo(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3).lineTo(
							Math.cos(a) * s * 0.58,
							Math.sin(a) * s * 0.58,
						);
					}
					g.stroke({ ...stroke, width: s * 0.2, cap: 'butt' as const });
					g.circle(0, 0, s * 0.36).stroke(stroke);
					break;
				}
				case 'payTable':
					// Lignes d'abord : un `fill` clôt le tracé en cours, il effacerait
					// les segments posés avant lui.
					for (const y of [-0.38, 0, 0.38]) g.moveTo(-s * 0.18, y * s).lineTo(s * 0.48, y * s);
					g.stroke(stroke);
					for (const y of [-0.38, 0, 0.38]) g.circle(-s * 0.42, y * s, s * 0.08).fill({ color });
					break;
				case 'soundOn':
				case 'soundOff':
					g.poly([-0.55, -0.18, -0.3, -0.18, 0.02, -0.45, 0.02, 0.45, -0.3, 0.18, -0.55, 0.18].map((v) => v * s));
					g.fill({ color });
					if (key === 'soundOn') {
						// Un tracé par onde : enchaînés, Pixi reliait la fin du premier arc au
						// début du second par un trait parasite.
						for (const radius of [0.28, 0.5]) {
							const start = -Math.PI * 0.3;
							g.moveTo(s * 0.08 + s * radius * Math.cos(start), s * radius * Math.sin(start));
							g.arc(s * 0.08, 0, s * radius, start, Math.PI * 0.3);
							g.stroke({ ...stroke, width: s * 0.11 });
						}
					} else {
						g.moveTo(s * 0.18, -s * 0.22).lineTo(s * 0.58, s * 0.22);
						g.moveTo(s * 0.58, -s * 0.22).lineTo(s * 0.18, s * 0.22);
						g.stroke({ ...stroke, width: s * 0.13 });
					}
					break;
			}
		}}
	/>
{/snippet}

{#snippet part(skinPart: UiSkinPart)}
	{@const scale = pressScale(skinPart)}
	{@const size = Math.min(skinPart.width, skinPart.height)}
	<Container scale={{ x: scale, y: scale }} alpha={skinPart.disabled ? 0.55 : 1}>
		{#if skinPart.key in HUD_ART}
			<!-- Rien : le rail du HUD est dessiné par la barre (`GameBarWide` / `GameBarTall`). -->
		{:else if skinPart.key === 'base_ticker'}
			<!-- Fond des montants : la pastille noire de Stake, adoucie en prune. -->
			<Graphics
				draw={(g) => {
					g.clear();
					const w = skinPart.width * UI_SKIN.tickerScale.x;
					const h = skinPart.height * UI_SKIN.tickerScale.y;
					g.roundRect(-w / 2, -h / 2, w, h, h / 2);
					g.fill({ color: UI_SKIN.tickerColor, alpha: UI_SKIN.tickerAlpha });
				}}
			/>
		{:else if skinPart.key === 'bet'}
			<Sprite
				key={spinArt(skinPart)}
				anchor={0.5}
				width={size * UI_SKIN.spinArtScale}
				height={size * UI_SKIN.spinArtScale}
			/>
		{:else if skinPart.key === 'buyBonus'}
			{#if skinPart.active}
				<Circle anchor={0.5} diameter={size * 1.15} backgroundColor={UI_SKIN.activeColor} backgroundAlpha={0.45} />
			{/if}
			<Sprite key="buy" anchor={0.5} width={size * 1.6} height={size * 1.6} />
		{:else}
			<!--
				ÉTAT ACTIF (turbo, auto) : plus de halo vert sous la fleur. La fleur
				se réchauffe, l'icône passe à l'orange flamme et un anneau doré cerne
				le disque — l'état se lit sur le bouton lui-même.
			-->
			<Sprite
				key="ui-button-blank"
				anchor={0.5}
				width={size * UI_SKIN.buttonArtScale}
				height={size * UI_SKIN.buttonArtScale}
				tint={skinPart.active ? UI_SKIN.activeTint : 0xffffff}
			/>
			<!-- La fleur vierge n'est pas centrée dans sa toile : le disque l'est, l'icône le suit. -->
			<Container x={size * UI_SKIN.buttonArtScale * UI_SKIN.discOffset.x} y={size * UI_SKIN.buttonArtScale * UI_SKIN.discOffset.y}>
				{#if skinPart.active}
					<Graphics
						draw={(g) => {
							g.clear();
							g.circle(0, 0, size * UI_SKIN.activeRingRadius).stroke({
								width: size * 0.07,
								color: UI_SKIN.activeRingColor,
							});
						}}
					/>
				{/if}
				{@render icon(skinPart.key, size * 0.62, skinPart.active)}
			</Container>
		{/if}
	</Container>
{/snippet}

{@render props.children()}
