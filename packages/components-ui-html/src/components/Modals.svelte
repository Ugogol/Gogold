<script lang="ts">
	import type { Snippet } from 'svelte';

	import type { BuyBonusContent } from '../types';

	import ModalError from './ModalError.svelte';
	import ModalBetMenu from './ModalBetMenu.svelte';
	import ModalBuyBonus from './ModalBuyBonus.svelte';
	import ModalBuyBonusConfirm from './ModalBuyBonusConfirm.svelte';
	import ModalAutoSpin from './ModalAutoSpin.svelte';
	import ModalAutoSpinMessage from './ModalAutoSpinMessage.svelte';
	import ModalPayTable from './ModalPayTable.svelte';
	import ModalGameRules from './ModalGameRules.svelte';
	import ModalSettings from './ModalSettings.svelte';

	type Props = {
		version: Snippet;
		/**
		 * [DIVERGENCE GOGOLD] Règles et table de gains propres au jeu. Le SDK n'y
		 * met qu'un texte à remplacer (« ADD YOUR GAME RULES ») ; sans ces props,
		 * il reste affiché comme avant.
		 */
		gameRules?: Snippet;
		payTable?: Snippet;
		/**
		 * [DIVERGENCE GOGOLD] Contenu de la modale d'achat propre au jeu. La
		 * popup, la confirmation et le pari restent ceux du SDK : le snippet
		 * reçoit les modes achetables et `select`, qui ouvre la confirmation.
		 */
		buyBonus?: Snippet<[BuyBonusContent]>;
	};

	const props: Props = $props();
</script>

<ModalError />
<ModalBetMenu />
<ModalBuyBonus content={props.buyBonus} />
<ModalBuyBonusConfirm />
<ModalAutoSpin />
<ModalAutoSpinMessage />
<ModalPayTable content={props.payTable}>
	{@render props.version()}
</ModalPayTable>
<ModalGameRules content={props.gameRules}>
	{@render props.version()}
</ModalGameRules>
<ModalSettings />

<style lang="scss">
	:global(html) {
		font-size: 16px; /* you can chose any size here 16 is default */
		@media screen and (max-width: 500px) {
			font-size: 50%;
		}
	}
</style>
