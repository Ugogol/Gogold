<script lang="ts">
	import { stateBet } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import { GoGoldInfoCard } from 'gogold-ui';

	import config from '../game/config';
	import { SYMBOL_ART } from '../game/constants';
	import { POWER_TITLES, TIER_RULES } from '../game/rulesData';
	import { word } from '../game/wording';

	/**
	 * Table de gains — contenu de la modale Stake `payTable`. Valeurs lues dans
	 * `config.ts`, projection du `config_fe` du Math : rien n'est recopié à la
	 * main. Vignettes : `sprites/paytable/<ID>.webp`
	 * (`scripts/prepare-symbols.py`).
	 *
	 * Chaque gain est donné en multiple de la mise ET en montant pour la mise en
	 * cours.
	 */
	type Paying = 'H1' | 'H2' | 'H3' | 'H4' | 'L1' | 'L2' | 'L3' | 'L4';
	const SECTIONS: { title: string; symbols: Paying[] }[] = [
		{ title: 'High symbols', symbols: ['H1', 'H2', 'H3', 'H4'] },
		{ title: 'Low symbols', symbols: ['L1', 'L2', 'L3', 'L4'] },
	];
	/** « 3, 4 or 5 ». */
	const SCATTER_COUNTS = Object.values(TIER_RULES)
		.map(({ scatters }) => scatters)
		.join(', ')
		.replace(/, (\d+)$/, ' or $1');
	/** Symboles sans gain propre : une phrase chacun. */
	const SPECIALS = [
		{ symbol: 'W', text: `Replaces every symbol except the Scatter. Brought by the ${POWER_TITLES.braise} power, with a multiplier.` },
		{ symbol: 'S', text: `${SCATTER_COUNTS} anywhere start the Free Spins. In Free Spins, Scatters fill the eye meter.` },
	] as const;
	const LENGTHS = [5, 4, 3];

	const payOf = (symbol: Paying, length: number) => {
		const entry = config.symbols[symbol].paytable.find((row) => String(length) in row);
		return entry ? Number(Object.values(entry)[0]) : 0;
	};
	const imageFor = (symbol: string) => `./assets/sprites/paytable/${symbol}.webp`;
	const times = (value: number) => `${value.toFixed(2)}×`;
	const money = (value: number) => numberToCurrencyString(value * stateBet.betAmount);
</script>

<GoGoldInfoCard title={word('Paytable', 'Win table')}>
	<p class="lead">
		A way {word('pays', 'wins')} with the same symbol in columns 1, 2 and 3, on any row, and keeps going
		into columns 4 and 5. It {word('pays', 'wins')} once, at its full length. Amounts shown for your current
		{word('bet', 'play amount')} of <strong>{numberToCurrencyString(stateBet.betAmount)}</strong>.
	</p>

	{#each SECTIONS as section (section.title)}
		<h2>{section.title}</h2>
		<table>
			<thead>
				<tr>
					<th>Symbol</th>
					{#each LENGTHS as length (length)}<th>{length} columns</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each section.symbols as symbol (symbol)}
					<tr>
						<th>
							<div class="symbol">
								<img src={imageFor(symbol)} alt="" />
								<span>{SYMBOL_ART[symbol].name}</span>
							</div>
						</th>
						{#each LENGTHS as length (length)}
							<td>
								<strong>{times(payOf(symbol, length))}</strong>
								<span>{money(payOf(symbol, length))}</span>
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	{/each}

	<h2>Special symbols</h2>
	<dl>
		{#each SPECIALS as { symbol, text } (symbol)}
			<div>
				<dt class="symbol">
					<img src={imageFor(symbol)} alt="" />
					<span>{SYMBOL_ART[symbol].name}</span>
				</dt>
				<dd>{text}</dd>
			</div>
		{/each}
	</dl>
</GoGoldInfoCard>

<style>
	.lead {
		margin: 0 0 calc(1 * var(--u));
		line-height: 1.5;
	}
	h2 {
		margin: calc(1.2 * var(--u)) 0 calc(0.5 * var(--u));
		font-size: calc(1.3 * var(--u));
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: calc(1 * var(--u));
	}
	th,
	td {
		padding: calc(0.45 * var(--u)) calc(0.6 * var(--u));
		border-bottom: 1px solid var(--gg-line);
		text-align: center;
	}
	.symbol {
		display: flex;
		align-items: center;
		gap: calc(0.5 * var(--u));
	}
	.symbol img {
		width: calc(3.2 * var(--u));
		height: calc(3.2 * var(--u));
	}
	dl {
		margin: 0;
	}
	dl div {
		display: grid;
		grid-template-columns: calc(8.5 * var(--u)) minmax(0, 1fr);
		gap: calc(0.8 * var(--u));
		align-items: center;
		padding: calc(0.45 * var(--u)) calc(0.6 * var(--u));
		border-bottom: 1px solid var(--gg-line);
	}
	dt {
		font-weight: 700;
	}
	dd {
		margin: 0;
		line-height: 1.45;
		text-align: left;
	}
	td span {
		display: block;
		font-size: calc(0.8 * var(--u));
		color: var(--gg-muted);
	}
	/* Téléphone : les trois colonnes de gains tiennent sans défiler de côté. */
	@media (max-width: 560px) {
		th,
		td {
			padding: calc(0.45 * var(--u)) calc(0.15 * var(--u));
			font-size: calc(0.92 * var(--u));
		}
		dl div {
			grid-template-columns: calc(7.2 * var(--u)) minmax(0, 1fr);
			padding: calc(0.45 * var(--u)) calc(0.15 * var(--u));
		}
		.symbol {
			gap: calc(0.3 * var(--u));
		}
		.symbol img {
			width: calc(2.6 * var(--u));
			height: calc(2.6 * var(--u));
		}
	}
</style>
