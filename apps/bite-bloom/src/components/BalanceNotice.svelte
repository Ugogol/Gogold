<script lang="ts">
	import { stateBetDerived, stateConfig, stateModal, stateUi } from 'state-shared';

	import { getContext } from '../game/context';
	import { word } from '../game/wording';

	/**
	 * SOLDE INSUFFISANT (règle Engine #222) — le bouton Spin de Stake se grise et
	 * la barre d'espace ne fait rien, sans dire pourquoi. Ce bandeau l'explique
	 * tant que la mise dépasse le solde. Le pari, lui, n'est jamais envoyé : c'est
	 * `isBetCostAvailable` du SDK qui bloque, ici on ne fait qu'informer.
	 *
	 * Affiché une fois le jeu lancé, au repos, hors replay, et jamais par-dessus
	 * une erreur de connexion.
	 */
	const context = getContext();

	const show = $derived(
		stateUi.config.mode !== 'replay' &&
			!context.stateLayout.showLoadingScreen &&
			// Jamais par-dessus une fenêtre ouverte (menu des mises, réglages…) : il
			// cachait son titre en petite fenêtre.
			stateModal.modal === null &&
			!stateUi.menuOpen &&
			stateConfig.betAmountOptions.length > 0 &&
			context.stateXstateDerived.isIdle() &&
			!stateBetDerived.isBetCostAvailable(),
	);
</script>

{#if show}
	<div class="notice" role="alert">
		{word(
			'Insufficient balance for this bet. Lower the bet or add funds.',
			'Not enough balance for this play. Lower the play amount or get coins.',
		)}
	</div>
{/if}

<style>
	.notice {
		--u: clamp(8px, min(2.6vw, 3.6vh), 15px);
		position: fixed;
		z-index: 900;
		top: calc(0.6 * var(--u));
		left: 50%;
		transform: translateX(-50%);
		max-width: calc(100vw - 16px);
		box-sizing: border-box;
		padding: calc(0.4 * var(--u)) calc(1.1 * var(--u));
		border-radius: 999px;
		background: rgba(58, 15, 40, 0.9);
		border: 2px solid #ff8a5c;
		color: #fff3e0;
		font-family: proxima-nova, 'Trebuchet MS', Arial, sans-serif;
		font-size: calc(1 * var(--u));
		font-weight: 700;
		text-align: center;
		pointer-events: none;
	}
</style>
