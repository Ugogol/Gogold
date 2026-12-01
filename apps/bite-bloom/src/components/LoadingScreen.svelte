<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type * as PIXI from 'pixi.js';
	import { Container, SpineProvider, SpineTrack, Sprite } from 'pixi-svelte';
	import { FadeContainer, LoadingProgress } from 'components-pixi';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import { stateModal } from 'state-shared';
	import FitText from './FitText.svelte';
	import { getContext } from '../game/context';
	import { formatMaxWin } from '../game/config';
	import { word } from '../game/wording';
	import { GAME_LOGO, LOADING_SCREEN } from '../game/constants';

	/**
	 * Écran de chargement — même rôle et même cycle que celui d'`apps/lines` :
	 * progression, « appuyer pour jouer », puis fondu vers le jeu.
	 *
	 * L'appui n'est pas un ornement : le navigateur n'autorise l'audio qu'après
	 * une interaction. C'est pour cela que `Sound` n'est monté qu'après lui.
	 *
	 * Visuels du pack : le logo, et le rail à quatre bourgeons dont la
	 * progression est un MASQUE vivant (`metadata/ui-states.json` : « no
	 * percentage baked »). Le rail éteint sert de fond, le rail coloré se
	 * découvre par-dessus.
	 */
	type Props = { onloaded: () => void };
	const props: Props = $props();
	const context = getContext();

	let leaving = $state(false);

	/**
	 * Connexion impossible (règle Engine #274) : `Authenticate` affiche l'erreur
	 * du SDK ; l'écran de chargement ne propose alors plus de jouer et dit
	 * pourquoi, au lieu de lancer un jeu sans session.
	 */
	const connectionError = $derived(stateModal.modal?.name === 'error');

	const leave = async () => {
		if (leaving || !context.stateApp.loaded || connectionError) return;
		leaving = true;
		await waitForTimeout(LOADING_SCREEN.fadeOutMs);
		props.onloaded();
	};

	/**
	 * Écran fermé : ses grandes images (barre, carte, invite, case de la carte
	 * MULTIPLIERS — ~12 Mo décodés) quittent la carte graphique. Le ramasse-miettes
	 * de textures est coupé (`KeepTexturesResident`), elles y resteraient toute la
	 * session pour rien ; si l'écran revenait, Pixi les y renverrait de lui-même.
	 * Les images partagées avec le jeu (logo, illustrations des pouvoirs) restent.
	 */
	const SCREEN_ONLY = ['loading', 'loading-card', 'loading-prompt', 'multiplier-cell-card'];
	onDestroy(() => {
		for (const key of SCREEN_ONLY) (context.stateApp.loadedAssets?.[key] as PIXI.Texture | undefined)?.source?.unload();
	});

	/** Clignement doux de l'invite. */
	let now = $state(0);
	onMount(() => {
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	const main = $derived(context.stateLayoutDerived.mainLayout());

	/**
	 * PRÉSENTATION DES BONUS — quatre cartes qui défilent pendant le chargement et
	 * jusqu'au clic. Textes fixes ; seul un fondu enchaîne les cartes. Les
	 * illustrations sont préchargées (`assets.ts`) pour être là dès l'affichage.
	 */
	/**
	 * La PREMIÈRE carte met en avant le gain maximal (`MAX_WIN_MULTIPLIER`, le
	 * wincap du Math) : c'est la promesse du jeu, elle se lit avant les règles.
	 */
	const SLIDES = $derived([
		{ art: null, title: 'WIN UP TO', text: `${formatMaxWin()} ${word('YOUR BET', 'YOUR PLAY')}` },
		{ art: 'bud-open', title: 'FREE SPINS', text: 'CONNECT THE WILD 4 TIMES IN ONE SPIN\nTO WIN 10 FREE SPINS' },
		{ art: 'multiplier-cell-card', title: 'MULTIPLIERS', text: 'EVERY WIN DOUBLES ITS CELLS\nAND THEY STAY FOR THE WHOLE BONUS' },
		{ art: 'super-wild', title: 'SUPER BONUS', text: 'CONNECT THE RARE SUPER WILD 4 TIMES:\nALL MULTIPLIERS DOUBLED' },
		{ art: 'rage-start', title: 'WILD POWERS', text: 'A FREE SPIN WITHOUT A WIN CAN UNLEASH\nRAGE, WILD SURF OR WILD SPLIT' },
	]);
	const cycle = LOADING_SCREEN.slideMs;
	/**
	 * La carte du gain maximal TIENT jusqu'à `firstSlideMs` : c'est la promesse
	 * du jeu, elle reste le temps d'être lue. Ensuite, le cycle normal (qui y
	 * revient après la dernière carte).
	 */
	const hold = LOADING_SCREEN.firstSlideMs;
	const slideIndex = $derived(now < hold ? 0 : (1 + Math.floor((now - hold) / cycle)) % SLIDES.length);
	const slide = $derived(SLIDES[slideIndex]);
	/** Fondu d'entrée et de sortie de chaque carte. */
	const slideAlpha = $derived.by(() => {
		const fade = LOADING_SCREEN.slideFadeMs;
		if (now < hold) return Math.max(0, Math.min(1, (hold - now) / fade));
		const t = (now - hold) % cycle;
		return Math.max(0, Math.min(1, t / fade, (cycle - t) / fade));
	});
	/** Carte : le cadre, puis sa zone intérieure en coordonnées locales (centre = 0). */
	const cardWidth = $derived(Math.min(LOADING_SCREEN.cardWidth, main.width - 24));
	const cardHeight = $derived(cardWidth * LOADING_SCREEN.cardAspect);
	const inner = $derived({
		left: (LOADING_SCREEN.cardInner.left - 0.5) * cardWidth,
		right: (LOADING_SCREEN.cardInner.right - 0.5) * cardWidth,
		top: (LOADING_SCREEN.cardInner.top - 0.5) * cardHeight,
		bottom: (LOADING_SCREEN.cardInner.bottom - 0.5) * cardHeight,
	});
	const innerHeight = $derived(inner.bottom - inner.top);
	const innerY = $derived((inner.top + inner.bottom) / 2);
	/**
	 * GROUPE illustration + texte, CENTRÉ dans le cadre : le texte mesure sa
	 * largeur réelle (`FitText.onfit`), le groupe se place autour du centre de la
	 * zone intérieure. L'illustration est comptée à sa largeur VISIBLE (ses toiles
	 * ont des marges transparentes).
	 */
	const innerX = $derived((inner.left + inner.right) / 2);
	/**
	 * Téléphone debout : la LARGEUR limite la taille du texte, et l'illustration
	 * en prenait un quart. Sans elle le texte gagne ~45 % : on la retire en
	 * portrait, le texte occupe tout le cadre.
	 */
	const showArt = $derived(context.stateLayoutDerived.layoutType() !== 'portrait');
	/**
	 * Illustration : son DESSIN (`LOADING_SCREEN.art`) fait `artHeight` de la
	 * zone intérieure, au plus autant de large ; la toile est agrandie d'autant
	 * et décalée pour que le dessin tombe au centre de sa place.
	 */
	const art = $derived.by(() => {
		const visible = slide.art ? LOADING_SCREEN.art[slide.art] : undefined;
		if (!showArt || !visible) return null;
		const target = innerHeight * LOADING_SCREEN.artHeight;
		const size = Math.min(target / visible.h, target / visible.w);
		return {
			key: slide.art as string,
			size,
			width: size * visible.w,
			dx: (0.5 - visible.cx) * size,
			dy: (0.5 - visible.cy) * size,
		};
	});
	const artGap = $derived(innerHeight * LOADING_SCREEN.artGap);
	/** Marge intérieure de part et d'autre du groupe. */
	const padding = $derived(innerHeight * 0.18);
	/** Place laissée au texte : la zone intérieure moins l'illustration et les marges. */
	const textWidth = $derived(inner.right - inner.left - (art ? art.width + artGap : 0) - 2 * padding);
	let fittedWidth = $state(0);
	const artSpace = $derived(art ? art.width + artGap : 0);
	const groupWidth = $derived(artSpace + (fittedWidth || textWidth));
	const groupLeft = $derived(innerX - groupWidth / 2);
	const artX = $derived(groupLeft + (art ? art.width / 2 : 0));
	const textX = $derived(groupLeft + artSpace + (fittedWidth || textWidth) / 2);

	/** Cadre du « PRESS TO PLAY » : plus large pour le message d'erreur. */
	const promptWidth = $derived(
		Math.min(connectionError ? LOADING_SCREEN.errorWidth : LOADING_SCREEN.promptWidth, main.width - 24),
	);
	const promptText = $derived(connectionError ? 'CONNECTION LOST. PLEASE RELOAD' : LOADING_SCREEN.prompt);
	const promptInnerWidth = $derived(promptWidth * (LOADING_SCREEN.promptInner.right - LOADING_SCREEN.promptInner.left));
	const promptHeight = $derived(promptWidth * LOADING_SCREEN.promptAspect);
	const promptInnerY = $derived(
		((LOADING_SCREEN.promptInner.top + LOADING_SCREEN.promptInner.bottom) / 2 - 0.5) * promptHeight,
	);
	const railHeight = $derived(LOADING_SCREEN.railWidth / LOADING_SCREEN.railAspect);
	const railWidth = $derived(Math.min(LOADING_SCREEN.railWidth, main.width - 40));
	const logoWidth = $derived(Math.min(LOADING_SCREEN.logoWidth, main.width - 40));
</script>

<FadeContainer show={!leaving} duration={LOADING_SCREEN.fadeOutMs}>
	<MainContainer>
		<Container x={main.width * 0.5} y={main.height * LOADING_SCREEN.logoY}>
			<!-- Logo animé (`bloom`) ; l'origine du squelette est au centre du dessin. -->
			<SpineProvider key="logo" width={logoWidth * GAME_LOGO.canvasRatio}>
				<SpineTrack trackIndex={0} animationName="bloom" loop />
			</SpineProvider>
		</Container>

		<!-- Carte de présentation : panneau prune, illustration à gauche, texte fixe. -->
		<Container x={main.width * 0.5} y={main.height * LOADING_SCREEN.cardY} alpha={slideAlpha}>
			<Sprite key="loading-card" anchor={0.5} width={cardWidth} height={cardHeight} />
			{#if slide.art}
				{#if art}
					<Sprite
						key={art.key}
						anchor={0.5}
						x={artX + art.dx}
						y={innerY + art.dy}
						width={art.size}
						height={art.size}
					/>
				{/if}
				<FitText
					x={textX}
					y={innerY}
					maxWidth={textWidth}
					maxHeight={innerHeight * 0.7}
					onfit={(width) => (fittedWidth = width)}
					gap={innerHeight * 0.04}
					lines={[
						{ text: slide.title, size: innerHeight * 0.3 },
						{ text: slide.text, size: innerHeight * 0.17 },
					]}
				/>
			{:else}
				<!-- Carte du gain maximal : centrée, le montant en très grand. -->
				<FitText
					x={innerX}
					y={innerY}
					maxWidth={(inner.right - inner.left) * 0.86}
					maxHeight={innerHeight * 0.76}
					gap={innerHeight * 0.02}
					lines={[
						{ text: slide.title, size: innerHeight * 0.22 },
						{ text: slide.text, size: innerHeight * 0.42 },
					]}
				/>
			{/if}
		</Container>

		<Container x={main.width * 0.5} y={main.height * LOADING_SCREEN.railY}>
			{#if !context.stateApp.loaded}
				<!-- Barre du site (onglet Interface), à ses vraies proportions. -->
				<LoadingProgress width={railWidth} height={railWidth / LOADING_SCREEN.railAspect}>
					{#snippet background(sizes)}
						<Sprite key="loading" {...sizes} alpha={0.35} tint={0x8a7a99} />
					{/snippet}
					{#snippet progress(sizes)}
						<Sprite key="loading" {...sizes} />
					{/snippet}
					{#snippet frame()}{/snippet}
				</LoadingProgress>
			{:else}
				<!-- Cadre de lianes : l'invite crème s'y lit sur le fond prune. -->
				<Container y={railHeight * 0.3}>
					<Sprite key="loading-prompt" anchor={0.5} width={promptWidth} height={promptHeight} />
					<FitText
						x={0}
						y={promptInnerY}
						maxWidth={promptInnerWidth * 0.82}
						maxHeight={promptHeight * (LOADING_SCREEN.promptInner.bottom - LOADING_SCREEN.promptInner.top) * 0.62}
						lines={[{ text: promptText, size: LOADING_SCREEN.promptSize }]}
					/>
				</Container>
			{/if}
		</Container>
	</MainContainer>
</FadeContainer>

<OnHotkey hotkey="Space" onpress={leave} />
<OnPressFullScreen onpress={leave} />
