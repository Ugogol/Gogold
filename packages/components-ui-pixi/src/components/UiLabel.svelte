<script lang="ts">
	import { Text } from 'pixi-svelte';
	import { WHITE } from 'constants-shared/colors';

	import UiSprite from './UiSprite.svelte';
	import { getContextUiSkin } from '../skin';
	import { UI_BASE_FONT_SIZE } from '../constants';

	type Props = {
		label: string;
		value: string;
		tiled?: boolean;
		stacked?: boolean;
		/**
		 * [DIVERGENCE GOGOLD] Pièce d'habillage de CE montant (`ticker_balance`…),
		 * pour qu'un jeu donne à chacun son fond. Défaut : `base_ticker`.
		 */
		skinKey?: string;
	};

	const props: Props = $props();

	// [DIVERGENCE GOGOLD] voir `skin.ts` : le jeu peut fournir son fond et son style de texte.
	const TICKER_SKIN = {
		key: props.skinKey ?? 'base_ticker',
		disabled: false,
		active: false,
		hovered: false,
		pressed: false,
	};
	const uiSkin = getContextUiSkin();
	// [DIVERGENCE GOGOLD] Le mot (« BALANCE »…) est peint sur l'art du jeu : seul le montant reste.
	const showWord = !uiSkin?.hidesLabel?.(TICKER_SKIN.key);
	const skinStyle = uiSkin?.labelStyle ?? {};
	const offsetY = $derived(uiSkin?.labelOffsetY ?? 0);
	const lineHeight = Number(skinStyle.fontSize ?? UI_BASE_FONT_SIZE);
	// Habillé, le bloc de deux lignes est recentré dans sa pastille (centre à
	// -20 + 1,5 × taille de base). Sans habillage : 0, positions de Stake intactes.
	const textShift = $derived(
		uiSkin && props.tiled ? UI_BASE_FONT_SIZE * 1.5 - 20 - lineHeight : 0,
	);

	const labelStyle = {
		fontFamily: 'proxima-nova',
		fontSize: UI_BASE_FONT_SIZE,
		fill: WHITE,
		...skinStyle,
	};

	const valueStyle = {
		fontFamily: 'proxima-nova',
		fontSize: UI_BASE_FONT_SIZE,
		fill: WHITE,
		...skinStyle,
	};
</script>

{#if props.stacked}
	{#if props.tiled}
		<UiSprite
			y={-20 + offsetY}
			anchor={{ x: 0.5, y: 0 }}
			key="base_ticker"
			skin={TICKER_SKIN}
			width={UI_BASE_FONT_SIZE * 3 * (326 / 73)}
			height={UI_BASE_FONT_SIZE * 3}
			borderRadius={35}
		/>
	{/if}
	{#if showWord}<Text anchor={{ x: 0.5, y: 0 }} text={props.label} style={labelStyle} y={offsetY + textShift} />{/if}
	<Text
		anchor={{ x: 0.5, y: 0 }}
		text={props.value}
		style={valueStyle}
		y={offsetY + textShift + lineHeight}
	/>
{:else}
	{#if props.tiled}
		<UiSprite
			x={-90}
			anchor={{ x: 0, y: 0.5 }}
			key="base_ticker"
			skin={TICKER_SKIN}
			width={UI_BASE_FONT_SIZE * 3 * (326 / 73)}
			height={UI_BASE_FONT_SIZE * 3}
			borderRadius={35}
		/>
	{/if}
	<Text anchor={{ x: 0, y: 0.5 }} text={props.label} style={labelStyle} />
	<Text
		anchor={{ x: 1, y: 0.5 }}
		text={props.value}
		style={valueStyle}
		x={UI_BASE_FONT_SIZE * 10}
	/>
{/if}
