<script lang="ts">
	import { GoGoldInfoCard } from 'gogold-ui';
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
	const spinX32 = config.betModes.spin_x32;
	const wildSpins = config.betModes.wild_spins;
	const ui = (name: string) => `./assets/sprites/ui/${name}.webp`;
	const symbol = (name: string) => `./assets/sprites/paytable/${name}.webp`;

	/** « the bet » / « the play amount » selon la session (vocabulaire social). */
	const theBet = $derived(word('the bet', 'the play amount'));

	/** Chaque commande de l'interface, telle que le joueur la voit. */
	const CONTROLS = $derived([
		{ name: 'Spin', text: 'Starts a spin. During a spin, press it again to stop the reels and speed up the rest of the round. During autoplay, it stops autoplay. The space bar does the same, and holding it spins continuously.' },
		{ name: '− / +', text: `Lowers or raises ${theBet} one level at a time (computer and tablet).` },
		{ name: word('Bet field', 'Play amount field'), text: word('Tap the BET amount to open the list of all available bets.', 'Tap the PLAY amount to open the list of all available play amounts.') },
		{ name: 'Autoplay', text: 'Opens the autoplay panel. Choose the number of rounds and optional limits, then start. While autoplay runs, it shows the rounds left. Press it to stop.' },
		{ name: 'Turbo', text: 'Speeds up the animations. Press again to return to normal speed.' },
		{ name: word('Buy', 'Get Bonus'), text: word('Opens the panel, where available. Switch the spin modes on or off, or buy a Bonus. A Bonus purchase always asks for confirmation.', 'Opens the panel, where available. Switch the spin modes on or off, or start a Bonus. Starting a Bonus always asks for confirmation.') },
		{ name: 'Menu', text: word('Opens these rules, the paytable, the sound settings and full screen.', 'Opens these rules, the win table, the sound settings and full screen.') },
		{ name: 'Settings (phone)', text: word('Opens Turbo, sound, sound settings, the paytable and these rules.', 'Opens Turbo, sound, sound settings, the win table and these rules.') },
		{ name: 'Sound', text: 'Turns all game sounds on or off.' },
		{ name: 'Sound settings', text: 'Adjusts the master, music and sound effect volumes.' },
		{ name: 'Full screen', text: 'Shows the game in full screen, where the browser allows it. Press again to leave.' },
		{ name: word('× on the bet field', '× on the play field'), text: word('Shown while a spin mode is on, with the mode and its price per spin. Turns the spin mode off.', 'Shown while a spin mode is on, with the mode and its amount per spin. Turns the spin mode off.') },
		{ name: 'Close (×)', text: 'Closes the current panel. The Escape key does the same.' },
	]);

	/** Quatre paliers des cases v8, tels qu'en jeu (pack des multiplicateurs). */
	const CELL_STEPS = [2, 16, 256, MAX_CELL_MULTIPLIER];
</script>

