<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Container, getContextApp, getContextParent } from 'pixi-svelte';

	/**
	 * Réduit son contenu s'il dépasse `maxWidth` (repère du parent) — jamais
	 * agrandi (`--fit` du kit). Les montants de Stake sont animés et leur texte
	 * n'est pas accessible : la largeur est relue à intervalle régulier sur les
	 * bornes LOCALES du conteneur. `align: 'left'` cale le bord gauche du contenu
	 * sur `x` (BALANCE, WIN de la rangée) ; sinon il est centré sur `x`.
	 */
	type Props = {
		x: number;
		y: number;
		scale: number;
		maxWidth: number;
		align?: 'left' | 'center';
		children: Snippet;
	};
	const props: Props = $props();

	const parent = getContextParent().parent;
	const { stateApp } = getContextApp();
	const label = `gogold-fit-${Math.random().toString(36).slice(2)}`;

	let fit = $state(1);
	/** Bord gauche du contenu, en unités locales (le texte de Stake est centré). */
	let minX = $state(0);

	$effect(() => {
		const ticker = stateApp.pixiApplication?.ticker;
		if (!ticker) return;
		// Relevé toutes les 6 images : assez pour suivre un compteur de gain.
		let frame = 0;
		const measure = () => {
			if (frame++ % 6) return;
			const bounds = parent.getChildByLabel(label)?.getLocalBounds();
			const width = bounds?.width ?? 0;
			const next = width > 0 ? Math.min(1, props.maxWidth / (width * props.scale)) : 1;
			if (Math.abs(next - fit) > 0.005) fit = next;
			if (bounds && Math.abs(bounds.minX - minX) > 0.5) minX = bounds.minX;
		};
		ticker.add(measure);
		return () => {
			ticker.remove(measure);
		};
	});

	const scale = $derived(props.scale * fit);
</script>

<Container {label} x={props.x - (props.align === 'left' ? minX * scale : 0)} y={props.y} {scale}>
	{@render props.children()}
</Container>
