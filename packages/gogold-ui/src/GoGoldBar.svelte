<script lang="ts">
	import { Container } from 'pixi-svelte';
	import { MainContainer } from 'components-layout';
	import { getContextLayout } from 'utils-layout';
	import { stateConfig, stateMetaDerived, stateModal, stateUi } from 'state-shared';
	import type { LayoutUiProps } from 'components-ui-pixi';

	import BarFields from './BarFields.svelte';
	import BarScrim from './BarScrim.svelte';
	import MenuPanel, { type MenuRow } from './MenuPanel.svelte';
	import { placeBar } from './geometry';
	import { STAKE_SIZE, STAKE_SIZE_LARGE, barShapes, placeAt } from './parts';
	import { stateBar } from './stateBar.svelte';
	import { word } from './theme';

	/**
	 * BARRE GOGOLD — bureau, tablette, téléphone couché (géométrie : `geometry.ts`).
	 *
	 *     (menu)  [BUY]  BALANCE  WIN  BET [$1.00 ˅] (+)  [ SPIN ]  (auto)
	 *     (son)                        ───●─────     (−)            (turbo)
	 *
	 * Commandes flottantes au-dessus du décor, sans fond commun. Petite scène
	 * couchée : deux groupes de part et d'autre du plateau. Comme les layouts de
	 * Stake, elle ne fait que PLACER les snippets reçus (`LayoutUiProps`) : chaque
	 * bouton garde sa logique, ses raccourcis et ses états.
	 */
	const props: LayoutUiProps = $props();
	const { stateLayoutDerived } = getContextLayout();

	const jurisdiction = $derived(stateConfig.jurisdiction);
	const flags = $derived({
		turbo: !jurisdiction?.disabledTurbo,
		auto: !jurisdiction?.disabledAutoplay,
		buy:
			!jurisdiction?.disabledBuyFeature &&
			stateUi.config.mode !== 'replay' &&
			stateMetaDerived.betModeMetaList().some((mode) => mode.type === 'buy' || mode.type === 'activate'),
	});

	const standard = $derived(stateLayoutDerived.mainLayoutStandard());
	const canvas = $derived(stateLayoutDerived.canvasSizes());
	const place = $derived(
		placeBar({ layout: stateLayoutDerived.layoutType(), standard, scale: standard.scale, canvas, flags }),
	);
	/** Écran réel, en unités standard (l'espace est centré et calé en bas). */
	const screen = $derived({
		x: standard.width / 2 - canvas.width / (2 * standard.scale),
		y: standard.height - canvas.height / standard.scale,
		width: canvas.width / standard.scale,
		height: canvas.height / standard.scale,
	});

	// Forme de chaque bouton, lue par le dessin des pièces (`GoGoldUiSkin`).
	$effect(() => {
		const shapes = barShapes(place);
		Object.assign(stateBar.shapes, shapes);
		return () => {
			for (const key of Object.keys(shapes)) delete stateBar.shapes[key];
		};
	});

	// Une fenêtre Stake ouverte depuis le menu le referme.
	$effect(() => {
		if (stateModal.modal) stateUi.menuOpen = false;
	});

	const menuRows: MenuRow[] = $derived([
		{ keys: ['info'], label: 'Game rules', base: STAKE_SIZE_LARGE, snippet: props.buttonGameRules },
		{ keys: ['payTable'], label: word('Paytable', 'Win table'), base: STAKE_SIZE_LARGE, snippet: props.buttonPayTable },
		{ keys: ['settings'], label: 'Sound settings', base: STAKE_SIZE_LARGE, snippet: props.buttonSettings },
	]);
	/** Haut des commandes de gauche : le menu s'ouvre au-dessus, 12 px plus haut. */
	const top = $derived(
		place.kind === 'split'
			? place.balance.y - 2 * place.u
			: Math.min(place.menu.y - place.menu.h / 2, place.spin.y - place.spin.h / 2),
	);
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
	{#if place.plus && place.minus}
		<Container {...placeAt(place.plus)}>
			{@render props.buttonIncrease({ anchor: 0.5 })}
		</Container>
		<Container {...placeAt(place.minus)}>
			{@render props.buttonDecrease({ anchor: 0.5 })}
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
	{#if place.turbo}
		<Container {...placeAt(place.turbo)}>
			{@render props.buttonTurbo({ anchor: 0.5 })}
		</Container>
	{/if}
	{#if place.sound}
		<Container {...placeAt(place.sound, STAKE_SIZE_LARGE)}>
			{@render props.buttonSoundSwitch({ anchor: 0.5 })}
		</Container>
	{/if}

	{#if stateUi.menuOpen}
		<MenuPanel
			x={place.menu.x - place.menu.w / 2}
			side="left"
			bottom={top - 12 * place.px}
			px={place.px}
			{screen}
			title="Menu"
			rows={menuRows}
		/>
	{/if}
	<!-- Après le menu : la croix reste au-dessus de son voile de fermeture. -->
	<Container {...placeAt(place.menu)}>
		{#if stateUi.menuOpen}
			{@render props.buttonMenuClose({ anchor: 0.5 })}
		{:else}
			{@render props.buttonMenu({ anchor: 0.5 })}
		{/if}
	</Container>
</MainContainer>
