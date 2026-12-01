<script lang="ts">
	import { type Snippet, type Component } from 'svelte';
	import { GlobalStyle } from 'components-ui-html';
	import { Authenticate, LoadI18n } from 'components-shared';
	import { GoGoldIntro } from 'gogold-ui';

	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { isLocalVisualMode } from '../game/devVisualMode';
	import { isLocalBookMode } from '../game/devBookMode';
	import { localFxPreset } from '../game/devFxMode';

	import messagesMap from '../i18n/messagesMap';
	import '../mobileModals.css';
	import '../game/fonts';

	/**
	 * <Authenticate> est monté comme dans `apps/lines` : c'est lui qui ouvre la
	 * session RGS (`rgs_url`, `sessionID`… lus dans l'URL, jamais codés en dur)
	 * avant que l'UI de pari ne s'en serve. Les modes LOCAUX de développement —
	 * `?book`, `?visual`, `?fx` — s'en passent, comme le mode debug du sample :
	 * ils rejouent des books sans serveur.
	 *
	 * <LoaderStakeEngine> du sample N'EST PAS monté : les règles d'approbation
	 * Engine (#275) interdisent le chargeur « Powered By Stake engine ». Notre
	 * propre écran de chargement (`LoadingScreen`) le remplace.
	 *
	 * Le second loader du sample, `<LoaderExample>`, n'est pas repris non plus.
	 *
	 * <GoGoldIntro> (vidéo du studio) passe AVANT, par-dessus : monté hors
	 * d'`Authenticate`, il joue pendant l'authentification et le chargement.
	 */
	type Props = { children: Snippet };

	const props: Props = $props();

	// ── GOGOLD — panneau de revue visuelle, DÉVELOPPEMENT UNIQUEMENT ───────────
	// Activé par `?visual=true`. Vite replie IS_DEV à `false` en production : la
	// branche devient inatteignable et Rollup élimine le panneau.
	const IS_DEV = import.meta.env.DEV;
	const visualMode = IS_DEV && isLocalVisualMode();

	let VisualPanel = $state<Component | null>(null);

	$effect(() => {
		if (IS_DEV && visualMode && !VisualPanel) {
			import('../dev/VisualPanel.svelte').then((module) => (VisualPanel = module.default));
		}
	});

	// Lecteur de book mocké, activé par `?book=true`. Même garde.
	const bookMode = IS_DEV && isLocalBookMode();

	let DebugPanel = $state<Component | null>(null);

	$effect(() => {
		if (IS_DEV && bookMode && !DebugPanel) {
			import('../dev/DebugPanel.svelte').then((module) => (DebugPanel = module.default));
		}
	});

	const localMode = IS_DEV && (bookMode || visualMode || localFxPreset() !== null);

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

{#if VisualPanel}
	<VisualPanel />
{/if}

{#if DebugPanel}
	<DebugPanel />
{/if}
