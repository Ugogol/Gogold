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
	import ResumeBet from './ResumeBet.svelte';
	import LoadingScreen from './LoadingScreen.svelte';
	import ReplayPanel from './ReplayPanel.svelte';
	import KeepTexturesResident from './KeepTexturesResident.svelte';
	import GameHotkeys from './GameHotkeys.svelte';
	import BalanceNotice from './BalanceNotice.svelte';
	import GameRules from './GameRules.svelte';
	import PayTable from './PayTable.svelte';

	import EnableSound from './EnableSound.svelte';
	import Sound from './Sound.svelte';
	import Background from './Background.svelte';
	import MainCharacter from './MainCharacter.svelte';
	import BoardCells from './BoardCells.svelte';
	import BoardFrame from './BoardFrame.svelte';
	import WinFrames from './WinFrames.svelte';
	import ChargeMeter from './ChargeMeter.svelte';
	import PinnedWild from './PinnedWild.svelte';
	import GameLogo from './GameLogo.svelte';
	import MultiplierGrid from './MultiplierGrid.svelte';
	import SpinModeGrid from './SpinModeGrid.svelte';
	import Board from './Board.svelte';
	import TumbleBoard from './TumbleBoard.svelte';
	import WildFlight from './WildFlight.svelte';
	import FeatureFx from './FeatureFx.svelte';
	import FreeSpinCounter from './FreeSpinCounter.svelte';
	import WinPanel from './WinPanel.svelte';
	import WildTension from './WildTension.svelte';
	import ClearBurst from './ClearBurst.svelte';
	import ConnectionWinText from './ConnectionWinText.svelte';
	import BonusTransition from './BonusTransition.svelte';
	import IdleShowcase from './IdleShowcase.svelte';
	import GameHints from './GameHints.svelte';
	import TranceVignette from './TranceVignette.svelte';
	import FreeSpinBanner from './FreeSpinBanner.svelte';
	import PowerSkip from './PowerSkip.svelte';
	import { isLocalVisualMode } from '../game/devVisualMode';
	import { localFxPreset } from '../game/devFxMode';

	/**
	 * Squelette de BITE BLOOM.
	 *
	 * Composition : décor → grille 5×5 → 25 cases → symboles → multiplicateurs.
	 * Il n'y a volontairement aucun cadre autour de la grille (étape 3).
	 *
	 * ⚠️ Le calque des multiplicateurs est dessiné AU-DESSUS des symboles, alors
	 * que `apps/cluster` le place en dessous. Ses symboles sont des Spine posés
	 * dans un cadre `payframe` qui laisse la place au chiffre ; les nôtres sont
	 * des cartes opaques qui remplissent la case — en dessous, le badge est
	 * totalement masqué (vérifié à l'écran). Le multiplicateur reste malgré tout
	 * un calque indexé par la case, jamais lié au Sprite d'un symbole.
	 *
	 * ── LE CYCLE DE STAKE ───────────────────────────────────────────────────
	 * Même ordre que `apps/lines` : la machine de pari démarre avec l'app, l'écran
	 * de chargement occupe la scène jusqu'à l'appui du joueur, puis viennent la
	 * reprise de pari, le son — après l'appui, seul moment où le navigateur
	 * autorise l'audio —, le jeu et l'UI Stake, habillée par la barre GoGold
	 * (`gogold-ui`), commune à toutes les machines.
	 *
	 * IS_DEV est une constante de module : Vite la replie à `false` en production,
	 * la branche devient inatteignable et Rollup élimine l'overlay de revue.
	 */
	const context = getContext();

	// Les modes de mise DU JEU remplacent les modes d'exemple du SDK — voir `betModes.ts`.
	// Recalculés quand la mise change : le dialogue d'achat affiche le montant réel.
	$effect(() => {
		stateMeta.betModeMeta = createBetModeMeta(stateBet.betAmount);
	});

	// La carte d'achat Stake demande sa confirmation par un event ; c'est au
	// jeu d'ouvrir la modale — repris d'`apps/lines`.
	context.eventEmitter.subscribeOnMount({
		buyBonusConfirm: () => {
			stateModal.modal = { name: 'buyBonusConfirm' };
		},
	});

	const IS_DEV = import.meta.env.DEV;
	const visualMode = IS_DEV && isLocalVisualMode();

	/**
	 * BANC D'ESSAI des filtres GPU — `?fx=<preset>`, développement uniquement.
	 *
	 * Il remplace SEULEMENT `Background.svelte` : le plateau et les symboles
	 * continuent de se dessiner par-dessus, sans filtre. C'est ce qui permet de
	 * juger si la grille se détache mieux, et non si le décor est joli seul.
	 *
	 * Pour retirer ce test : supprimer cette constante, la branche de rendu,
	 * `FxLab.svelte`, `fxPresets.ts`, `devFxMode.ts` et la dépendance
	 * `pixi-filters` du package.json. Rien d'autre n'en dépend.
	 */
	const fxLabMode = IS_DEV && localFxPreset() !== null;

	let FxLab = $state<Component | null>(null);

	$effect(() => {
		if (IS_DEV && fxLabMode && !FxLab) {
			import('./FxLab.svelte').then((module) => (FxLab = module.default));
		}
	});

	/**
	 * Mode local `?book=true` : sans session ni RGS, un pilote de DÉVELOPPEMENT
	 * répond aux boutons de l'UI Stake avec de vrais books du Math — voir
	 * `dev/LocalBetDriver.svelte`. Chargé à la demande, absent du build de prod.
	 */
	const localBets = IS_DEV && isLocalBookMode();
	let LocalBetDriver = $state<Component | null>(null);

	$effect(() => {
		if (IS_DEV && localBets && !LocalBetDriver) {
			import('../dev/LocalBetDriver.svelte').then((module) => (LocalBetDriver = module.default));
		}
	});

	let VisualOverlay = $state<Component | null>(null);

	$effect(() => {
		if (IS_DEV && visualMode && !VisualOverlay) {
			import('../dev/VisualOverlay.svelte').then((module) => (VisualOverlay = module.default));
		}
	});
