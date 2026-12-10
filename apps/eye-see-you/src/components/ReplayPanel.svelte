<script lang="ts">
	import { stateBet, stateBetDerived, stateUi, stateUrlDerived } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';

	import { getContext } from '../game/context';
	import { word } from '../game/wording';

	/**
	 * REPLAY (`?replay=true`) — règles d'approbation Engine #172 à #174, et
	 * retour Engine du 2026-11-28 : AVANT de lancer le replay, une fenêtre liste
	 * clairement
	 *   - le MODE, nom du jeu et nom exact du fichier Math (`mode` de l'URL) ;
	 *   - la mise de base, le multiplicateur de coût et le coût total ;
	 *   - le multiplicateur de gain et le gain total du round ;
	 * dans la devise de la session (formatage du SDK, monnaies sociales
	 * comprises) et avec le vocabulaire social (`word`). Le replay ne démarre
	 * qu'au clic sur « Start Replay » (`ResumeBet` ne le lance plus seul).
	 *
	 * Une fois le round rejoué, un bandeau propose de le relancer à l'identique
	 * (#173), depuis la copie gardée par `Authenticate` (`stateBet.replayBet`).
	 * Aucun appel de portefeuille : on renvoie le round à la machine de reprise
	 * de Stake (`resumeBet`), exactement comme au chargement.
	 *
	 * Les montants affichés viennent du round fourni par le RGS (`amount`,
	 * `payoutMultiplier`) et de la mise de l'URL : rien n'est décidé ici.
	 */
	const context = getContext();

	const replay = $derived(stateUi.config.mode === 'replay');
	const mode = $derived(stateBetDerived.activeBetMode());
	const costMultiplier = $derived(mode?.costMultiplier ?? 1);
	const mathMode = $derived(stateUrlDerived.mode() || 'base');
	const gameModeName = $derived(mode?.text.title || 'BASE GAME');
	const payoutMultiplier = $derived(Number(stateBet.replayBet?.payoutMultiplier ?? 0));
	const baseBet = $derived(stateBet.betAmount);
	const money = (value: number) => numberToCurrencyString(value);

	/** Le round a été lancé au moins une fois, et la machine est revenue au repos. */
	const idle = $derived(context.stateXstateDerived.isIdle());
	let launched = $state(false);
	let started = $state(false);
	$effect(() => {
		if (!idle) started = true;
	});
	const finished = $derived(started && idle && stateBet.replayBet !== null);

	const start = () => {
		if (!stateBet.replayBet) return;
		launched = true;
		started = false;
		stateBet.betToResume = { ...stateBet.replayBet };
		context.eventEmitter.broadcast({ type: 'resumeBet' });
	};

	const rows = $derived([
		{ label: 'Mode', value: `${gameModeName} (${mathMode})`, accent: 'gold' },
		null,
		{ label: word('Base Bet', 'Base Play Amount'), value: money(baseBet), accent: 'gold' },
		{ label: word('Cost Multiplier', 'Play Multiplier'), value: `${costMultiplier}×`, accent: 'gold' },
		{ label: word('Total Bet Cost', 'Total Play Amount'), value: money(baseBet * costMultiplier), accent: 'gold', strong: true },
		null,
		{ label: word('Payout Multiplier', 'Win Multiplier'), value: `${payoutMultiplier}×`, accent: 'green' },
		{ label: 'Total Win', value: money(baseBet * payoutMultiplier), accent: 'green', strong: true },
	]);
</script>

