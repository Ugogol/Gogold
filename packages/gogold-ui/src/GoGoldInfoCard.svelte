<script lang="ts">
	import type { Snippet } from 'svelte';
	import { stateModal } from 'state-shared';

	import { loadGoGoldFonts } from './fonts';

	/**
	 * FENÊTRE D'INFORMATION GOGOLD — enveloppe des règles et de la table des
	 * gains d'un jeu (`<Modals>` → `gameRules` / `payTable`), dans la DA du menu
	 * d'achat et de la barre : fenêtre anthracite, titre Montserrat, intertitres
	 * Oswald, accent turquoise. Le CONTENU reste au jeu.
	 *
	 * Le contenu peut s'appuyer sur ces variables CSS :
	 *   --gg-ink      texte          --gg-muted    texte secondaire
	 *   --gg-accent   turquoise      --gg-panel    fond d'un encart
	 *   --gg-line     filets         --gg-title    police des titres
	 *   --gg-name     police des intertitres (Oswald)
	 *   --u           unité de mesure fixe (Stake divise `rem` par deux sous 500 px)
	 *
	 * Rien ne ferme la fenêtre pendant ses 400 premières ms : sur téléphone, le
	 * `click` de compatibilité qui suit le tap d'ouverture la refermait aussitôt.
	 */
	type Props = { title: string; children: Snippet };
	const props: Props = $props();

	loadGoGoldFonts();

	const openedAt = performance.now();
	const close = () => {
		if (performance.now() - openedAt < 400) return;
		stateModal.modal = null;
	};
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && close()} />

<div class="gg-info-backdrop" role="presentation" onclick={close}></div>

<div class="gg-info" role="dialog" aria-modal="true" aria-label={props.title}>
	<button class="close" type="button" aria-label="Close" onclick={close}>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
	</button>
	<h1>{props.title}</h1>
	<div class="scroll">
		{@render props.children()}
	</div>
</div>

<style>
	.gg-info-backdrop,
	.gg-info {
		--u: clamp(13px, 3.6vw, 16px);
	}
	.gg-info-backdrop {
		position: fixed;
		inset: 0;
		z-index: 1000;
		background: rgba(8, 6, 6, 0.72);
		backdrop-filter: blur(7px);
		-webkit-backdrop-filter: blur(7px);
	}
	.gg-info {
		--gg-ink: #f4ecdc;
		--gg-muted: #a9abad;
		--gg-accent: #12bfe8;
		--gg-panel: rgba(14, 16, 17, 0.72);
		--gg-line: rgba(214, 218, 222, 0.22);
		--gg-title: 'GoGold Montserrat', 'Segoe UI', Arial, sans-serif;
		--gg-name: 'GoGold Oswald', 'Arial Narrow', Impact, sans-serif;
		position: fixed;
		z-index: 1001;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		width: min(calc(64 * var(--u)), calc(100vw - 32px));
		max-height: calc(100dvh - 32px);
		display: flex;
		flex-direction: column;
		background: linear-gradient(180deg, rgba(22, 25, 27, 0.97) 0%, rgba(12, 14, 15, 0.98) 100%);
		color: var(--gg-ink);
		border: 1px solid rgba(214, 218, 222, 0.55);
		border-radius: 14px;
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6);
		font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
		overflow: hidden;
	}
	h1 {
		margin: 0;
		padding: calc(1.3 * var(--u)) calc(3.5 * var(--u)) calc(0.9 * var(--u));
		text-align: center;
		font: 800 clamp(calc(1.5 * var(--u)), 4vw, calc(2.2 * var(--u))) / 1.1 var(--gg-title);
		letter-spacing: 0.02em;
		text-transform: uppercase;
		border-bottom: 1px solid var(--gg-line);
	}
	.scroll {
		/* `min-height: 0` : sans lui, Safari ne rétrécit pas l'enfant flex et la zone ne défile pas. */
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: calc(0.8 * var(--u)) clamp(calc(1 * var(--u)), 4vw, calc(2.5 * var(--u))) calc(2 * var(--u));
		-webkit-overflow-scrolling: touch;
		scrollbar-width: thin;
		scrollbar-color: rgba(214, 218, 222, 0.4) transparent;
	}
	.close {
		position: absolute;
		top: calc(0.7 * var(--u));
		right: calc(0.7 * var(--u));
		z-index: 2;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--gg-ink);
		cursor: pointer;
		display: grid;
		place-items: center;
		-webkit-tap-highlight-color: transparent;
	}
	.close svg {
		width: 60%;
		height: 60%;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: square;
		transition: transform 0.18s ease-out;
	}
	.close:hover svg {
		transform: scale(1.12);
	}
	/* Contenu des jeux : intertitres et mise en valeur dans la DA GoGold. */
	.scroll :global(h2) {
		font-family: var(--gg-name);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.01em;
		color: var(--gg-ink);
	}
	.scroll :global(h3) {
		font-family: var(--gg-name);
		font-weight: 600;
		text-transform: uppercase;
		color: var(--gg-ink);
	}
	.scroll :global(strong) {
		color: var(--gg-accent);
		font-weight: 700;
	}
	@media (max-height: 500px) and (orientation: landscape) {
		h1 {
			padding: calc(0.6 * var(--u)) calc(3.5 * var(--u)) calc(0.5 * var(--u));
			font-size: calc(1.4 * var(--u));
		}
	}
</style>
