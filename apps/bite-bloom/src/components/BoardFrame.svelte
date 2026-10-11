<script lang="ts">
	import { Sprite } from 'pixi-svelte';

	import BoardContainer from './BoardContainer.svelte';
	import { getContext } from '../game/context';
	import { BOARD_SIZES, BOARD_FRAME, zIndexes } from '../game/constants';

	/**
	 * Le CADRE organique autour de la grille — pack « Bite Bloom ».
	 *
	 * Il est posé dans `BoardContainer`, donc dans le repère de la grille : il
	 * suit le plateau partout, y compris pendant la secousse d'impact, au lieu de
	 * rester planté pendant que les cases bougent sous lui.
	 *
	 * ── POURQUOI IL DÉBORDE ─────────────────────────────────────────────────
	 * L'art du cadre est dessiné SUR la bordure, pas autour : ses lianes et ses
	 * gueules mordent vers l'intérieur comme vers l'extérieur. Le caler
	 * exactement sur les 560 unités de la grille masquerait la première et la
	 * dernière rangée. `overflow` l'élargit donc des deux côtés — voir
	 * `BOARD_FRAME`, qui le règle PAR LAYOUT : le portrait n'a pas la place du
	 * cadre des layouts couchés.
	 */
	const context = getContext();
	const overflow = $derived(BOARD_FRAME[context.stateLayoutDerived.layoutType()].overflow);
</script>

<BoardContainer zIndex={zIndexes.boardFrame}>
	<Sprite
		key="frame"
		anchor={{ x: 0.5, y: 0.5 }}
		x={BOARD_SIZES.width * 0.5}
		y={BOARD_SIZES.height * 0.5}
		width={BOARD_SIZES.width * overflow}
		height={BOARD_SIZES.height * overflow}
	/>
</BoardContainer>
