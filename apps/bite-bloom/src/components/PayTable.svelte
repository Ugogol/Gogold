<script lang="ts">
	import { stateBet } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import { word } from '../game/wording';

	import GameInfoCard from './GameInfoCard.svelte';
	import config, { GAME_RULES } from '../game/config';
	import { SYMBOL_NAMES } from '../game/constants';

	/**
	 * Table de gains — contenu de la modale Stake `payTable`.
	 *
	 * Les valeurs viennent de `config.ts`, projection du `config_fe` produit par
	 * le Math : rien n'est recopié à la main ici. Les PALIERS de taille de
	 * cluster ne le sont pas non plus — ils sont reconstitués en regroupant les
	 * tailles consécutives où aucun symbole ne change de gain.
	 *
	 * Chaque gain est donné en multiple de la mise ET en montant pour la mise en
	 * cours : c'est ce que le joueur veut savoir — combien il gagne, maintenant.
	 */
	type Paying = 'H1' | 'H2' | 'H3' | 'H4' | 'L1' | 'L2' | 'L3' | 'L4';

	const NAMES = SYMBOL_NAMES;

	const SECTIONS: { title: string; symbols: Paying[] }[] = [
		{ title: 'Premium symbols', symbols: ['H4', 'H3', 'H2', 'H1'] },
		{ title: 'Low symbols', symbols: ['L1', 'L2', 'L3', 'L4'] },
	];
	const PAYING: Paying[] = SECTIONS.flatMap((section) => section.symbols);

	const payOf = (symbol: Paying, size: number) => {
		const entry = config.symbols[symbol].paytable.find((row) => String(size) in row);
		return entry ? Number(Object.values(entry)[0]) : 0;
	};

	const sizes = config.symbols.H1.paytable.map((row) => Number(Object.keys(row)[0]));

	const tiers = sizes.reduce<{ from: number; to: number }[]>((acc, size) => {
		const last = acc[acc.length - 1];
		const same = last && PAYING.every((symbol) => payOf(symbol, size) === payOf(symbol, last.from));
		if (same) last.to = size;
		else acc.push({ from: size, to: size });
		return acc;
	}, []);

	const label = (tier: { from: number; to: number }) =>
		tier.from === tier.to
			? `${tier.from}`
			: tier.to === sizes[sizes.length - 1]
				? `${tier.from}+`
				: `${tier.from}–${tier.to}`;

	const imageFor = (symbol: string) => `./assets/sprites/paytable/${symbol}.webp`;
	const times = (value: number) => `${value.toFixed(2)}×`;
	const money = (value: number) => numberToCurrencyString(value * stateBet.betAmount);
</script>

<GameInfoCard header="paytable-header" title={word('PAY TABLE', 'WIN TABLE')}>
	<p class="lead">
		Clusters of <strong>{GAME_RULES.minClusterSize} or more</strong> identical symbols touching
		horizontally or vertically {word('pay', 'win')}. Amounts shown for your current {word('bet', 'play amount')} of
		<strong>{numberToCurrencyString(stateBet.betAmount)}</strong>, before cell multipliers.
	</p>

	{#each SECTIONS as section (section.title)}
		<h2>{section.title}</h2>
		<div class="grid">
			{#each section.symbols as symbol (symbol)}
				<article>
					<header>
						<img src={imageFor(symbol)} alt={NAMES[symbol]} />
						<span>{NAMES[symbol]}</span>
					</header>
					<table>
						<thead>
							<tr><th>Cluster</th><th>{word('Pays', 'Wins')}</th><th></th></tr>
						</thead>
						<tbody>
							{#each tiers as tier (tier.from)}
								<tr>
									<td class="size">{label(tier)}</td>
									<td class="times">{times(payOf(symbol, tier.from))}</td>
									<td class="money">{money(payOf(symbol, tier.from))}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</article>
			{/each}
		</div>
	{/each}

	<h2>Wild</h2>
	<article class="wild">
		<img src={imageFor('W')} alt={NAMES.W} />
		<p>
			<strong>{NAMES.W}</strong> substitutes for every paying symbol and takes part in every cluster
			it touches. It has no {word('pay', 'win')} of its own — see the game rules for how it charges the Bonus.
		</p>
	</article>
</GameInfoCard>

<style>
	.lead {
		font-size: calc(1.05 * var(--u));
		text-align: center;
		margin: 0 auto calc(0.5 * var(--u));
		max-width: calc(46 * var(--u));
	}
	h2 {
		margin: calc(1.4 * var(--u)) 0 calc(0.7 * var(--u));
		font-size: calc(1.35 * var(--u));
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #8a1c4f;
		border-bottom: calc(0.15 * var(--u)) dashed #f0a07f;
		padding-bottom: calc(0.3 * var(--u));
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(calc(14.5 * var(--u)), 1fr));
		gap: calc(1 * var(--u));
	}
	article {
		background: #fff8ee;
		border: calc(0.15 * var(--u)) solid #f3c3a3;
		border-radius: calc(1.2 * var(--u));
		padding: calc(0.8 * var(--u));
	}
	article header {
		display: flex;
		align-items: center;
		gap: calc(0.7 * var(--u));
		margin-bottom: calc(0.5 * var(--u));
	}
	article header img {
		width: calc(5.5 * var(--u));
		height: calc(5.5 * var(--u));
		flex: none;
		filter: drop-shadow(0 calc(0.2 * var(--u)) calc(0.2 * var(--u)) rgba(83, 25, 54, 0.25));
	}
	article header span {
		font-size: calc(1.15 * var(--u));
		font-weight: 900;
		line-height: 1.15;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: calc(1 * var(--u));
	}
	th {
		font-size: calc(0.75 * var(--u));
		text-transform: uppercase;
		letter-spacing: 0.08em;
		text-align: left;
		opacity: 0.7;
		padding: 0 calc(0.3 * var(--u)) calc(0.2 * var(--u));
	}
	td {
		padding: calc(0.22 * var(--u)) calc(0.3 * var(--u));
	}
	tbody tr:nth-child(odd) {
		background: #fbe8d6;
	}
	.size {
		font-weight: 700;
	}
	.times {
		font-weight: 900;
		text-align: right;
		color: #8a1c4f;
	}
	.money {
		text-align: right;
		opacity: 0.8;
		font-size: calc(0.9 * var(--u));
	}
	.wild {
		display: flex;
		align-items: center;
		gap: calc(1 * var(--u));
	}
	.wild img {
		width: calc(6.5 * var(--u));
		height: calc(6.5 * var(--u));
		flex: none;
	}
	.wild p {
		margin: 0;
		font-size: calc(1.05 * var(--u));
		line-height: 1.45;
	}
</style>
