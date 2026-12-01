<script lang="ts" module>
	/**
	 * État du ressort par SYMBOLE du plateau (l'objet `reelSymbol` ou
	 * `tumbleSymbol`), pas par instance : le symbole change de calque en pleine
	 * chute (`land` → `static`) et l'instance qui le reprend doit continuer le
	 * mouvement là où l'autre l'a laissé.
	 */
	type Spring = { stretch: number; speed: number; lastY: number; lastTime: number };
	const springs = new WeakMap<object, Spring>();
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onDestroy, untrack } from 'svelte';

	import { Container } from 'pixi-svelte';
	import { getContextBoard } from 'components-shared';

	import { SYMBOL_SIZE, BOARD_DIMENSIONS, SYMBOL_JELLY } from '../game/constants';

	type Props = {
		x: number;
		y: number;
		animating: boolean;
		/** Le symbole du plateau qui porte ce rendu — clé de son ressort. */
		owner: object;
		children: Snippet;
	};

	const props: Props = $props();
	const boardContext = getContextBoard();
	const show = $derived(
		(boardContext.animate && props.animating) || (!boardContext.animate && !props.animating),
	);
	const top = 0;
	const bottom = SYMBOL_SIZE * BOARD_DIMENSIONS.y;
	const inFrame = $derived(props.y >= top && props.y <= bottom);

	/**
	 * CHUTE ET ATTERRISSAGE — un ressort amorti suit la vitesse verticale du
	 * symbole : il s'ÉTIRE en tombant, et quand la chute s'arrête net le ressort
	 * dépasse sa position de repos — le symbole S'ÉCRASE puis rebondit. Un seul
	 * mécanisme, donc aucune coupure entre la chute et l'atterrissage.
	 *
	 * Purement décoratif : la position reste celle du plateau, seule l'échelle
	 * du rendu change, et la boucle s'arrête dès que tout est au repos.
	 */
	const spring = (): Spring => {
		let state = springs.get(props.owner);
		if (!state) {
			state = { stretch: 0, speed: 0, lastY: props.y, lastTime: performance.now() };
			springs.set(props.owner, state);
		}
		return state;
	};

	let stretch = $state(untrack(() => spring().stretch));
	let frame = 0;

	/**
	 * Chaque symbole a une instance sur CHAQUE calque ; seule celle qui est
	 * affichée fait avancer le ressort, sinon deux boucles le pousseraient à la
	 * même image.
	 */
	const visible = $derived(show && inFrame);

	const step = (time: number) => {
		frame = 0;
		if (!untrack(() => visible)) return;
		const state = spring();
		const dt = Math.min(0.05, Math.max(0.001, (time - state.lastTime) / 1000));
		const y = props.y;
		const velocity = (y - state.lastY) / dt;
		state.lastY = y;
		state.lastTime = time;

		const target = Math.min(1, Math.max(0, velocity / SYMBOL_JELLY.fullSpeed)) * SYMBOL_JELLY.stretch;
		const accel = SYMBOL_JELLY.stiffness * (target - state.stretch) - SYMBOL_JELLY.damping * state.speed;
		state.speed += accel * dt;
		state.stretch += state.speed * dt;
		stretch = state.stretch;

		const resting = Math.abs(velocity) < 1 && Math.abs(state.stretch) < 0.0005 && Math.abs(state.speed) < 0.01;
		if (resting) {
			state.stretch = 0;
			state.speed = 0;
			stretch = 0;
		} else {
			frame = requestAnimationFrame(step);
		}
	};

	const wake = () => {
		if (frame) return;
		const state = spring();
		state.lastTime = Math.max(state.lastTime, performance.now() - 16);
		frame = requestAnimationFrame(step);
	};

	$effect(() => {
		void props.y;
		if (visible) untrack(wake);
	});

	onDestroy(() => cancelAnimationFrame(frame));

	const scale = $derived({ x: 1 - stretch * SYMBOL_JELLY.widthShare, y: 1 + stretch });
</script>

{#if visible}
	<Container x={props.x} y={props.y} {scale}>
		{@render props.children()}
	</Container>
{/if}
