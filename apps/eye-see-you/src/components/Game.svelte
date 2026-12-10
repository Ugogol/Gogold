<script lang="ts">
	import type { Component } from 'svelte';
	import { App, Container } from 'pixi-svelte';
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
	import { cameraTransform } from '../game/stateScene.svelte';
	import BaitDirector from './BaitDirector.svelte';
	import EnableGameActor from './EnableGameActor.svelte';
	import EnableSound from './EnableSound.svelte';
	import Sound from './Sound.svelte';
	import GameHotkeys from './GameHotkeys.svelte';
	import ResumeBet from './ResumeBet.svelte';
	import LoadingScreen from './LoadingScreen.svelte';
	import ReplayPanel from './ReplayPanel.svelte';
	import BalanceNotice from './BalanceNotice.svelte';
	import GameRules from './GameRules.svelte';
	import PayTable from './PayTable.svelte';
	import Background from './Background.svelte';
	import KeepTexturesResident from './KeepTexturesResident.svelte';
	import SceneWisps from './SceneWisps.svelte';
	import SceneDirector from './SceneDirector.svelte';
	import BoardFrame from './BoardFrame.svelte';
	import PowerAnnounce from './PowerAnnounce.svelte';
	import Board from './Board.svelte';
	import PinnedWilds from './PinnedWilds.svelte';
	import StickyMarks from './StickyMarks.svelte';
	import CellAura from './CellAura.svelte';
	import WinOutline from './WinOutline.svelte';
	import WinAmount from './WinAmount.svelte';
	import WinEquation from './WinEquation.svelte';
	import WinTierOverlay from './WinTierOverlay.svelte';
	import FreeSpinsCounter from './FreeSpinsCounter.svelte';
	import TierBanner from './TierBanner.svelte';
	import BonusIntro from './BonusIntro.svelte';
	import BonusOutro from './BonusOutro.svelte';
	import BonusTransition from './BonusTransition.svelte';
	import FaceAFaceBanner from './FaceAFaceBanner.svelte';
	import VfxBoard from './VfxBoard.svelte';

	/**
	 * EYE SEE YOU.
	 *
	 * Cycle de Stake repris d'`apps/lines` : la machine de pari démarre avec
	 * l'app, l'écran de chargement occupe la scène jusqu'à l'appui du joueur,
	 * puis viennent la reprise de round, le jeu et l'UI Stake habillée par la
	 * barre GoGold (`gogold-ui`), commune à toutes les machines.
	 *
	 * Calques : décor et yeux (derrière) → plateau, HUD du bonus et
	 * présentation des gains → follets (devant) → explication d'une voie et
	 * calque des gros gains → intro et outro du bonus → barre → fumée de
	 * transition, le temps qu'elle dure.
	 * La scène vit dès le chargement : les yeux regardent déjà le joueur.
	 *
	 * Son (`Sound.svelte`, catalogue `game/sound.ts`) : musique de base et
	 * Éveil, follets, bait, gains. Pas encore : pistes Convergence, Éclipse,
	 * Face-à-Face, gros gain ; sons du bonus, des rouleaux et de l'interface.
	 * Présentation des gains : `Win*.svelte`, montants en `winFont`. Effets
	 * d'encre : `VfxBoard`, `WinPlateFx`, `SceneRays` (`game/vfx/`,
	 * `docs/FRONTEND.md`).
	 * Bonus (intro, compteur, montée de palier, outro) : `Bonus*.svelte`,
	 * `FreeSpinsCounter`, `TierBanner`. Incrustation : gestes du Wild livré
	 * (`Symbol.svelte`).
	 * FACE-À-FACE : bandeau pendant le spin (`FaceAFaceBanner`), outro commune
	 * avec le bonus (`BonusOutro`).
	 */
	const context = getContext();
	const camera = $derived(cameraTransform());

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
	<EnableSound />
	<EnablePixiExtension />
	<GameHotkeys />
	{#if localBets}
		{#if LocalBetDriver}
			<LocalBetDriver />
		{/if}
	{:else}
		<EnableGameActor />
	{/if}

	<KeepTexturesResident />
	<Background />
	<SceneDirector />

	{#if context.stateLayout.showLoadingScreen}
		<!-- Les follets portent le contrôleur de la scène : sans eux, les yeux n'ont pas d'intérieur. -->
		<SceneWisps />
		<LoadingScreen onloaded={() => (context.stateLayout.showLoadingScreen = false)} />
	{:else}
		<ResumeBet />
		<!-- Après l'écran de chargement : le son n'est permis qu'après une interaction. -->
		<Sound />

		<!-- Caméra du bait d'anticipation (`BaitDirector`) : identité au repos. -->
		<Container x={camera.x} y={camera.y} scale={camera.scale}>
			<MainContainer>
				<BoardFrame />
				<Board />
				<StickyMarks />
				<PinnedWilds />
				<CellAura />
				<VfxBoard />
				<WinOutline />
				<WinAmount />
				<FreeSpinsCounter />
				<FaceAFaceBanner />
				<PowerAnnounce />
				<TierBanner />
			</MainContainer>
		</Container>

		<SceneWisps />
		<BaitDirector />
		<WinEquation />
		<WinTierOverlay />
		<BonusIntro />
		<BonusOutro />

		<BonusTransition />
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
