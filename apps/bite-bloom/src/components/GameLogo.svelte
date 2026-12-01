<script lang="ts">
	import { Container, SpineProvider, SpineTrack } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { getLeftColumn, getScreenBoundsInDesign } from '../game/utils';
	import { BUY_BONUS, GAME_LOGO, zIndexes } from '../game/constants';

	/**
	 * LOGO BITE BLOOM — en haut à gauche de la machine.
	 *
	 * Couché : en tête de la colonne de gauche (`getLeftColumn`). Portrait :
	 * au-dessus du plateau.
	 * Purement décoratif : le Spine de l'artiste (`logo`, `bloom` en boucle —
	 * pétales et feuilles qui oscillent, reflet sur les lettres).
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

	const stacked = $derived(context.stateLayoutDerived.layoutType() === 'portrait');
	const shown = $derived(stacked || column.fitsBeside);
	const width = $derived(stacked ? GAME_LOGO.stacked.width : Math.min(GAME_LOGO.width, column.width * 0.9));
	const height = $derived(width / GAME_LOGO.aspect);
	const x = $derived(stacked ? board.x + GAME_LOGO.stacked.offsetX : column.x);
	const y = $derived(
		screen.top + (stacked ? GAME_LOGO.stacked.top : BUY_BONUS.gameNameBand) + height * GAME_LOGO.topRatio,
	);
</script>

{#if shown}
	<Container {x} {y} zIndex={zIndexes.leftColumn}>
		<!-- Le squelette a son origine au centre du dessin. -->
		<SpineProvider key="logo" width={width * GAME_LOGO.canvasRatio}>
			<SpineTrack trackIndex={0} animationName="bloom" loop />
		</SpineProvider>
	</Container>
{/if}
