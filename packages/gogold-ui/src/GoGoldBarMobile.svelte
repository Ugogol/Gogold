<script lang="ts">
	import { Container } from 'pixi-svelte';
	import { MainContainer } from 'components-layout';
	import { getContextLayout } from 'utils-layout';
	import { stateConfig, stateMetaDerived, stateModal, stateUi } from 'state-shared';
	import type { LayoutUiProps } from 'components-ui-pixi';

	import BarFields from './BarFields.svelte';
	import BarScrim from './BarScrim.svelte';
	import MenuPanel, { type MenuRow } from './MenuPanel.svelte';
	import { MOBILE_SPIN_ICON, placeBar } from './geometry';
	import { STAKE_SIZE, STAKE_SIZE_LARGE, barShapes, placeAt } from './parts';
	import { stateBar } from './stateBar.svelte';
	import { word } from './theme';

	/**
	 * BARRE GOGOLD — TÉLÉPHONE DEBOUT (géométrie : `geometry.ts`, `mobile`).
	 *
	 *      BALANCE        WIN         BET
	 *     $10,000.00     $0.00     [$1.00 ˅]
	 *     [BUY]    (auto) [  SPIN  ] (réglages)
	 *
	 * Le Spin domine, à portée de pouce ; Auto et réglages, beaucoup plus petits,
	 * l'encadrent. Le bouton réglages est le bouton Menu de Stake
	 * (`stateUi.menuOpen`), dessiné en engrenage : sa fenêtre contient Turbo, son,
	 * réglages du son, table des gains, règles (et plein écran) — les boutons de
	 * Stake. La pastille de la mise ouvre le menu des mises de Stake.
	 */
	const props: LayoutUiProps = $props();
	const { stateLayoutDerived } = getContextLayout();

	const jurisdiction = $derived(stateConfig.jurisdiction);
	const showTurbo = $derived(!jurisdiction?.disabledTurbo);
	const flags = $derived({
		turbo: false,
		auto: !jurisdiction?.disabledAutoplay,
		buy:
			!jurisdiction?.disabledBuyFeature &&
			stateUi.config.mode !== 'replay' &&
			stateMetaDerived.betModeMetaList().some((mode) => mode.type === 'buy' || mode.type === 'activate'),
	});

	const standard = $derived(stateLayoutDerived.mainLayoutStandard());
	const canvas = $derived(stateLayoutDerived.canvasSizes());
	const place = $derived(placeBar({ layout: 'portrait', standard, scale: standard.scale, canvas, flags }));
	const screen = $derived({
		x: standard.width / 2 - canvas.width / (2 * standard.scale),
		y: standard.height - canvas.height / standard.scale,
		width: canvas.width / standard.scale,
		height: canvas.height / standard.scale,
	});

	// Forme des boutons (lue par `GoGoldUiSkin`) ; le bouton Menu en engrenage.
	$effect(() => {
		const shapes = barShapes(place, MOBILE_SPIN_ICON);
		Object.assign(stateBar.shapes, shapes);
		stateBar.icons = { menu: 'gear' };
		return () => {
			for (const key of Object.keys(shapes)) delete stateBar.shapes[key];
			stateBar.icons = {};
		};
	});

	// Une fenêtre Stake ouverte depuis les réglages les referme.
	$effect(() => {
		if (stateModal.modal) stateUi.menuOpen = false;
	});

	const rows: MenuRow[] = $derived([
		...(showTurbo ? [{ keys: ['turbo'], label: 'Turbo', base: STAKE_SIZE, snippet: props.buttonTurbo }] : []),
		{ keys: ['soundOn', 'soundOff'], label: 'Sound', base: STAKE_SIZE_LARGE, snippet: props.buttonSoundSwitch },
		{ keys: ['settings'], label: 'Sound settings', base: STAKE_SIZE_LARGE, snippet: props.buttonSettings },
		{ keys: ['payTable'], label: word('Paytable', 'Win table'), base: STAKE_SIZE_LARGE, snippet: props.buttonPayTable },
		{ keys: ['info'], label: 'Game rules', base: STAKE_SIZE_LARGE, snippet: props.buttonGameRules },
	]);
</script>

<Container x={20}>
	{@render props.gameName()}
</Container>

<MainContainer standard alignVertical="bottom">
	<BarScrim {screen} bottom={standard.height} band={place.band} />
	<BarFields {place} amountBalance={props.amountBalance} amountWin={props.amountWin} amountBet={props.amountBet} />

	{#if place.buy}
		<Container {...placeAt(place.buy)}>
			{@render props.buttonBuyBonus({ anchor: 0.5 })}
		</Container>
	{/if}
	<Container {...placeAt(place.spin)}>
		{@render props.buttonBet({ anchor: 0.5 })}
	</Container>
	{#if place.auto}
		<Container {...placeAt(place.auto)}>
			{@render props.buttonAutoSpin({ anchor: 0.5 })}
		</Container>
	{/if}

	{#if stateUi.menuOpen}
		<MenuPanel
			x={screen.x + screen.width - 12 * place.px}
			side="right"
			bottom={standard.height - place.band - 8 * place.px}
			px={place.px}
			{screen}
			title="Settings"
			{rows}
		/>
	{/if}
	<!-- Après la fenêtre : le bouton réglages (croix une fois ouvert) reste au-dessus. -->
	<Container {...placeAt(place.menu)}>
		{#if stateUi.menuOpen}
			{@render props.buttonMenuClose({ anchor: 0.5 })}
		{:else}
			{@render props.buttonMenu({ anchor: 0.5 })}
		{/if}
	</Container>
</MainContainer>
