<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BASE/bookEvent',
	});
</script>

<script lang="ts">
	import {
		StoryGameTemplate,
		StoryLocale,
		type TemplateArgs,
		templateArgs,
	} from 'components-storybook';

	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { playBookEvent, playBookEvents } from '../game/utils';
	import book from './data/base_book_cascade';
	import wincapBook from '../dev/generated-books/v14-wincap.json';
	import type { BookEvent } from '../game/typesBookEvent';

	/**
	 * Un bookEvent à la fois, joué par le vrai pipeline.
	 * Organisation reprise du sample `apps/cluster` : MODE_BASE/bookEvent.
	 *
	 * `winInfo` et `tumbleBoard` supposent un plateau déjà révélé : leur action
	 * rejoue donc `reveal` d'abord. C'est du séquencement de fixtures, pas de la
	 * logique de jeu.
	 */
	setContext();

	/**
	 * L'event `wincap` du VRAI Book V4, pas une forme recopiée.
	 *
	 * Il annonce le plafond ; il n'ajoute rien au total — le `setTotalWin` qui
	 * suit porte déjà le montant écrêté. On le joue donc avec son voisin pour
	 * que la story montre la séquence telle que le Math la produit.
	 */
	const wincapEvents = wincapBook.events as BookEvent[];
	const wincapIndex = wincapEvents.findIndex((event) => event.type === 'wincap');
	const wincapPair = wincapEvents.slice(wincapIndex, wincapIndex + 3);
</script>

{#snippet template(args: TemplateArgs<any>)}
	<StoryGameTemplate
		skipLoadingScreen={args.skipLoadingScreen}
		action={async () => {
			await args.action?.(args.data);
		}}
	>
		<StoryLocale lang="en">
			<Game />
		</StoryLocale>
	</StoryGameTemplate>
{/snippet}

<Story
	name="reveal"
	args={templateArgs({
		skipLoadingScreen: true,
		data: book.reveal,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!--
	Célébration des gros gains : la montée passe par chaque palier jusqu'à celui
	du Book (`winLevel`). Montants de démonstration, niveaux du `winLevelMap`.
-->
<Story
	name="setWin — montée jusqu'au Mega Win"
	args={templateArgs({
		skipLoadingScreen: true,
		data: [book.reveal, { index: 1, type: 'setWin', amount: 7500, winLevel: 8 } as BookEvent],
		action: async (data) => await playBookEvents(data),
	})}
	{template}
/>

<Story
	name="setWin — montée jusqu'au Max Win"
	args={templateArgs({
		skipLoadingScreen: true,
		data: [book.reveal, { index: 1, type: 'setWin', amount: 1000000, winLevel: 10 } as BookEvent],
		action: async (data) => await playBookEvents(data),
	})}
	{template}
/>

<Story
	name="winInfo — cluster mis en évidence"
	args={templateArgs({
		skipLoadingScreen: true,
		data: [book.reveal, book.winInfo],
		action: async (data) => await playBookEvents(data),
	})}
	{template}
/>

<Story
	name="tumbleBoard — explosion, chute, refill"
	args={templateArgs({
		skipLoadingScreen: true,
		data: [book.reveal, book.tumbleBoard],
		action: async (data) => await playBookEvents(data),
	})}
	{template}
/>

<Story
	name="setTotalWin"
	args={templateArgs({
		skipLoadingScreen: true,
		data: book.setTotalWin,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<Story
	name="wincap — plafond atteint (Book réel)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: wincapPair,
		action: async (data) => await playBookEvents(data),
	})}
	{template}
/>
