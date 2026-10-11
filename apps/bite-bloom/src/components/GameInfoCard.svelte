<script lang="ts">
	import type { Snippet } from 'svelte';
	import { stateModal } from 'state-shared';

	/**
	 * Carte d'information du jeu — enveloppe commune aux règles et à la table
	 * de gains, ouvertes depuis le menu de l'UI Stake.
	 *
	 * ── POURQUOI UNE CARTE, ET PAS LES GABARITS DU SITE TELS QUELS ──────────
	 * Le pack livre `paytable` et `rules` comme des PAGES PEINTES : lignes
	 * réglées, titre et pictogrammes figés, mise en page fixe. Y caler du texte
	 * vivant de taille variable donnait un résultat illisible dès que l'écran
	 * rétrécit. On en reprend donc le langage — papier crème, couronne de
	 * pétales découpée dans le gabarit, encre prune du pack (`#531936`) — dans
	 * une carte qui se lit et qui DÉFILE.
	 *
	 * La modale Stake occupait tout l'écran sans défilement possible. La carte
	 * vit au-dessus d'elle, centrée, limitée en hauteur, avec son propre
	 * défilement et son bouton de fermeture.
	 */
	type Props = { header: string; title?: string; children: Snippet };
	const props: Props = $props();

	/**
	 * GARDE ANTI-FERMETURE IMMÉDIATE. Sur téléphone, le tap qui ouvre la carte
	 * (bouton du menu, géré par Pixi au `pointerup`) est suivi d'un `click` de
	 * compatibilité AU MÊME ENDROIT — qui tombait sur le fond de la carte, tout
	 * juste monté, et la refermait aussitôt. Même parade que le `Popup` de
	 * Stake : rien ne ferme la carte pendant ses premières 400 ms.
	 */
	const openedAt = performance.now();
	const close = () => {
		if (performance.now() - openedAt < 400) return;
		stateModal.modal = null;
	};
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && close()} />

<div class="backdrop" role="presentation" onclick={close}></div>

<div class="card" role="dialog" aria-modal="true" aria-label={props.title ?? 'Game information'}>
	<button class="close" type="button" aria-label="Close" onclick={close}>×</button>
	<img class="header" src={`./assets/sprites/ui/${props.header}.webp`} alt="" />
	{#if props.title}
		<h1>{props.title}</h1>
	{/if}
	<div class="scroll">
		{@render props.children()}
	</div>
</div>

<style>
	/* Opaque : la modale Stake qui porte la carte reste dessous, avec sa propre
	   croix de fermeture — on ne doit voir que la nôtre. */
	/*
	 * UNITÉ FIXE — l'UI HTML de Stake met `html { font-size: 50% }` sous 500 px
	 * de large : tout ce qui est en `rem` y est divisé par deux, illisible sur
	 * téléphone. Nos pages mesurent donc en `--u` (16 px), pas en `rem`.
	 */
	.backdrop,
	.card {
		--u: clamp(13px, 3.6vw, 16px);
	}
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgba(26, 6, 18, 0.92);
		z-index: 1000;
	}
	.card {
		position: fixed;
		z-index: 1001;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		/* Gouttière de 16 px sur téléphone, bordure comprise (`border-box`). */
		box-sizing: border-box;
		width: min(calc(64 * var(--u)), calc(100vw - 32px));
		max-height: calc(100dvh - 32px);
		display: flex;
		flex-direction: column;
		background: #fcf1df;
		color: #531936;
		border-radius: calc(2 * var(--u));
		border: calc(0.35 * var(--u)) solid #f08a6c;
		box-shadow:
			0 0 0 calc(0.3 * var(--u)) #6b1f43,
			0 calc(1.5 * var(--u)) calc(4 * var(--u)) rgba(0, 0, 0, 0.55);
		font-family: 'Trebuchet MS', 'Arial Rounded MT Bold', Arial, sans-serif;
		overflow: hidden;
	}
	/* Couronne du gabarit du pack, détourée en dégradé vers le bas : elle se
	   fond dans le papier, sans coupe nette (voir docs/ASSETS.md). */
	.header {
		display: block;
		width: min(92%, calc(40 * var(--u)));
		margin: calc(0.6 * var(--u)) auto 0;
		flex: none;
		pointer-events: none;
	}
	h1 {
		margin: calc(-0.8 * var(--u)) 0 calc(0.4 * var(--u));
		position: relative;
		text-align: center;
		font-size: clamp(calc(1.6 * var(--u)), 4vw, calc(2.6 * var(--u)));
		font-weight: 900;
		letter-spacing: 0.04em;
		color: #8a1c4f;
		text-shadow: 0 calc(0.12 * var(--u)) 0 #f7c9a8;
	}
	.scroll {
		/* `min-height: 0` : sans lui, Safari ne rétrécit pas l'enfant flex et la
		   zone ne défile pas — le contenu est simplement coupé. */
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: calc(0.5 * var(--u)) clamp(calc(1 * var(--u)), 4vw, calc(2.5 * var(--u))) calc(2 * var(--u));
		-webkit-overflow-scrolling: touch;
	}
	.close {
		position: absolute;
		top: calc(0.6 * var(--u));
		right: calc(0.8 * var(--u));
		z-index: 2;
		width: calc(2.8 * var(--u));
		height: calc(2.8 * var(--u));
		border-radius: 50%;
		border: calc(0.2 * var(--u)) solid #6b1f43;
		background: #fff6ea;
		color: #6b1f43;
		font-size: calc(1.8 * var(--u));
		line-height: 1;
		font-weight: 900;
		cursor: pointer;
	}
	.close:hover {
		background: #ffe4cc;
	}
	/* Téléphone couché : peu de hauteur. La couronne et le titre se font
	   discrets, la place va au contenu qui défile. */
	@media (max-height: 500px) and (orientation: landscape) {
		.header {
			width: auto;
			height: 22vh;
			margin-top: calc(0.3 * var(--u));
		}
		h1 {
			margin: calc(-0.4 * var(--u)) 0 0;
			font-size: calc(1.5 * var(--u));
		}
	}
</style>