<!-- Jamais sur l'écran de chargement : le round serait rejoué sans être vu. -->
{#if replay && stateBet.replayBet && !context.stateLayout.showLoadingScreen}
	{#if !launched}
		<div class="veil">
			<div class="card" role="dialog" aria-modal="true" aria-labelledby="replay-title">
				<span class="tag">REPLAY</span>
				<h2 id="replay-title">{word('Bet Replay', 'Round Replay')}</h2>
				<dl>
					{#each rows as row, i (i)}
						{#if row}
							<div class:strong={row.strong}>
								<dt>{row.label}</dt>
								<dd class={row.accent}>{row.value}</dd>
							</div>
						{:else}
							<hr />
						{/if}
					{/each}
				</dl>
				<button type="button" onclick={start}>▶ Start Replay</button>
				<p class="note">
					{word('This is a replay of a previous bet round. No bets will be placed.', 'This is a replay of a previous round. Nothing will be played.')}
				</p>
			</div>
		</div>
	{:else}
		<!-- Pendant le replay : mode, mise, multiplicateur appliqué et coût total restent affichés. -->
		<div class="again" role="status">
			<span class="tag">REPLAY</span>
			<span class="info">
				{gameModeName} · {word('BET', 'PLAY')} {money(baseBet)}{#if costMultiplier !== 1}
					× {costMultiplier} = <strong>{money(baseBet * costMultiplier)}</strong>{/if}
			</span>
			{#if finished}
				<button type="button" onclick={start}>▶ REPLAY</button>
			{/if}
		</div>
	{/if}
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
		width: min(calc(30 * var(--u)), 100%);
		max-height: 100%;
		overflow-y: auto;
		box-sizing: border-box;
		padding: calc(1.6 * var(--u)) calc(1.8 * var(--u));
		border-radius: calc(1 * var(--u));
		background: linear-gradient(180deg, #2e1631 0%, #160a17 100%);
		border: 1px solid rgba(242, 184, 64, 0.55);
		box-shadow: 0 calc(0.6 * var(--u)) calc(2 * var(--u)) rgba(0, 0, 0, 0.5);
		color: #fff3e0;
		text-align: center;
	}
	.tag {
		display: inline-block;
		padding: calc(0.15 * var(--u)) calc(0.8 * var(--u));
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe08a, #f2a91c);
		color: #3a0f28;
		font-weight: 900;
		font-size: calc(0.85 * var(--u));
		letter-spacing: 0.14em;
	}
	h2 {
		margin: calc(0.5 * var(--u)) 0 calc(1 * var(--u));
		font-size: calc(1.8 * var(--u));
	}
	dl {
		margin: 0;
		padding: calc(0.6 * var(--u)) calc(1 * var(--u));
		border-radius: calc(0.7 * var(--u));
		background: rgba(0, 0, 0, 0.3);
		text-align: left;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: calc(1 * var(--u));
		padding: calc(0.5 * var(--u)) calc(0.4 * var(--u));
		font-size: calc(1 * var(--u));
	}
	dl div.strong {
		margin: calc(0.2 * var(--u)) 0;
		border-radius: calc(0.4 * var(--u));
		background: rgba(255, 255, 255, 0.06);
		font-size: calc(1.15 * var(--u));
	}
	dt {
		color: rgba(255, 243, 224, 0.72);
	}
	dd {
		margin: 0;
		font-weight: 800;
		text-align: right;
	}
	dd.gold {
		color: #ffd25a;
	}
	dd.green {
		color: #4fe08a;
	}
	hr {
		margin: calc(0.3 * var(--u)) 0;
		border: none;
		border-top: 1px solid rgba(255, 255, 255, 0.12);
	}
	button {
		margin-top: calc(1.2 * var(--u));
		width: 100%;
		padding: calc(0.8 * var(--u));
		border: none;
		border-radius: calc(0.7 * var(--u));
		background: linear-gradient(180deg, #ffe08a 0%, #f2a91c 60%, #d9800f 100%);
		color: #3a0f28;
		font: inherit;
		font-size: calc(1.3 * var(--u));
		font-weight: 900;
		cursor: pointer;
	}
	.note {
		margin: calc(0.8 * var(--u)) 0 0;
		font-size: calc(0.8 * var(--u));
		color: rgba(255, 243, 224, 0.6);
	}
	.again {
		--u: clamp(8px, min(2.6vw, 3.6vh), 15px);
		max-width: calc(100vw - 16px);
		box-sizing: border-box;
		position: fixed;
		z-index: 900;
		top: calc(0.6 * var(--u));
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: calc(0.6 * var(--u));
		padding: calc(0.4 * var(--u)) calc(1 * var(--u));
		border-radius: 999px;
		background: rgba(58, 15, 40, 0.88);
		border: 2px solid #f2a91c;
		font-family: proxima-nova, 'Trebuchet MS', Arial, sans-serif;
		font-size: calc(1 * var(--u));
		font-weight: 700;
	}
	.info {
		color: #fff3e0;
		white-space: nowrap;
	}
	/*
	 * Popout S (400 × 225) et autres écrans bas : la fenêtre passe en deux
	 * colonnes et se resserre, le bouton reste visible sans défiler.
	 */
	@media (max-height: 340px) {
		.card {
			width: min(calc(46 * var(--u)), 100%);
			padding: calc(0.7 * var(--u)) calc(1 * var(--u));
		}
		h2 {
			margin: calc(0.2 * var(--u)) 0 calc(0.4 * var(--u));
			font-size: calc(1.25 * var(--u));
		}
		dl {
			display: grid;
			grid-template-columns: 1fr 1fr;
			column-gap: calc(1 * var(--u));
			padding: calc(0.3 * var(--u)) calc(0.6 * var(--u));
		}
		dl div {
			padding: calc(0.25 * var(--u)) calc(0.3 * var(--u));
			font-size: calc(0.9 * var(--u));
		}
		dl div.strong {
			font-size: calc(0.95 * var(--u));
		}
		hr {
			display: none;
		}
		button {
			margin-top: calc(0.5 * var(--u));
			padding: calc(0.45 * var(--u));
			font-size: calc(1.1 * var(--u));
		}
		.note {
			margin-top: calc(0.3 * var(--u));
			font-size: calc(0.7 * var(--u));
		}
	}
	.again button {
		white-space: nowrap;
		margin: 0;
		width: auto;
		padding: calc(0.3 * var(--u)) calc(0.9 * var(--u));
		border-radius: 999px;
		font-size: calc(1 * var(--u));
	}
</style>
