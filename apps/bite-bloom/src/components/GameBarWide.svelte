<script lang="ts">
	import { Container, Rectangle, Sprite } from 'pixi-svelte';
	import { MainContainer } from 'components-layout';
	import { stateModal, stateUi } from 'state-shared';
	import type { LayoutUiProps } from 'components-ui-pixi';
	import { UI_BASE_SIZE } from 'components-ui-pixi/src/constants';

	import { getContext } from '../game/context';
	import { GAME_BAR, UI_SKIN } from '../game/constants';
	import FitWidth from './FitWidth.svelte';
	import RailWords from './RailWords.svelte';

	/**
	 * BARRE DE JEU — desktop, paysage et tablette.
	 *
	 * Remplace la DISPOSITION des layouts de Stake, pas leur logique : les
	 * snippets reçus sont ceux de Stake (bouton de pari, turbo, auto, ±, menu,
	 * montants), branchés exactement comme dans `LayoutDesktop`. Voir
	 * `UiSkin.layouts` (`components-ui-pixi/src/skin.ts`).
	 *
	 *   [menu]   [ CREDIT | BET −/+ | WIN ]   [turbo] [SPIN] [auto]
	 *
	 * Ancrée au bas de l'écran, dans l'espace standard de Stake (1920 de large).
	 *
	 * Téléphone couché (`landscape`) : le rail reste au centre, les commandes
	 * passent aux pouces — voir `GAME_BAR.phone`.
	 *
	 *   (menu)        [ CREDIT | BET −/+ | WIN ]        [turbo]
	 *                                                          [ SPIN ]
	 *                                                   [auto]
	 */
	const props: LayoutUiProps = $props();
	const context = getContext();

	const W = $derived(context.stateLayoutDerived.mainLayoutStandard().width);
	const H = $derived(context.stateLayoutDerived.mainLayoutStandard().height);

	const bar = GAME_BAR.wide;
	const railHeight = bar.railWidth / GAME_BAR.rail.aspect;
	const railY = $derived(H - bar.bottom - railHeight / 2);
	/** Ligne des champs : les boutons s'y alignent, pas sur la couronne. */
	const fieldsY = $derived(H - bar.bottom - railHeight + railHeight * GAME_BAR.rail.fieldsY);
	const valueY = $derived(H - bar.bottom - railHeight + railHeight * GAME_BAR.rail.valueY);
	const fieldX = (fraction: number) => W / 2 + (fraction - 0.5) * bar.railWidth;
	/** Le montant de Stake s'écrit à `valueOffset` sous l'origine de son snippet. */
	const valueOffset = UI_SKIN.hudValueTop + UI_SKIN.hudValueStyle.fontSize / 2;
	const sideX = bar.railWidth / 2 + bar.gap * 0.85;

	/** Bords RÉELS de l'écran dans l'espace standard (il est centré, limité par la hauteur). */
	const phone = $derived(context.stateLayoutDerived.layoutType() === 'landscape');
	const halfScreen = $derived(
		context.stateLayoutDerived.canvasSizes().width / (2 * context.stateLayoutDerived.mainLayoutStandard().scale),
	);
	const screenLeft = $derived(W / 2 - halfScreen);
	const screenRight = $derived(W / 2 + halfScreen);
	const P = GAME_BAR.phone;
	/** Position et échelle de chaque commande, selon la disposition. */
	const controls = $derived(
		phone
			? {
					menu: { x: screenLeft + P.menuInset, y: H - P.menuBottom, scale: P.button },
					turbo: { x: screenRight - P.sideInset, y: H * P.spinY - P.sideRise, scale: P.button },
					spin: { x: screenRight - P.spinInset, y: H * P.spinY, scale: P.spin },
					auto: { x: screenRight - P.sideInset, y: H * P.spinY + P.sideRise, scale: P.button },
					menuStep: P.menuStep,
				}
			: {
					menu: { x: W / 2 - sideX, y: fieldsY, scale: bar.button },
					turbo: { x: W / 2 + sideX, y: fieldsY, scale: bar.button },
					spin: { x: W / 2 + sideX + bar.gap, y: fieldsY, scale: bar.spin },
					auto: { x: W / 2 + sideX + bar.gap * 2, y: fieldsY, scale: bar.button },
					menuStep: 170,
				},
	);

	/**
	 * Place laissée à chaque montant : jusqu'au bouton − / + le plus proche,
	 * moins son rayon (bouton Stake de `UI_BASE_SIZE`) et une petite marge.
	 */
	const stepperGap = GAME_BAR.rail.betHalfWidth * GAME_BAR.rail.stepperSpread * bar.railWidth;
	const stepperRadius = (UI_BASE_SIZE / 2) * bar.stepper;
	const VALUE_MARGIN = 8;
	const valueMaxWidth = (field: keyof typeof GAME_BAR.rail.fields) => {
		const fromBet = Math.abs(GAME_BAR.rail.fields[field] - GAME_BAR.rail.fields.bet) * bar.railWidth;
		const toStepper = field === 'bet' ? stepperGap : fromBet - stepperGap;
		return 2 * (toStepper - stepperRadius - VALUE_MARGIN);
	};

	/** Ouvre le menu des mises de Stake — même geste que le libellé BET de Stake. */
	const RAIL_VALUE_LIFT = 12;
	const openBetMenu = () => {
		if (!context.stateXstateDerived.isIdle()) return;
		context.eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateModal.modal = { name: 'betAmountMenu' };
	};
