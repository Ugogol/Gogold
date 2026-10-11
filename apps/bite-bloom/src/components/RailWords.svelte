<script lang="ts">
	import { onMount } from 'svelte';
	import { Text } from 'pixi-svelte';

	import { GAME_BAR } from '../game/constants';
	import { LABEL_FONT } from '../game/fonts';
	import { word } from '../game/wording';

	/**
	 * Les trois mots du rail (CREDIT / BET / WIN), écrits par le jeu.
	 *
	 * Ils étaient peints sur `hud-rail.webp` ; l'image est désormais vierge
	 * (original dans `source-assets/bite-bloom/ui/painted-text/`) pour passer au
	 * vocabulaire social : BALANCE / PLAY / WIN. Même police (Lilita One), même
	 * couleur et même place que les mots peints, relevées sur l'original.
	 */
	type Props = { x: number; y: number; width: number; height: number };
	const props: Props = $props();

	/** Centre vertical des mots peints (253 / 510) et hauteur de capitale (≈ 48 / 510). */
	const WORD_Y = 0.496 - 0.5;
	const FONT_RATIO = 0.134;
	const COLOR = 0x67113c;

	const words = $derived([
		{ fraction: GAME_BAR.rail.fields.balance, text: word('CREDIT', 'BALANCE') },
		{ fraction: GAME_BAR.rail.fields.bet, text: word('BET', 'PLAY') },
		{ fraction: GAME_BAR.rail.fields.win, text: 'WIN' },
	]);

	/** Rendu seulement une fois la police prête : Pixi ne redessine pas un texte quand elle arrive. */
	let ready = $state(false);
	onMount(() => {
		document.fonts
			.load(`16px "${LABEL_FONT}"`, 'CREDIT')
			.catch(() => undefined)
			.finally(() => (ready = true));
	});
</script>

{#if ready}
	{#each words as entry (entry.fraction)}
		<Text
			anchor={0.5}
			x={props.x + (entry.fraction - 0.5) * props.width}
			y={props.y + WORD_Y * props.height}
			text={entry.text}
			style={{ fontFamily: LABEL_FONT, fontSize: props.height * FONT_RATIO, fill: COLOR }}
		/>
	{/each}
{/if}
