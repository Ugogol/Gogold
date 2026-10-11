<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Sprite, Text } from 'pixi-svelte';
	import { Button } from 'components-pixi';
	import { stateConfig, stateModal, stateUi } from 'state-shared';

	import { getContext } from '../game/context';
	import { LABEL_FONT } from '../game/fonts';
	import { word } from '../game/wording';
	import { getLeftColumn, getScreenBoundsInDesign } from '../game/utils';
	import { BUY_BONUS, isMobileLayout, zIndexes } from '../game/constants';

	/**
	 * Bouton BUY BONUS — le grand bandeau du pack, à côté de la grille.
	 *
	 * Il fait EXACTEMENT ce que fait le bouton d'achat de l'UI Stake, rien de
	 * plus : il ouvre la modale Stake `buyBonus`. Le coût, la confirmation et le
	 * pari lui-même restent à l'UI, au RGS et à la machine de pari — aucun achat
	 * ne se décide ici.
	 *
	 * JURIDICTION — l'achat n'est pas disponible partout : le bouton disparaît
	 * quand la session renvoie `disabledBuyFeature`. Il est inactif hors du repos
	 * de la machine de pari, comme celui de Stake.
	 */
	const context = getContext();

	/**
	 * Dans la bande libre à GAUCHE de la grille à mi-hauteur, comme la maquette —
	 * mais seulement là où cette bande existe. En portrait elle ne fait que dix
	 * unités : le bouton y sortait de l'écran, à moitié coupé. Il bascule alors
	 * au-dessus du plateau, dans la marge verticale, qui est large en portrait.
	 */
	const board = $derived(context.stateGameDerived.boardLayout());

	/** La bande se mesure jusqu'au bord RÉEL de l'écran — voir `getScreenBoundsInDesign`. */
	const screen = $derived(
		getScreenBoundsInDesign({
			main: context.stateLayoutDerived.mainLayout(),
			canvas: context.stateLayoutDerived.canvasSizes(),
		}),
	);
	const column = $derived(
		getLeftColumn({
			boardX: board.x,
			screenLeft: screen.left,
			layoutType: context.stateLayoutDerived.layoutType(),
			minWidth: BUY_BONUS.width * 0.62,
		}),
	);
	const fitsBeside = $derived(column.fitsBeside);

	/** Rétréci si la bande est plus étroite que lui, pour ne pas mordre sur le cadre. */
	const size = $derived(
		fitsBeside
			? Math.min(isMobileLayout(context.stateLayoutDerived.layoutType()) ? BUY_BONUS.mobileWidth : BUY_BONUS.width, column.width * 0.9)
			: BUY_BONUS.stackedWidth,
	);

	/**
	 * Sur le côté : au centre de la bande, sous le logo (`GAME_LOGO`) — en
	 * paysage téléphone, sans logo, un peu plus haut. Portrait : en haut à
	 * gauche, dans la bande haute (`TOP_BAND`), sous l'heure ; la grappe de
	 * charge occupe la droite.
	 */
	const mobile = $derived(isMobileLayout(context.stateLayoutDerived.layoutType()));
	const x = $derived(fitsBeside ? column.x : screen.left + BUY_BONUS.stackedMargin + size / 2);
	const y = $derived(
		fitsBeside
			? board.y + (mobile ? BUY_BONUS.mobileOffsetY : BUY_BONUS.offsetY)
			: screen.top + BUY_BONUS.gameNameBand + (size * 0.47) / 2,
	);

	/** Le libellé attend sa police : Pixi ne redessine pas un texte quand elle arrive. */
	let labelReady = $state(false);
	/**
	 * Réduit pour tenir dans la largeur des lettres peintes d'origine (224 / 512),
	 * entre le bord du parchemin et le bourgeon de droite.
	 */
	let labelWidth = $state(0);
	const labelFit = $derived(labelWidth > 0 ? Math.min(1, (size * 0.43) / labelWidth) : 1);
	onMount(() => {
		document.fonts
			.load(`16px "${LABEL_FONT}"`, 'BUY BONUS')
			.catch(() => undefined)
			.finally(() => (labelReady = true));
	});

	// Ni en juridiction sans achat, ni en REPLAY : un replay ne doit offrir aucune
	// entrée vers le jeu réel (règle Engine #171).
	const available = $derived(!stateConfig.jurisdiction.disabledBuyFeature && stateUi.config.mode !== 'replay');
	const disabled = $derived(!context.stateXstateDerived.isIdle());

	const onpress = () => {
		context.eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateModal.modal = { name: 'buyBonus' };
	};

	/**
	 * Respiration lente du bandeau au repos : un appel à l'action qui se voit
	 * sans clignoter. Figée dès qu'il est inactif.
	 */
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
	const breathe = $derived(
		disabled ? 1 : 1 + BUY_BONUS.breatheAmplitude * Math.sin((now / BUY_BONUS.breatheMs) * Math.PI * 2),
	);

	/** Le bandeau occupe 47 % de la hauteur de sa toile carrée. */
	const hitHeight = $derived(size * 0.47);
</script>

{#if available}
	<Button
		{x}
		{y}
		anchor={0.5}
		sizes={{ width: size, height: hitHeight }}
		{disabled}
		{onpress}
		zIndex={zIndexes.leftColumn}
	>
		{#snippet children({ center, hovered, pressed })}
			{@const scale = (pressed ? 0.94 : hovered ? 1.05 : 1) * breathe}
			<Container {...center} scale={{ x: scale, y: scale }} alpha={disabled ? 0.6 : 1}>
				<Sprite key="buy" anchor={{ x: 0.5, y: 0.5 }} width={size} height={size} />
				<!-- Le libellé était peint sur `buy.webp` (désormais vierge) : écrit ici
				     pour passer au vocabulaire social (GET BONUS). Place, police et
				     couleur relevées sur l'original. -->
				{#if labelReady}
					<Container x={size * -0.0508} y={size * 0.0313} scale={labelFit}>
						<Text
							anchor={0.5}
							text={word('BUY BONUS', 'GET BONUS')}
							style={{ fontFamily: LABEL_FONT, fontSize: size * 0.12, fill: 0x831643 }}
							onresize={(sizes) => (labelWidth = sizes.width)}
						/>
					</Container>
				{/if}
			</Container>
		{/snippet}
	</Button>
{/if}