</script>

<Container x={20}>
	{@render props.gameName()}
</Container>

<MainContainer standard alignVertical="bottom">
	<Sprite key="hud-rail" anchor={0.5} x={W / 2} y={railY} width={bar.railWidth} height={railHeight} />
	<RailWords x={W / 2} y={railY} width={bar.railWidth} height={railHeight} />

	<FitWidth x={fieldX(GAME_BAR.rail.fields.balance)} y={valueY} scale={1} maxWidth={valueMaxWidth('balance')}>
		<Container y={-valueOffset}>{@render props.amountBalance({ stacked: true })}</Container>
	</FitWidth>
	<FitWidth x={fieldX(GAME_BAR.rail.fields.bet)} y={valueY} scale={1} maxWidth={valueMaxWidth('bet')}>
		<Container y={-valueOffset}>{@render props.amountBet({ stacked: true })}</Container>
	</FitWidth>
	<FitWidth x={fieldX(GAME_BAR.rail.fields.win)} y={valueY} scale={1} maxWidth={valueMaxWidth('win')}>
		<Container y={-valueOffset}>{@render props.amountWin({ stacked: true })}</Container>
	</FitWidth>

	<!--
		Tout le champ BET est une zone d'appui : elle ouvre le menu des mises de
		Stake (grille de gros boutons), exactement comme le libellé BET de Stake —
		bien plus simple que les petits − / + sur téléphone.
	-->
	<Rectangle
		anchor={0.5}
		x={fieldX(GAME_BAR.rail.fields.bet)}
		y={valueY - RAIL_VALUE_LIFT}
		width={GAME_BAR.rail.betHalfWidth * 2 * bar.railWidth * 0.8}
		height={railHeight * 0.34}
		backgroundColor={0xffffff}
		backgroundAlpha={0.001}
		eventMode="static"
		cursor="pointer"
		onpointerup={openBetMenu}
	/>

	<!-- − / + aux bords du champ BET, comme sur la maquette du site. -->
	{#each [-1, 1] as side (side)}
		<Container
			x={fieldX(GAME_BAR.rail.fields.bet) + side * GAME_BAR.rail.betHalfWidth * bar.railWidth * GAME_BAR.rail.stepperSpread}
			y={valueY}
			scale={bar.stepper}
		>
			{#if side < 0}
				{@render props.buttonDecrease({ anchor: 0.5 })}
			{:else}
				{@render props.buttonIncrease({ anchor: 0.5 })}
			{/if}
		</Container>
	{/each}

	<Container {...controls.menu}>
		{@render props.buttonMenu({ anchor: 0.5 })}
	</Container>

	<Container {...controls.turbo}>
		{@render props.buttonTurbo({ anchor: 0.5 })}
	</Container>
	<Container {...controls.spin}>
		{@render props.buttonBet({ anchor: 0.5 })}
	</Container>
	<Container {...controls.auto}>
		{@render props.buttonAutoSpin({ anchor: 0.5 })}
	</Container>
</MainContainer>

{#if stateUi.menuOpen}
	<Rectangle
		eventMode="static"
		cursor="pointer"
		alpha={0.5}
		anchor={0.5}
		backgroundColor={0x000000}
		width={context.stateLayoutDerived.canvasSizes().width}
		height={context.stateLayoutDerived.canvasSizes().height}
		x={context.stateLayoutDerived.canvasSizes().width * 0.5}
		y={context.stateLayoutDerived.canvasSizes().height * 0.5}
		onpointerup={() => (stateUi.menuOpen = false)}
	/>

	<!-- Colonne du menu au-dessus du bouton Menu — mêmes boutons que Stake. -->
	<MainContainer standard alignVertical="bottom">
		<Container {...controls.menu}>
			<Container y={-controls.menuStep * 4}>{@render props.buttonPayTable({ anchor: 0.5 })}</Container>
			<Container y={-controls.menuStep * 3}>{@render props.buttonGameRules({ anchor: 0.5 })}</Container>
			<Container y={-controls.menuStep * 2}>{@render props.buttonSettings({ anchor: 0.5 })}</Container>
			<Container y={-controls.menuStep}>{@render props.buttonSoundSwitch({ anchor: 0.5 })}</Container>
			{@render props.buttonMenuClose({ anchor: 0.5 })}
		</Container>
	</MainContainer>
{/if}
