<script lang="ts">
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Applique un SKIN au squelette du `SpineProvider` parent.
	 *
	 * ── POURQUOI CE COMPOSANT EST ICI ET PAS DANS `pixi-svelte` ─────────────
	 * Le SDK Stake expose `SpineTrack`, `SpineSlot` et `SpineBone`, mais rien
	 * pour les skins. Or le pack « Bite Bloom » livre les 17 symboles comme 17
	 * skins d'un MÊME rig : sans cette brique, aucun symbole ne pourrait être
	 * choisi.
	 *
	 * Il suit exactement le pattern des composants Spine du SDK — lire le
	 * squelette par `getContextSpine()`, agir dessus, ne rien rendre — plutôt que
	 * d'ouvrir une seconde façon de piloter Spine. Il reste dans l'app, et non
	 * dans `packages/`, parce qu'un seul jeu en a besoin aujourd'hui : c'est à la
	 * deuxième utilisation qu'il méritera de remonter dans le SDK.
	 *
	 * `setSlotsToSetupPose` est nécessaire après un changement de skin : sans lui
	 * les slots gardent les attachments de l'ancien skin, et le symbole reste
	 * celui d'avant alors que le squelette a bien changé.
	 */
	type Props = { skinName: string };

	const props: Props = $props();
	const spine = getContextSpine();

	$effect(() => {
		if (spine.skeleton.skin?.name === props.skinName) return;
		spine.skeleton.setSkinByName(props.skinName);
		spine.skeleton.setSlotsToSetupPose();
	});
</script>
