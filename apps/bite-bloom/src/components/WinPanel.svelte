<script lang="ts" module>
	import type { WinLevelAlias, WinLevelKey } from '../game/winLevelMap';

	export type EmitterEventWinPanel = {
		type: 'winPanelShow';
		text: string;
		presentDuration: number;
		amount: number;
		alias: WinLevelAlias;
		/**
		 * Fin de Bonus : une fois le montant final atteint, « CLICK TO CONTINUE »
		 * et attente du joueur ; le panneau reste OUVERT — le rideau le recouvre
		 * puis il est retiré (`winPanelHide`).
		 */
		waitForPress?: boolean;
		/** Table de seuils du Math pour le rythme du décompte (`WIN_TIER_ENTRY`). */
		levelKey?: WinLevelKey;
	}
	| { type: 'winPanelHide' };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { onDestroy } from 'svelte';
	import { BitmapText, Container, ParticleEmitter, Sprite } from 'pixi-svelte';
	import { CanvasSizeRectangle, MainContainer } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';
	import { fountain } from 'constants-shared/particleConfig';
	import { LEVEL_PARTICLE_COIN_MAP } from 'constants-shared/particleCoin';
	import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';

	import { getContext } from '../game/context';
	import { formatWinAmount } from '../game/currency';
	import { FREE_SPIN_BANNER, VICTORY_FONT, WIN_PANEL, WIN_TIER_AUDIO, WIN_TRANCE } from '../game/constants';
	import { startTrance, stopTrance } from '../game/stateFx.svelte';
	import { MAX_WIN_MULTIPLIER } from '../game/config';
	import { evaluateWin, tierPath, WIN_ASPECT, type WinStage, type WinTier } from '../game/winCelebration';
	import { WIN_TIER_ENTRY } from '../game/winLevelMap';

	/**
	 * Célébration des GROS GAINS — « BIG WIN » jusqu'à « MAX WIN ».
	 *
	 * ── TOUT VIENT DU BOOK ──────────────────────────────────────────────────
	 * Le montant ET le palier final sont des données du Book : `setWin` porte un
	 * `winLevel` que `winLevelMap` traduit en palier et en durée. Rien ici ne
	 * décide qu'un gain est « gros ».
	 *
	 * ── LA MONTÉE ───────────────────────────────────────────────────────────
	 * La célébration PASSE PAR CHAQUE PALIER jusqu'à celui du Book : un Max Win
	 * s'ouvre en Big Win, puis devient Super, Mega, Epic et Max. Le décompte est
	 * découpé aux SEUILS d'entrée des paliers (`WIN_TIER_ENTRY`, recopiés du
	 * Math — ils ne servent qu'au rythme) : le montant file, FREINE à
	 * l'approche du seuil, s'y arrête un instant — on croit que c'est fini —,
	 * puis la couronne rebondit au palier suivant (`winCelebration.ts`) et le
	 * montant repart. À chaque palier : pose du pack, titre qui s'échange,
	 * pétales en plus, transe plus forte, bruit d'argent qui s'emballe et
	 * carillon (`WIN_TIER_AUDIO`) — la musique de la machine est coupée.
	 *
	 * Un appui fait passer au palier SUIVANT (montant posé sur son seuil), jamais
	 * directement au dernier.
	 *
	 * ── POURQUOI IL GÈRE SON PROPRE CYCLE ───────────────────────────────────
	 * Le handler l'ATTEND. Il tient l'écran pendant `presentDuration`, décompte
	 * compris, puis joue sa sortie avant de rendre la main.
	 */
	const context = getContext();

	let open = $state(false);
	/** Paliers déjà atteints dans cette célébration (un émetteur de pétales chacun). */
	let reached = $state<WinTier[]>([]);

	/** Étape en cours de la mise en scène : entrée, montée ou sortie. */
	let stage = $state<Omit<WinStage, 'p'> & { start: number; duration: number }>({
		kind: 'enter',
		from: 'big',
		to: 'big',
		start: 0,
		duration: 1,
	});
	const setStage = (kind: WinStage['kind'], from: WinTier, to: WinTier, duration: number) => {
		stage = { kind, from, to, start: performance.now(), duration };
	};

	/** Transe dorée (`WIN_TRANCE`) : 0 big, 1 super et mega, 2 epic, 3 max. */
	const TRANCE: Record<WinTier, number> = { big: 0, super: 1, mega: 1, epic: 2, max: 3 };

	/**
	 * Un palier est atteint : son carillon, sa transe, ses pétales. Les sons
	 * partent d'ici parce que c'est ce composant qui tient le temps de la
	 * montée, comme `ChargeMeter` pour ses éclosions. La musique de la machine,
	 * elle, reste coupée pendant tout le panneau (`AUDIO_MIX.levels.win`).
	 */
	const reachTier = (tier: WinTier, chime: boolean) => {
		const audio = WIN_TIER_AUDIO[tier];
		if (chime && audio.chime) context.eventEmitter.broadcast({ type: 'soundOnce', name: audio.chime });
		startTrance({ kind: 'win', ...WIN_TRANCE[TRANCE[tier]] });
		if (!reached.includes(tier)) reached = [...reached, tier];
	};
	/** Roulement du décompte (`win_rollup`) à la vitesse du palier : il s'emballe. */
	const startRollup = (tier: WinTier) => {
		context.eventEmitter.broadcast({ type: 'soundLoop', name: 'win_rollup' });
		context.eventEmitter.broadcast({ type: 'soundRate', name: 'win_rollup', rate: WIN_TIER_AUDIO[tier].rollupRate });
	};
	const stopRollup = () => context.eventEmitter.broadcast({ type: 'soundStop', name: 'win_rollup' });

	/** Montant affiché, en unités de Book. */
	const shown = new Tween(0);
	/**
	 * Élan, vitesse constante, puis freinage à l'approche du seuil
	 * (`WIN_PANEL.climb.count`). La vitesse est continue d'une phase à l'autre :
	 * aucun à-coup dans le défilement.
	 */
	const approach = (t: number) => {
		const { launch: a, brake: b, brakePower: p } = WIN_PANEL.climb.count;
		const speed = 1 / (a / 2 + (b - a) + (1 - b) / p);
		if (t < a) return (speed * t * t) / (2 * a);
		if (t < b) return speed * (a / 2 + t - a);
		const u = (t - b) / (1 - b);
		return Math.min(1, speed * (a / 2 + b - a + ((1 - b) / p) * (1 - (1 - u) ** p)));
	};
	let counting = $state(false);

	/** Appui : passe au palier suivant pendant le décompte. */
	let onPress: (() => void) | null = null;
	const nextPress = () => new Promise<'press'>((resolve) => (onPress = () => resolve('press')));
	/** Fin de Bonus : attente du joueur une fois le montant final affiché. */
	let waiting = $state(false);
	let resolvePress = () => {};
	const press = () => {
		if (onPress) {
			const resolve = onPress;
			onPress = null;
			resolve();
		} else if (waiting) resolvePress();
	};

	const close = () => {
		stopRollup();
		stopTrance('win');
		onPress = null;
		open = false;
		reached = [];
	};

	/** Seuil d'entrée d'un palier, en unités de Book (`WIN_TIER_ENTRY`, plafond pour le Max). */
	const entryOf = (tier: WinTier, key: WinLevelKey) =>
		(tier === 'max' ? MAX_WIN_MULTIPLIER : tier === 'big' ? 0 : WIN_TIER_ENTRY[key][tier]) * BOOK_AMOUNT_MULTIPLIER;

	context.eventEmitter.subscribeOnMount({
		winPanelShow: async (event: {
			text: string;
			presentDuration: number;
			amount: number;
			alias: WinLevelAlias;
			waitForPress?: boolean;
			levelKey?: WinLevelKey;
		}) => {
			const path = tierPath(event.alias);
			const final = path[path.length - 1];
			// Fin de chaque tranche du décompte : seuil du palier suivant, puis le gain.
			const ends = path.map((_, i) =>
				i === path.length - 1
					? event.amount
					: Math.min(event.amount, entryOf(path[i + 1], event.levelKey ?? 'standard')),
			);
			reached = [];
			open = true;
			counting = true;
			shown.set(0, { duration: 0 });

			// Le Max Win garde sa pleine durée même en turbo : il est rare, il
			// conclut le pari, et c'est LE moment que le joueur doit savourer.
			const pace = event.alias === 'max' ? 1 : stateBetDerived.timeScale();
			const { enterMs, upgradeMs, maxUpgradeMs, exitMs } = WIN_PANEL.motion;
			const pauseMs = WIN_PANEL.climb.pauseMs / pace;
			const resumeMs = WIN_PANEL.climb.resumeMs / pace;
			const countDuration = (event.presentDuration * WIN_PANEL.countUpShare) / pace;
			// Une tranche VIDE (Max Win : le seuil du Max est le plafond, donc le
			// gain lui-même) ne prend pas de temps ; les autres se partagent le décompte.
			const counted = ends.filter((end, i) => end > (i === 0 ? 0 : ends[i - 1])).length;
			const sliceMs = Math.max(
				WIN_PANEL.climb.minSliceMs / pace,
				(countDuration - (path.length - 1) * (pauseMs + resumeMs)) / Math.max(1, counted),
			);

			setStage('enter', 'big', 'big', enterMs / pace);
			reachTier('big', false);

			let pressedLast = false;
			for (let i = 0; i < path.length; i++) {
				const empty = ends[i] <= (i === 0 ? 0 : ends[i - 1]);
				if (!empty) startRollup(path[i]);
				const outcome = empty
					? ('done' as const)
					: await Promise.race([
							shown.set(ends[i], { duration: sliceMs, easing: approach }).then(() => 'done' as const),
							nextPress(),
						]);
				onPress = null;
				if (!open) return;
				if (outcome === 'press') shown.set(ends[i], { duration: 0 });
				stopRollup();
				if (i === path.length - 1) {
					pressedLast = outcome === 'press';
					break;
				}
				// Arrêt sur le seuil : on croit que c'est fini… sauf appui.
				if (outcome !== 'press') await Promise.race([waitForTimeout(pauseMs), nextPress()]);
				onPress = null;
				if (!open) return;
				setStage('upgrade', path[i], path[i + 1], (path[i + 1] === 'max' ? maxUpgradeMs : upgradeMs) / pace);
				reachTier(path[i + 1], true);
				// Le montant repart pendant que la couronne retombe de son rebond.
				await Promise.race([waitForTimeout(resumeMs), nextPress()]);
				onPress = null;
				if (!open) return;
			}
			counting = false;
			// Total atteint : le bruit d'argent CONTINUE, à la vitesse du palier
			// final, jusqu'à la fermeture du panneau (`close`) — une musique qui
			// s'arrête net sur le montant final sonnait faux.
			startRollup(final);

			if (event.waitForPress) {
				// Fin de Bonus : le joueur valide son gain ; le rideau viendra dessus.
				waiting = true;
				await new Promise<void>((resolve) => (resolvePress = resolve));
				waiting = false;
				return;
			}
			const hold = pressedLast
				? WIN_PANEL.holdAfterSkipMs
				: (event.presentDuration - event.presentDuration * WIN_PANEL.countUpShare) / pace;
			await waitForTimeout(hold);
			if (!open) return;
			setStage('exit', final, final, exitMs / pace);
			await waitForTimeout(exitMs / pace);
			close();
		},
		winPanelHide: close,
		/** Un nouveau tour efface une célébration qui traînerait. */
		boardHide: () => {
			if (open) close();
		},
	});

	/** Horloge des poses, seulement pendant la célébration. */
	let now = $state(performance.now());
	let frame: number | undefined;
	$effect(() => {
		if (!open) return;
		const step = (time: number) => {
			now = time;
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

	const pose = $derived(
		evaluateWin(
			{ ...stage, p: stage.duration > 0 ? Math.max(0, Math.min(1, (now - stage.start) / stage.duration)) : 1 },
			now / 1000,
		),
	);

	/**
	 * Montant dans la MONNAIE du joueur — formatage du SDK, voir `currency.ts`.
	 * Il rétrécit pour tenir dans la largeur prévue par le pack.
	 */
	const formatted = $derived(formatWinAmount(Math.round(shown.current)));
	const amountSize = $derived(Math.min(pose.amountSize, pose.amountMaxWidth / (formatted.length * 0.58)));

	/**
	 * Le plan logique du pack (1920 × 1080) tient dans la zone de jeu, au-dessus
	 * de la barre de l'UI ; la composition est centrée à 54 % de sa hauteur,
	 * comme dans le pack.
	 */
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const playHeight = $derived(main.height - context.stateGameDerived.gameBarBand());
	const logicalWidth = $derived(
		context.stateLayoutDerived.layoutType() === 'portrait' ? WIN_PANEL.portraitWidth : WIN_PANEL.logical.width,
	);
	const scale = $derived(
		Math.min(main.width / logicalWidth, playHeight / WIN_PANEL.logical.height) * WIN_PANEL.fit,
	);
	const center = $derived({
		x: main.width * 0.5,
		y: playHeight * 0.5 + WIN_PANEL.logical.height * 0.04 * scale,
	});

	/**
	 * PÉTALES — l'émetteur du SDK avec la fontaine de `constants-shared` et sa
	 * puissance par palier (`LEVEL_PARTICLE_COIN_MAP`), comme les pièces
	 * d'`apps/lines`. UN émetteur de plus à chaque palier atteint : la pluie
	 * s'épaissit pendant la montée, sans couper les pétales déjà en vol.
	 */
	const SDK_ALIAS: Record<WinTier, keyof typeof LEVEL_PARTICLE_COIN_MAP> = {
		big: 'big',
		super: 'superwin',
		mega: 'mega',
		epic: 'epic',
		max: 'max',
	};
	const PETALS: Record<WinTier, number> = { big: 90, super: 100, mega: 120, epic: 140, max: 180 };
	const fountainFor = (tier: WinTier) => ({
		...fountain,
		...(LEVEL_PARTICLE_COIN_MAP[SDK_ALIAS[tier]] ?? {}),
		scale: { start: 0.55, end: 0.75, minimumScaleMultiplier: 0.6 },
		maxParticles: PETALS[tier],
	});
</script>

{#if open}
	<!--
		UN SEUL calque racine, au zIndex du panneau : voile et célébration y sont
		frères, voile DESSOUS.
	-->
	<Container zIndex={WIN_PANEL.zIndex}>
		<!-- Voile : le gain est seul à l'écran. Un appui interrompt le décompte. -->
		<CanvasSizeRectangle
			backgroundColor={WIN_PANEL.veilColor}
			backgroundAlpha={pose.veil * pose.overlayAlpha}
			eventMode="static"
			cursor={counting || waiting ? 'pointer' : 'default'}
			onpointerup={press}
		/>
		<MainContainer>
			<Container x={center.x} y={center.y + 100 * scale}>
				{#each reached as tier (tier)}
					<ParticleEmitter key="petals" config={fountainFor(tier)} emit={true} />
				{/each}
			</Container>
			<Container x={center.x} y={center.y} scale={scale} alpha={pose.overlayAlpha}>
				<!-- Couronne, ailes, floraison et titres : ils rebondissent ensemble à chaque montée. -->
				<Container x={pose.shake} scale={pose.scale}>
					{#if pose.bloomAlpha > 0.01}
						<Sprite
							key="win-bloom"
							anchor={{ x: 0.5, y: 0.84 }}
							y={pose.bloomY}
							width={pose.bloomWidth}
							height={pose.bloomWidth * WIN_ASPECT.bloom}
							alpha={pose.bloomAlpha}
						/>
					{/if}
					{#if pose.wingAlpha > 0.01}
						<Sprite
							key="win-wing-left"
							anchor={{ x: 0.88, y: 0.82 }}
							x={-pose.wingX}
							y={pose.wingY}
							width={pose.wingSize}
							height={pose.wingSize * WIN_ASPECT.wing}
							rotation={-pose.wingAngle - pose.sway}
							alpha={pose.wingAlpha}
						/>
						<Sprite
							key="win-wing-right"
							anchor={{ x: 0.12, y: 0.82 }}
							x={pose.wingX}
							y={pose.wingY}
							width={pose.wingSize}
							height={pose.wingSize * WIN_ASPECT.wing}
							rotation={pose.wingAngle + pose.sway}
							alpha={pose.wingAlpha}
						/>
					{/if}
					<Sprite key="win-core" anchor={0.5} width={pose.coreWidth} height={pose.coreHeight} />
					{#each [pose.titleOld, pose.titleNew] as title, i (i)}
						{#if title.alpha > 0.01}
							<Sprite
								key={`win-title-${title.tier}`}
								anchor={0.5}
								y={title.y}
								width={title.width}
								height={title.width * WIN_ASPECT.title[title.tier]}
								alpha={title.alpha}
							/>
						{/if}
					{/each}
				</Container>
				<!--
					Montant hors de la couronne : il reste centré pendant le rebond.
					`fill` BLANC obligatoire : les couleurs et l'ombre sont peintes dans
					la texture de la police, et Pixi teinte le glyphe par cette valeur.
				-->
				<BitmapText
					anchor={{ x: 0.5, y: 0.5 }}
					y={pose.amountY}
					scale={pose.amountScale}
					text={formatted}
					style={{ fontFamily: VICTORY_FONT.family, fontSize: amountSize, fill: VICTORY_FONT.fill }}
				/>
				{#if waiting}
					<!-- Invite du bandeau, sous la couronne ; elle bat doucement. -->
					<BitmapText
						anchor={{ x: 0.5, y: 0.5 }}
						y={pose.coreHeight / 2 + WIN_PANEL.promptGap}
						text={FREE_SPIN_BANNER.pressPrompt}
						alpha={0.7 + 0.3 * Math.sin(now / 260)}
						style={{ fontFamily: VICTORY_FONT.family, fontSize: WIN_PANEL.promptSize, fill: VICTORY_FONT.fill }}
					/>
				{/if}
			</Container>
		</MainContainer>
	</Container>
{/if}

{#if waiting}
	<OnHotkey hotkey="Space" onpress={press} />
{/if}
