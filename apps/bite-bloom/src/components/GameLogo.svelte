<script lang="ts">
	import { Container, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { getLeftColumn, getScreenBoundsInDesign } from '../game/utils';
	import { BUY_BONUS, GAME_LOGO, isMobileLayout, zIndexes } from '../game/constants';

	/**
	 * LOGO BITE BLOOM — en haut à gauche de la machine.
	 *
	 * Desktop et tablette : en tête de la colonne de gauche, au-dessus du Buy
	 * Bonus (`getLeftColumn`). Masqué sur téléphone.
	 * Purement décoratif — fixe, sans animation.
	 */
	const context = getContext();

	const board = $derived(context.stateGameDerived.boardLayout());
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

	/**
	 * Pas sur téléphone (portrait comme paysage) : la place y va au jeu, et le
	 * nom est déjà sur l'écran de chargement. Ailleurs, en tête de la colonne de
	 * gauche, au-dessus du Buy Bonus.
	 */
	const shown = $derived(column.fitsBeside && !isMobileLayout(context.stateLayoutDerived.layoutType()));
	const width = $derived(Math.min(GAME_LOGO.width, column.width * 0.9));
	const height = $derived(width / GAME_LOGO.aspect);
	const y = $derived(screen.top + BUY_BONUS.gameNameBand + height * GAME_LOGO.topRatio);
</script>

{#if shown}
	<Container x={column.x} {y} zIndex={zIndexes.leftColumn}>
		<Sprite key="logo" anchor={0.5} {width} {height} />
	</Container>
{/if}
