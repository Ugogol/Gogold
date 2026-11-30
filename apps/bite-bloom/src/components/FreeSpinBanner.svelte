<script lang="ts" module>
	/**
	 * Intro, retrigger et outro partagent un seul composant et gardent les noms
	 * d'events de `apps/cluster`. Le sample réutilise lui aussi son intro pour le
	 * retrigger : rien de nouveau n'est inventé ici.
	 */
	export type EmitterEventFreeSpinBanner =
		| { type: 'freeSpinIntroShow' }
		| { type: 'freeSpinIntroHide' }
		/**
		 * `extraSpins` : tours AJOUTÉS par un retrigger — l'écran affiche « +5 ».
		 * C'est le champ que `apps/lines` prévoit (commenté) dans sa propre intro.
		 * `waitForPress` : l'écran attend le joueur (« CLICK TO CONTINUE »),
		 * comme l'intro d'`apps/lines` avec `PressToContinue`.
		 */
		| {
				type: 'freeSpinIntroUpdate';
				totalFreeSpins: number;
				extraSpins?: number;
				waitForPress?: boolean;
				/** Super Bonus : sa spécificité s'affiche sous les tours gagnés. */
				superBonus?: boolean;
		  }
		| { type: 'freeSpinOutroShow' }
		| { type: 'freeSpinOutroHide' }
		| { type: 'freeSpinOutroCountUp'; amount: number }
		/**
		 * Annonce d'une feature — même bandeau, autre texte. `art` fait surgir
		 * l'illustration du pouvoir correspondant (pack v1, catégorie « Pouvoirs »).
		 */
		| { type: 'featureAnnounce'; title: string; subtitle: string; art?: FeatureArt };

	export type FeatureArt = 'rage-start' | 'snake-start' | 'split-start';
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { BitmapText, Container, ParticleEmitter, Sprite } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';
	import { CanvasSizeRectangle, MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { stateBetDerived } from 'state-shared';
	import { waitForResolve } from 'utils-shared/wait';

	import { getContext } from '../game/context';
	import { formatWinAmount } from '../game/currency';
	import { FREE_SPIN_BANNER, TRANSITION_DURATION, VICTORY_FONT } from '../game/constants';
	import { powerPace, waitPowerSkip } from '../game/statePower.svelte';

	/**
	 * Bandeau d'annonce — entrée en Bonus, tours supplémentaires, total, pouvoirs.
	 *
	 * Le kit prescrit pour ces moments le panneau VIERGE `bonus-panel-blank` et du
	 * texte vivant (« `bonus-entry`, `free-spins`, `retrigger` → panneau vierge +
	 * données vivantes ») : les illustrations du site portent des chiffres figés,
	 * qui ne sont pas ceux du Book. Le texte est composé en police de victoire.
	 *
	 * Le maintien à l'écran est un `Tween` attendu, pas un `setTimeout` : le
	 * bookEvent suivant ne démarre pas avant la fin de l'annonce.
	 */
	const context = getContext();

	let show = $state(false);
	let title = $state('');
	let subtitle = $state('');
	/** Invite « CLICK TO CONTINUE », sur sa propre ligne : elle seule clignote. */
	let prompt = $state('');
	let art = $state<FeatureArt | null>(null);

	const hold = new Tween(0);

	/** Horloge de l'entrée et du balancement — rAF local, comme `WinPanel`. */
	let shownAt = $state(0);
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

	/** Attente du joueur en cours — l'invite clignote et un appui la résout. */
	let waiting = $state(false);
	let resolvePress = () => {};
	const press = () => {
		if (waiting) resolvePress();
	};

	const announce = async (
		nextTitle: string,
		nextSubtitle: string,
		nextArt: FeatureArt | null = null,
		waitForPress = false,
		holdMs: number = FREE_SPIN_BANNER.holdDuration,
	) => {
		title = nextTitle;
		subtitle = nextSubtitle;
		prompt = waitForPress ? FREE_SPIN_BANNER.pressPrompt : '';
		art = nextArt;
		show = true;
		shownAt = performance.now();
		hold.set(0, { duration: 0 });
		if (!waitForPress) {
			await hold.set(1, { duration: holdMs / stateBetDerived.timeScale() });
			return;
		}
		/*
		 * C'est le JOUEUR qui décide quand le jeu repart — TOUJOURS, jeu automatique
		 * compris : un joueur en live doit pouvoir réagir avant de lancer ses Free
		 * Spins. Aucune reprise automatique (choix Gogold, pas une règle Stake).
		 */
		waiting = true;
		await waitForResolve((resolve) => (resolvePress = resolve));
		waiting = false;
	};

	context.eventEmitter.subscribeOnMount({
		freeSpinIntroShow: () => (show = true),
		freeSpinIntroHide: () => (show = false),
		freeSpinIntroUpdate: async (emitterEvent) => {
			if (emitterEvent.extraSpins) {
				await announce(
					`+${emitterEvent.extraSpins} FREE SPINS`,
					`${emitterEvent.totalFreeSpins} FREE SPINS IN TOTAL`,
					null,
					emitterEvent.waitForPress,
				);
				return;
			}
			await announce(
				`${emitterEvent.totalFreeSpins} FREE SPINS WON`,
				// Ce que le joueur doit savoir pour suivre son Bonus : la grille de
				// multiplicateurs est CONSERVÉE d'un tour à l'autre. Super Bonus : elle
				// est en plus DOUBLÉE à l'entrée (un x16 devient x32, une case vide x2).
				emitterEvent.superBonus
					? 'THE SUPER BONUS DOUBLES ALL MULTIPLIERS\nAND KEEPS THEM FOR THE WHOLE BONUS'
					: 'CELL MULTIPLIERS STAY\nFOR THE WHOLE BONUS',
				null,
				emitterEvent.waitForPress,
			);
		},
		freeSpinOutroShow: () => (show = true),
		freeSpinOutroHide: () => (show = false),
		// Le montant vient du `freeSpinEnd` du Book, affiché tel quel : aucun
		// calcul, aucun cumul côté frontend.
		freeSpinOutroCountUp: async (emitterEvent) =>
			await announce('BONUS COMPLETE', `TOTAL ${formatWinAmount(emitterEvent.amount)}`, null, true),
		featureAnnounce: async (emitterEvent) => {
			// Un clic (`PowerSkip`) ferme l'annonce sans attendre la fin du maintien.
			const shown = announce(emitterEvent.title, emitterEvent.subtitle, emitterEvent.art ?? null, true);
			prompt = '';
			await Promise.race([
				shown,
				hold.set(1, { duration: FREE_SPIN_BANNER.featureHoldDuration / powerPace() }),
				waitPowerSkip(),
			]);
			resolvePress();
			waiting = false;
			show = false;
		},
	});

	const board = $derived(context.stateGameDerived.boardLayout());

	/**
	 * Le panneau prend sa taille nominale quand l'écran la permet, sinon toute la
	 * largeur moins une marge — le portrait fait ~650 unités de large. Textes et
	 * illustration suivent le même rapport `k`.
	 */
	const width = $derived(
		Math.min(FREE_SPIN_BANNER.width, context.stateLayoutDerived.mainLayout().width - 24),
	);
	const k = $derived(width / FREE_SPIN_BANNER.width);
	const panelHeight = $derived(width * (1024 / 1536));
	/*
	 * ZONE DE TEXTE DU PACK — `text-zones.json` : la pierre de `bonus-panel-blank`
	 * va de 23 % à 78 % en largeur et de 33 % à 68 % en hauteur. Le texte y est
	 * CENTRÉ, avec ou sans illustration : celle-ci mord sur le bord gauche du
	 * panneau, hors de la pierre, elle ne pousse plus le texte. Un sous-titre de
	 * pouvoir tient sur deux lignes et rétrécit si sa plus longue ligne déborde
	 * (la police peinte avance d'environ 0,58 × sa taille par caractère).
	 */
	const artX = $derived(-width * 0.5);
	/** Avec illustration, sa main mord sur la gauche de la pierre : la zone de texte commence après. */
	const zoneLeft = $derived(art ? 0.31 : 0.23);
	const textX = $derived(width * ((zoneLeft + 0.78) / 2 - 0.5));
	const textCenterY = $derived(panelHeight * ((0.33 + 0.68) / 2 - 0.5));
	const textHeight = $derived(panelHeight * (0.68 - 0.33));
	const textWidth = $derived(width * (0.78 - zoneLeft) * 0.94);
	const fit = (text: string, nominal: number) => {
		const longest = Math.max(...text.split('\n').map((line) => line.length), 1);
		return Math.min(nominal * k, textWidth / (longest * 0.58));
	};
	const titleSize = $derived(fit(title, FREE_SPIN_BANNER.titleSize));
	/** Hiérarchie : l'explication et l'invite restent nettement sous le titre. */
	const subtitleSize = $derived(Math.min(fit(subtitle, FREE_SPIN_BANNER.subtitleSize), titleSize * 0.62));
	const subtitleLines = $derived(subtitle.split('\n').length);
	/** Lignes sous le titre : sous-titre et/ou invite, réparties dans le panneau. */
	/** Positions des lignes, en fraction de la HAUTEUR DE LA PIERRE, autour de son centre. */
	const layoutY = $derived.by(() => {
		if (subtitle && prompt && subtitleLines > 1) return { title: -0.36, subtitle: 0.04, prompt: 0.4 };
		if (subtitle && prompt) return { title: -0.3, subtitle: 0.06, prompt: 0.36 };
		if (subtitleLines > 1) return { title: -0.26, subtitle: 0.2, prompt: 0.36 };
		if (subtitle) return { title: -0.16, subtitle: 0.26, prompt: 0.26 };
		return { title: 0, subtitle: 0.26, prompt: 0.26 };
	});
	const lineY = (fraction: number) => textCenterY + textHeight * fraction;
	const promptSize = $derived(Math.min(fit(FREE_SPIN_BANNER.pressPrompt, FREE_SPIN_BANNER.subtitleSize), titleSize * 0.66));
	/** L'illustration ne sort jamais de l'écran, même en portrait. */
	const artSize = $derived(
		Math.min(
			FREE_SPIN_BANNER.artSize * k,
			2 * (context.stateLayoutDerived.mainLayout().width / 2 - width * 0.5 - 8),
		),
	);

	/**
	 * Entrée du panneau (courbe `uiMotion` du pack, comme `WinPanel`) et
	 * surgissement de l'illustration : elle part petite et penchée, dépasse sa
	 * taille, puis se balance doucement tant que le bandeau est là.
	 */
	/**
	 * VIE DU PERSONNAGE — voir `FREE_SPIN_BANNER.artLife`. Une fois sorti, il
	 * sautille en cloche, penche d'un côté puis de l'autre à chaque saut et
	 * s'écrase à la retombée. `a` : avancement du surgissement (0..1).
	 */
	const artLife = (elapsed: number, a: number) => {
		const life = FREE_SPIN_BANNER.artLife;
		const live = Math.max(0, elapsed - 120 - FREE_SPIN_BANNER.artPopMs);
		const ramp = Math.min(1, live / 240);
		const n = Math.floor(live / life.hopMs);
		const u = (live % life.hopMs) / life.hopMs;
		const side = n % 2 ? 1 : -1;
		const bell = Math.sin(Math.PI * u);
		const impact = Math.exp(-u * 9);
		return {
			artRotation: -0.35 * (1 - a) + ramp * side * life.tilt * bell,
			artY: -ramp * life.hop * k * bell,
			artSx: 1 + ramp * life.squash * (impact - 0.5 * bell),
			artSy: 1 - ramp * life.squash * (impact - 0.5 * bell),
		};
	};

	const motion = $derived.by(() => {
		const elapsed = Math.max(0, now - shownAt);
		const u = Math.min(1, elapsed / FREE_SPIN_BANNER.enterMs);
		const ease = 1 - Math.pow(1 - u, 3);
		const a = Math.min(1, Math.max(0, (elapsed - 120) / FREE_SPIN_BANNER.artPopMs));
		const back = 1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2);
		/*
		 * VIE AU REPOS — une fois entré, le bandeau ne se fige jamais : le PANNEAU
		 * respire et oscille. Les textes n'ont AUCUN mouvement propre — ils suivent
		 * le panneau qui les porte, rien de plus : un texte qui bouge seul se lit mal.
		 */
		const idle = FREE_SPIN_BANNER.idle;
		const wave = (periodMs: number, phase = 0) => Math.sin((elapsed / periodMs) * Math.PI * 2 + phase);
		return {
			panelScale: (0.88 + 0.12 * ease + 0.02 * Math.sin(Math.PI * u) ** 2) * (1 + idle.breathe * wave(idle.breatheMs)),
			panelY: 18 * (1 - ease) + idle.float * wave(idle.floatMs, 1.3),
			panelRotation: idle.sway * wave(idle.swayMs, 0.6),
			artScale: a === 0 ? 0 : 0.4 + 0.6 * back,
			...artLife(elapsed, a),
		};
	});

	/**
	 * Couronne de pétales autour du panneau — l'émetteur du SDK, comme sur
	 * `WinPanel`, en version légère : quelques pétales qui dérivent tant que le
	 * bandeau est affiché.
	 */
	const petalConfig = $derived({
		alpha: { start: 0.9, end: 0 },
		scale: { start: 0.35, end: 0.55, minimumScaleMultiplier: 0.6 },
		color: { start: '#ffffff', end: '#ffe6c8' },
		speed: { start: 28, end: 8, minimumSpeedMultiplier: 0.5 },
		acceleration: { x: 0, y: 12 },
		maxSpeed: 0,
		startRotation: { min: 0, max: 360 },
		noRotation: false,
		rotationSpeed: { min: -90, max: 90 },
		lifetime: { min: 2.2, max: 3.4 },
		blendMode: 'normal',
		frequency: FREE_SPIN_BANNER.idle.petalFrequency,
		emitterLifetime: -1,
		maxParticles: 60,
		pos: { x: 0, y: 0 },
		addAtBack: false,
		spawnType: 'ring',
		spawnCircle: { x: 0, y: 0, r: width * 0.55, minR: width * 0.42 },
	});
