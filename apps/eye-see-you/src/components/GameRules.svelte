<script lang="ts">
	import { GoGoldInfoCard } from 'gogold-ui';

	import { CHANCE_KEY, createBetModeMeta, FACEAFACE_TITLE } from '../game/betModes';
	import { BONUS_TIERS } from '../game/bonusTiers';
	import config from '../game/config';
	import {
		BASE_POWERS,
		EYE_METER,
		FACEAFACE_POWERS,
		POWER_TITLES,
		STICKY_WILD_MAX_MULTIPLIER,
		TIER_RULES,
	} from '../game/rulesData';
	import type { BonusTier } from '../game/typesBookEvent';
	import { word } from '../game/wording';

	/**
	 * Règles du jeu — contenu de la modale Stake `gameRules`. Le texte DÉCRIT les
	 * règles, il n'en applique aucune. Aucun chiffre ni nom n'est écrit ici :
	 *   `config.ts`      coûts, RTP, gain maximal (projection du `config_fe`) ;
	 *   `bonusTiers.ts`  paliers : nom, free spins, follets, Wilds incrustés ;
	 *   `betModes.ts`    noms des modes ;
	 *   `rulesData.ts`   le reste (multiplicateurs, œil, noms des pouvoirs).
	 *
	 * Illustrations : `sprites/rules/` (glyphes livrés `glyphBraise`,
	 * `glyphScission`, `glyphContrechamp`, DA v2, réduits à 160 px) et les
	 * vignettes de la table des gains.
	 *
	 * ⚠️ RTP et gain maximal : à revérifier contre les publish files à chaque
	 * génération du Math (règle Engine #25).
	 */
	const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
	const times = (value: number) => `${value.toLocaleString('en-US')}×`;
	const mult = (value: number) => `×${value}`;
	/** « ONE POWER AT A TIME » (police du jeu) → « One power at a time ». */
	const sentence = (text: string) => text.charAt(0) + text.slice(1).toLowerCase();
	/** [2, 3, 5] → « ×2, ×3 or ×5 ». */
	const choice = (values: number[]) =>
		`${values.slice(0, -1).map(mult).join(', ')} or ${mult(values[values.length - 1])}`;

	const symbol = (name: string) => `./assets/sprites/paytable/${name}.webp`;
	const glyph = (name: string) => `./assets/sprites/rules/${name}.webp`;

	const modes = config.betModes;
	const maxWin = times(modes.base.max_win);
	const chanceTitle = createBetModeMeta(1)[CHANCE_KEY].text.title;

	const TIERS = (['eveil', 'convergence', 'eclipse'] as BonusTier[]).map((tier) => ({
		tier,
		...BONUS_TIERS[tier],
		...TIER_RULES[tier],
		mode: modes[tier],
	}));
	const TOP_TIER = TIERS[TIERS.length - 1];

	/** « the bet » / « the play amount » selon la session (vocabulaire social). */
	const theBet = $derived(word('the bet', 'the play amount'));

	/**
	 * Exemple de voies : cases gagnantes par colonne (lignes 0 à 4). Le calcul
	 * affiché se déduit du dessin.
	 */
	const WAY_EXAMPLE = [[1, 3], [2], [0, 2, 4], [], []];
	const WAY_COUNTS = WAY_EXAMPLE.map((rows) => rows.length).filter(Boolean);

	const POWERS = [
		{
			power: 'braise',
			text: 'One cell becomes a Wild with a multiplier.',
		},
		{
			power: 'scission',
			text: 'One cell splits in two. It counts twice in every way that crosses it. A Wild can split too.',
		},
		{
			power: 'contrechamp',
			text: 'One symbol in column 5 is marked. Its ways are also read backwards, from column 5 to the left. A way across all 5 columns is never counted twice.',
		},
	] as const;

	/** Tous les modes : coût et RTP. */
	const MODES = [
		{ name: 'Base game', mode: modes.base },
		{ name: chanceTitle, mode: modes.chance },
		...TIERS.map(({ title, mode }) => ({ name: title, mode })),
		{ name: FACEAFACE_TITLE, mode: modes.faceaface },
	];

	/** Chaque commande de l'interface, telle que le joueur la voit (règle Engine #235). */
	const CONTROLS = $derived([
		{ name: 'Spin', text: 'Starts a spin. During a spin, press it again to stop the reels and speed up the rest of the round. During autoplay, it stops autoplay.' },
		{ name: 'Space bar', text: 'Does the same as the Spin button. Hold it to spin again and again, at turbo speed. Let go to stop.' },
		{ name: word('Bet field', 'Play amount field'), text: word('Tap the BET amount to open the list of all available bets.', 'Tap the PLAY amount to open the list of all available play amounts.') },
		{ name: '− / +', text: `Lowers or raises ${theBet} one level at a time (computer and tablet). The slider under the amount does the same.` },
		{ name: 'Autoplay', text: 'Opens the autoplay panel. Choose the number of rounds and optional limits, then start. While it runs, it shows the rounds left. Press it to stop.' },
		{ name: 'Turbo', text: 'Speeds up the animations. Press again to return to normal speed.' },
		{ name: word('Buy', 'Get Bonus'), text: word(`Opens the Bonus panel, where available. Buy a Bonus, or switch ${chanceTitle} on or off. A purchase always asks for confirmation.`, `Opens the Bonus panel, where available. Start a Bonus, or switch ${chanceTitle} on or off. Starting a Bonus always asks for confirmation.`) },
		{ name: word('× on the bet field', '× on the play field'), text: `Shown while ${chanceTitle} is on. Turns it off.` },
		{ name: 'Menu', text: word('Opens these rules, the paytable, the sound settings and full screen.', 'Opens these rules, the win table, the sound settings and full screen.') },
		{ name: 'Settings (phone)', text: word('Opens Turbo, sound, sound settings, the paytable and these rules.', 'Opens Turbo, sound, sound settings, the win table and these rules.') },
		{ name: 'Sound', text: 'Turns all game sounds on or off.' },
		{ name: 'Sound settings', text: 'Sets the master, music and sound effect volumes.' },
		{ name: 'Full screen', text: 'Shows the game in full screen, where the browser allows it. Press again to leave.' },
		{ name: 'Close (×)', text: 'Closes the current panel. The Escape key does the same.' },
	]);
