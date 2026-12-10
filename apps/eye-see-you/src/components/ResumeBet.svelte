<script lang="ts">
	import _ from 'lodash';
	import { onMount } from 'svelte';
	import { stateBet, stateUi, stateUrlDerived } from 'state-shared';
	import { requestEndRound } from 'rgs-requests';
	import { API_AMOUNT_MULTIPLIER } from 'constants-shared/bet';

	import { getContext } from '../game/context';
	import { word } from '../game/wording';
	import type { Bet } from '../game/typesBookEvent';

	/**
	 * REPRISE D'UN ROUND INTERROMPU — repris d'`apps/lines`, plus le retour
	 * Engine du 2026-11-28 : après un rechargement en plein tour, le joueur doit
	 * retrouver son round, et aucun Bonus ne doit être perdu.
	 *
	 * Un round encore OUVERT côté RGS (`betToResume.active`) — Bonus en cours,
	 * ou gain de jeu de base, dont le round ne se ferme plus qu'APRÈS sa
	 * présentation (`createPrimaryMachines`, [DIVERGENCE GOGOLD]) — ouvre une
	 * fenêtre :
	 *   REGARDER   le round est rejoué en entier (machine de reprise de Stake) ;
	 *   PASSER     le round est clos (`endRound`), le solde mis à jour, la
	 *              grille posée sur son dernier tirage.
	 * Le résultat est le même dans les deux cas : il vient du RGS.
	 *
	 * En REPLAY (`?replay=true`), rien ne démarre seul : c'est la fenêtre du
	 * replay (`ReplayPanel`) qui lance le round.
	 */
	const context = getContext();

	let pending = $state(false);
	let busy = $state(false);
	let failed = $state(false);

	const resume = () => {
		pending = false;
		if (stateBet.betToResume?.active && stateBet.betToResume.mode) {
			stateBet.activeBetModeKey = stateBet.betToResume.mode;
		}
		context.eventEmitter.broadcast({ type: 'resumeBet' });
	};

	const skip = async () => {
		if (busy) return;
		busy = true;
		failed = false;
		const bet = stateBet.betToResume as Bet | null;
		try {
			const data = await requestEndRound({ sessionID: stateUrlDerived.sessionID(), rgsUrl: stateUrlDerived.rgsUrl() });
			if (data?.balance?.amount === undefined) throw data;
			stateBet.balanceAmount = data.balance.amount / API_AMOUNT_MULTIPLIER;
		} catch (error) {
			// Round toujours ouvert côté RGS : la fenêtre reste, sinon la mise
			// suivante serait refusée jusqu'au rechargement de la page.
			console.error(error);
			failed = true;
			busy = false;
			return;
		}
		const lastReveal = bet ? _.findLast(bet.state, (bookEvent) => bookEvent?.type === 'reveal') : undefined;
		if (lastReveal) context.stateGameDerived.enhancedBoard.settle(lastReveal.board);
		// Plus rien à reprendre : la machine de Stake passe au repos.
		stateBet.betToResume = null;
		busy = false;
		pending = false;
		context.eventEmitter.broadcast({ type: 'resumeBet' });
	};

	onMount(() => {
		if (stateUi.config.mode === 'replay') return;
		if (stateBet.betToResume?.active) pending = true;
		else resume();
	});
</script>

{#if pending}
	<div class="veil">
		<div class="card" role="dialog" aria-modal="true" aria-labelledby="resume-title">
			<h2 id="resume-title">ROUND IN PROGRESS</h2>
			<p>
				{word(
					'Your previous round was interrupted. Its result is already decided and will be paid whether you watch it or skip it.',
					'Your previous round was interrupted. Its result is already decided and will be added to your balance whether you watch it or skip it.',
				)}
			</p>
			{#if failed}
				<p class="failed" role="alert">The round could not be closed. Check your connection and try again, or watch it.</p>
			{/if}
			<div class="buttons">
				<button type="button" class="watch" onclick={resume} disabled={busy}>▶ WATCH ROUND</button>
				<button type="button" class="skip" onclick={skip} disabled={busy}>SKIP</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.veil {
		--u: clamp(9px, min(2.2vw, 2.6vh), 16px);
		position: fixed;
		inset: 0;
		z-index: 950;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 12px;
		box-sizing: border-box;
		background: rgba(16, 6, 14, 0.6);
		font-family: proxima-nova, 'Trebuchet MS', Arial, sans-serif;
	}
	.card {
		width: min(calc(28 * var(--u)), 100%);
		box-sizing: border-box;
		padding: calc(1.6 * var(--u)) calc(1.8 * var(--u));
		border-radius: calc(1 * var(--u));
		background: linear-gradient(180deg, #2e1631 0%, #160a17 100%);
		border: 1px solid rgba(242, 184, 64, 0.55);
		color: #fff3e0;
		text-align: center;
	}
	h2 {
		margin: 0 0 calc(0.8 * var(--u));
		font-size: calc(1.6 * var(--u));
		letter-spacing: 0.04em;
	}
	p {
		margin: 0;
		font-size: calc(1 * var(--u));
		line-height: 1.45;
		color: rgba(255, 243, 224, 0.85);
	}
	.failed {
		margin-top: calc(0.8 * var(--u));
		color: #ffb27a;
	}
	.buttons {
		display: flex;
		gap: calc(0.8 * var(--u));
		margin-top: calc(1.4 * var(--u));
	}
	button {
		flex: 1;
		padding: calc(0.75 * var(--u));
		border-radius: calc(0.7 * var(--u));
		font: inherit;
		font-size: calc(1.1 * var(--u));
		font-weight: 900;
		cursor: pointer;
	}
	.watch {
		border: none;
		background: linear-gradient(180deg, #ffe08a 0%, #f2a91c 60%, #d9800f 100%);
		color: #3a0f28;
	}
	.skip {
		border: 1px solid rgba(255, 243, 224, 0.5);
		background: transparent;
		color: #fff3e0;
	}
	button:disabled {
		opacity: 0.5;
		cursor: default;
	}
</style>