<GoGoldInfoCard title="Game rules">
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
				The <strong>Wild</strong> substitutes for every {word('paying', 'regular')} symbol. After each cascade it joins a cell
				of the cluster it helped to complete and gains <strong>one charge</strong>, never more than one per
				cascade. Each charge opens a bud of the charge meter.
			</p>
			<p>
				With <strong>{WILD_MAX_CHARGE} charges</strong>, the Bonus starts once the spin has finished,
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
		<div class="art cells">
			{#each CELL_STEPS as step (step)}
				<img src={ui(`multiplier-cell-x${step}`)} alt={`×${step.toLocaleString('en-US')} cell`} />
			{/each}
		</div>
		<div>
			<h2>Cell multipliers</h2>
			<p>
				Every cell that takes part in a win becomes a multiplier cell. It starts at <strong>×2</strong> the first
				time, then <strong>doubling</strong> with each further win, up to
				<strong>×{MAX_CELL_MULTIPLIER.toLocaleString('en-US')}</strong>. Its value shows at the bottom of
				the cell, and its stone changes colour with every doubling, from teal at ×2 to flame red at
				×{MAX_CELL_MULTIPLIER.toLocaleString('en-US')}. Multipliers reset at the start of every base game spin.
			</p>
		</div>
	</section>

	<h2 class="powers-title">Wild powers in Free Spins</h2>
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
				<strong>doubled</strong> as the Free Spins start. A ×16 becomes ×32 and an empty cell starts at ×2.
				The Super Wild stays on the grid for the whole Bonus.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><img src={ui('super-wild')} alt="Super Wild" /></div>
		<div>
			<h2>Super Wild</h2>
			<p>
				The <strong>Super Wild</strong> is a rare form of the Wild. It can appear in the base game in
				place of the Wild. It substitutes for every {word('paying', 'regular')} symbol, moves and charges
				exactly like the Wild, one charge per cascade. With <strong>{WILD_MAX_CHARGE} charges</strong> it
				starts the <strong>Super Bonus</strong> instead of the Bonus.
			</p>
		</div>
	</section>

	<h2 class="center facts-title">Bonus and Super Bonus</h2>
	<p class="center">Both Bonuses play the same way. The only difference is the start of the cell multipliers.</p>
	<table class="compare">
		<thead>
			<tr><th></th><th>Bonus</th><th>Super Bonus</th></tr>
		</thead>
		<tbody>
			<tr><th>Triggered by</th><td>Wild charged {WILD_MAX_CHARGE} times</td><td>Super Wild charged {WILD_MAX_CHARGE} times</td></tr>
			<tr><th>Free Spins</th><td>{GAME_RULES.freeSpins}</td><td>{GAME_RULES.freeSpins}</td></tr>
			<tr><th>Retrigger</th><td>+{GAME_RULES.retriggerSpins} spins</td><td>+{GAME_RULES.retriggerSpins} spins</td></tr>
			<tr><th>Cell multipliers at the start</th><td>Kept from the triggering spin</td><td>Kept from the triggering spin, then <strong>all doubled</strong>. An empty cell starts at ×2</td></tr>
			<tr><th>Cell multipliers during the Free Spins</th><td>Never reset</td><td>Never reset</td></tr>
			<tr><th>Wild on the grid</th><td>The Wild stays for the whole Bonus</td><td>The Super Wild stays for the whole Bonus</td></tr>
			<tr><th>Wild powers</th><td>Rage, Wild Surf, Wild Split</td><td>Rage, Wild Surf, Wild Split</td></tr>
			<tr><th>{word('Buy price', 'Instant trigger')}</th><td>{times(bonus.cost)} {theBet}</td><td>{times(superBonus.cost)} {theBet}</td></tr>
		</tbody>
	</table>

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
				{word('A buy', 'Each one')} plays one special spin. A <strong>Wild</strong> (a <strong>Super Wild</strong> for the
				Super Bonus) is placed on the grid and is guaranteed to charge
				<strong>{WILD_MAX_CHARGE} times</strong> during that spin. Its wins {word('are paid', 'count')}, then the
				{GAME_RULES.freeSpins} Free Spins start. Availability depends on your jurisdiction.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><img src={ui('buy-wild')} alt="" /></div>
		<div>
			<h2>Wild Spins</h2>
			<p>
				In the base game the Wild only appears now and then. Where available, Wild Spins are switched on
				from the {word('Buy', 'Bonus')} panel, after a confirmation. While they are on, each spin {word('costs', 'is played at')}
				<strong>{times(wildSpins.cost)} {theBet}</strong> and always starts with a <strong>Wild</strong> on
				the grid, so the Bonus comes more than <strong>3 times</strong> as often. The game itself is
				unchanged.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><span class="x32">×32</span></div>
		<div>
			<h2>x32 Spins</h2>
			<p>
				Where available, x32 Spins are switched on from the same panel, after a confirmation. While they are on, each spin {word('costs', 'is played at')}
				<strong>{times(spinX32.cost)} {theBet}</strong> and every cell multiplier starts at
				<strong>×32</strong> instead of ×1, then grows as usual with each win. Only clusters
				{word('pay', 'win')}, and most of these spins have none. If the Wild charges {WILD_MAX_CHARGE} times, the
				Bonus starts with the grid as it stands.
			</p>
			<p>
				Both spin modes stay on from one spin to the next, autoplay included, until they are switched off in
				the panel or with the <strong>×</strong> on the {word('bet', 'play amount')} field, which shows the mode
				and its {word('price', 'amount')} per spin while it is on. Only one can be on at a time.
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
		<div><dt>{word('Bonus Buy RTP', 'Bonus RTP')}</dt><dd>{percent(bonus.rtp)}</dd></div>
		<div><dt>{word('Super Bonus Buy RTP', 'Super Bonus RTP')}</dt><dd>{percent(superBonus.rtp)}</dd></div>
		<div><dt>Wild Spins RTP</dt><dd>{percent(wildSpins.rtp)}</dd></div>
		<div><dt>x32 Spins RTP</dt><dd>{percent(spinX32.rtp)}</dd></div>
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
		Remote Game Server and not from events within the web browser. TM and © 2026 Gogold. TM and ©
		2026 Engine.
	</p>
</GoGoldInfoCard>

<style>
	.compare {
		width: 100%;
		margin: calc(0.6 * var(--u)) 0 calc(1.2 * var(--u));
		border-collapse: collapse;
		font-size: calc(1 * var(--u));
	}
	.compare th,
	.compare td {
		padding: calc(0.5 * var(--u)) calc(0.7 * var(--u));
		border-bottom: 1px solid var(--gg-line);
		text-align: left;
		vertical-align: top;
	}
	.compare thead th {
		color: var(--gg-accent, #19c3cf);
		font-size: calc(1.1 * var(--u));
	}
	.compare tbody th {
		width: 30%;
		font-weight: 700;
	}
	section {
		display: grid;
		grid-template-columns: calc(9 * var(--u)) 1fr;
		gap: calc(1.2 * var(--u));
		align-items: center;
		padding: calc(1 * var(--u)) 0;
		border-bottom: 1px solid var(--gg-line);
	}
	@media (max-width: 560px) {
		section {
			grid-template-columns: 1fr;
			text-align: center;
		}
	}
	h2 {
		margin: 0 0 calc(0.4 * var(--u));
		font-size: calc(1.5 * var(--u));
	}
	h3 {
		margin: calc(0.3 * var(--u)) 0;
		font-size: calc(1.2 * var(--u));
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
	.x32 {
		display: grid;
		place-items: center;
		width: calc(7 * var(--u));
		height: calc(7 * var(--u));
		font: 800 calc(2.4 * var(--u)) / 1 var(--gg-title);
		color: var(--gg-ink);
		text-shadow: 0 0 calc(0.8 * var(--u)) rgba(18, 191, 232, 0.7);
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
	.cells {
		display: grid;
		grid-template-columns: repeat(2, calc(5.4 * var(--u)));
		gap: 0;
		justify-content: center;
		align-content: center;
	}
	.cells img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: contain;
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
		border-bottom: 1px solid var(--gg-line);
	}
	.powers article {
		background: var(--gg-panel);
		border: 1px solid var(--gg-line);
		border-radius: 10px;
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
		border-bottom: 1px solid var(--gg-line);
	}
	.controls dt {
		font: 600 calc(1.05 * var(--u)) / 1.3 var(--gg-name);
		text-transform: uppercase;
		color: var(--gg-ink);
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
		background: var(--gg-panel);
		border: 1px solid var(--gg-line);
		border-radius: 10px;
		padding: calc(0.7 * var(--u));
		text-align: center;
	}
	.facts dt {
		font-size: calc(0.85 * var(--u));
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--gg-muted);
	}
	.facts dd {
		margin: calc(0.2 * var(--u)) 0 0;
		font-size: calc(1.5 * var(--u));
		font-weight: 700;
		color: var(--gg-accent);
	}
	.note {
		font-size: calc(0.85 * var(--u));
		color: var(--gg-muted);
		text-align: center;
	}
</style>
