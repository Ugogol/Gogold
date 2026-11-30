<script lang="ts">
	import { Popup } from 'components-shared';
	import { zIndex } from 'constants-shared/zIndex';
	import { getContextLayout } from 'utils-layout';
	import { stateModal, stateMetaDerived } from 'state-shared';

	import BonusCards from './BonusCards.svelte';
	import BetMenuAmountToggle from './BetMenuAmountToggle.svelte';
	import BonusContentWrapLarge from './BonusContentWrapLarge.svelte';
	import BonusContentWrapPortrait from './BonusContentWrapPortrait.svelte';
	import BonusContentWrapLandscape from './BonusContentWrapLandscape.svelte';
	// [DIVERGENCE GOGOLD] contenu d'achat propre au jeu
	import type { Snippet } from 'svelte';
	import { getContextEventEmitter } from 'utils-event-emitter';
	import BaseContent from './BaseContent.svelte';
	import BaseScrollable from './BaseScrollable.svelte';
	import { stateBonus } from '../stateBonus.svelte';
	import type { BuyBonusContent, EmitterEventModal } from '../types';

	/** [DIVERGENCE GOGOLD] Contenu propre au jeu — voir `Modals.svelte`. */
	type Props = { content?: Snippet<[BuyBonusContent]> };
	const props: Props = $props();
	const { eventEmitter } = getContextEventEmitter<EmitterEventModal>();
	/** Exactement ce que fait le bouton d'une carte du SDK (`BonusCards`). */
	const select = (mode: string) => {
		stateBonus.selectedBetModeKey = mode;
		eventEmitter.broadcast({ type: 'buyBonusConfirm' });
		eventEmitter.broadcast({ type: 'soundPressGeneral' });
	};

	const { stateLayoutDerived } = getContextLayout();

	const activateList = $derived(
		stateMetaDerived.betModeMetaList().filter((item) => item.type === 'activate'),
	);

	const buyList = $derived(
		stateMetaDerived.betModeMetaList().filter((item) => item.type === 'buy'),
	);

	const COMPONENT_MAP = {
		desktop: BonusContentWrapLarge,
		tablet: BonusContentWrapLarge,
		portrait: BonusContentWrapPortrait,
		landscape: BonusContentWrapLandscape,
	} as const;

	const BonusContentWrap = $derived(COMPONENT_MAP[stateLayoutDerived.layoutType()]);
</script>

{#if stateModal.modal?.name === 'buyBonus'}
	<Popup zIndex={zIndex.modal} onclose={() => (stateModal.modal = null)}>
		{#if props.content}
			<BaseContent maxWidth="100%">
				<BaseScrollable type="column">
					{@render props.content({ list: buyList, activateList, select })}
				</BaseScrollable>
			</BaseContent>
		{:else}
		<BonusContentWrap maxListLength={Math.max(activateList.length, buyList.length)}>
			{#snippet betAmount()}
				<BetMenuAmountToggle />
			{/snippet}

			{#snippet bonusCardsActivate()}
				<BonusCards list={activateList} />
			{/snippet}

			{#snippet bonusCardsBuy()}
				<BonusCards list={buyList} />
			{/snippet}
		</BonusContentWrap>
		{/if}
	</Popup>
{/if}
