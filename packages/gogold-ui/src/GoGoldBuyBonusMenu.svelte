<script lang="ts" module>
	/** Présentation d'une offre — fournie par le jeu, indexée par le `mode` du Math. */
	export type GoGoldBuyOffer = {
		/** Illustration de la carte (URL du jeu), fondue vers le bas. */
		art?: string;
		/** Image détourée posée au centre de l'illustration (symbole du jeu). */
		emblem?: string;
		/** Nom affiché ; défaut : `text.title` du mode de mise. */
		name?: string;
		/** Phrase courte ; défaut : `text.description` du mode de mise. */
		description?: string;
		/** Volatilité : mot affiché et niveau sur 5 barres. */
		volatility?: { label: string; level: number };
		/** Grand texte posé au centre de l'illustration (« ×32 »…). */
		badge?: string;
	};
</script>

<script lang="ts">
	import { stateBet, stateBetDerived, stateConfig, type BetModeData } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import type { BuyBonusContent } from 'components-ui-html';

	import { word } from './theme';
	import { loadGoGoldFonts } from './fonts';

	/**
	 * MENU D'ACHAT GOGOLD — contenu de la modale Stake `buyBonus` (`<Modals>` →
	 * `buyBonus`), au design du kit : cartes anthracite, nom en Oswald, barres
	 * de volatilité, bouton de prix blanc, sélecteur de mise − BET +.
	 *
	 * Seule la PRÉSENTATION est ici. `select(mode)` ouvre la confirmation du SDK,
	 * qui pose le mode et lance le pari (achat) ou le garde actif (mode à
	 * activer) ; les prix sont `costMultiplier` (Math) × la mise en cours ; − / +
	 * parcourent les paliers de la session, comme les boutons − / + de Stake.
	 *
	 * MODES DE SPIN (`type: 'activate'` : Wild Spins, x32…) — en tête, avec leur
	 * propre couleur : ce ne sont pas des achats instantanés. L'ACTIVATION passe
	 * par la fenêtre de confirmation du SDK (`select`), comme un achat de Bonus
	 * (retour Engine 2026-11-28 : « activation phase similar to the Bonus ») ;
	 * la confirmation pose le mode et remet à zéro les limites du jeu
	 * automatique. Ils restent actifs à chaque spin jusqu'à ce que le joueur
	 * les désactive ici, d'un clic (`activeBetModeKey` → `BASE`).
	 */
	type Props = BuyBonusContent & { offers?: Record<string, GoGoldBuyOffer> };
	const props: Props = $props();

	loadGoGoldFonts();

	const VOLATILITY_BARS = 5;
	/**
	 * Spectre de la volatilité, du vert (faible) au rouge flamme (extrême) :
	 * une couleur par barre, et le mot prend celle de son niveau. Au niveau
	 * maximal, mot et barres brûlent (lueur qui vacille, en CSS).
	 */
	const VOLATILITY_COLORS = ['#3fd16b', '#a6dc3c', '#ffd23f', '#ff8a2a', '#ff3216'];
	const volColor = (level: number) => VOLATILITY_COLORS[Math.min(VOLATILITY_BARS, Math.max(1, level)) - 1];

	const options = $derived([...stateConfig.betAmountOptions].sort((a, b) => a - b));
	const stepBet = (direction: 1 | -1) => {
		const next =
			direction > 0
				? options.find((option) => option > stateBet.betAmount)
				: [...options].reverse().find((option) => option < stateBet.betAmount);
		if (next !== undefined) stateBetDerived.setBetAmount(next);
	};

	const cost = (mode: BetModeData) => stateBet.betAmount * mode.costMultiplier;
	const affordable = (mode: BetModeData) => stateBet.betAmount > 0 && stateBet.balanceAmount >= cost(mode);

	const cards = $derived([...(props.activateList ?? []), ...props.list]);
	const isActive = (mode: BetModeData) =>
		mode.type === 'activate' && stateBet.activeBetModeKey.toUpperCase() === mode.mode.toUpperCase();
	const choose = (mode: BetModeData) => {
		if (mode.type === 'activate' && isActive(mode)) {
			stateBet.activeBetModeKey = 'BASE';
			return;
		}
		props.select(mode.mode);
	};
