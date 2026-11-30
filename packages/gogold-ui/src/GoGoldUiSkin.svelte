<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { Container, Graphics, Text } from 'pixi-svelte';
	import { setContextUiSkin, type UiSkinPart } from 'components-ui-pixi';
	import { getContextXstate } from 'utils-xstate';

	import GoGoldBar from './GoGoldBar.svelte';
	import GoGoldBarMobile from './GoGoldBarMobile.svelte';
	import RowFace from './RowFace.svelte';
	import { ICONS, hex, iconSvg } from './icons';
	import { BUY_FILL, GOLD_LINE, SPIN_FILL, gloss, material, shineBand, slant, slantPoints } from './draw';
	import { KIT } from './geometry';
	import { stateBar, type PartShape } from './stateBar.svelte';
	import { FONTS, THEME, textShadow, word } from './theme';
	import { loadGoGoldFonts } from './fonts';
	import './gogold-modals.css';

	/**
	 * HABILLAGE GOGOLD de l'UI Stake — la barre de contrôle « provider » de
	 * GoGold, identique sur toutes les machines.
	 *
	 * Rien de la LOGIQUE de Stake ne change : boutons, raccourcis, machine de
	 * pari, Auto, Turbo, menus et modales restent ceux du SDK. Ce composant
	 * pose le contexte d'habillage de `components-ui-pixi` (`setContextUiSkin`) :
	 *   - la DISPOSITION de la barre, pour les quatre layouts (`GoGoldBar`,
	 *     `GoGoldBarMobile`) ;
	 *   - le DESSIN de chaque pièce : boutons inclinés translucides, Spin aux deux
	 *     flèches, BUY turquoise, lignes des fenêtres.
	 *
	 * Un jeu l'enveloppe autour de l'UI de Stake :
	 *
	 *     <GoGoldUiSkin><UI>…</UI></GoGoldUiSkin>
	 *
	 * Design : kit « control-bar » (archive `source-assets/gogold-ui/control-bar-v2/`).
	 */
	type Props = { children: Snippet };
	const props: Props = $props();

	const { stateXstateDerived } = getContextXstate();

	/** Pixi ne redessine pas un texte quand sa police arrive : on l'attend. */
	let fontsReady = $state(false);
	loadGoGoldFonts().finally(() => (fontsReady = true));

	/** Horloge du reflet du BUY. */
	let now = $state(0);

	/**
	 * Flèches du Spin (`bouton-spin.js`) : à l'appui qui lance un tour, elles se
	 * contractent puis rebondissent ; pendant le tour, elles tournent à vitesse
	 * constante ; à la fin, elles finissent leur tour en ralentissant.
	 */
	const TURN_MS = 1100;
	const BOUNCE_MS = 440;
	const BOUNCE = [
		{ at: 0, scale: 1, rotate: 0 },
		{ at: 0.3, scale: 0.86, rotate: -12 },
		{ at: 0.65, scale: 1.05, rotate: 8 },
		{ at: 1, scale: 1, rotate: 0 },
	];
	const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
	const bounceAt = (k: number) => {
		const i = Math.max(0, BOUNCE.findIndex((frame) => frame.at >= k) - 1);
		const a = BOUNCE[i];
		const b = BOUNCE[i + 1] ?? a;
		const t = b.at > a.at ? easeOut((k - a.at) / (b.at - a.at)) : 1;
		return { scale: a.scale + (b.scale - a.scale) * t, rotate: a.rotate + (b.rotate - a.rotate) * t };
	};

	onMount(() => {
		let frame = 0;
		let last = 0;
		let turning = false;
		let degrees = 0;
		let settle: { from: number; start: number; duration: number } | null = null;
		let bounceStart = -1;
		const step = (time: number) => {
			now = time;
			const dt = last ? Math.min(100, time - last) : 0;
			last = time;
			const on = !stateXstateDerived.isIdle();
			if (on && !turning) {
				turning = true;
				settle = null;
				bounceStart = time;
			} else if (!on && turning) {
				turning = false;
				degrees %= 360;
				settle = { from: degrees, start: time, duration: Math.max(250, (360 - degrees) * 2.4) };
			}
			if (turning) degrees = (degrees + (dt * 360) / TURN_MS) % 360;
			else if (settle) {
				const k = Math.min(1, (time - settle.start) / settle.duration);
				degrees = settle.from + (360 - settle.from) * easeOut(k);
				if (k >= 1) {
					degrees = 0;
					settle = null;
				}
			}
			let scale = 1;
			let rotate = 0;
			if (bounceStart >= 0) {
				const k = (time - bounceStart) / BOUNCE_MS;
				if (k >= 1) bounceStart = -1;
				else ({ scale, rotate } = bounceAt(k));
			}
			const angle = ((degrees + rotate) * Math.PI) / 180;
			if (angle !== stateBar.spin.angle || scale !== stateBar.spin.scale) stateBar.spin = { angle, scale, glow: 0 };
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	const TICKERS = new Set(['base_ticker', 'ticker_balance', 'ticker_bet', 'ticker_win']);
	const ICON_KEYS = new Set(Object.keys(ICONS));
	const handled = (key: string) => key === 'bet' || key === 'buyBonus' || TICKERS.has(key) || ICON_KEYS.has(key);

	/** Lignes à interrupteur (fenêtre des réglages) : Turbo et son. */
	const toggleOf = (part: UiSkinPart) => {
		if (part.key === 'turbo') return part.active;
		if (part.key === 'soundOn') return true;
		if (part.key === 'soundOff') return false;
		return undefined;
	};

	/** Zone d'appui : au moins 44 px CSS de large, et de haut sans empiéter sur le voisin d'une pile. */
	const hitBox = (shape: PartShape, w: number, h: number) => ({
		w: Math.max(w, KIT.minHit * shape.px),
		h: Math.max(h, Math.min(KIT.minHit * shape.px, h + KIT.stack.gap * shape.u)),
	});

	setContextUiSkin({
		handles: handled,
		hidesLabel: handled,
		labelStyle: {
			fontFamily: FONTS.title,
			fontWeight: '800',
			fontSize: 45,
			fill: THEME.ink,
			dropShadow: textShadow(45),
		},
		labelOffsetY: 0,
		// Les modes de spin (Wild Spins, x32…) se gèrent dans le panneau d'achat.
		buyBonusOpensMenu: true,
		layouts: { desktop: GoGoldBar, landscape: GoGoldBar, tablet: GoGoldBar, portrait: GoGoldBarMobile },
		part,
	});
</script>

{#snippet icon(name: string, size: number, color: number, alpha: number)}
	{@const art = ICONS[name]}
	{#if art}
		<Graphics
			x={-size / 2}
			y={-size / 2}
			scale={size / (art.box ?? 24)}
			{alpha}
			draw={(g) => {
				g.clear();
				g.svg(iconSvg(art, hex(color)));
			}}
		/>
		{#if art.text && fontsReady}
			<Text
				anchor={0.5}
				x={(art.text.x / (art.box ?? 24) - 0.5) * size}
				y={(art.text.y / (art.box ?? 24) - 0.5) * size}
				text={art.text.value}
				{alpha}
				style={{ fontFamily: FONTS.title, fontWeight: '800', fontSize: (art.text.size / (art.box ?? 24)) * size, fill: color }}
			/>
		{/if}
	{/if}
{/snippet}

{#snippet part(skinPart: UiSkinPart)}
	{@const size = Math.min(skinPart.width, skinPart.height)}
	{@const shape = stateBar.shapes[skinPart.key]}
	{#if TICKERS.has(skinPart.key) || !shape}
		<!-- Rien : les montants sont posés à nu (`GoGoldBar`) ; une pièce sans forme n'est pas dans ce layout. -->
	{:else if shape.kind === 'row'}
		{@const w = size * shape.aspect}
		<Graphics
			draw={(g) => {
				g.clear();
				g.rect(-w / 2, -size / 2, w, size).fill({ color: 0xffffff, alpha: 0.001 });
			}}
		/>
		<RowFace
			{w}
			h={size}
			px={shape.px}
			label={shape.label ?? ''}
			hovered={skinPart.hovered}
			pressed={skinPart.pressed}
			disabled={skinPart.disabled}
			toggle={toggleOf(skinPart)}
			icon={stateBar.icons[skinPart.key] ?? skinPart.key}
		/>
	{:else}
		{@const w = size * shape.aspect}
		{@const h = size}
		{@const r = shape.radius * shape.u}
		{@const hit = hitBox(shape, w, h)}
		{@const isBuy = skinPart.key === 'buyBonus'}
		{@const isSpin = skinPart.key === 'bet'}
		{@const accent = !isSpin && skinPart.active && !skinPart.disabled}
		<Container scale={skinPart.pressed ? 0.96 : 1}>
			<Graphics
				draw={(g) => {
					g.clear();
					g.rect(-hit.w / 2, -hit.h / 2, hit.w, hit.h).fill({ color: 0xffffff, alpha: 0.001 });
					if (isBuy) {
						const fill = skinPart.disabled
							? { color: THEME.buyMid, alpha: 0.3 }
							: { fill: skinPart.pressed ? BUY_FILL.pressed : skinPart.hovered ? BUY_FILL.hover : BUY_FILL.normal };
						slant(g, w, h, r).fill(fill);
						// Fin reflet clair sur l'arête haute (`inset 0 1px 0`).
						if (!skinPart.disabled) {
							const y = -h / 2 + shape.px * 1.5;
							const t = Math.tan((THEME.skew * Math.PI) / 180);
							g.moveTo(-w / 2 + r + t * y, y)
								.lineTo(w / 2 - r + t * y, y)
								.stroke({ color: 0xffffff, alpha: 0.35, width: shape.px });
						}
						slant(g, w, h, r).stroke({ fill: skinPart.disabled ? GOLD_LINE.off : GOLD_LINE.on, width: 1.5 * shape.px });
					} else if (isSpin) {
						// SPIN DORÉ — voir `THEME.spin` : le seul bouton or de la barre.
						const drop = THEME.drop.offset * shape.px;
						g.poly(slantPoints(w, h, r).map((v, i) => (i % 2 ? v + drop : v)), true).fill({ color: THEME.drop.color, alpha: THEME.drop.alpha });
						slant(g, w, h, r).fill({
							fill: skinPart.disabled ? SPIN_FILL.off : skinPart.hovered ? SPIN_FILL.hover : SPIN_FILL.normal,
						});
						if (skinPart.pressed) slant(g, w, h, r).fill({ color: THEME.spin.rim, alpha: 0.18 });
						gloss(g, w, h, r, shape.px);
						slant(g, w, h, r).stroke({ color: THEME.spin.rim, alpha: skinPart.disabled ? 0.5 : 1, width: 1.6 * shape.px });
						if (!skinPart.disabled) {
							const glow = THEME.spinGlow;
							const pulse = 0.55 + 0.45 * Math.sin((now / glow.periodMs) * Math.PI * 2);
							const gap = 3.2 * shape.px;
							slant(g, w + gap * 2, h + gap * 2, r + gap).stroke({
								color: glow.color,
								alpha: glow.alpha * pulse,
								width: glow.width * shape.px,
							});
							slant(g, w + gap * 2, h + gap * 2, r + gap).stroke({ fill: GOLD_LINE.on, width: 1.2 * shape.px });
						}
					} else {
						material(g, w, h, r, shape.px, {
							hovered: skinPart.hovered,
							pressed: skinPart.pressed,
							disabled: skinPart.disabled,
							accent,
						});
					}
				}}
			/>
			{#if isBuy}
				{#if !skinPart.disabled}
					<!-- Reflet qui traverse le bouton (`bb-shine-pass`) : 7 s au lieu des 4,2 s du kit, plus doux. -->
					<Graphics
						draw={(g) => {
							g.clear();
							const k = ((now % 7000) / 7000 - 0.77) / 0.144;
							if (k <= 0 || k >= 1) return;
							const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
							const center = -w / 2 + w * (-0.532 + 1.786 * eased + 0.19);
							for (const [band, alpha] of [
								[0.38, 0.05],
								[0.2, 0.08],
								[0.07, 0.13],
							] as const) {
								if (shineBand(g, w, h, r, center, w * band)) g.fill({ color: 0xffffff, alpha });
							}
						}}
					/>
				{/if}
				{#if fontsReady}
					<Text
						anchor={0.5}
						text={word('BUY', 'GET')}
						alpha={skinPart.disabled ? THEME.inkOffAlpha : 1}
						style={{
							fontFamily: FONTS.title,
							fontWeight: '800',
							fontSize: shape.icon * shape.u,
							letterSpacing: shape.icon * shape.u * 0.02,
							fill: THEME.ink,
							dropShadow: THEME.shadow,
						}}
					/>
				{/if}
			{:else if isSpin}
				{@const off = skinPart.disabled}
				{#if !off}
					<!-- Reflet qui traverse le Spin doré. -->
					<Graphics
						draw={(g) => {
							g.clear();
							const k = ((now % THEME.spin.shineMs) / THEME.spin.shineMs - 0.7) / 0.22;
							if (k <= 0 || k >= 1) return;
							const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
							const center = -w / 2 + w * (-0.4 + 1.8 * eased);
							for (const [band, alpha] of [
								[0.34, 0.12],
								[0.16, 0.2],
								[0.06, 0.32],
							] as const) {
								if (shineBand(g, w, h, r, center, w * band)) g.fill({ color: 0xffffff, alpha });
							}
						}}
					/>
				{/if}
				<Container rotation={stateBar.spin.angle} scale={stateBar.spin.scale}>
					{@render icon('spin', shape.icon * shape.u, THEME.spin.ink, off ? THEME.inkOffAlpha : 1)}
				</Container>
			{:else if !(skinPart.key === 'autoSpin' && skinPart.active)}
				<!-- Auto en cours : Stake écrit le nombre de tours restants à la place de l'icône. -->
				{@render icon(
					stateBar.icons[skinPart.key] ?? skinPart.key,
					shape.icon * shape.u,
					accent ? THEME.accent : THEME.ink,
					skinPart.disabled ? THEME.inkOffAlpha : 1,
				)}
			{/if}
		</Container>
	{/if}
{/snippet}

{#if fontsReady}
	{@render props.children()}
{/if}
