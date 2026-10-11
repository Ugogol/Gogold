<script lang="ts" module>
	import type { WinLevelAlias } from '../game/winLevelMap';

	export type EmitterEventWinPanel = {
		type: 'winPanelShow';
		text: string;
		presentDuration: number;
		amount: number;
		alias: WinLevelAlias;
	};
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { backOut, quadOut } from 'svelte/easing';
	import { onDestroy } from 'svelte';
	import { BitmapText, Container, ParticleEmitter, Sprite } from 'pixi-svelte';
	import { CanvasSizeRectangle, MainContainer } from 'components-layout';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';
	import { fountain } from 'constants-shared/particleConfig';
	import { LEVEL_PARTICLE_COIN_MAP } from 'constants-shared/particleCoin';

	import { getContext } from '../game/context';
	import { formatWinAmount } from '../game/currency';
	import { VICTORY_FONT, WIN_PANEL, WIN_TRANCE } from '../game/constants';
	import { startTrance, stopTrance } from '../game/stateFx.svelte';

	/**
	 * Panneau de GROS GAIN — « BIG WIN », « EPIC WIN », « MAX WIN »…
	 *
	 * Le pack livre un panneau VIERGE : le titre et le montant sont du texte
	 * vivant, composé avec la police peinte. Il n'existe pas d'image « BIG WIN »
	 * toute faite, et il ne faut donc pas en chercher une.
	 *
	 * ── TOUT VIENT DU BOOK ──────────────────────────────────────────────────
	 * Le montant ET le niveau sont des données du Book. `setWin` porte un champ
	 * `winLevel` que `winLevelMap` traduit en texte et en durée. Le frontend ne
	 * compare aucun montant à aucun seuil : décider ici qu'un gain est « gros »
	 * reviendrait à réinventer une règle que le Math possède déjà.
	 *
	 * ── POURQUOI IL GÈRE SON PROPRE CYCLE ───────────────────────────────────
	 * Le handler l'ATTEND. Si ce composant résolvait immédiatement, le panneau
	 * s'afficherait et la suite du book se jouerait derrière lui. Il tient donc
	 * l'écran pendant `presentDuration` avant de rendre la main, décompte
	 * compris.
	 */
	const context = getContext();

	let title = $state<string | null>(null);
	let amount = $state(0);
	let alias = $state<WinLevelAlias>('big');

	/**
	 * Palier de mise en scène : 0 big, 1 super et mega, 2 epic, 3 max. Il règle
	 * la transe (`WIN_TRANCE`) et les particules.
	 */
	const TIER: Partial<Record<WinLevelAlias, number>> = { big: 0, super: 1, mega: 1, epic: 2, max: 3 };
	const tier = $derived(TIER[alias] ?? 0);

	/**
	 * LE MONTANT MONTE — lentement. Le décompte occupe les trois quarts de la
	 * présentation, elle-même calée sur la phrase musicale du palier : un Mega
	 * Win monte pendant six secondes, un Max Win pendant plus de huit. Une
	 * montée en une seconde affichait le montant final avant que le joueur ait
	 * pu le voir grandir.
	 *
	 * La courbe ralentit sur la fin (`quadOut`) : les derniers chiffres défilent
	 * assez lentement pour être lus.
	 */
	const shown = new Tween(0, { easing: quadOut });
	let counting = $state(false);
	/** Rebond du montant quand il atteint sa valeur finale. */

	/** Interrompre le décompte : un appui sur l'écran, comme dans tout jeu Stake. */
	let skip: (() => void) | null = null;

	context.eventEmitter.subscribeOnMount({
		winPanelShow: async (event: {
			text: string;
			presentDuration: number;
			amount: number;
			alias: WinLevelAlias;
		}) => {
			title = event.text;
			amount = event.amount;
			alias = event.alias;
			counting = true;

			/*
			 * LA TRANSE — un vignettage doré qui bat en rythme, plus intense à chaque
			 * palier. AUCUN tremblement, ni du plateau ni du panneau (retirés à la
			 * demande).
			 */
			const eventTier = TIER[event.alias] ?? 0;
			startTrance({ kind: 'win', ...WIN_TRANCE[eventTier] });
			shown.set(0, { duration: 0 });

			// Le Max Win garde sa pleine durée même en turbo : il est rare, il
			// conclut le pari, et c'est LE moment que le joueur doit savourer.
			const pace = event.alias === 'max' ? 1 : stateBetDerived.timeScale();
			const countDuration = (event.presentDuration * WIN_PANEL.countUpShare) / pace;

			/*
			 * Roulement du décompte — la boucle composée `win_rollup` (carillon en
			 * notes rapides) tourne tant que le montant défile, puis s'arrête net ;
			 * le `win_end` final est joué par le handler. Purement décoratif.
			 */
			context.eventEmitter.broadcast({ type: 'soundLoop', name: 'win_rollup' });

			const skipped = new Promise<'skip'>((resolve) => (skip = () => resolve('skip')));
			const outcome = await Promise.race([
				shown.set(amount, { duration: countDuration }).then(() => 'done' as const),
				skipped,
			]);
			context.eventEmitter.broadcast({ type: 'soundStop', name: 'win_rollup' });
			if (outcome === 'skip') shown.set(amount, { duration: 0 });
			counting = false;
			skip = null;

			// Après un saut, le montant reste lisible un court instant ; sinon le
			// panneau tient jusqu'au bout de sa phrase musicale.
			const hold =
				outcome === 'skip'
					? WIN_PANEL.holdAfterSkipMs
					: (event.presentDuration - event.presentDuration * WIN_PANEL.countUpShare) / pace;
			await waitForTimeout(hold);
			stopTrance('win');
			title = null;
		},
		/** Un nouveau tour efface un panneau qui traînerait. */
		boardHide: () => {
			context.eventEmitter.broadcast({ type: 'soundStop', name: 'win_rollup' });
			if (title) stopTrance('win');
			title = null;
		},
	});

	/**
	 * Montant dans la MONNAIE du joueur — formatage du SDK, voir `currency.ts`.
	 * Il rétrécit pour tenir dans le panneau : un Max Win à sept chiffres
	 * déborderait à la taille nominale.
	 */
	const formatted = $derived(formatWinAmount(Math.round(shown.current)));
	const amountSize = $derived(
		Math.min(WIN_PANEL.amountSize, (WIN_PANEL.width * WIN_PANEL.amountFit) / (formatted.length * 0.58)),
	);

	/**
	 * PÉTALES — l'émetteur de particules du SDK (`ParticleEmitter`), avec la
	 * fontaine de `constants-shared` et sa puissance par palier
	 * (`LEVEL_PARTICLE_COIN_MAP`), comme les pièces d'`apps/lines`. Seule la
	 * texture change : nos pétales et pollen, à leur échelle.
	 */
	const SDK_ALIAS: Partial<Record<WinLevelAlias, keyof typeof LEVEL_PARTICLE_COIN_MAP>> = {
		big: 'big',
		super: 'superwin',
		mega: 'mega',
		epic: 'epic',
		max: 'max',
	};
	const fountainConfig = $derived({
		...fountain,
		...(LEVEL_PARTICLE_COIN_MAP[SDK_ALIAS[alias] ?? 'big'] ?? {}),
		scale: { start: 0.55, end: 0.75, minimumScaleMultiplier: 0.6 },
		maxParticles: 160 + 60 * tier,
	});

	/** Couronne de pétales autour du panneau, à partir de l'Epic. */
	const ringConfig = $derived({
		alpha: { start: 1, end: 0 },
		scale: { start: 0.45, end: 0.85, minimumScaleMultiplier: 0.5 },
		color: { start: '#ffffff', end: '#ffe6b0' },
		speed: { start: 70, end: 20, minimumSpeedMultiplier: 0.5 },
		acceleration: { x: 0, y: 0 },
		maxSpeed: 0,
		startRotation: { min: 0, max: 360 },
		noRotation: false,
		rotationSpeed: { min: -120, max: 120 },
		lifetime: { min: 1.6, max: 2.8 },
		blendMode: 'normal',
		frequency: tier >= 3 ? 0.012 : 0.022,
		emitterLifetime: -1,
		maxParticles: 220,
		pos: { x: 0, y: 0 },
		addAtBack: false,
		spawnType: 'ring',
		spawnCircle: { x: 0, y: 0, r: WIN_PANEL.width * 0.62, minR: WIN_PANEL.width * 0.5 },
	});

	/**
	 * AU CENTRE DE L'ÉCRAN — de la zone de jeu plus exactement, au-dessus de la
	 * barre de l'UI Stake, pour que le panneau ne passe jamais sous les boutons.
	 */
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const center = $derived({
		x: main.width * 0.5,
		y: (main.height - context.stateGameDerived.gameBarBand()) * 0.5,
	});

	/**
	 * ENTRÉE, MAINTIEN, SORTIE — courbe reprise de `uiMotion` du pack.
	 *
	 * Le panneau monte en place sur `enterMs` avec un amorti cubique, puis
	 * respire indéfiniment sur `loopMs` : une oscillation lente en hauteur et une
	 * rotation de quelques millièmes de radian. L'amplitude est minuscule et
	 * c'est voulu — ce qui doit attirer l'œil, c'est le montant qui défile, pas
	 * le panneau qui s'agite.
	 *
	 * Le temps est compté par un `requestAnimationFrame` local plutôt que par le
	 * ticker Pixi : ce composant n'a pas accès à l'application, et le `Ticker`
	 * partagé appartient au SDK.
	 */
	let elapsed = $state(0);
	let frame: number | undefined;

	$effect(() => {
		if (!title) {
			if (frame) cancelAnimationFrame(frame);
			frame = undefined;
			elapsed = 0;
			return;
		}
		const start = performance.now();
		const step = (now: number) => {
			elapsed = now - start;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => {
			if (frame) cancelAnimationFrame(frame);
			frame = undefined;
		};
	});

	onDestroy(() => {
		if (frame) cancelAnimationFrame(frame);
	});

	const motion = $derived.by(() => {
		const { enterMs, loopMs } = WIN_PANEL.motion;
		const u = Math.max(0, Math.min(1, elapsed / enterMs));
		const ease = 1 - Math.pow(1 - u, 3);
		const t = (Math.max(0, elapsed - enterMs) / loopMs) * 2 * Math.PI;
		return {
			alpha: Math.min(1, u * 2),
			scale: 0.88 + 0.12 * ease + 0.02 * Math.sin(Math.PI * u) ** 2,
			y: 18 * (1 - ease) + 2 * (1 - Math.cos(t)),
			rotation: 0.003 * Math.sin(t),
		};
	});
</script>

{#if title}
	<!--
		UN SEUL calque racine, au zIndex du panneau : voile et panneau y sont
		frères, voile DESSOUS. Posés séparément à la racine, le voile (zIndex 29)
		passait devant le `MainContainer` du panneau (zIndex 0) et l'assombrissait.
	-->
	<Container zIndex={WIN_PANEL.zIndex}>
		<!-- Voile : le gain est seul à l'écran. Un appui interrompt le décompte. -->
		<CanvasSizeRectangle
			backgroundColor={WIN_PANEL.veilColor}
			backgroundAlpha={WIN_PANEL.veilAlpha * motion.alpha}
			eventMode="static"
			cursor={counting ? 'pointer' : 'default'}
			onpointerup={() => skip?.()}
		/>
		<MainContainer>
			<Container x={center.x} y={center.y + WIN_PANEL.width * 0.12}>
				<ParticleEmitter key="petals" config={fountainConfig} emit={true} />
			</Container>
			{#if tier >= 2}
				<Container x={center.x} y={center.y}>
					<ParticleEmitter key="petals" config={ringConfig} emit={true} />
				</Container>
			{/if}
			<Container
				x={center.x}
				y={center.y + motion.y}
				alpha={motion.alpha}
				scale={{ x: motion.scale, y: motion.scale }}
				rotation={motion.rotation}
			>
			<Sprite
				key="win-panel-blank"
				anchor={{ x: 0.5, y: 0.5 }}
				width={WIN_PANEL.width}
				height={(WIN_PANEL.width * WIN_PANEL.artHeight) / WIN_PANEL.artWidth}
			/>

			<!--
				`fill` BLANC obligatoire : les couleurs et l'ombre sont peintes dans la
				texture de la police, et Pixi teinte le glyphe par cette valeur.
			-->
			<BitmapText
				anchor={{ x: 0.5, y: 0.5 }}
				y={WIN_PANEL.titleOffsetY}
				text={title}
				style={{
					fontFamily: VICTORY_FONT.family,
					fontSize: WIN_PANEL.titleSize,
					fill: VICTORY_FONT.fill,
				}}
			/>
			<BitmapText
				anchor={{ x: 0.5, y: 0.5 }}
				y={WIN_PANEL.amountOffsetY}
				text={formatted}
				style={{
					fontFamily: VICTORY_FONT.family,
					fontSize: amountSize,
					fill: VICTORY_FONT.fill,
				}}
			/>
			</Container>
		</MainContainer>
	</Container>
{/if}