</script>

<App>
	<EnablePixiExtension />
	<KeepTexturesResident />
	<EnableSound />
	<GameHotkeys />
	{#if localBets}
		{#if LocalBetDriver}
			<LocalBetDriver />
		{/if}
	{:else}
		<EnableGameActor />
	{/if}

	{#if fxLabMode}
		{#if FxLab}
			<FxLab />
		{/if}
	{:else}
		<Background />
	{/if}

	{#if context.stateLayout.showLoadingScreen}
		<LoadingScreen onloaded={() => (context.stateLayout.showLoadingScreen = false)} />
	{:else}
		<ResumeBet />
		<Sound />

		<!--
			Le personnage est du DÉCOR : il se mesure sur le fond, pas sur la grille,
			donc il vit dans l'espace ÉCRAN, hors de `MainContainer`. C'est ce qui lui
			donne toute la largeur disponible et le garde posé sur le sol peint quel
			que soit le ratio.
		-->
		<MainCharacter />

		<MainContainer>
			<BoardCells />
			<BoardFrame />
			<Board />
			<TumbleBoard />
			<PinnedWild />
			<MultiplierGrid />
			<SpinModeGrid />
			<WinFrames />
			<WildFlight />
			<!--
				Calque d'impacts des features Wild. Dans `MainContainer` comme le reste
				du plateau : ses anneaux sont posés sur des CASES, donc ils doivent
				partager l'espace de design de la grille, pas celui de l'écran.
			-->
			<FeatureFx />
			<ClearBurst />
			<ConnectionWinText />
			<WildTension />
			<IdleShowcase />
			<GameHints />
			<ChargeMeter />
			<GameLogo />
		</MainContainer>

		<FreeSpinCounter />

		<GoGoldUiSkin>
			<UI>
				<!-- Plus d'horloge en haut à gauche (2026-11-28) : elle passait sur le logo en popout S. -->
				{#snippet gameName()}{/snippet}
				{#snippet logo()}{/snippet}
			</UI>
		</GoGoldUiSkin>

		<TranceVignette />
		<WinPanel />
		<BonusTransition />
		<FreeSpinBanner />
		<PowerSkip />
	{/if}

	{#if VisualOverlay}
		<VisualOverlay />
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
