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
	 * BARRE DE JEU — portrait (téléphone tenu droit).
	 *
	 * Même principe que `GameBarWide` : les snippets de Stake, une autre
	 * disposition. Le rail tient toute la largeur, les commandes en dessous,
	 * le pouce atteint le Spin au centre.
	 *
	 *        [ CREDIT | BET −/+ | WIN ]
	 *   (menu) [turbo]  [ SPIN ]  [auto] (son)
	 */
	const props: LayoutUiProps = $props();
	const context = getContext();

	const W = $derived(context.stateLayoutDerived.mainLayoutStandard().width);
	const H = $derived(context.stateLayoutDerived.mainLayoutStandard().height);

	const bar = GAME_BAR.tall;
	const fit = $derived(context.stateGameDerived.gameBarFit());
	const railHeight = bar.railWidth / GAME_BAR.rail.aspect;
	const railY = $derived(H - bar.railBottom - railHeight / 2);
	const valueY = $derived(H - bar.railBottom - railHeight + railHeight * GAME_BAR.rail.valueY);
	const rowY = $derived(H - bar.rowY);
	const fieldX = (fraction: number) => W / 2 + (fraction - 0.5) * bar.railWidth;
	const valueOffset = UI_SKIN.hudValueTop + UI_SKIN.hudValueStyle.fontSize / 2;
	/** Les montants grossissent avec le rail : il est plus large qu'en paysage. */
	const labelScale = bar.railWidth / GAME_BAR.wide.railWidth;

	/**
	 * Place laissée à chaque montant : jusqu'au bouton − / + le plus proche,
	 * moins son rayon (bouton Stake de `UI_BASE_SIZE`) et une petite marge.
	 */
	const stepperGap = GAME_BAR.rail.betHalfWidth * bar.stepperSpread * bar.railWidth;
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
	<!-- Réduite autour du bas-centre sur les téléphones courts (`gameBarFit`). -->
	<Container x={(W / 2) * (1 - fit)} y={H * (1 - fit)} scale={fit}>
		<Sprite key="hud-rail" anchor={0.5} x={W / 2} y={railY} width={bar.railWidth} height={railHeight} />
		<RailWords x={W / 2} y={railY} width={bar.railWidth} height={railHeight} />

		<FitWidth x={fieldX(GAME_BAR.rail.fields.balance)} y={valueY} scale={labelScale} maxWidth={valueMaxWidth('balance')}>
			<Container y={-valueOffset}>{@render props.amountBalance({ stacked: true })}</Container>
		</FitWidth>
		<FitWidth x={fieldX(GAME_BAR.rail.fields.bet)} y={valueY} scale={labelScale} maxWidth={valueMaxWidth('bet')}>
			<Container y={-valueOffset}>{@render props.amountBet({ stacked: true })}</Container>
		</FitWidth>
		<FitWidth x={fieldX(GAME_BAR.rail.fields.win)} y={valueY} scale={labelScale} maxWidth={valueMaxWidth('win')}>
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

		{#each [-1, 1] as side (side)}
			<Container
				x={fieldX(GAME_BAR.rail.fields.bet) + side * GAME_BAR.rail.betHalfWidth * bar.railWidth * bar.stepperSpread}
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

		<Container x={W / 2 - bar.outer} y={rowY + bar.innerDrop} scale={bar.side}>
			{@render props.buttonMenu({ anchor: 0.5 })}
		</Container>
		<Container x={W / 2 - bar.inner} y={rowY + bar.innerDrop} scale={bar.button}>
			{@render props.buttonTurbo({ anchor: 0.5 })}
		</Container>
		<Container x={W / 2} y={rowY} scale={bar.spin}>
			{@render props.buttonBet({ anchor: 0.5 })}
		</Container>
		<Container x={W / 2 + bar.inner} y={rowY + bar.innerDrop} scale={bar.button}>
			{@render props.buttonAutoSpin({ anchor: 0.5 })}
		</Container>
		<Container x={W / 2 + bar.outer} y={rowY + bar.innerDrop} scale={bar.side}>
			{@render props.buttonSoundSwitch({ anchor: 0.5 })}
		</Container>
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

	<MainContainer standard alignVertical="bottom">
		<Container x={(W / 2) * (1 - fit)} y={H * (1 - fit)} scale={fit}>
			<!-- Colonne du menu au-dessus du bouton Menu, boutons de taille pleine (cibles tactiles). -->
			<Container x={W / 2 - bar.outer} y={rowY + bar.innerDrop} scale={bar.button}>
				<Container y={-200 * 3}>{@render props.buttonPayTable({ anchor: 0.5 })}</Container>
				<Container y={-200 * 2}>{@render props.buttonGameRules({ anchor: 0.5 })}</Container>
				<Container y={-200}>{@render props.buttonSettings({ anchor: 0.5 })}</Container>
				{@render props.buttonMenuClose({ anchor: 0.5 })}
			</Container>
		</Container>
	</MainContainer>
{/if}
