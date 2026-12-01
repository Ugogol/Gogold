<script lang="ts">
	import { onMount } from 'svelte';

	/**
	 * INTRO DU STUDIO — la vidéo GoGold, jouée UNE fois à l'ouverture de chaque
	 * jeu, par-dessus le jeu qui charge en dessous (elle n'ajoute aucune attente :
	 * l'authentification et le chargement des assets tournent pendant qu'elle
	 * joue). Ensuite apparaît l'écran de chargement du jeu.
	 *
	 * Ce n'est pas le loader « Powered by Stake Engine » (interdit, règle Engine
	 * #275) : c'est le loader du studio, autorisé.
	 *
	 *   - Muette : sans clic préalable, le navigateur ne lance une vidéo que sans
	 *     son. La musique du jeu démarre plus tard, au clic de l'écran de
	 *     chargement.
	 *   - Un appui (souris, toucher, clavier) la passe. Cet appui est consommé :
	 *     il ne lance ni l'écran de chargement ni un spin en dessous.
	 *   - Elle ne bloque jamais : si la vidéo ne démarre pas à temps (réseau lent,
	 *     lecture refusée, fichier absent), elle s'efface et le jeu continue.
	 *
	 * Fichier : `static/assets/video/gogoldIntro.mp4` du jeu, servi comme les
	 * autres assets (pas d'import Vite, qui l'intégrerait en `data:` au build).
	 */
	type Props = {
		/** Chemin de la vidéo, relatif à la page du jeu. */
		src?: string;
	};

	const props: Props = $props();

	/** Délai accordé à la vidéo pour DÉMARRER ; au-delà, l'intro s'efface. */
	const START_TIMEOUT_MS = 2500;
	/** Marge après la durée de la vidéo, au cas où `ended` n'arriverait pas. */
	const END_MARGIN_MS = 1500;
	const FADE_MS = 350;

	let video = $state<HTMLVideoElement>();
	let visible = $state(true);
	let leaving = $state(false);
	let startGuard: ReturnType<typeof setTimeout> | undefined;
	let endGuard: ReturnType<typeof setTimeout> | undefined;

	const close = () => {
		if (leaving) return;
		leaving = true;
		clearTimeout(startGuard);
		clearTimeout(endGuard);
		setTimeout(() => (visible = false), FADE_MS);
	};

	const playing = () => {
		clearTimeout(startGuard);
		clearTimeout(endGuard);
		const seconds = Number.isFinite(video?.duration) ? (video?.duration ?? 0) : 0;
		endGuard = setTimeout(close, Math.max(1, seconds) * 1000 + END_MARGIN_MS);
	};

	onMount(() => {
		// Clavier : tant que l'intro est là, toute touche la passe et s'arrête ici
		// (phase de capture sur `window`, avant les raccourcis du jeu).
		const keys = (event: KeyboardEvent) => {
			if (!visible) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			if (event.type === 'keydown') close();
		};
		window.addEventListener('keydown', keys, true);
		window.addEventListener('keyup', keys, true);

		startGuard = setTimeout(close, START_TIMEOUT_MS);
		if (video) {
			video.muted = true;
			video.play().catch(close);
		}

		return () => {
			window.removeEventListener('keydown', keys, true);
			window.removeEventListener('keyup', keys, true);
			clearTimeout(startGuard);
			clearTimeout(endGuard);
		};
	});
</script>

{#if visible}
	<div class="intro" class:leaving style:--fade="{FADE_MS}ms" onpointerdown={close} role="presentation">
		<video
			bind:this={video}
			src={props.src ?? './assets/video/gogoldIntro.mp4'}
			muted
			playsinline
			preload="auto"
			disablepictureinpicture
			onplaying={playing}
			onended={close}
			onerror={close}
		></video>
	</div>
{/if}

<style>
	/* Fond = bord de la vidéo (#030303) : en portrait, l'image 16:9 se prolonge sans bandes visibles. */
	.intro {
		position: fixed;
		inset: 0;
		z-index: 2000;
		background: #030303;
		cursor: pointer;
		opacity: 1;
		transition: opacity var(--fade) ease-out;
		touch-action: none;
	}
	.intro.leaving {
		opacity: 0;
		pointer-events: none;
	}
	/*
	 * La vidéo garde son cadre 16:9, centrée ; ses bords se fondent dans le fond
	 * (masque), sinon son halo central laissait une jonction visible en portrait.
	 */
	.intro {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	video {
		display: block;
		width: min(100vw, calc(100vh * 16 / 9));
		height: auto;
		aspect-ratio: 16 / 9;
		object-fit: contain;
		pointer-events: none;
		--edge: linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent),
			linear-gradient(to right, transparent, #000 6%, #000 94%, transparent);
		-webkit-mask-image: var(--edge);
		-webkit-mask-composite: source-in;
		mask-image: var(--edge);
		mask-composite: intersect;
	}
</style>
