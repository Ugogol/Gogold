<script lang="ts">
	import type { Component } from 'svelte';
	import { App } from 'pixi-svelte';
	import { EnablePixiExtension } from 'components-pixi';
	import { MainContainer } from 'components-layout';
	import { UI } from 'components-ui-pixi';
	import { GameVersion, Modals } from 'components-ui-html';
	import { GoGoldBuyBonusMenu, GoGoldUiSkin } from 'gogold-ui';
	import { stateBet, stateMeta, stateModal } from 'state-shared';

	import { getContext } from '../game/context';
	import { createBetModeMeta, BUY_OFFERS } from '../game/betModes';
	import { GAME_VERSION } from '../game/config';
	import { isLocalBookMode } from '../game/devBookMode';
	import EnableGameActor from './EnableGameActor.svelte';
	import GameHotkeys from './GameHotkeys.svelte';
	import ResumeBet from './ResumeBet.svelte';
	import LoadingScreen from './LoadingScreen.svelte';
	import ReplayPanel from './ReplayPanel.svelte';
	import BalanceNotice from './BalanceNotice.svelte';
	import GameRules from './GameRules.svelte';
	import PayTable from './PayTable.svelte';
	import Background from './Background.svelte';
	import SceneWisps from './SceneWisps.svelte';
	import SceneDirector from './SceneDirector.svelte';
	import BoardFrame from './BoardFrame.svelte';
	import Board from './Board.svelte';

	/**
	 * EYE SEE YOU — SQUELETTE.
	 *
	 * Cycle de Stake repris d'`apps/lines` : la machine de pari démarre avec
	 * l'app, l'écran de chargement occupe la scène jusqu'à l'appui du joueur,
	 * puis viennent la reprise de round, le jeu et l'UI Stake habillée par la
	 * barre GoGold (`gogold-ui`), commune à toutes les machines.
	 *
	 * Calques : décor et yeux (derrière) → plateau → follets (devant) → barre.
	 * La scène vit dès le chargement : les yeux regardent déjà le joueur.
	 *
	 * Pas encore : son (aucun audio livré), pouvoirs (Math à venir), écrans de
	 * gain et de free spins (DA à venir).
	 */
	const context = getContext();

	// Mode local `?book=true` : le pilote de DÉVELOPPEMENT remplace la machine
	// de pari (jamais les deux). Chargé à la demande, absent du build de prod.
	const localBets = import.meta.env.DEV && isLocalBookMode();
	let LocalBetDriver = $state<Component | null>(null);
	$effect(() => {
		if (import.meta.env.DEV && localBets && !LocalBetDriver) {
			import('../dev/LocalBetDriver.svelte').then((module) => (LocalBetDriver = module.default));
		}
	});

	// Les modes de mise DU JEU remplacent les modes d'exemple du SDK. Recalculés
	// quand la mise change : la confirmation d'achat affiche le montant réel.
	$effect(() => {
		stateMeta.betModeMeta = createBetModeMeta(stateBet.betAmount);
	});

	// La carte d'achat Stake demande sa confirmation par un event ; c'est au jeu
	// d'ouvrir la modale — repris d'`apps/lines`.
	context.eventEmitter.subscribeOnMount({
		buyBonusConfirm: () => {
			stateModal.modal = { name: 'buyBonusConfirm' };
		},
	});
</script>

<App>
	<EnablePixiExtension />
	<GameHotkeys />
	{#if localBets}
		{#if LocalBetDriver}
			<LocalBetDriver />
		{/if}
	{:else}
		<EnableGameActor />
	{/if}

	<Background />
	<SceneDirector />

	{#if context.stateLayout.showLoadingScreen}
		<LoadingScreen onloaded={() => (context.stateLayout.showLoadingScreen = false)} />
	{:else}
		<ResumeBet />

		<MainContainer>
			<BoardFrame />
			<Board />
		</MainContainer>

		<SceneWisps />

		<GoGoldUiSkin>
			<UI>
				{#snippet gameName()}{/snippet}
				{#snippet logo()}{/snippet}
			</UI>
		</GoGoldUiSkin>
	{/if}
</App>

<ReplayPanel />
<BalanceNotice />

<Modals>
	{#snippet version()}
		<GameVersion version={GAME_VERSION} />
	{/snippet}
	{#snippet gameRules()}
		<GameRules />
	{/snippet}
	{#snippet payTable()}
		<PayTable />
	{/snippet}
	{#snippet buyBonus(content)}
		<GoGoldBuyBonusMenu {...content} offers={BUY_OFFERS} />
	{/snippet}
</Modals>
