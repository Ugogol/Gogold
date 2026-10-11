<script lang="ts">
	import GameInfoCard from './GameInfoCard.svelte';
	import config, { GAME_RULES, MAX_CELL_MULTIPLIER, WILD_MAX_CHARGE } from '../game/config';
	import { word } from '../game/wording';

	/**
	 * Règles du jeu — contenu de la modale Stake `gameRules`.
	 *
	 * Chaque chiffre vient de `config.ts`, lui-même aligné sur la configuration
	 * du Math (`game_config.py`, `config_fe`). Le texte DÉCRIT les règles ; il
	 * n'en applique aucune. Les illustrations sont celles du pack, servies
	 * depuis les assets runtime du jeu.
	 *
	 * ⚠️ RTP et gain maximal sont des données de certification : à revérifier
	 * contre les publish files à chaque nouvelle génération du Math.
	 */
	const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
	const times = (value: number) => `${value.toLocaleString('en-US')}×`;

	const base = config.betModes.base;
	const bonus = config.betModes.bonus;
	const superBonus = config.betModes.super_bonus;
	const ui = (name: string) => `./assets/sprites/ui/${name}.webp`;
	const symbol = (name: string) => `./assets/sprites/paytable/${name}.webp`;

	/** « the bet » / « the play amount » selon la session (vocabulaire social). */
	const theBet = $derived(word('the bet', 'the play amount'));

	/** Chaque commande de l'interface, telle que le joueur la voit. */
	const CONTROLS = $derived([
		{ name: 'Spin', text: 'Starts a spin. During a spin, press it again to stop the reels and speed up the rest of the round; during autoplay, it stops autoplay. Space bar: same as Spin; hold it to spin continuously.' },
		{ name: word('Bet − / +', 'Play amount − / +'), text: `Lowers or raises ${theBet} one level at a time.` },
		{ name: word('Bet field', 'Play amount field'), text: word('Tap the bet amount to open the list of all available bets.', 'Tap the play amount to open the list of all available play amounts.') },
		{ name: 'Autoplay', text: 'Opens the autoplay panel: choose the number of rounds and optional limits, then start.' },
		{ name: 'Turbo', text: 'Speeds up the animations. Press again to return to normal speed.' },
		{ name: word('Buy Bonus', 'Get Bonus'), text: word('Opens the Bonus Buy panel, where available. A purchase always asks for confirmation.', 'Opens the Bonus panel, where available. Starting a bonus always asks for confirmation.') },
		{ name: 'Menu', text: word('Opens the pay table, these rules and the settings.', 'Opens the win table, these rules and the settings.') },
		{ name: 'Sound', text: 'Turns all game sounds on or off.' },
		{ name: 'Settings', text: 'Adjusts the master, music and sound effect volumes.' },
		{ name: 'Close (×)', text: 'Closes the current panel. Escape key: same.' },
	]);

	/** Teintes de la rampe des anneaux (`MULTIPLIER_BADGE.colorStops`), en CSS. */
	const RING_STEPS = [
		{ label: '×2', color: '#5fd36a' },
		{ label: '×16', color: '#ffd23f' },
		{ label: '×256', color: '#ff8a2a' },
		{ label: `×${MAX_CELL_MULTIPLIER}`, color: '#ff3216' },
	];
</script>

