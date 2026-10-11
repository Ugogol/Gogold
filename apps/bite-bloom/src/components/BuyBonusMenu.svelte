<script lang="ts">
	import { stateBet, type BetModeData } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import type { BuyBonusContent } from 'components-ui-html';

	import { GAME_RULES } from '../game/config';
	import { word } from '../game/wording';

	/**
	 * Menu d'achat — contenu de la modale Stake `buyBonus`.
	 *
	 * Seule la PRÉSENTATION est au jeu : la popup, la confirmation et le pari
	 * restent ceux du SDK (`select` ouvre la confirmation Stake, qui pose le mode
	 * et lance le pari). Les prix viennent des modes de mise, donc du Math —
	 * `costMultiplier` × la mise en cours, formatés par le SDK.
	 *
	 * Même langage que les pages d'info (`GameInfoCard`) : papier crème, encre
	 * prune, bordure corail.
	 *
	 * ── MISE EN AVANT DU SUPER BONUS ─────────────────────────────────────────
	 * Hiérarchie visuelle, pas promesse : carte plus large et surélevée, or qui
	 * respire, ruban, puce « ×2 », bouton plus gros ; le Bonus simple reste
	 * sobre pour le contraste. Les textes décrivent la FONCTIONNALITÉ (grille
	 * relevée d'un cran à l'entrée, voir le Math) — jamais une « meilleure
	 * valeur » : les trois modes ont le même RTP.
	 */
	type Props = BuyBonusContent;
	const props: Props = $props();

	type Offer = { art: string; tagline: string; perks: string[]; premium: boolean; chip?: string };

	const OFFERS: Record<string, Offer> = {
		BONUS: {
			art: './assets/sprites/paytable/W.webp',
			tagline: 'A guaranteed trigger spin',
			perks: [`${GAME_RULES.freeSpins} FREE SPINS`, 'Multipliers grow with every win'],
			premium: false,
		},
		SUPER_BONUS: {
			art: './assets/sprites/ui/super-wild.webp',
			tagline: 'The rarest bonus, guaranteed',
			perks: [`${GAME_RULES.freeSpins} FREE SPINS`, 'Every multiplier starts doubled'],
			premium: true,
			chip: '×2 MULTIPLIERS',
		},
	};

	const price = (mode: BetModeData) => numberToCurrencyString(stateBet.betAmount * mode.costMultiplier);
	const affordable = (mode: BetModeData) =>
		stateBet.betAmount > 0 && stateBet.balanceAmount >= stateBet.betAmount * mode.costMultiplier;
</script>

<!-- Marge autour du panneau : la zone défilante de Stake coupe au ras de son
     contenu, ce qui rognait l'anneau prune et l'ombre dans les coins arrondis. -->
