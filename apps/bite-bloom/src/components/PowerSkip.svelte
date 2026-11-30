<script lang="ts">
	import { Container } from 'pixi-svelte';
	import { OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';

	import { FREE_SPIN_BANNER } from '../game/constants';
	import { skipPower, statePower } from '../game/statePower.svelte';

	/**
	 * Accélération d'un pouvoir : pendant Rage, Wild Surf ou Wild Split, un clic
	 * n'importe où (ou Espace) ferme l'annonce et joue la suite plus vite — voir
	 * `statePower`. Mêmes déclencheurs que le « CLICK TO CONTINUE » du bandeau.
	 */
</script>

{#if statePower.active && !statePower.skip}
	<OnHotkey hotkey="Space" onpress={skipPower} />
	<!-- Au-dessus du bandeau d'annonce : tout l'écran est cliquable. -->
	<Container zIndex={FREE_SPIN_BANNER.zIndex + 3}>
		<OnPressFullScreen onpress={skipPower} />
	</Container>
{/if}
