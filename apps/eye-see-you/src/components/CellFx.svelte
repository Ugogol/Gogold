<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SpineProvider } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { BADGE_LAND_END, CELL_FX_CLIPS, type BadgeHeat } from '../game/constants';
	import SpineSequence from './SpineSequence.svelte';

	/**
	 * Un effet de case du Spine livré `cellFx` (DA v2) : UNE instance par skin
	 * active (notice : dans un même squelette, les skins se remplaceraient).
	 * Entrée jouée depuis `at` (`rawSymbol.fx`), puis sa boucle ; sans `at`,
	 * directement la boucle.
	 *
	 *   scission / seal / chevron  sur une case : `height` = la case ;
	 *   multiplierBadge            dans le slot `multiplierSlot` du Wild (même
	 *                              repère de 1024 unités : échelle 1) ; `land`
	 *                              coupé à 0,35 s (`entry.animationEnd`), pièces
	 *                              de sa chaleur posées avant ; `children` : le
	 *                              texte, posé sur l'os `multiplierSlot` de
	 *                              `cellFx` (`SpineSlot` du slot `badge`).
	 *
	 * Référence lue, non copiée : `playCellFx.mjs` de la livraison (skin,
	 * pièces de chaleur, `animationEnd`). Pas de `setToSetupPose` : la skin est
	 * posée une fois sur un squelette neuf, qui prend ses pièces de pose.
	 */
	type Props =
		| { skin: keyof typeof CELL_FX_CLIPS; at?: number; height: number; children?: never }
		| { skin: 'multiplierBadge'; at?: number; heat: BadgeHeat; children?: Snippet };

	const props: Props = $props();

	const sequence = $derived.by(() => {
		if (props.skin === 'multiplierBadge') {
			return {
				entry: props.at === undefined ? undefined : { name: 'land', at: props.at, end: BADGE_LAND_END },
				loop: `idle${props.heat}`,
				attachments: { badge: `badge${props.heat}`, badgeLight: `badge${props.heat}Light` },
			};
		}
		const clips = CELL_FX_CLIPS[props.skin];
		return {
			entry: props.at === undefined ? undefined : { name: clips.entry, at: props.at },
			loop: clips.loop,
			attachments: undefined,
		};
	});
</script>

<SpineProvider key="cellFx" height={'height' in props ? props.height : undefined}>
	<SpineSequence
		skin={props.skin}
		entry={sequence.entry}
		loop={sequence.loop}
		attachments={sequence.attachments}
		timeScale={stateBetDerived.timeScale()}
	/>
	{#if props.children}
		{@render props.children()}
	{/if}
</SpineProvider>
