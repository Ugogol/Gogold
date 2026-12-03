<script lang="ts">
	import { GoGoldInfoCard } from 'gogold-ui';

	import config from '../game/config';
	import { word } from '../game/wording';

	/**
	 * Règles du jeu — contenu de la modale Stake `gameRules`. Chaque chiffre vient
	 * de `config.ts`, donc du Math. Le texte DÉCRIT les règles, il n'en applique
	 * aucune.
	 *
	 * SQUELETTE : seules les règles déjà jouées sont écrites (voies, Scatters,
	 * achats). Braise, Scission et Contrechamp s'ajouteront avec leur Math.
	 * RTP et gain maximal : à revérifier contre les publish files à chaque
	 * génération (règle Engine #25).
	 */
	const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
	const times = (value: number) => `${value.toLocaleString('en-US')}×`;
	const modes = config.betModes;
	const theBet = $derived(word('the bet', 'the play amount'));

	const BUYS = [
		{ name: 'Éveil', mode: modes.eveil, scatters: 3, spins: 8 },
		{ name: 'Convergence', mode: modes.convergence, scatters: 4, spins: 8 },
		{ name: 'Éclipse', mode: modes.eclipse, scatters: 5, spins: 6 },
	];

	/** Chaque commande de la barre GoGold (règle Engine #235). */
	const CONTROLS = $derived([
		{ name: 'Spin', text: 'Starts a spin. During a spin, press it again to stop the reels. During autoplay, it stops autoplay. The space bar does the same.' },
		{ name: '− / +', text: `Lowers or raises ${theBet} one level at a time.` },
		{ name: word('Bet field', 'Play amount field'), text: word('Opens the list of all available bets.', 'Opens the list of all available play amounts.') },
		{ name: 'Autoplay', text: 'Opens the autoplay panel. Choose the number of rounds and optional limits, then start.' },
		{ name: 'Turbo', text: 'Speeds up the animations. Press again to return to normal speed.' },
		{ name: word('Buy', 'Get Bonus'), text: word('Opens the Bonus panel, where available. A purchase always asks for confirmation.', 'Opens the Bonus panel, where available. Starting a Bonus always asks for confirmation.') },
		{ name: 'Menu', text: word('Opens these rules, the paytable, the sound settings and full screen.', 'Opens these rules, the win table, the sound settings and full screen.') },
		{ name: 'Sound', text: 'Turns all game sounds on or off.' },
		{ name: 'Full screen', text: 'Shows the game in full screen, where the browser allows it.' },
		{ name: 'Close (×)', text: 'Closes the current panel. The Escape key does the same.' },
	]);
</script>

<GoGoldInfoCard title="Game rules">
	<h2>Ways</h2>
	<p>
		The grid has 5 columns and 5 rows. A way needs the same symbol in columns 1, 2 and 3, on any row,
		and continues into columns 4 and 5 while the symbol is there. Each way {word('pays', 'wins')} once, at
		its full length. Every combination of positions is a separate way.
	</p>

	<h2>Free Spins</h2>
	<p>
		3, 4 or 5 Scatters anywhere on the grid start Free Spins. The number of Scatters sets the level of
		the Bonus.
	</p>
	<table>
		<thead><tr><th>Scatters</th><th>Bonus</th><th>Free Spins</th></tr></thead>
		<tbody>
			{#each BUYS as buy (buy.name)}
				<tr><td>{buy.scatters}</td><td>{buy.name}</td><td>{buy.spins}</td></tr>
			{/each}
		</tbody>
	</table>

	<h2>{word('Bonus Buy', 'Bonus Features')}</h2>
	<p>
		Each Bonus can also be {word('bought', 'started')} from the {word('Buy', 'Bonus')} panel, after a confirmation.
	</p>
	<table>
		<tbody>
			{#each BUYS as buy (buy.name)}
				<tr><td>{buy.name}</td><td>{times(buy.mode.cost)} {theBet}</td></tr>
			{/each}
		</tbody>
	</table>

	<h2>Controls</h2>
	<dl>
		{#each CONTROLS as control (control.name)}
			<div><dt>{control.name}</dt><dd>{control.text}</dd></div>
		{/each}
	</dl>

	<h2>Game information</h2>
	<dl>
		<div><dt>Return to player</dt><dd>{percent(modes.base.rtp)}</dd></div>
		{#each BUYS as buy (buy.name)}
			<div><dt>{buy.name} RTP</dt><dd>{percent(buy.mode.rtp)}</dd></div>
		{/each}
		<div><dt>Maximum win</dt><dd>{times(modes.base.max_win)} {theBet}</dd></div>
	</dl>
	<p class="note">
		The total win of a round is capped at {times(modes.base.max_win)} {theBet}, in every mode. When it is
		reached, the round ends immediately, including any remaining Free Spins.
	</p>
	<p class="note">
		Malfunction voids all {word('pays', 'wins')} and plays. A consistent internet connection is required. In the event
		of a disconnection, reload the game to finish any uncompleted rounds. The expected return is
		calculated over many plays. The game display is not representative of any physical device and is
		for illustrative purposes only. Winnings are settled according to the amount received from the
		Remote Game Server and not from events within the web browser. TM and © 2026 Gogold. TM and ©
		2026 Engine.
	</p>
</GoGoldInfoCard>

<style>
	h2 {
		margin: calc(1.4 * var(--u)) 0 calc(0.5 * var(--u));
		font-size: calc(1.3 * var(--u));
	}
	p {
		line-height: 1.5;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		margin: calc(0.4 * var(--u)) 0;
	}
	th,
	td {
		padding: calc(0.4 * var(--u)) calc(0.6 * var(--u));
		border-bottom: 1px solid var(--gg-line);
		text-align: left;
	}
	dl div {
		display: grid;
		grid-template-columns: 30% 1fr;
		gap: calc(0.8 * var(--u));
		padding: calc(0.4 * var(--u)) 0;
		border-bottom: 1px solid var(--gg-line);
	}
	dt {
		font-weight: 700;
	}
	dd {
		margin: 0;
	}
	.note {
		color: var(--gg-muted);
		font-size: calc(0.9 * var(--u));
	}
</style>
