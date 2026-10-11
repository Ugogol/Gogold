<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Container, getContextApp, getContextParent } from 'pixi-svelte';

	/**
	 * Réduit son contenu s'il dépasse `maxWidth` (dans le repère du parent) —
	 * jamais agrandi. Sert aux montants du rail : un solde à cinq chiffres
	 * (« $10,000.00 ») débordait sur les boutons − / + sur téléphone.
	 *
	 * La largeur est relue à chaque frame sur les bornes LOCALES du conteneur
	 * (indépendantes de sa propre échelle) : elle suit le montant animé de Stake
	 * sans connaître son texte.
	 */
	type Props = { x: number; y: number; scale: number; maxWidth: number; children: Snippet };
	const props: Props = $props();

	const parent = getContextParent().parent;
	const { stateApp } = getContextApp();
	const label = `fit-width-${Math.random().toString(36).slice(2)}`;

	let fit = $state(1);

	$effect(() => {
		const ticker = stateApp.pixiApplication?.ticker;
		if (!ticker) return;
		const measure = () => {
			const width = parent.getChildByLabel(label)?.getLocalBounds().width ?? 0;
			const next = width > 0 ? Math.min(1, props.maxWidth / (width * props.scale)) : 1;
			if (Math.abs(next - fit) > 0.005) fit = next;
		};
		ticker.add(measure);
		return () => {
			ticker.remove(measure);
		};
	});
</script>

<Container {label} x={props.x} y={props.y} scale={props.scale * fit}>
	{@render props.children()}
</Container>
