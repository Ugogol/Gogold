<script lang="ts">
	import { Graphics } from 'pixi-svelte';

	import { BOARD_DIMENSIONS, BOARD_SIZES, SYMBOL_SIZE } from '../game/constants';
	import BoardContainer from './BoardContainer.svelte';

	/**
	 * CADRE PROVISOIRE — fond sombre et 25 cases, tant que le plateau de la DA
	 * n'est pas livré. Dessiné dans l'espace du plateau (`BoardContainer`) : il
	 * suit sa position et son échelle à toutes les tailles d'écran.
	 */
	const PAD = 14;
</script>

<BoardContainer>
	<Graphics
		draw={(g) => {
			g.clear();
			g.roundRect(-PAD, -PAD, BOARD_SIZES.width + PAD * 2, BOARD_SIZES.height + PAD * 2, 22).fill({
				color: 0x0b0612,
				alpha: 0.72,
			});
			g.roundRect(-PAD, -PAD, BOARD_SIZES.width + PAD * 2, BOARD_SIZES.height + PAD * 2, 22).stroke({
				color: 0xe9c27a,
				width: 3,
				alpha: 0.8,
			});
			for (let reel = 0; reel < BOARD_DIMENSIONS.x; reel++) {
				for (let row = 0; row < BOARD_DIMENSIONS.y; row++) {
					g.roundRect(reel * SYMBOL_SIZE + 4, row * SYMBOL_SIZE + 4, SYMBOL_SIZE - 8, SYMBOL_SIZE - 8, 14).fill({
						color: 0xffffff,
						alpha: 0.05,
					});
				}
			}
		}}
	/>
</BoardContainer>
