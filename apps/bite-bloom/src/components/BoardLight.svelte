<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicInOut } from 'svelte/easing';
	import { Container } from 'pixi-svelte';

	import { BOARD_LIGHT } from '../game/constants';
	import { getContext } from '../game/context';
	import { ShineFilter } from '../game/shineFilter';

	/**
	 * LUMIÈRE SUR LA GRILLE AU REPOS — une bande de lumière douce traverse tout
	 * le plateau en diagonale, de temps en temps, tant que la machine attend le
	 * joueur. C'est le reflet des symboles (`ShineFilter`) appliqué à la grille
	 * entière : la lumière ne touche que le dessin des symboles, jamais les
	 * cases vides, et aucun élément graphique n'est ajouté.
	 *
	 * Le filtre n'est posé que pendant le passage. Décoratif : rien n'attend
	 * cette lumière.
	 */
	type Props = { children: Snippet };
	const props: Props = $props();
	const context = getContext();

	const idle = $derived(context.stateXstateDerived.isIdle());
	const sweep = new Tween(0);
	let filter = $state<ShineFilter | null>(null);
	let running = $state(false);

	$effect(() => {
		if (filter) filter.progress = sweep.current;
	});

	const pass = async () => {
		filter ??= new ShineFilter({ width: BOARD_LIGHT.width, strength: BOARD_LIGHT.strength });
		running = true;
		await sweep.set(0, { duration: 0 });
		await sweep.set(1, { duration: BOARD_LIGHT.durationMs, easing: cubicInOut });
		running = false;
	};

	$effect(() => {
		if (!idle) return;
		const [min, max] = BOARD_LIGHT.everyMs;
		let timer = setTimeout(function tick() {
			pass();
			timer = setTimeout(tick, min + Math.random() * (max - min));
		}, BOARD_LIGHT.firstMs);
		return () => clearTimeout(timer);
	});

	onDestroy(() => filter?.destroy());
</script>

<Container filters={running && filter ? [filter] : []}>
	{@render props.children()}
</Container>