<GameInfoCard header="rules-header">
	<section>
		<div class="art cluster">
			{#each [0, 1, 2, 3] as index (index)}
				<img src={symbol('H1')} alt="" />
			{/each}
		</div>
		<div>
			<h2>Clusters & cascades</h2>
			<p>
				The game is played on a <strong>5×5 grid</strong>. Clusters of
				<strong>{GAME_RULES.minClusterSize} or more</strong> identical symbols touching horizontally or
				vertically {word('pay', 'win')}. Winning symbols disappear, new symbols fall in, and the cascade goes on as long
				as new clusters form.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><img src={symbol('W')} alt="Wild" /></div>
		<div>
			<h2>Wild & charge</h2>
			<p>
				The <strong>Wild</strong> substitutes for every paying symbol. After each cascade it joins a cell
				of the cluster it helped to complete and gains <strong>one charge</strong> — at most one per
				cascade. Each charge opens a bud of the charge meter.
			</p>
			<p>
				With <strong>{WILD_MAX_CHARGE} charges</strong>, the Bonus starts — once the spin has finished,
				never in the middle of a cascade. The rare <strong>Super Wild</strong> charges the same way and
				leads to the <strong>Super Bonus</strong>.
			</p>
		</div>
	</section>

	<section>
		<div class="art buds">
			{#each Array.from({ length: WILD_MAX_CHARGE }, (_, i) => i) as index (index)}
				<img src={ui(index < 3 ? 'bud-open' : 'bud-closed')} alt="" />
			{/each}
		</div>
		<div>
			<h2>Charge meter</h2>
			<p>
				The meter hanging from the vine shows the Wild's charge: one bud per charge. When the fourth bud
				opens, the Bonus is on its way.
			</p>
		</div>
	</section>

	<section>
		<div class="art rings">
			{#each RING_STEPS as step (step.label)}
				<span class="ring" style={`--ring:${step.color}`}>
					<i></i>
					<b>{step.label}</b>
				</span>
			{/each}
		</div>
		<div>
			<h2>Cell multipliers</h2>
			<p>
				Every cell that takes part in a win becomes a multiplier cell: <strong>×2</strong> the first
				time, then <strong>doubling</strong> with each further win, up to
				<strong>×{MAX_CELL_MULTIPLIER.toLocaleString('en-US')}</strong>. Its ring turns from green to
				flame red as it grows. Multipliers reset at the start of every base game spin.
			</p>
		</div>
	</section>

	<h2 class="powers-title">Wild powers — during Free Spins</h2>
	<p class="center">On a Free Spin without a win, the Wild may unleash one power.</p>
	<div class="powers">
		<article>
			<img src={ui('rage-start')} alt="Rage" />
			<h3>Rage</h3>
			<p>The Wild moves to the centre and the whole grid is renewed around it.</p>
		</article>
		<article>
			<img src={ui('snake-start')} alt="Wild Surf" />
			<h3>Wild Surf</h3>
			<p>
				The Wild surfs {GAME_RULES.snakeLength[0]} to {GAME_RULES.snakeLength[1]} cells across the grid and
				turns every cell it crosses into the same symbol.
			</p>
		</article>
		<article>
			<img src={ui('split-start')} alt="Wild Split" />
			<h3>Wild Split</h3>
			<p>{GAME_RULES.splitWilds} temporary Wilds appear for the rest of the spin.</p>
		</article>
	</div>

	<section>
		<div class="art"><img src={ui('bud-open')} alt="" /></div>
		<div>
			<h2>Free Spins</h2>
			<p>
				The Bonus awards <strong>{GAME_RULES.freeSpins} Free Spins</strong>. Cell multipliers are kept
				from the triggering spin and are <strong>never reset</strong> during the Bonus. Charging the
				Wild {WILD_MAX_CHARGE} times again awards <strong>{GAME_RULES.retriggerSpins} more spins</strong>,
				granted once the spin is over. In the <strong>Super Bonus</strong>, every cell multiplier is
				<strong>doubled</strong> as the Free Spins start — a ×16 becomes ×32, an empty cell starts at ×2 —
				and the Super Wild stays on the grid for the whole Bonus.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><img src={ui('super-wild')} alt="" /></div>
		<div>
			<h2>{word('Bonus Buy', 'Bonus Features')}</h2>
			<p>
				Where available, the <strong>Bonus</strong> can be {word('bought', 'instantly triggered')} for
				<strong>{times(bonus.cost)} {theBet}</strong> and the <strong>Super Bonus</strong> for
				<strong>{times(superBonus.cost)} {theBet}</strong>.
			</p>
			<p>
				{word('A buy', 'Each one')} plays one special spin: a <strong>Wild</strong> — a <strong>Super Wild</strong> for the
				Super Bonus — is placed on the grid and is guaranteed to charge
				<strong>{WILD_MAX_CHARGE} times</strong> during that spin. Its wins {word('are paid', 'count')}, then the
				{GAME_RULES.freeSpins} Free Spins start. Availability depends on your jurisdiction.
			</p>
		</div>
	</section>

	<!-- Guide des commandes : chaque bouton de l'interface (règle Engine #235). -->
	<h2 class="center facts-title">Controls</h2>
	<dl class="controls">
		{#each CONTROLS as control (control.name)}
			<div>
				<dt>{control.name}</dt>
				<dd>{control.text}</dd>
			</div>
		{/each}
	</dl>

	<h2 class="center facts-title">Game information</h2>
	<dl class="facts">
		<div><dt>Return to player</dt><dd>{percent(base.rtp)}</dd></div>
		<div><dt>{word('RTP — Bonus Buy', 'RTP — Bonus')}</dt><dd>{percent(bonus.rtp)}</dd></div>
		<div><dt>{word('RTP — Super Bonus Buy', 'RTP — Super Bonus')}</dt><dd>{percent(superBonus.rtp)}</dd></div>
		<div><dt>Maximum win</dt><dd>{times(base.max_win)} {theBet}</dd></div>
	</dl>
	<p class="note">
		The total win of a round is capped at {times(base.max_win)} {theBet}. When the maximum win is
		reached, the round ends immediately, including any remaining Free Spins.
	</p>
	<!-- Mention légale générale (règle Engine #185). -->
	<p class="note">
		Malfunction voids all {word('pays', 'wins')} and plays. A consistent internet connection is required. In the event
		of a disconnection, reload the game to finish any uncompleted rounds. The expected return is
		calculated over many plays. The game display is not representative of any physical device and is
		for illustrative purposes only. Winnings are settled according to the amount received from the
		Remote Game Server and not from events within the web browser. TM and © 2026 Gogold.
	</p>
</GameInfoCard>

<style>
	section {
		display: grid;
		grid-template-columns: calc(9 * var(--u)) 1fr;
		gap: calc(1.2 * var(--u));
		align-items: center;
		padding: calc(1 * var(--u)) 0;
		border-bottom: calc(0.15 * var(--u)) dashed #f0c4a6;
	}
	@media (max-width: 560px) {
		section {
			grid-template-columns: 1fr;
			text-align: center;
		}
	}
	h2 {
		margin: 0 0 calc(0.4 * var(--u));
		font-size: calc(1.35 * var(--u));
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #8a1c4f;
	}
	h3 {
		margin: calc(0.3 * var(--u)) 0;
		font-size: calc(1.15 * var(--u));
		color: #8a1c4f;
	}
	p {
		margin: 0 0 calc(0.5 * var(--u));
		font-size: calc(1.05 * var(--u));
		line-height: 1.5;
	}
	.center {
		text-align: center;
	}
	.art {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: calc(0.3 * var(--u));
	}
	.art img {
		width: calc(7 * var(--u));
		height: calc(7 * var(--u));
		object-fit: contain;
	}
	.cluster {
		display: grid;
		grid-template-columns: repeat(2, calc(4 * var(--u)));
		gap: calc(0.15 * var(--u));
		justify-content: center;
	}
	.cluster img {
		width: calc(4 * var(--u));
		height: calc(4 * var(--u));
	}
	.buds {
		flex-wrap: nowrap;
		gap: 0;
	}
	.buds img {
		width: calc(2.3 * var(--u));
		height: calc(3.6 * var(--u));
		object-fit: cover;
	}
	.rings {
		display: grid;
		grid-template-columns: repeat(2, calc(4 * var(--u)));
		justify-content: center;
	}
	.ring {
		position: relative;
		width: calc(4 * var(--u));
		height: calc(4 * var(--u));
		display: grid;
		place-items: center;
	}
	/* L'anneau runtime est gris clair, teinté par le jeu : ici la couleur du
	   palier est découpée à sa silhouette. */
	.ring i {
		position: absolute;
		inset: 0;
		background: var(--ring);
		-webkit-mask: url('./assets/sprites/ui/multiplier-ring.webp') center / contain no-repeat;
		mask: url('./assets/sprites/ui/multiplier-ring.webp') center / contain no-repeat;
	}
	.ring b {
		position: relative;
		font-size: calc(0.8 * var(--u));
		color: #531936;
	}
	.powers-title {
		text-align: center;
		margin-top: calc(1.4 * var(--u));
	}
	.powers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(calc(13 * var(--u)), 1fr));
		gap: calc(1 * var(--u));
		padding-bottom: calc(1 * var(--u));
		border-bottom: calc(0.15 * var(--u)) dashed #f0c4a6;
	}
	.powers article {
		background: #fff8ee;
		border: calc(0.15 * var(--u)) solid #f3c3a3;
		border-radius: calc(1.2 * var(--u));
		padding: calc(0.8 * var(--u));
		text-align: center;
	}
	.powers img {
		width: calc(9 * var(--u));
		height: calc(9 * var(--u));
		object-fit: contain;
	}
	.controls {
		display: grid;
		gap: calc(0.5 * var(--u));
		margin: calc(0.6 * var(--u)) 0 calc(1 * var(--u));
	}
	.controls div {
		display: grid;
		grid-template-columns: calc(9 * var(--u)) 1fr;
		gap: calc(0.8 * var(--u));
		align-items: baseline;
		padding: calc(0.4 * var(--u)) 0;
		border-bottom: calc(0.1 * var(--u)) dashed #f0c4a6;
	}
	.controls dt {
		font-weight: 900;
		color: #8a1c4f;
	}
	.controls dd {
		margin: 0;
		font-size: calc(1 * var(--u));
		line-height: 1.45;
	}
	@media (max-width: 560px) {
		.controls div {
			grid-template-columns: 1fr;
			gap: calc(0.1 * var(--u));
		}
	}
	.facts-title {
		margin-top: calc(1.2 * var(--u));
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(calc(12 * var(--u)), 1fr));
		gap: calc(0.8 * var(--u));
		margin: calc(0.6 * var(--u)) 0 calc(1 * var(--u));
	}
	.facts div {
		background: #fff8ee;
		border: calc(0.15 * var(--u)) solid #f3c3a3;
		border-radius: calc(1 * var(--u));
		padding: calc(0.7 * var(--u));
		text-align: center;
	}
	.facts dt {
		font-size: calc(0.85 * var(--u));
		text-transform: uppercase;
		letter-spacing: 0.06em;
		opacity: 0.75;
	}
	.facts dd {
		margin: calc(0.2 * var(--u)) 0 0;
		font-size: calc(1.5 * var(--u));
		font-weight: 900;
		color: #8a1c4f;
	}
	.note {
		font-size: calc(0.85 * var(--u));
		opacity: 0.75;
		text-align: center;
	}
</style>