</script>

<GoGoldInfoCard title="Game rules">
	<section>
		<div class="art">
			<div class="ways" aria-hidden="true">
				{#each [0, 1, 2, 3, 4] as row (row)}
					{#each WAY_EXAMPLE as lit, reel (reel)}
						<i class:lit={lit.includes(row)}></i>
					{/each}
				{/each}
			</div>
		</div>
		<div>
			<h2>Ways to win</h2>
			<p>
				The grid has <strong>5 columns and 5 rows</strong>. You win with the same symbol on
				<strong>3, 4 or 5 columns in a row</strong>, starting from the left. The row does not matter.
			</p>
			<p>
				Every path is one way. In this picture there are
				<span class="nowrap">{WAY_COUNTS.join(' × ')} = <strong>{WAY_COUNTS.reduce((a, b) => a * b, 1)} ways</strong></span>. Each way {word('pays', 'wins')} once,
				at its full length. All wins are added up.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><img src={symbol('W')} alt="Wild" /></div>
		<div>
			<h2>Wild</h2>
			<p>
				The <strong>Wild</strong> replaces every symbol except the Scatter. It is not on the reels: only the
				{POWER_TITLES.braise} power brings it. A way needs at least one regular symbol.
			</p>
			<p>
				Each Wild has a multiplier. Wilds on <strong>different columns multiply each other</strong>. If a way
				has a ×3 Wild and a ×5 Wild, its win is multiplied by <strong>15</strong>.
			</p>
		</div>
	</section>

	<h2 class="center block-title">The three powers</h2>
	<p class="center">
		Wisps fly out of the eyes and hit the grid. Each wisp brings one power. Wins are counted after all the
		powers.
	</p>
	<div class="powers">
		{#each POWERS as { power, text } (power)}
			<article>
				<img src={glyph(power)} alt="" />
				<div>
					<h3>{POWER_TITLES[power]}</h3>
					<p>{text}</p>
				</div>
			</article>
		{/each}
	</div>
	<p class="center after">
		<strong>In the base game</strong>, about {Math.round(BASE_POWERS.chance * 100)}% of spins bring wisps:
		{BASE_POWERS.wisps.join(' or ')} wisps with the same power. Wild multipliers are {choice(BASE_POWERS.wildMultipliers)}.
		<strong>In Free Spins</strong>, wisps come on every spin.
	</p>

	<section>
		<div class="art"><img src={symbol('S')} alt="Scatter" /></div>
		<div>
			<h2>Free Spins</h2>
			<p>
				<strong>{TIERS[0].scatters}, {TIERS[1].scatters} or {TIERS[2].scatters} Scatters</strong> anywhere on
				the grid start the Free Spins. More Scatters start a stronger Bonus.
			</p>
		</div>
	</section>
	<table class="tiers">
		<thead>
			<tr><th></th>{#each TIERS as { tier, title } (tier)}<th>{title}</th>{/each}</tr>
		</thead>
		<tbody>
			<tr><th>Scatters</th>{#each TIERS as { tier, scatters } (tier)}<td>{scatters}</td>{/each}</tr>
			<tr><th>Free Spins</th>{#each TIERS as { tier, freeSpins } (tier)}<td>{freeSpins}</td>{/each}</tr>
			<tr><th>Wisps</th>{#each TIERS as { tier, powers } (tier)}<td>{sentence(powers[0])}</td>{/each}</tr>
			<tr><th>Powers</th>{#each TIERS as { tier, powers } (tier)}<td>{sentence(powers[1])}</td>{/each}</tr>
			<tr><th>Sticky Wilds</th>{#each TIERS as { tier, incrustSlots } (tier)}<td>{incrustSlots > 1 ? `Up to ${incrustSlots}` : incrustSlots}</td>{/each}</tr>
			<tr><th>Highest new Wild</th>{#each TIERS as { tier, maxWildMultiplier } (tier)}<td>{mult(maxWildMultiplier)}</td>{/each}</tr>
		</tbody>
	</table>

	<section>
		<div class="art"><img src={symbol('W')} alt="" /></div>
		<div>
			<h2>Sticky Wilds</h2>
			<p>
				In Free Spins, a Wild that is part of a win <strong>stays on its cell</strong> until the Free Spins
				end. Each Bonus has its own limit, shown in the table above. Past this limit, the Wilds with the highest
				multipliers stay.
			</p>
			<p>
				{POWER_TITLES.braise} can hit a sticky Wild again. The new multiplier is <strong>added</strong> to the
				old one: ×5 and ×8 make ×13. The limit is <strong>{mult(STICKY_WILD_MAX_MULTIPLIER)}</strong>.
			</p>
		</div>
	</section>

	<section>
		<div class="art scatters">
			{#each Array.from({ length: EYE_METER.scatters }, (_, i) => i) as index (index)}
				<img src={symbol('S')} alt="" />
			{/each}
		</div>
		<div>
			<h2>Eye meter</h2>
			<p>
				In Free Spins, every Scatter fills the eye by one step. With
				<strong>{EYE_METER.scatters} Scatters</strong> the eye is full. The Bonus moves up to the
				<strong>next level</strong> and you get <strong>+{EYE_METER.tierUpSpins} Free Spins</strong>. Then the
				eye starts again from zero. Sticky Wilds stay.
			</p>
			<p>
				The Bonus can move up <strong>{EYE_METER.maxTierUps} times</strong> at most. {TOP_TIER.title} is the
				highest level. There, each full eye gives <strong>+{EYE_METER.topSpins} Free Spins</strong>.
			</p>
		</div>
	</section>

	<h2 class="center block-title">{word('Bonus Buy', 'Bonus Features')}</h2>
	<p class="center">
		Where available, you can {word('buy', 'start')} a Bonus from the {word('Buy', 'Bonus')} panel, after a
		confirmation. One spin lands the Scatters, then the Free Spins start.
	</p>
	<table class="list">
		<thead>
			<tr><th>Bonus</th><th>Free Spins</th><th>{word('Price', 'Play amount')}</th><th>RTP</th></tr>
		</thead>
		<tbody>
			{#each TIERS as { tier, title, freeSpins, mode } (tier)}
				<tr><th>{title}</th><td>{freeSpins}</td><td>{times(mode.cost)} {theBet}</td><td>{percent(mode.rtp)}</td></tr>
			{/each}
		</tbody>
	</table>

	<section>
		<div class="art"><span class="figure">{times(modes.faceaface.cost)}</span></div>
		<div>
			<h2>{FACEAFACE_TITLE}</h2>
			<p>
				<strong>One spin, all three powers.</strong> It {word('costs', 'is played at')}
				<strong>{times(modes.faceaface.cost)} {theBet}</strong>. {FACEAFACE_POWERS.wisps} wisps hit the grid. Wild
				multipliers go from {mult(FACEAFACE_POWERS.minWildMultiplier)} to
				<strong>{mult(FACEAFACE_POWERS.maxWildMultiplier)}</strong>. There are no Scatters and no Free Spins.
				RTP: {percent(modes.faceaface.rtp)}.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><span class="figure">{times(modes.chance.cost)}</span></div>
		<div>
			<h2>{chanceTitle}</h2>
			<p>
				<strong>The Bonus comes more often.</strong> While it is on, each spin {word('costs', 'is played at')}
				<strong>{times(modes.chance.cost)} {theBet}</strong>. Symbols, powers and wins stay the same. RTP:
				{percent(modes.chance.rtp)}.
			</p>
			<p>
				Switch it on from the {word('Buy', 'Bonus')} panel. It stays on, autoplay included, until you switch it
				off there or with the <strong>×</strong> on the {word('bet', 'play amount')} field.
			</p>
		</div>
	</section>

	<section>
		<div class="art"><span class="figure">{maxWin}</span></div>
		<div>
			<h2>Maximum win</h2>
			<p>
				One round can win up to <strong>{maxWin} {theBet}</strong>, in every mode. When the total win reaches
				this limit, the round <strong>ends at once</strong> and you get {maxWin} {theBet}. Any Free Spins left
				are not played.
			</p>
			<p>
				{word('A bought Bonus has the same limit. It is counted from your bet, not from the price of the Bonus.', 'A Bonus started from the panel has the same limit. It is counted from your base play amount.')}
			</p>
		</div>
	</section>

	<!-- Guide des commandes : chaque bouton de l'interface (règle Engine #235). -->
	<h2 class="center block-title">Controls</h2>
	<dl class="controls">
		{#each CONTROLS as control (control.name)}
			<div>
				<dt>{control.name}</dt>
				<dd>{control.text}</dd>
			</div>
		{/each}
	</dl>

	<h2 class="center block-title">Game information</h2>
	<table class="list">
		<thead>
			<tr><th>Mode</th><th>{word('Cost per round', 'Play amount')}</th><th>Return to player</th><th>Maximum win</th></tr>
		</thead>
		<tbody>
			{#each MODES as { name, mode } (name)}
				<tr><th>{name}</th><td>{times(mode.cost)}</td><td>{percent(mode.rtp)}</td><td>{times(mode.max_win)}</td></tr>
			{/each}
		</tbody>
	</table>
	<p class="note">All values are multiples of {theBet}. Available modes depend on your jurisdiction.</p>
	<!-- Mention légale générale (règle Engine #185), la même que BITE BLOOM. -->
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
	section {
		display: grid;
		grid-template-columns: calc(9 * var(--u)) minmax(0, 1fr);
		gap: calc(1.2 * var(--u));
		align-items: center;
		padding: calc(1 * var(--u)) 0;
		border-bottom: 1px solid var(--gg-line);
		text-align: left;
	}
	h2 {
		margin: 0 0 calc(0.4 * var(--u));
		font-size: calc(1.5 * var(--u));
		line-height: 1.2;
	}
	h3 {
		margin: 0 0 calc(0.3 * var(--u));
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
	.block-title {
		margin-top: calc(1.5 * var(--u));
	}
	.art {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.art img {
		width: calc(7 * var(--u));
		height: calc(7 * var(--u));
		object-fit: contain;
	}
	.scatters img {
		width: calc(3 * var(--u));
		height: calc(3 * var(--u));
	}
	.nowrap {
		white-space: nowrap;
	}
	.figure {
		font: 800 calc(2 * var(--u)) / 1 var(--gg-title);
		color: var(--gg-ink);
		white-space: nowrap;
	}
	/* Exemple de voies : grille 5 × 5, cases gagnantes allumées. */
	.ways {
		display: grid;
		grid-template-columns: repeat(5, calc(1.35 * var(--u)));
		gap: calc(0.2 * var(--u));
	}
	.ways i {
		aspect-ratio: 1;
		border-radius: calc(0.25 * var(--u));
		background: var(--gg-panel);
		border: 1px solid var(--gg-line);
		box-sizing: border-box;
	}
	.ways .lit {
		background: var(--gg-accent);
		border-color: var(--gg-accent);
	}
	.powers {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: calc(1 * var(--u));
		margin: calc(0.8 * var(--u)) 0;
	}
	.powers article {
		background: var(--gg-panel);
		border: 1px solid var(--gg-line);
		border-radius: 10px;
		padding: calc(0.9 * var(--u));
		text-align: center;
	}
	.powers img {
		width: calc(6.5 * var(--u));
		height: calc(6.5 * var(--u));
		object-fit: contain;
	}
	.powers p {
		margin: 0;
		font-size: calc(1 * var(--u));
		line-height: 1.45;
	}
	.after {
		padding-bottom: calc(0.8 * var(--u));
		border-bottom: 1px solid var(--gg-line);
	}
	table {
		width: 100%;
		margin: calc(0.6 * var(--u)) 0 calc(1 * var(--u));
		border-collapse: collapse;
		font-size: calc(1 * var(--u));
	}
	th,
	td {
		padding: calc(0.5 * var(--u)) calc(0.5 * var(--u));
		border-bottom: 1px solid var(--gg-line);
		text-align: center;
		line-height: 1.3;
	}
	thead th {
		color: var(--gg-accent);
	}
	tr > :first-child {
		text-align: left;
		padding-left: 0;
	}
	tbody th {
		font-weight: 700;
	}
	.tiers td {
		width: 26%;
	}
	.controls {
		display: grid;
		margin: calc(0.6 * var(--u)) 0 calc(1 * var(--u));
	}
	.controls div {
		display: grid;
		grid-template-columns: calc(9 * var(--u)) minmax(0, 1fr);
		gap: calc(0.8 * var(--u));
		align-items: baseline;
		padding: calc(0.6 * var(--u)) 0;
		border-bottom: 1px solid var(--gg-line);
		text-align: left;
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
	.note {
		font-size: calc(0.85 * var(--u));
		color: var(--gg-muted);
		text-align: center;
	}
	@media (max-width: 560px) {
		section {
			grid-template-columns: minmax(0, 1fr);
			gap: calc(0.6 * var(--u));
			text-align: center;
		}
		.art img {
			width: calc(5.5 * var(--u));
			height: calc(5.5 * var(--u));
		}
		.scatters img {
			width: calc(4 * var(--u));
			height: calc(4 * var(--u));
		}
		/* Un pouvoir par ligne : glyphe à gauche, texte à droite. */
		.powers {
			grid-template-columns: minmax(0, 1fr);
			gap: calc(0.7 * var(--u));
		}
		.powers article {
			display: grid;
			grid-template-columns: calc(4.6 * var(--u)) minmax(0, 1fr);
			gap: calc(0.9 * var(--u));
			align-items: center;
			text-align: left;
		}
		.powers img {
			width: 100%;
			height: auto;
		}
		table {
			font-size: calc(0.9 * var(--u));
		}
		.tiers td {
			width: 23%;
		}
		th,
		td {
			padding: calc(0.5 * var(--u)) calc(0.25 * var(--u));
		}
		.controls div {
			grid-template-columns: minmax(0, 1fr);
			gap: calc(0.1 * var(--u));
			text-align: center;
		}
	}
	/* Petite fenêtre couchée (popout 400 × 225) : l'illustration passe à gauche,
	   réduite, pour laisser la hauteur au texte. */
	@media (max-width: 560px) and (max-height: 300px) {
		section {
			grid-template-columns: calc(4.8 * var(--u)) minmax(0, 1fr);
			gap: calc(0.9 * var(--u));
			align-items: start;
			text-align: left;
		}
		.art {
			padding-top: calc(0.3 * var(--u));
		}
		.art img {
			width: calc(4.4 * var(--u));
			height: calc(4.4 * var(--u));
		}
		.scatters img {
			width: calc(1.6 * var(--u));
			height: calc(1.6 * var(--u));
		}
		.ways {
			grid-template-columns: repeat(5, calc(0.8 * var(--u)));
			gap: calc(0.15 * var(--u));
		}
		.figure {
			font-size: calc(1.1 * var(--u));
		}
		.controls div {
			text-align: left;
		}
	}
</style>
