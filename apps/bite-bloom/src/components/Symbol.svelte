<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut, cubicInOut, cubicOut } from 'svelte/easing';
	import { Container, getContextApp, SpineProvider, SpineTrack } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';
	import { GlowFilter } from 'pixi-filters';

	import SpineSkin from './SpineSkin.svelte';
	import IdleSync from './IdleSync.svelte';
	import { idleRhythm } from '../game/symbolRhythm';
	import FrameAnimation from './FrameAnimation.svelte';
	import Shine from './Shine.svelte';
	import type { SymbolState, RawSymbol } from '../game/types';
	import {
		SYMBOL_ASSET_MAP,
		SYMBOL_DISPLAY_SIZE,
		SYMBOL_MOTION,
		symbolScaleFor,
		wildAssetFor,
		WILD_TEMPORARY,
		WIN_EMPHASIS,
		WIN_LOOP,
		IDLE_MOTION,
		WIN_FX,
		PREMIUM_SPINES,
		PREMIUM_MOTION,
		WILD_HIT,
		WIN_GLOW,
		CLEAR_FX,
		SYMBOL_FILTER_MARGIN,
		SYMBOL_SIZE,
	} from '../game/constants';
	import { getContext } from '../game/context';
	import { stateIdle } from '../game/stateIdle.svelte';
	import { stateWinFx } from '../game/stateWinFx.svelte';
	import { RAGE_REST, rageElapsed, ragePose } from '../game/stateRageFx.svelte';

	/**
	 * Rend un symbole avec le rig Spine « Bite Bloom » — 17 skins, un squelette.
	 *
	 * ── CE QUI A CHANGÉ ─────────────────────────────────────────────────────
	 * Ce composant affichait un `Sprite` tiré d'un atlas, et simulait les états
	 * avec deux `Tween` sur la taille et l'alpha. Le pack d'animations livre
	 * maintenant de vraies animations par symbole : une respiration propre à
	 * chacun, plus `land`, `win` et `clear` communes. Les tweens maison n'ont
	 * plus lieu d'être — ils imitaient ce que le rig fait désormais pour de bon.
	 *
	 * ── UNE ACTION PAR ÉTAT ─────────────────────────────────────────────────
	 * La table `SYMBOL_MOTION.byState` fait la correspondance, et elle est la
	 * SEULE : aucun `if` sur un état ici. Un état absent de la table retombe sur
	 * la boucle de repos du symbole, ce qui est le comportement voulu pour
	 * `static` comme pour `postWinStatic`.
	 *
	 * ── LE CONTRAT `oncomplete` ─────────────────────────────────────────────
	 * C'est le point délicat. Le plateau change l'état d'un symbole puis ATTEND
	 * ce rappel avant de passer à l'étape suivante. Il doit donc être appelé pour
	 * TOUS les états, y compris ceux qui n'animent rien — sinon la promesse côté
	 * plateau ne se résout jamais et la cascade se fige.
	 *
	 * Deux cas, et il faut les distinguer :
	 *   état avec animation finie   `oncomplete` au `complete` de la piste
	 *   état sans animation         `oncomplete` immédiat
	 *
	 * Une animation BOUCLÉE émet `complete` à chaque tour : le repos ne doit donc
	 * jamais déclencher le rappel par cette voie, sous peine de relancer le
	 * plateau à chaque respiration.
	 *
	 * ── DÉSYNCHRONISATION ET CONTINUITÉ ─────────────────────────────────────
	 * Vingt-cinq cases qui respirent exactement ensemble se lisent comme un seul
	 * objet qui pulse : chaque symbole a son rythme. Ce rythme ne se tire PAS à
	 * la création : l'instance est recréée à chaque changement de calque, de
	 * cascade et de spin, et la respiration repartait de zéro à chaque fois. Il
	 * vient de `idleRhythm` (nom + colonne, horloge commune) et `IdleSync` le pose
	 * sur la piste : la nouvelle instance reprend où l'ancienne en était.
	 * Purement décoratif : la durée des actions reste celle du rig.
	 */
	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		oncomplete?: () => void;
		/** Colonne du symbole : elle fixe son rythme de repos (`idleRhythm`). */
		reel?: number;
		/** Une connexion est à l'écran : un symbole qui ne gagne pas s'assombrit. */
		dimmed?: boolean;
		/** Case du plateau (`reel-row` paddé) : clé du trampoline du Rage (`stateRageFx`). */
		cellKey?: string;
	};

	const props: Props = $props();

	const isTemporaryWild = $derived(
		props.rawSymbol.name === 'W' && props.rawSymbol.temporary === true,
	);
	const isWild = $derived(props.rawSymbol.name === 'W' || props.rawSymbol.name === 'SW');

	/** Les identifiants de skin sont ceux du pack : `pod`, `diamond`, `wild`… */
	const skinName = $derived(
		isWild
			? wildAssetFor(props.rawSymbol.name, props.rawSymbol.charge ?? 0)
			: SYMBOL_ASSET_MAP[props.rawSymbol.name],
	);

	/**
	 * L'animation à jouer pour l'état courant. `null` = rien à jouer, le symbole
	 * est simplement masqué.
	 */
	/** Premium et Super Wild : leur propre squelette (`PREMIUM_SPINES`), sinon une skin du squelette commun. */
	const premium = $derived(PREMIUM_SPINES[props.rawSymbol.name]);

	/**
	 * ATTERRISSAGE — le geste `land` se joue une fois, puis la boucle de repos
	 * reprend (voir `SYMBOL_MOTION`). Remis à zéro à chaque nouvel état.
	 */
	let landDone = $state(false);
	let lastState = untrack(() => props.state);
	$effect.pre(() => {
		const state = props.state;
		if (state === lastState) return;
		lastState = state;
		landDone = false;
	});
	const landSettled = $derived(props.state === 'land' && landDone);
	/** Gagnant qui attend la cascade : geste de gain en boucle (`WIN_LOOP`). */
	const winLoop = $derived(props.state === 'postWinStatic');

	const animation = $derived.by(() => {
		if (premium) {
			const action = landSettled ? undefined : PREMIUM_MOTION.byState[props.state];
			return action === undefined ? PREMIUM_MOTION.idle : action;
		}
		const action = landSettled ? undefined : SYMBOL_MOTION.byState[props.state as keyof typeof SYMBOL_MOTION.byState];
		if (action === null) return null;
		if (action) return ownAction(action);
		return `${SYMBOL_MOTION.idlePrefix}${skinName}`;
	});

	/**
	 * ACTION PROPRE AU SYMBOLE — le rig (`rig/symbol_motion.py`) donne à chaque
	 * symbole son `win_<skin>`, `land_<skin>`, `clear_<skin>` : la plante
	 * mord, l'orchidée s'ouvre, la phalène bat des ailes… On la joue si le
	 * squelette CHARGÉ la contient, sinon l'action commune du pack. Lire le
	 * squelette plutôt qu'une liste recopiée : une animation absente ne lèverait
	 * jamais `complete`, et la cascade attendrait pour toujours.
	 */
	const { stateApp } = getContextApp();
	const gameContext = getContext();
	const ownAction = (action: string) => {
		const skeleton = stateApp.loadedAssets?.symbols as { findAnimation(name: string): unknown } | undefined;
		const own = `${action}_${skinName}`;
		return skeleton?.findAnimation(own) ? own : action;
	};

	/** La boucle de REPOS, calée sur l'horloge commune (`IdleSync`). */
	const isIdle = $derived(
		animation !== null &&
			(premium ? animation === PREMIUM_MOTION.idle : animation.startsWith(SYMBOL_MOTION.idlePrefix)),
	);
	const isLooping = $derived(isIdle || (animation !== null && winLoop));

	/** Rythme de repos stable du symbole — voir `idleRhythm`. */
	const rhythm = $derived(idleRhythm(props.rawSymbol.name, props.reel ?? 0));
	// Les actions (atterrissage, gain, effacement) suivent le turbo du SDK ;
	// la respiration au repos, elle, garde son tempo.
	const timeScale = $derived(
		isIdle
			? rhythm.rate
			: stateBetDerived.timeScale() *
					(winLoop ? WIN_LOOP.speed : 1) *
					(premium && animation === 'hit' ? PREMIUM_MOTION.hitSpeed : 1),
	);

	const size = $derived(
		SYMBOL_DISPLAY_SIZE *
			symbolScaleFor(props.rawSymbol.name) *
			(isTemporaryWild ? WILD_TEMPORARY.sizeRatio : 1),
	);

	/**
	 * MISE EN AVANT DES GAINS — un symbole qui gagne grossit franchement, et le
	 * reste jusqu'à son effacement. C'est le premier plan du moment : il doit
	 * se détacher du reste de la grille. Décoratif, sans effet sur le timing :
	 * la cascade attend toujours la fin de l'animation Spine, pas ce tween.
	 *
	 * À l'EFFACEMENT, le zoom est TENU : le symbole disparaît depuis sa taille de
	 * gain (`vanishPose`). Le relâcher en même temps faisait se contrarier deux
	 * mouvements — le symbole rapetissait pendant qu'il gonflait. Le retour au
	 * repos (gain sans effacement) redescend en douceur, débordement compris.
	 */
	const emphasis = new Tween(1);
	$effect(() => {
		if (props.state === 'explosion') return;
		const winning = props.state === 'win' || props.state === 'postWinStatic';
		const pace = stateBetDerived.timeScale();
		emphasis.set(winning ? WIN_EMPHASIS.scale[isWild ? 'wild' : premium ? 'high' : 'low'] : 1, {
			duration: (winning ? WIN_EMPHASIS.riseMs : WIN_EMPHASIS.fallMs) / pace,
			easing: winning ? backOut : cubicInOut,
		});
	});

	/**
	 * VIE AU REPOS — la respiration du pack bouge de 1 à 3° et de 2 % : à la
	 * taille d'une case, c'est imperceptible, le plateau paraissait figé. Quand
	 * le jeu attend le joueur, chaque case flotte et respire doucement, avec sa
	 * propre phase ; la case mise en avant (`idleShow`) fait un bond avec un
	 * frétillement. Décoratif : le rig Spine et son contrat `oncomplete` ne
	 * changent pas.
	 */
	const idlePhase = $derived(rhythm.phase * Math.PI * 2);
	let showStart = $state(0);
	$effect(() => {
		if (props.state === 'idleShow') showStart = performance.now();
	});
	const idlePose = $derived.by(() => {
		const resting = props.state === 'static' || props.state === 'land' || props.state === 'idleShow';
		if (!stateIdle.active || !resting) return { y: 0, scale: 1, rotation: 0 };
		const t = stateIdle.now;
		const w = (t / IDLE_MOTION.periodMs) * Math.PI * 2 + idlePhase;
		let scale = 1 + IDLE_MOTION.breathe * Math.sin(w * 2);
		let rotation = IDLE_MOTION.sway * Math.sin(w + idlePhase);
		let y = IDLE_MOTION.bob * Math.sin(w);
		if (props.state === 'idleShow') {
			const u = Math.min(1, Math.max(0, (t - showStart) / IDLE_MOTION.showMs));
			scale += IDLE_MOTION.showPop * Math.sin(Math.PI * u);
			rotation += IDLE_MOTION.showWiggle * Math.sin(u * Math.PI * 6) * (1 - u);
			y -= IDLE_MOTION.showLift * Math.sin(Math.PI * u);
		}
		return { y, scale, rotation };
	});

	/**
	 * CALME PENDANT LES HITS — voir `WIN_FX.calm`. Le poids de la boucle de
	 * repos (`alpha` de la piste 0) descend à 0 : Spine fond alors l'animation
	 * vers la pose neutre du squelette, sans saut. Les actions (gain,
	 * effacement, atterrissage) jouent toujours à plein. Une instance recréée
	 * pendant les hits (cascade) naît déjà immobile.
	 */
	const calm = $derived(stateWinFx.calm);
	const rest = new Tween(untrack(() => (calm ? WIN_FX.calm.level : 1)));
	$effect(() => {
		rest.set(calm ? WIN_FX.calm.level : 1, { duration: calm ? WIN_FX.calm.inMs : WIN_FX.calm.outMs, easing: cubicInOut });
	});

	/**
	 * CONNEXION — voir `WIN_FX`. Quand la vague atteint la case (le plateau
	 * passe l'état à `win` à son tour) : flash + reflet (`Shine`) et zoom
	 * « punch ». Décoratif : le contrat `oncomplete` reste celui de l'animation
	 * Spine.
	 */
	let connectKey = $state(0);
	/** Wild qui connecte : la lumière fait le tour de son bord (`SHINE.orbit`). */
	let orbitKey = $state(0);
	/** Instant où la vague a atteint la case, et rythme figé à ce moment. */
	let hitAt = $state(0);
	let hitPace = 1;
	$effect(() => {
		if (props.state !== 'win') return;
		const pace = stateBetDerived.timeScale();
		untrack(() => {
			connectKey = performance.now();
			if (props.rawSymbol.name === 'W' || props.rawSymbol.name === 'SW') orbitKey = connectKey;
			hitPace = pace;
			hitAt = connectKey;
		});
	});

	/**
	 * POSE DU HIT — voir `WIN_FX.hit`. Fonction du temps écoulé depuis l'arrivée
	 * de l'onde, échantillonnée par l'horloge du halo (`pulseClock`, active tant
	 * que le symbole gagne). Le zoom de mise en avant (`emphasis`) reste le
	 * socle ; cette pose s'y multiplie. Décoratif : le contrat `oncomplete`
	 * reste celui du rig.
	 */
	/** Sens du frétillement et de l'inclinaison : alterné d'une case à sa voisine. */
	const hitSide = $derived.by(() => {
		const [reel, row] = (props.cellKey ?? '').split('-').map(Number);
		return ((props.reel ?? reel ?? 0) + (row || 0)) % 2 ? 1 : -1;
	});
	const kick = (t: number) => {
		const { beats, periodMs, decayMs } = WIN_FX.hit;
		let v = 0;
		for (const beat of beats) {
			const u = t - beat.at;
			if (u > 0) v += beat.amp * Math.exp(-u / decayMs) * Math.sin((2 * Math.PI * u) / periodMs);
		}
		return v;
	};
	const hitPose = $derived.by(() => {
		// Tenue pendant l'effacement : la danse ne retombe pas d'un coup à la pose neutre.
		if (!hitAt || !(glowing || props.state === 'explosion')) return { sx: 1, sy: 1, rotation: 0, y: 0 };
		const h = WIN_FX.hit;
		const t = (pulseClock - hitAt) * hitPace;
		if (t < 0) return { sx: 1, sy: 1, rotation: 0, y: 0 };
		const gain = isWild ? h.wildFactor : 1;
		// Anticipation : il se ramasse, un peu écrasé.
		const crouch = t < h.crouchMs ? -h.crouch * Math.sin(Math.PI * (t / h.crouchMs)) : 0;
		const k = kick(t) + crouch;
		// Vitesse du zoom → étirement à volume constant.
		const speed = (kick(t + 8) - kick(t - 8)) / 16;
		const q = Math.max(-0.14, Math.min(0.14, speed * h.squash * 40)) * gain;
		// Danse du gagnant en attente de la cascade — voir `WIN_FX.hit.dance`.
		const d = h.dance;
		const td = t - d.fromMs;
		const ramp = td > 0 ? Math.min(1, td / d.rampMs) : 0;
		const beat = td > 0 ? (td % d.beatMs) / d.beatMs : 0;
		const bell = Math.sin(Math.PI * beat);
		const impact = td > 0 ? Math.exp(-beat * 9) : 0;
		const beatSide = Math.floor(Math.max(0, td) / d.beatMs) % 2 ? 1 : -1;
		const danceQ = ramp * d.squash * (impact - 0.4 * bell) * gain;
		const scale = 1 + k * gain;
		// Le frétillement part avec le premier battement, pas pendant l'anticipation.
		const { amp, periodMs, decayMs } = h.wobble;
		const tw = t - h.crouchMs;
		const rotation =
			isWild || tw < 0 ? 0 : hitSide * amp * Math.exp(-tw / decayMs) * Math.sin((2 * Math.PI * tw) / periodMs);
		// Saut : il se lève en sortant de l'anticipation, trajectoire en cloche,
		// et retombe sur le second battement.
		const u = tw / h.hop.ms;
		const y = (u > 0 && u < 1 ? -h.hop.lift * gain * 4 * u * (1 - u) : 0) - ramp * d.lift * gain * bell;
		return {
			sx: scale * (1 - q) * (1 + danceQ),
			sy: scale * (1 + q) * (1 - danceQ),
			rotation: rotation + ramp * hitSide * beatSide * d.tilt * gain * bell,
			y,
		};
	});

	/**
	 * TRAMPOLINE DU RAGE — voir `stateRageFx`. La case rebondit vers l'écran,
	 * retombe et reçoit son nouveau symbole ; la pose vient de l'horloge commune.
	 */
	const rage = $derived(
		props.state === 'rageBounce' && props.cellKey
			? ragePose(rageElapsed(props.cellKey), hitSide)
			: RAGE_REST,
	);

	/** MISE AU POINT : pendant une connexion, les symboles qui ne gagnent pas s'assombrissent. */
	const dim = new Tween(0);
	$effect(() => {
		const on = props.dimmed === true && props.state === 'static';
		dim.set(on ? 1 : 0, { duration: on ? WIN_FX.dim.inMs : WIN_FX.dim.outMs, easing: cubicInOut });
	});
	const dimTint = $derived.by(() => {
		const t = dim.current;
		const c = WIN_FX.dim.tint;
		const mix = (shift: number) => Math.round(255 + (((c >> shift) & 0xff) - 255) * t);
		return (mix(16) << 16) | (mix(8) << 8) | mix(0);
	});

	/**
	 * HIT DU WILD — au gain du Wild ordinaire, la séquence livrée (`WILD_HIT`)
	 * remplace le rig Spine, masqué. C'est ELLE qui tient le contrat
	 * `oncomplete` : la cascade attend la fin du hit (1,2 s, turbo du SDK
	 * compris), qui se termine sur la pose de repos.
	 */
	const wildHitFrames = Array.from({ length: WILD_HIT.frames }, (_, i) => `wildhit-hit-${String(i).padStart(3, '0')}`);
	const wildHit = $derived(
		props.state === 'win' &&
			props.rawSymbol.name === 'W' &&
			!isTemporaryWild &&
			Boolean(stateApp.loadedAssets?.['wildhit-hit-000']),
	);

	/**
	 * LUMIÈRE DU GAIN ET DE LA DISPARITION — un seul filtre de halo, sur la
	 * silhouette du dessin, créé au premier besoin (la plupart des symboles n'en
	 * portent jamais) :
	 *   gain         halo de la couleur du symbole (`WIN_GLOW`), qui palpite tant
	 *                que le symbole attend la cascade
	 *   disparition  éclat blanc pendant que le symbole gonfle puis se résorbe
	 *                (`CLEAR_FX`)
	 * Décoratif : la cascade attend toujours le rig, jamais ces effets.
	 */
	const glowing = $derived(props.state === 'win' || props.state === 'postWinStatic');
	const winLight = new Tween(0);
	$effect(() => {
		const pace = stateBetDerived.timeScale();
		winLight.set(glowing ? 1 : 0, {
			duration: (glowing ? WIN_GLOW.inMs : WIN_GLOW.outMs) / pace,
			easing: cubicOut,
		});
	});

	let pulseClock = $state(0);
	$effect(() => {
		if (!glowing) return;
		let handle = 0;
		const tick = (time: number) => {
			pulseClock = time;
			handle = requestAnimationFrame(tick);
		};
		handle = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(handle);
	});

	const vanish = new Tween(0);
	$effect(() => {
		if (props.state !== 'explosion') return;
		const pace = stateBetDerived.timeScale();
		vanish.set(0, { duration: 0 }).then(() => vanish.set(1, { duration: CLEAR_FX.ms / pace }));
	});

	/** Gonfle (`swell`), puis se résorbe et s'efface. */
	const vanishPose = $derived.by(() => {
		const v = vanish.current;
		if (v <= 0) return { scale: 1, alpha: 1, light: 0 };
		if (v < CLEAR_FX.swell) {
			const u = v / CLEAR_FX.swell;
			return { scale: 1 + (CLEAR_FX.peakScale - 1) * u * (2 - u), alpha: 1, light: u };
		}
		const u = (v - CLEAR_FX.swell) / (1 - CLEAR_FX.swell);
		return {
			scale: CLEAR_FX.peakScale + (CLEAR_FX.endScale - CLEAR_FX.peakScale) * u * u,
			alpha: 1 - u * u,
			light: 1 - u,
		};
	});

	const glowStrength = $derived(
		vanish.current > 0
			? CLEAR_FX.burst * vanishPose.light
			: winLight.current *
					WIN_GLOW.strength *
					(1 + WIN_GLOW.pulse * Math.sin((pulseClock / WIN_GLOW.pulseMs) * Math.PI * 2)),
	);
	const glowColor = $derived(
		vanish.current > 0 ? CLEAR_FX.color : (WIN_GLOW.colors[props.rawSymbol.name] ?? WIN_GLOW.fallback),
	);

	let glowFilter = $state<GlowFilter | null>(null);
	$effect(() => {
		if (glowStrength <= 0.01 || glowFilter) return;
		const filter = new GlowFilter({
			distance: WIN_GLOW.distance,
			quality: WIN_GLOW.quality,
			outerStrength: 0,
			innerStrength: 0,
			color: glowColor,
		});
		// Résolution de l'écran : à 1, le symbole filtré deviendrait flou sur Retina.
		filter.resolution = 'inherit';
		glowFilter = filter;
	});
	/** Marge des filtres du symbole, en pixels d'écran — voir `SYMBOL_FILTER_MARGIN`. */
	const filterMargin = $derived(SYMBOL_SIZE * SYMBOL_FILTER_MARGIN * gameContext.stateLayoutDerived.mainLayout().scale);
	$effect(() => {
		if (glowFilter) glowFilter.padding = filterMargin;
	});
	$effect(() => {
		if (!glowFilter) return;
		glowFilter.outerStrength = glowStrength;
		glowFilter.color = glowColor;
	});
	// Recalculé seulement quand le halo s'allume ou s'éteint, pas à chaque image.
	const glowActive = $derived(glowStrength > 0.01);
	const glowFilters = $derived(glowFilter && glowActive ? [glowFilter] : []);
	onDestroy(() => glowFilter?.destroy());

	/** Le dernier état dont le rappel a déjà été honoré. */
	let settled: SymbolState | undefined;

	const settle = (state: SymbolState) => {
		if (settled === state) return;
		settled = state;
		props.oncomplete?.();
	};

	/* Les états sans animation finie résolvent tout de suite. */
	$effect(() => {
		// `land` se résout tout de suite : son geste est décoratif (voir `landDone`).
		if (animation === null || isLooping || props.state === 'land') settle(props.state);
	});
