<script lang="ts">
	import _ from 'lodash';
	import { Sprite } from 'pixi-svelte';

	import BoardContainer from './BoardContainer.svelte';
	import { BOARD_DIMENSIONS, CELL_SIZE, zIndexes } from '../game/constants';
	import { getSymbolX, getSymbolY } from '../game/utils';

	/**
	 * Les 25 FONDS DE CASE de la direction artistique « Bite Bloom ».
	 *
	 * ── CE QUI A CHANGÉ, ET POURQUOI ────────────────────────────────────────
	 * Ce composant dessinait une plaque sombre unique en `Graphics`, plus huit
	 * séparateurs. C'était la bonne réponse tant que les cases n'avaient aucun
	 * art : une surface unique garantissait que tous les symboles se détachent
	 * sur le même fond, au lieu de laisser chacun prendre le décor qui passait
	 * derrière lui.
	 *
	 * La nouvelle DA fournit une dalle dessinée, `cell`, opaque et identique pour
	 * les 25 positions. Elle règle le même problème par l'art : le fond redevient
	 * constant d'une case à l'autre, et la plaque sombre n'a plus de raison
	 * d'être — elle jurait d'ailleurs franchement avec le décor pastel.
	 *
	 * ── GÉOMÉTRIE ───────────────────────────────────────────────────────────
	 * Les dalles sont posées sur les MÊMES centres que les symboles, via
	 * `getSymbolX` / `getSymbolY`. Aucune coordonnée n'est recopiée : si
	 * `SYMBOL_SIZE` change, les dalles suivent les symboles sans retouche.
	 */
	const cells = _.flatMap(_.range(BOARD_DIMENSIONS.x), (reel) =>
		_.range(BOARD_DIMENSIONS.y).map((row) => ({ reel, row })),
	);
</script>

<BoardContainer zIndex={zIndexes.boardPlate}>
	{#each cells as cell (`${cell.reel}-${cell.row}`)}
		<Sprite
			key="cell"
			anchor={{ x: 0.5, y: 0.5 }}
			x={getSymbolX(cell.reel)}
			y={getSymbolY(cell.row)}
			width={CELL_SIZE}
			height={CELL_SIZE}
		/>
	{/each}
</BoardContainer>
