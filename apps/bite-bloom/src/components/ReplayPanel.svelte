<script lang="ts">
	import { stateBet, stateBetDerived, stateUi } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';

	import { getContext } from '../game/context';
	import { word } from '../game/wording';

	/**
	 * Bandeau du REPLAY (`?replay=true`) — règles d'approbation Engine :
	 *
	 * - #174 : la mise et, pour un mode qui coûte plus de 1×, le multiplicateur
	 *   et le coût RÉEL (mise × coût du mode) sont affichés ;
	 * - #173 : une fois le round rejoué, « REPLAY » le relance à l'identique,
	 *   depuis la copie gardée par `Authenticate` (`stateBet.replayBet`).
	 *
	 * Aucun appel de portefeuille : relancer renvoie le même round à la machine de
	 * reprise de Stake (`resumeBet`), exactement comme au chargement.
	 */
	const context = getContext();

	const replay = $derived(stateUi.config.mode === 'replay');
	const mode = $derived(stateBetDerived.activeBetMode());
	const cost = $derived(mode?.costMultiplier ?? 1);
	const title = $derived(mode?.text.title || word('BASE GAME', 'BASE GAME'));
	const bet = $derived(numberToCurrencyString(stateBet.betAmount));
	const realCost = $derived(numberToCurrencyString(stateBet.betAmount * cost));

	/** Le round a été joué au moins une fois, et la machine est revenue au repos. */
	const idle = $derived(context.stateXstateDerived.isIdle());
	let started = $state(false);
	$effect(() => {
		if (!idle) started = true;
	});
	const finished = $derived(started && idle && stateBet.replayBet !== null);

	const replayAgain = () => {
		if (!stateBet.replayBet) return;
		started = false;
		stateBet.betToResume = { ...stateBet.replayBet };
		context.eventEmitter.broadcast({ type: 'resumeBet' });
	};
</script>

{#if replay}
	<div class="replay" role="status">
		<span class="tag">REPLAY</span>
		{#if cost > 1}
			<span>{title} · {word('BET', 'PLAY')} {bet} · {cost}× · REAL COST <strong>{realCost}</strong></span>
		{:else}
			<span>{word('BET', 'PLAY')} <strong>{bet}</strong></span>
		{/if}
		{#if finished}
			<button type="button" onclick={replayAgain}>▶ REPLAY</button>
		{/if}
	</div>
{/if}

<style>
	.replay {
		/* Calée sur la largeur ET la hauteur : en popout 400 × 225, le bandeau tient
		   sur une ligne au-dessus du plateau au lieu de le couvrir. */
		--u: clamp(8px, min(2.6vw, 3.6vh), 15px);
		position: fixed;
		z-index: 900;
		top: calc(0.6 * var(--u));
		left: 50%;
		transform: translateX(-50%);
		max-width: calc(100vw - 16px);
		box-sizing: border-box;
		display: flex;
		flex-wrap: nowrap;
		white-space: nowrap;
		align-items: center;
		justify-content: center;
		gap: calc(0.6 * var(--u));
		padding: calc(0.4 * var(--u)) calc(1 * var(--u));
		border-radius: 999px;
		background: rgba(58, 15, 40, 0.88);
		border: 2px solid #f2a91c;
		color: #fff3e0;
		font-family: proxima-nova, 'Trebuchet MS', Arial, sans-serif;
		font-size: calc(1 * var(--u));
		font-weight: 700;
		text-align: center;
	}
	.tag {
		padding: calc(0.1 * var(--u)) calc(0.6 * var(--u));
		border-radius: 999px;
		background: #f2a91c;
		color: #3a0f28;
		font-weight: 900;
		letter-spacing: 0.08em;
	}
	button {
		padding: calc(0.3 * var(--u)) calc(0.9 * var(--u));
		border: none;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffd96a 0%, #f07a18 100%);
		color: #4a1400;
		font: inherit;
		font-weight: 900;
		cursor: pointer;
	}
</style>
