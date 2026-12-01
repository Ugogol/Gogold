<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { quadIn, quadOut } from 'svelte/easing';
	import { Container } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import Symbol from './Symbol.svelte';
	import SymbolWrap from './SymbolWrap.svelte';
	import { getSymbolX } from '../game/utils';
	import { stateGame, type ReelSymbol } from '../game/stateGame.svelte';
	import { CASCADE_DROP, SYMBOL_SIZE, WILD_SYMBOL_NAMES } from '../game/constants';
	import { stateWinFx, winFxKey } from '../game/stateWinFx.svelte';

	type Props = {
		reelIndex: number;
		reelSymbol: ReelSymbol;
	};

	const props: Props = $props();

	/** Wild épinglé : celui des rouleaux est masqué, `PinnedWild` le dessine fixe. */
	/** Case dans le plateau (lignes paddées), pour la vague de connexion (`stateWinFx`). */
	const row = $derived(stateGame.board[props.reelIndex]?.reelState.symbols.indexOf(props.reelSymbol) ?? -1);
	const cellKey = $derived(winFxKey(props.reelIndex, row));
	/** Case gagnante qui attend son tour dans la vague : elle reste éclairée. */
	const inWave = $derived(cellKey in stateWinFx.delays);

	/**
	 * Rebonds d'arrivée du spin : les mêmes que la cascade (`CASCADE_DROP`),
	 * joués en décalage vertical dès que le rouleau pose le symbole (`land`).
	 * Décoratif : la case et le `symbolY` du SDK ne bougent pas.
	 */
	const bounceY = new Tween(0);
	let landing = false;
	const bounce = async () => {
		const pace = stateBetDerived.timeScale();
		for (const { height, ms } of CASCADE_DROP.bounces) {
			const half = ms / 2 / pace;
			await bounceY.set(-height * SYMBOL_SIZE, { duration: half, easing: quadOut });
			await bounceY.set(0, { duration: half, easing: quadIn });
		}
	};
	$effect(() => {
		const land = props.reelSymbol.symbolState === 'land';
		if (land && !landing) untrack(bounce);
		landing = land;
	});

	const masked = $derived(
		stateGame.pinnedWild !== null &&
			WILD_SYMBOL_NAMES.has(props.reelSymbol.rawSymbol.name) &&
			!props.reelSymbol.rawSymbol.temporary,
	);
</script>

<!--
	Un symbole qui gagne reste sur le calque ANIMÉ (non masqué, au-dessus des
	autres) jusqu'à son effacement : zoomé (`WIN_EMPHASIS`), il déborde sur ses
	voisins et ne doit être ni coupé ni recouvert.
-->
<Container alpha={masked ? 0 : 1}>

<SymbolWrap
	x={getSymbolX(props.reelIndex)}
	y={props.reelSymbol.symbolY.current + bounceY.current}
	owner={props.reelSymbol}
	animating={props.reelSymbol.symbolState === 'land' ||
		props.reelSymbol.symbolState === 'appear' ||
		props.reelSymbol.symbolState === 'win' ||
		props.reelSymbol.symbolState === 'postWinStatic' ||
		props.reelSymbol.symbolState === 'explosion' ||
		props.reelSymbol.symbolState === 'rageBounce'}
>
	<!-- `explosion` reste sur le calque animé : changer de calque recréerait le
	     symbole au moment de sa disparition, et son zoom de gain tomberait net. -->
	<Symbol
		reel={props.reelIndex}
		state={props.reelSymbol.symbolState}
		rawSymbol={props.reelSymbol.rawSymbol}
		oncomplete={props.reelSymbol.oncomplete}
		{cellKey}
		dimmed={stateWinFx.active && !inWave}
	/>
</SymbolWrap>
</Container>
