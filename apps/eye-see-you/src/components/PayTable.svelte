<script lang="ts">
	import { stateBet } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import { GoGoldInfoCard } from 'gogold-ui';

	import config from '../game/config';
	import { word } from '../game/wording';

	/**
	 * Table de gains — contenu de la modale Stake `payTable`. Valeurs lues dans
	 * `config.ts`, projection du `config_fe` du Math : rien n'est recopié à la
	 * main. SQUELETTE : table PROVISOIRE du sample, illustrations à venir.
	 *
	 * Chaque gain est donné en multiple de la mise ET en montant pour la mise en
	 * cours.
	 */
	type Paying = 'H1' | 'H2' | 'H3' | 'H4' | 'L1' | 'L2' | 'L3' | 'L4';
	const SECTIONS: { title: string; symbols: Paying[] }[] = [
		{ title: 'High symbols', symbols: ['H1', 'H2', 'H3', 'H4'] },
		{ title: 'Low symbols', symbols: ['L1', 'L2', 'L3', 'L4'] },
	];
	const LENGTHS = [5, 4, 3];

	const payOf = (symbol: Paying, length: number) => {
		const entry = config.symbols[symbol].paytable.find((row) => String(length) in row);
		return entry ? Number(Object.values(entry)[0]) : 0;
	};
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
						<th>{symbol}</th>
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
	td span {
		display: block;
		font-size: calc(0.8 * var(--u));
		color: var(--gg-muted);
	}
</style>
