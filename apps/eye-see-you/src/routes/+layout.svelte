<script lang="ts">
	import { type Snippet } from 'svelte';
	import { GlobalStyle } from 'components-ui-html';
	import { Authenticate, LoadI18n } from 'components-shared';
	import { GoGoldIntro } from 'gogold-ui';

	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { isLocalBookMode } from '../game/devBookMode';
	import messagesMap from '../i18n/messagesMap';
	import '../mobileModals.css';
	import '../game/fonts';

	/**
	 * Montage repris d'`apps/lines` : <Authenticate> ouvre la session RGS
	 * (`rgs_url`, `sessionID`… lus dans l'URL, jamais codés en dur) avant que
	 * l'UI de pari ne s'en serve.
	 *
	 * <LoaderStakeEngine> du sample N'EST PAS monté (règle Engine #275 : le
	 * chargeur « Powered By Stake engine » est interdit). <GoGoldIntro>, la vidéo
	 * du studio, joue par-dessus pendant l'authentification et le chargement.
	 */
	type Props = { children: Snippet };
	const props: Props = $props();

	// Mode local `?book=true` (DEV) : pas de session RGS, le pilote local
	// (`dev/LocalBetDriver.svelte`) répond aux boutons. Replié à `false` en prod.
	const localMode = import.meta.env.DEV && isLocalBookMode();

	setContext();
</script>

{#snippet gameTree()}
	<LoadI18n {messagesMap}>
		<Game />
	</LoadI18n>
{/snippet}

<GlobalStyle>
	{#if localMode}
		{@render gameTree()}
	{:else}
		<Authenticate>
			{@render gameTree()}
		</Authenticate>
	{/if}
</GlobalStyle>

<GoGoldIntro />

{@render props.children()}