</script>

{#if show}
	<CanvasSizeRectangle
		backgroundColor={FREE_SPIN_BANNER.veilColor}
		backgroundAlpha={FREE_SPIN_BANNER.veilAlpha}
		zIndex={FREE_SPIN_BANNER.zIndex}
	/>
{/if}

<FadeContainer {show} duration={TRANSITION_DURATION.banner} zIndex={FREE_SPIN_BANNER.zIndex + 1}>
	<MainContainer>
		{#if show}
			<Container x={board.x} y={board.y}>
				<ParticleEmitter key="petals" config={petalConfig} emit={true} />
			</Container>
		{/if}
		<Container
			x={board.x}
			y={board.y + motion.panelY}
			scale={{ x: motion.panelScale, y: motion.panelScale }}
			rotation={motion.panelRotation}
		>
			<Sprite
				key="bonus-panel-blank"
				anchor={0.5}
				{width}
				height={panelHeight}
			/>
			<!-- `fill` blanc obligatoire : la couleur est peinte dans la police. -->
			<BitmapText
				anchor={0.5}
				x={textX}
				y={lineY(layoutY.title)}
				text={title}
				style={{ fontFamily: VICTORY_FONT.family, fontSize: titleSize, fill: VICTORY_FONT.fill }}
			/>
			<BitmapText
				anchor={0.5}
				x={textX}
				y={lineY(layoutY.subtitle)}
				text={subtitle}
				style={{
					fontFamily: VICTORY_FONT.family,
					fontSize: subtitleSize,
					fill: VICTORY_FONT.fill,
					align: 'center',
				}}
			/>
			{#if prompt}
				<BitmapText
					anchor={0.5}
					x={textX}
					y={lineY(layoutY.prompt)}
					text={prompt}
					style={{ fontFamily: VICTORY_FONT.family, fontSize: promptSize * 0.85, fill: VICTORY_FONT.fill }}
				/>
			{/if}
			{#if art}
				<!-- Illustration fixe du pouvoir, à côté de son texte. -->
				<Sprite
					key={art}
					anchor={{ x: 0.5, y: 0.75 }}
					x={artX}
					y={panelHeight * 0.32 + motion.artY}
					width={artSize * motion.artScale * motion.artSx}
					height={artSize * motion.artScale * motion.artSy}
					rotation={motion.artRotation}
				/>
			{/if}
		</Container>
	</MainContainer>
</FadeContainer>

<!-- Mêmes déclencheurs que le `PressToContinue` d'`apps/lines`. -->
{#if waiting}
	<OnHotkey hotkey="Space" onpress={press} />
	<!-- Au-dessus du bandeau et de l'UI : tout l'écran est cliquable. -->
	<Container zIndex={FREE_SPIN_BANNER.zIndex + 2}>
		<OnPressFullScreen onpress={press} />
	</Container>
{/if}