</script>

<div class="gg-buy" style={`--n: ${Math.max(2, cards.length)}`}>
	<h2 class="title">{word('BUY BONUS', 'GET BONUS')}</h2>

	<div class="cards">
		{#each cards as mode (mode.mode)}
			{@const offer = props.offers?.[mode.mode] ?? {}}
			{@const poor = !affordable(mode)}
			{@const level = offer.volatility?.level ?? 0}
			{@const activate = mode.type === 'activate'}
			{@const active = isActive(mode)}
			<article class="card" class:spin={activate} class:active>
				{#if activate}<span class="chip">{active ? 'ACTIVE' : 'SPIN MODE'}</span>{/if}
				<div class="art">
					{#if offer.art}<img src={offer.art} alt="" draggable="false" />{/if}
					{#if offer.emblem}<img class="emblem" src={offer.emblem} alt="" draggable="false" />{/if}
					{#if offer.badge}<span class="badge">{offer.badge}</span>{/if}
				</div>
				<h3 class="name">{offer.name ?? mode.text.title}</h3>
				{#if offer.description ?? mode.text.description}
					<p class="desc">{offer.description ?? mode.text.description}</p>
				{/if}
				{#if offer.volatility}
					<p class="vol-label">VOLATILITY</p>
					<p class="vol" class:flame={level >= VOLATILITY_BARS} style={`--vol: ${volColor(level)}`}>
						{offer.volatility.label}
					</p>
					<div
						class="bars"
						class:flame={level >= VOLATILITY_BARS}
						role="img"
						aria-label={`Volatility ${level} of ${VOLATILITY_BARS}`}
					>
						{#each Array.from({ length: VOLATILITY_BARS }, (_, i) => i) as i (i)}
							<i class:on={i < level} style={`--bar: ${VOLATILITY_COLORS[i]}`}></i>
						{/each}
					</div>
				{/if}
				<button class="purchase" type="button" disabled={poor && !active} onclick={() => choose(mode)}>
					<span class="purchase-label">
						{#if active}TAP TO TURN OFF{:else if poor}INSUFFICIENT BALANCE{:else if activate}ACTIVATE{:else}{word('BUY', 'GET')}{/if}
					</span>
					<b class="price">{numberToCurrencyString(cost(mode))}</b>
					{#if activate}<span class="purchase-label">PER SPIN</span>{/if}
				</button>
			</article>
		{/each}
	</div>

	<div class="bet" role="group" aria-label={word('Bet', 'Play amount')}>
		<button
			class="round"
			type="button"
			aria-label={word('Decrease bet', 'Decrease play amount')}
			disabled={stateBet.betAmount <= options[0]}
			onclick={() => stepBet(-1)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
		</button>
		<div class="bet-panel">
			<span>{word('BET', 'PLAY')}</span>
			<b aria-live="polite">{numberToCurrencyString(stateBet.betAmount)}</b>
		</div>
		<button
			class="round"
			type="button"
			aria-label={word('Increase bet', 'Increase play amount')}
			disabled={stateBet.betAmount >= options[options.length - 1]}
			onclick={() => stepBet(1)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
		</button>
	</div>
</div>

<style>
	/*
	 * Unité k = 1 px de la maquette du kit (1672 × 941), × 0,82 comme dans le
	 * kit. Bornée : lisible sur téléphone couché, jamais plus grande que la
	 * maquette. Téléphone debout : cartes empilées, largeur de l'écran.
	 */
	.gg-buy {
		/* Plus de deux offres : la largeur se partage entre les cartes (443 k chacune). */
		--k: clamp(0.4px, min(calc(100vw / (var(--n, 2) * 443 + 120)), calc(100dvh / 941 * 0.82)), 1px);
		--white: #ffffff;
		--grey: #a9abad;
		--line: rgba(214, 218, 222, 0.85);
		--card: rgba(22, 25, 27, 0.86);
		--card-2: rgba(12, 14, 15, 0.9);
		--text-font: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		/*
		 * La popup Stake CENTRE son contenu : plus haut que l'écran, il déborderait
		 * des deux côtés et le haut deviendrait inatteignable. Le menu défile donc
		 * lui-même, dans la hauteur de l'écran.
		 */
		max-height: 100dvh;
		max-width: 100vw;
		overflow-y: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
		padding: calc(var(--k) * 40) calc(var(--k) * 24) calc(var(--k) * 30);
		color: var(--white);
		font-family: var(--text-font);
		text-align: center;
	}
	.gg-buy *,
	.gg-buy *::before,
	.gg-buy *::after {
		box-sizing: border-box;
	}
	.title {
		margin: 0 0 calc(var(--k) * 26);
		font: 800 calc(var(--k) * 52) / 1 'GoGold Montserrat', 'Segoe UI', Arial, sans-serif;
		letter-spacing: 0.01em;
		white-space: nowrap;
	}
	.cards {
		display: flex;
		/* Petits écrans (popout 400 × 225) : les cartes passent à la ligne, le menu défile. */
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: calc(var(--k) * 33);
	}
	.card {
		width: calc(var(--k) * 410);
		min-height: calc(var(--k) * 672);
		display: flex;
		flex-direction: column;
		align-items: center;
		border: max(1.5px, calc(var(--k) * 2)) solid var(--line);
		overflow: hidden;
		background: linear-gradient(180deg, var(--card) 0%, var(--card) 45%, var(--card-2) 100%);
		box-shadow: 0 calc(var(--k) * 12) calc(var(--k) * 40) rgba(0, 0, 0, 0.45);
	}
	.art {
		position: relative;
		width: 100%;
		height: calc(var(--k) * 300);
		flex: 0 0 auto;
		overflow: hidden;
	}
	.art img:not(.emblem) {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		-webkit-mask-image: linear-gradient(180deg, #000 72%, transparent 100%);
		mask-image: linear-gradient(180deg, #000 72%, transparent 100%);
	}
	.art .badge {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font: 800 calc(var(--k) * 130) / 1 'GoGold Montserrat', 'Segoe UI', Arial, sans-serif;
		color: #ffffff;
		text-shadow:
			0 calc(var(--k) * 4) calc(var(--k) * 14) rgba(0, 0, 0, 0.75),
			0 0 calc(var(--k) * 30) rgba(18, 191, 232, 0.65);
	}
	/* Modes de spin : turquoise GoGold, pour ne pas les confondre avec un achat. */
	.card {
		position: relative;
	}
	.card.spin {
		border-color: rgba(18, 191, 232, 0.75);
		background: linear-gradient(180deg, rgba(8, 44, 54, 0.9) 0%, rgba(6, 30, 38, 0.9) 45%, rgba(4, 18, 24, 0.94) 100%);
	}
	.card.spin .purchase {
		background: #12bfe8;
		border-color: #12bfe8;
		color: #04161c;
	}
	.card.spin .purchase:hover:not(:disabled) {
		background: #3fd0f2;
		border-color: #3fd0f2;
	}
	.card.spin .purchase-label {
		color: #063845;
	}
	.chip {
		position: absolute;
		z-index: 2;
		top: calc(var(--k) * 14);
		left: 50%;
		transform: translateX(-50%);
		white-space: nowrap;
		padding: calc(var(--k) * 6) calc(var(--k) * 16);
		border-radius: 999px;
		background: rgba(4, 22, 28, 0.88);
		border: max(1px, calc(var(--k) * 1.5)) solid #12bfe8;
		color: #bdf3ff;
		font: 700 max(calc(var(--k) * 15), 9px) / 1 var(--text-font);
		letter-spacing: 0.06em;
	}
	.card.active {
		border-color: #12bfe8;
		box-shadow:
			0 0 0 max(1.5px, calc(var(--k) * 3)) #12bfe8,
			0 0 calc(var(--k) * 40) rgba(18, 191, 232, 0.6);
	}
	.card.active .chip {
		background: #12bfe8;
		color: #04161c;
	}
	.card.active .purchase {
		background: #f4f4f2;
		border-color: #f4f4f2;
		color: #063845;
	}
	.card.active .purchase-label {
		color: #0b7f9b;
	}
	.art .emblem {
		position: absolute;
		left: 50%;
		top: 47%;
		height: 78%;
		width: auto;
		transform: translate(-50%, -50%);
		filter: drop-shadow(0 calc(var(--k) * 10) calc(var(--k) * 14) rgba(0, 0, 0, 0.55));
	}
	.name {
		margin: calc(var(--k) * 8) calc(var(--k) * 12) 0;
		font: 600 calc(var(--k) * 46) / 1.05 'GoGold Oswald', 'Arial Narrow', Impact, sans-serif;
		text-transform: uppercase;
		letter-spacing: 0.005em;
	}
	.desc {
		margin: calc(var(--k) * 14) calc(var(--k) * 16) 0;
		font: 400 calc(var(--k) * 20) / 1.3 var(--text-font);
	}
	.vol-label {
		margin: calc(var(--k) * 36) 0 0;
		font: 700 calc(var(--k) * 16) / 1 var(--text-font);
		letter-spacing: 0.04em;
		color: var(--grey);
	}
	.vol {
		margin: calc(var(--k) * 10) 0 0;
		font: 700 calc(var(--k) * 22) / 1.2 var(--text-font);
		color: var(--vol, #ffffff);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.bars {
		position: relative;
		display: flex;
		gap: calc(var(--k) * 10);
		margin: calc(var(--k) * 12) 0 calc(var(--k) * 22);
	}
	.bars i {
		width: calc(var(--k) * 14);
		height: calc(var(--k) * 28);
		border-radius: calc(var(--k) * 4);
		background: #6f7174;
	}
	.bars i {
		position: relative;
	}
	.bars i.on {
		background: var(--bar, #f4f4f4);
		box-shadow: 0 0 calc(var(--k) * 8) color-mix(in srgb, var(--bar, #f4f4f4) 55%, transparent);
	}

	/* Niveau maximal : le mot et les barres brûlent. */
	.vol.flame {
		animation: flame-text 1.1s ease-in-out infinite alternate;
	}
	.bars.flame::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: calc(var(--k) * -6);
		width: 140%;
		height: 190%;
		transform: translateX(-50%);
		transform-origin: 50% 100%;
		background: radial-gradient(
			ellipse 50% 60% at 50% 100%,
			rgba(255, 210, 63, 0.55) 0%,
			rgba(255, 138, 42, 0.38) 35%,
			rgba(255, 50, 22, 0.2) 60%,
			transparent 75%
		);
		filter: blur(calc(var(--k) * 6));
		pointer-events: none;
		animation: flame-body 0.9s ease-in-out infinite alternate;
	}
	.bars.flame i.on {
		animation: flame-bar 0.7s ease-in-out infinite alternate;
	}
	.bars.flame i.on:nth-child(even) {
		animation-delay: -0.35s;
	}
	@keyframes flame-text {
		0% {
			text-shadow:
				0 0 calc(var(--k) * 6) #ff3216,
				0 calc(var(--k) * -3) calc(var(--k) * 12) #ff8a2a;
		}
		100% {
			text-shadow:
				0 0 calc(var(--k) * 10) #ff3216,
				0 calc(var(--k) * -6) calc(var(--k) * 20) #ffb21f,
				0 calc(var(--k) * -10) calc(var(--k) * 28) rgba(255, 50, 22, 0.6);
		}
	}
	@keyframes flame-body {
		0% {
			opacity: 0.75;
			transform: translateX(-50%) scale(0.92, 0.88);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) scale(1.04, 1.12);
		}
	}
	@keyframes flame-bar {
		0% {
			box-shadow: 0 0 calc(var(--k) * 6) rgba(255, 90, 30, 0.7);
		}
		100% {
			box-shadow:
				0 0 calc(var(--k) * 12) rgba(255, 140, 40, 0.95),
				0 calc(var(--k) * -6) calc(var(--k) * 14) rgba(255, 50, 22, 0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.vol.flame,
		.bars.flame::before,
		.bars.flame i.on {
			animation: none;
		}
	}
	button {
		font-family: inherit;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}
	.purchase {
		margin: auto calc(var(--k) * 26) calc(var(--k) * 26);
		width: calc(100% - var(--k) * 52);
		min-height: max(calc(var(--k) * 100), 44px);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: calc(var(--k) * 4);
		padding: calc(var(--k) * 10);
		border: max(1px, calc(var(--k) * 1.5)) solid #f4f4f2;
		border-radius: calc(var(--k) * 18);
		background: #f4f4f2;
		color: #141516;
		box-shadow: 0 calc(var(--k) * 3) calc(var(--k) * 6) rgba(0, 0, 0, 0.35);
		cursor: pointer;
		transition:
			background 0.2s ease,
			transform 0.2s ease-out,
			box-shadow 0.2s ease-out;
	}
	.purchase:hover:not(:disabled),
	.purchase:focus-visible:not(:disabled) {
		background: #ffffff;
		transform: translateY(calc(var(--k) * -2));
		box-shadow: 0 calc(var(--k) * 6) calc(var(--k) * 12) rgba(0, 0, 0, 0.42);
	}
	.purchase:active:not(:disabled) {
		transform: translateY(calc(var(--k) * 1));
		background: #e6e6e2;
		transition-duration: 0.08s;
	}
	.purchase:disabled {
		cursor: default;
		opacity: 0.55;
	}
	.purchase-label {
		font: 700 max(calc(var(--k) * 16), 9px) / 1 var(--text-font);
		letter-spacing: 0.03em;
		color: #5d6064;
	}
	.price {
		font: 700 calc(var(--k) * 38) / 1.05 var(--text-font);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.bet {
		display: flex;
		align-items: center;
		gap: calc(var(--k) * 12);
		margin-top: calc(var(--k) * 30);
	}
	.round,
	.bet-panel {
		background: rgba(14, 16, 17, 0.72);
		border: max(1.5px, calc(var(--k) * 2)) solid var(--line);
		color: var(--white);
	}
	.round {
		width: max(calc(var(--k) * 68), 40px);
		height: max(calc(var(--k) * 68), 40px);
		border-radius: 50%;
		padding: 0;
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			background 0.15s,
			transform 0.1s;
	}
	.round svg {
		width: 46%;
		height: 46%;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.6;
		stroke-linecap: round;
	}
	.round:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.1);
	}
	.round:active:not(:disabled) {
		transform: scale(0.95);
	}
	.round:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.bet-panel {
		min-width: calc(var(--k) * 182);
		padding: 0 12px;
		min-height: max(calc(var(--k) * 72), 40px);
		border-radius: calc(var(--k) * 14);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: calc(var(--k) * 4);
	}
	.bet-panel span {
		font: 700 max(calc(var(--k) * 14), 9px) / 1 var(--text-font);
		color: var(--grey);
		letter-spacing: 0.03em;
	}
	.bet-panel b {
		font: 700 max(calc(var(--k) * 28), 15px) / 1 var(--text-font);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	button:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}

	/* Téléphone debout : cartes empilées sur la largeur, défilement de Stake. */
	@media (max-width: 760px) and (orientation: portrait) {
		.gg-buy {
			--k: min(calc((100vw - 40px) / 420), 1px);
			padding-top: 56px;
			padding-bottom: 40px;
		}
		.cards {
			flex-direction: column;
			align-items: center;
		}
		.card {
			min-height: 0;
		}
		.purchase {
			margin-top: calc(var(--k) * 26);
		}
		.title {
			font-size: min(calc(var(--k) * 40), 7.4vw);
		}
	}
</style>
