<script lang="ts">
	import { SpineProvider, SpineTrack } from 'pixi-svelte';

	import { BOARD_GRID_ALPHA, BOARD_SIZES } from '../game/constants';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import SpineSlotAlpha from './SpineSlotAlpha.svelte';

	/**
	 * CADRE DU PLATEAU — Spine livré (`EYE_SEE_YOU_Plateau`) : laiton et encre,
	 * volutes qui respirent, étoiles et sceaux qui scintillent (`idle`, 10 s).
	 * Unités du squelette = unités du plateau : échelle 1, origine au centre de
	 * la grille. Le fond de grille (slot `grille`) est livré opaque ; le jeu
	 * règle son opacité. Dessiné dans l'espace du plateau (`BoardContainer`) :
	 * il suit sa position et son échelle à toutes les tailles d'écran.
	 */
</script>

<BoardContainer tint={grey(baitMotion.decor.current)}>
	<SpineProvider key="boardFrame" x={BOARD_SIZES.width / 2} y={BOARD_SIZES.height / 2}>
		<SpineTrack trackIndex={0} animationName="idle" loop />
		<SpineSlotAlpha slotName="grille" alpha={BOARD_GRID_ALPHA} />
	</SpineProvider>
</BoardContainer>
