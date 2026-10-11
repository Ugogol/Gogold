<script lang="ts">
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut, cubicOut } from 'svelte/easing';
	import { Circle, Container, SpineProvider, SpineTrack, Sprite } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import SpineSkin from './SpineSkin.svelte';
	import type { SymbolState, RawSymbol } from '../game/types';
	import {
		SYMBOL_ASSET_MAP,
		SYMBOL_DISPLAY_SIZE,
		SYMBOL_MOTION,
		symbolScaleFor,
		wildAssetFor,
		WILD_TEMPORARY,
		SUPER_WILD,
		WIN_EMPHASIS,
		IDLE_MOTION,
	} from '../game/constants';
	import { stateIdle } from '../game/stateIdle.svelte';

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
	 * ── DÉSYNCHRONISATION ───────────────────────────────────────────────────
	 * Vingt-cinq cases qui respirent exactement ensemble se lisent comme un seul
	 * objet qui pulse. Chaque instance reçoit donc un `timeScale` légèrement
	 * décalé, tiré UNE fois à sa création.
	 *
	 * Le tirage est local et purement décoratif : il ne touche ni au résultat, ni
	 * à la séquence, ni à la durée des actions, qui restent à 1. Une première
	 * version le dérivait de `props.x`/`props.y`, mais ces coordonnées valent
	 * toujours zéro — c'est `SymbolWrap` qui porte la position, pas ce composant,
	 * et toutes les cases recevaient donc le même rythme. Mesuré avant correction :
	 * deux valeurs distinctes pour vingt-six instances.
	 */
	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		oncomplete?: () => void;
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
	const animation = $derived.by(() => {
		const action = SYMBOL_MOTION.byState[props.state as keyof typeof SYMBOL_MOTION.byState];
		if (action === null) return null;
		if (action) return action;
		return `${SYMBOL_MOTION.idlePrefix}${skinName}`;
	});

	const isLooping = $derived(animation !== null && animation.startsWith(SYMBOL_MOTION.idlePrefix));

	/**
	 * Décalage déterministe par case. `x`/`y` sont les coordonnées de la case
	 * dans le plateau : deux cases voisines reçoivent des vitesses différentes,
	 * et la même case retrouve toujours la sienne.
	 */
	const idleTimeScale =
		1 - SYMBOL_MOTION.idleSpread / 2 + Math.random() * SYMBOL_MOTION.idleSpread;
	// Les actions (atterrissage, gain, effacement) suivent le turbo du SDK ;
	// la respiration au repos, elle, garde son tempo.
	const timeScale = $derived(isLooping ? idleTimeScale : stateBetDerived.timeScale());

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
	 */
	const emphasis = new Tween(1);
	$effect(() => {
		const winning = props.state === 'win' || props.state === 'postWinStatic';
		const pace = stateBetDerived.timeScale();
		emphasis.set(winning ? WIN_EMPHASIS.scale : 1, {
			duration: (winning ? WIN_EMPHASIS.riseMs : WIN_EMPHASIS.fallMs) / pace,
			easing: winning ? backOut : cubicOut,
		});
	});

	/**
	 * SUPER WILD — visuel propre (voir `SUPER_WILD`). Le rig Spine du Wild
	 * continue de jouer, INVISIBLE : c'est lui qui tient le contrat `oncomplete`
	 * dont dépend la cascade. Le sprite, lui, mime ses états — respiration au
	 * repos, battement au gain, envol à l'effacement — et porte un halo doré qui
	 * le distingue du Wild ordinaire au premier coup d'œil.
	 */
	const isSuperWild = $derived(props.rawSymbol.name === 'SW');
	let now = $state(0);
	onMount(() => {
		if (props.rawSymbol.name !== 'SW') return;
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	const superPose = $derived.by(() => {
		const breathe = 1 + 0.025 * Math.sin((now / SUPER_WILD.breatheMs) * Math.PI * 2);
		const glow = 0.35 + 0.25 * Math.sin((now / SUPER_WILD.glowMs) * Math.PI * 2);
		if (props.state === 'explosion') return { scale: 1.25, alpha: 0, glow: 0 };
		if (props.state === 'win') return { scale: breathe * 1.06, alpha: 1, glow: glow + 0.3 };
		return { scale: breathe, alpha: 1, glow };
	});

	/**
	 * VIE AU REPOS — la respiration du pack bouge de 1 à 3° et de 2 % : à la
	 * taille d'une case, c'est imperceptible, le plateau paraissait figé. Quand
	 * le jeu attend le joueur, chaque case flotte et respire doucement, avec sa
	 * propre phase ; la case mise en avant (`idleShow`) fait un bond avec un
	 * frétillement. Décoratif : le rig Spine et son contrat `oncomplete` ne
	 * changent pas.
	 */
	const idlePhase = Math.random() * Math.PI * 2;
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

	/** Le dernier état dont le rappel a déjà été honoré. */
	let settled: SymbolState | undefined;

	const settle = (state: SymbolState) => {
		if (settled === state) return;
		settled = state;
		props.oncomplete?.();
	};

	/* Les états sans animation finie résolvent tout de suite. */
	$effect(() => {
		if (animation === null || isLooping) settle(props.state);
	});
</script>

{#if props.state !== 'hidden'}
	{#if isSuperWild}
		<Container
			x={props.x ?? 0}
			y={(props.y ?? 0) + idlePose.y}
			rotation={idlePose.rotation}
			scale={{
				x: emphasis.current * superPose.scale * idlePose.scale,
				y: emphasis.current * superPose.scale * idlePose.scale,
			}}
			alpha={superPose.alpha}
		>
			<Circle
				anchor={0.5}
				diameter={size * SUPER_WILD.glowRatio}
				backgroundColor={SUPER_WILD.glowColor}
				backgroundAlpha={superPose.glow * 0.45}
			/>
			<Sprite key="super-wild" anchor={0.5} width={size} height={size} />
		</Container>
	{/if}
	<Container
		x={props.x ?? 0}
		y={(props.y ?? 0) + idlePose.y}
		rotation={idlePose.rotation}
		scale={{ x: idlePose.scale, y: idlePose.scale }}
	>
	<SpineProvider
		key="symbols"
		width={size * emphasis.current}
		height={size * emphasis.current}
		alpha={isSuperWild ? 0 : isTemporaryWild ? WILD_TEMPORARY.alpha : 1}
	>
		<SpineSkin {skinName} />
		{#if animation}
			<SpineTrack
				trackIndex={0}
				animationName={animation}
				loop={isLooping}
				{timeScale}
				listener={{
					complete: () => {
						if (!isLooping) settle(props.state);
					},
				}}
			/>
		{/if}
	</SpineProvider>
	</Container>
{/if}