<div class="frame">
<div class="menu">
	<h1>{word('BUY FEATURE', 'BONUS FEATURES')}</h1>
	<p class="bet">{word('Bet', 'Play amount')} {numberToCurrencyString(stateBet.betAmount)}</p>

	<div class="offers">
		{#each props.list as mode (mode.mode)}
			{@const offer = OFFERS[mode.mode]}
			<div class="offer" class:premium={offer?.premium}>
				{#if offer?.premium}<span class="ribbon">★ MOST POWERFUL ★</span>{/if}
				{#if offer}<img src={offer.art} alt="" />{/if}
				<h2>{mode.text.title}</h2>
				{#if offer}
					<p class="tagline">{offer.tagline}</p>
					{#if offer.chip}<span class="chip">{offer.chip}</span>{/if}
					<ul>
						{#each offer.perks as perk (perk)}<li>{perk}</li>{/each}
					</ul>
				{/if}
				<div class="price">
					<strong>{price(mode)}</strong>
					<span>{mode.costMultiplier}× {word('bet', 'play amount')}</span>
				</div>
				<button type="button" disabled={!affordable(mode)} onclick={() => props.select(mode.mode)}>
					{mode.text.button}
				</button>
			</div>
		{/each}
	</div>
</div>
</div>

<style>
	/* Unité fixe : voir `GameInfoCard` (Stake divise `rem` par deux sous 500 px). */
	.frame {
		--u: clamp(11px, 3.3vw, 16px);
		/* Place pour l'anneau (0,3 u) et l'ombre, à l'intérieur de la zone défilante. */
		padding: calc(0.6 * var(--u)) calc(0.5 * var(--u)) calc(1.4 * var(--u));
	}
	.menu {
		--u: clamp(11px, 3.3vw, 16px);
		/* `border-box` : la largeur inclut padding et bordure, sinon la carte
		 * dépassait de l'écran sur téléphone (398 px pour 390). */
		box-sizing: border-box;
		width: min(calc(46 * var(--u)), calc(100vw - 32px - var(--u)));
		margin: 0 auto;
		padding: calc(1.4 * var(--u)) clamp(calc(1 * var(--u)), 3vw, calc(2 * var(--u))) calc(1.8 * var(--u));
		background: #fcf1df;
		color: #531936;
		border-radius: calc(2 * var(--u));
		border: calc(0.35 * var(--u)) solid #f08a6c;
		box-shadow:
			0 0 0 calc(0.3 * var(--u)) #6b1f43,
			0 calc(0.5 * var(--u)) calc(0.8 * var(--u)) rgba(0, 0, 0, 0.45);
		font-family: 'Trebuchet MS', 'Arial Rounded MT Bold', Arial, sans-serif;
		text-align: center;
	}
	h1 {
		margin: 0;
		font-size: clamp(calc(1.8 * var(--u)), 4.5vw, calc(2.6 * var(--u)));
		font-weight: 900;
		letter-spacing: 0.05em;
		color: #8a1c4f;
		text-shadow: 0 calc(0.14 * var(--u)) 0 #f7c9a8;
	}
	.bet {
		margin: calc(0.2 * var(--u)) 0 calc(1.1 * var(--u));
		font-weight: 700;
		opacity: 0.75;
	}
	.offers {
		display: flex;
		flex-wrap: nowrap;
		align-items: stretch;
		gap: calc(1 * var(--u));
		justify-content: center;
		/* Place pour le ruban et la carte Super surélevée. */
		padding-top: calc(0.6 * var(--u));
	}
	.offer {
		position: relative;
		/* Côte à côte même sur téléphone : les deux offres se comparent d'un regard. */
		flex: 1 1 0;
		min-width: 0;
		max-width: calc(20 * var(--u));
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: calc(0.35 * var(--u));
		padding: calc(1 * var(--u)) calc(1 * var(--u)) calc(1.2 * var(--u));
		border-radius: calc(1.4 * var(--u));
		/* Bonus simple : sobre, pour que le Super ressorte par contraste. */
		background: linear-gradient(180deg, #fffaf3 0%, #f6e4d6 100%);
		border: calc(0.22 * var(--u)) solid #e7c3b0;
		box-shadow: 0 calc(0.4 * var(--u)) 0 #e2b8a0;
	}
	.offer:not(.premium) img {
		width: calc(6.2 * var(--u));
		height: calc(6.2 * var(--u));
	}
	.offer.premium {
		flex-grow: 1.25;
		max-width: calc(23 * var(--u));
		transform: translateY(calc(-0.5 * var(--u)));
		padding-top: calc(1.6 * var(--u));
		background: radial-gradient(120% 70% at 50% 0%, #fffbe6 0%, #ffe9a6 45%, #ffc85a 100%);
		border: calc(0.3 * var(--u)) solid #f0a020;
		animation: premium-glow 2.4s ease-in-out infinite;
	}
	/* Lueur dorée qui respire : attire l'œil sans clignoter. */
	@keyframes premium-glow {
		0%,
		100% {
			box-shadow:
				0 calc(0.45 * var(--u)) 0 #c47a12,
				0 0 calc(1 * var(--u)) rgba(255, 190, 60, 0.45);
		}
		50% {
			box-shadow:
				0 calc(0.45 * var(--u)) 0 #c47a12,
				0 0 calc(2.2 * var(--u)) rgba(255, 190, 60, 0.9);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.offer.premium {
			animation: none;
			box-shadow:
				0 calc(0.45 * var(--u)) 0 #c47a12,
				0 0 calc(1.6 * var(--u)) rgba(255, 190, 60, 0.7);
		}
	}
	.ribbon {
		position: absolute;
		top: calc(-1 * var(--u));
		left: 50%;
		transform: translateX(-50%) rotate(-2deg);
		white-space: nowrap;
		padding: calc(0.3 * var(--u)) calc(1 * var(--u));
		border-radius: 999px;
		background: linear-gradient(180deg, #b0245f 0%, #7a1442 100%);
		border: calc(0.15 * var(--u)) solid #ffd36a;
		box-shadow: 0 calc(0.25 * var(--u)) 0 #4e0c2a;
		color: #ffe9a8;
		font-weight: 900;
		font-size: calc(0.8 * var(--u));
		letter-spacing: 0.1em;
	}
	.chip {
		display: inline-block;
		padding: calc(0.25 * var(--u)) calc(0.8 * var(--u));
		border-radius: 999px;
		background: #8a1c4f;
		color: #ffe28a;
		font-weight: 900;
		font-size: calc(1 * var(--u));
		letter-spacing: 0.06em;
	}
	img {
		width: calc(7.5 * var(--u));
		height: calc(7.5 * var(--u));
		object-fit: contain;
		filter: drop-shadow(0 calc(0.3 * var(--u)) calc(0.3 * var(--u)) rgba(83, 25, 54, 0.35));
	}
	h2 {
		margin: calc(0.2 * var(--u)) 0 0;
		font-size: calc(1.5 * var(--u));
		font-weight: 900;
		color: #8a1c4f;
	}
	.tagline {
		margin: 0;
		font-size: calc(0.9 * var(--u));
		font-style: italic;
	}
	ul {
		list-style: none;
		margin: calc(0.3 * var(--u)) 0;
		padding: 0;
		font-weight: 700;
		font-size: calc(0.95 * var(--u));
		line-height: 1.5;
	}
	.price {
		display: flex;
		flex-direction: column;
		margin-top: auto;
	}
	.price strong {
		font-size: calc(1.6 * var(--u));
		color: #531936;
	}
	.price span {
		font-size: calc(0.8 * var(--u));
		opacity: 0.7;
	}
	button {
		margin-top: calc(0.5 * var(--u));
		width: 100%;
		padding: calc(0.7 * var(--u)) 0;
		border: none;
		border-radius: 999px;
		background: linear-gradient(180deg, #ff9a6c 0%, #e8566b 100%);
		box-shadow: 0 calc(0.3 * var(--u)) 0 #a6304d;
		color: #fff;
		font-family: inherit;
		font-size: calc(1.15 * var(--u));
		font-weight: 900;
		letter-spacing: 0.08em;
		cursor: pointer;
	}
	.premium h2 {
		font-size: calc(1.65 * var(--u));
	}
	.premium .price strong {
		font-size: calc(1.8 * var(--u));
	}
	.premium button {
		padding: calc(0.9 * var(--u)) 0;
		font-size: calc(1.3 * var(--u));
		background: linear-gradient(180deg, #ffd96a 0%, #f07a18 100%);
		box-shadow: 0 calc(0.35 * var(--u)) 0 #a8520f;
		color: #4a1400;
	}
	button:hover:not(:disabled) {
		filter: brightness(1.08);
	}
	button:active:not(:disabled) {
		transform: translateY(calc(0.15 * var(--u)));
		box-shadow: none;
	}
	button:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}
</style>
