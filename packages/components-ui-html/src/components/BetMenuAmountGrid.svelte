<script lang="ts">
	import { OptionsGrid } from 'components-shared';
	import { stateBet, stateConfig } from 'state-shared';

	import BaseIcon from './BaseIcon.svelte';
	import BaseButtonContent from './BaseButtonContent.svelte';
	import { i18nDerived } from '../i18n/i18nDerived';

	// [DIVERGENCE GOGOLD] Toutes les mises de la session, sans plafond de 15 / 18
	// boutons : la grille est dans une zone qui défile (`BaseScrollable`).
	const options = $derived(
		[...stateConfig.betMenuOptions]
			.sort((a, b) => a - b)
			.filter((value, index, array) => array.indexOf(value) === index),
	); // sans doublon, du plus petit au plus grand (MAX en dernier)

	const isMaxValue = (value: number) => value === options[options.length - 1];
	// [DIVERGENCE GOGOLD] Montants courts, pour que chaque bouton reste lisible
	// en petite fenêtre : « 3 » et non « 3.00 », « 1.5K » et non « 1.50K ». Les
	// mises sous le centime (BTC) gardent leurs décimales — `toFixed(2)` les
	// affichait « 0.00 ». La mise exacte, avec sa devise, est au-dessus (− / +).
	const trim = (value: number, digits: number) => value.toFixed(digits).replace(/\.?0+$/, '');
	const formatValue = (value: number) => {
		const amount = Math.abs(value);
		if (amount >= 1000000) return `${trim(amount / 1000000, 2)}M`;
		if (amount >= 1000) return `${trim(amount / 1000, 2)}K`;
		if (Number.isInteger(amount)) return String(amount);
		if (amount >= 0.01) return amount.toFixed(2);
		return trim(amount, 8);
	};
</script>

<OptionsGrid
	value={stateBet.betAmount}
	{options}
	onchange={(value) => (stateBet.betAmount = value)}
>
	{#snippet option({ option })}
		<BaseIcon
			width="100%"
			height="2rem"
			border={option === stateBet.betAmount ? '2px white solid' : '2px black solid'}
		/>
		<BaseButtonContent>
			<span style="font-size: 1rem;"
				>{isMaxValue(option) ? i18nDerived.max() : formatValue(option)}</span
			>
		</BaseButtonContent>
	{/snippet}
</OptionsGrid>