</script>

{#if props.state !== 'hidden'}
<Container
	filters={glowFilters}
	scale={{ x: vanishPose.scale, y: vanishPose.scale }}
	alpha={vanishPose.alpha * rage.alpha}
>
	<Container
		x={props.x ?? 0}
		y={(props.y ?? 0) + idlePose.y + rage.y + hitPose.y}
		rotation={idlePose.rotation + hitPose.rotation + rage.rotation}
		scale={{ x: idlePose.scale * hitPose.sx * rage.sx, y: idlePose.scale * hitPose.sy * rage.sy }}
	>
	<!-- Reflet ponctuel au repos (`stateShine` en choisit un à la fois) ; flash à la connexion. -->
	<Shine
		kind="symbol"
		armed={props.state === 'static'}
		{connectKey}
		{orbitKey}
		pace={stateBetDerived.timeScale()}
				padding={filterMargin}
	>
	<Container tint={dimTint}>
	{#key premium?.key ?? 'symbols'}
	<SpineProvider
		key={premium?.key ?? 'symbols'}
		width={size * emphasis.current * (premium?.fit ?? 1)}
		height={size * emphasis.current * (premium?.fit ?? 1)}
		alpha={wildHit ? 0 : isTemporaryWild ? WILD_TEMPORARY.alpha : 1}
	>
		{#if !premium}
			<SpineSkin {skinName} />
		{/if}
		{#if animation}
			<SpineTrack
				trackIndex={0}
				animationName={animation}
				loop={isLooping}
				alpha={isIdle ? rest.current : 1}
				{timeScale}
				mixDuration={SYMBOL_MOTION.mixSeconds}
				listener={{
					complete: () => {
						// Geste d'atterrissage fini : retour à la boucle de repos.
						if (props.state === 'land') landDone = true;
						// Le hit du Wild (séquence d'images) tient lui-même le contrat.
						else if (!isLooping && !wildHit) settle(props.state);
					},
				}}
			/>
		{/if}
		<IdleSync {animation} looping={isIdle} {rhythm} />
	</SpineProvider>
	{/key}
	{#if wildHit}
		<FrameAnimation
			frames={wildHitFrames}
			fps={WILD_HIT.fps}
			loop={false}
			anchor={WILD_HIT.anchor}
			x={0}
			y={0}
			scale={(size * emphasis.current * WILD_HIT.fit) / WILD_HIT.canvas}
			speed={stateBetDerived.timeScale()}
			oncomplete={() => settle('win')}
		/>
	{/if}
	</Container>
	</Shine>
	</Container>
</Container>
{/if}
