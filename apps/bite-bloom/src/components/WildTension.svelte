<script lang="ts" module>
	import type { Position } from '../game/types';

	export type EmitterEventWildTension = { type: 'wildChargeBait'; charge: number; at: Position };
</script>

<script lang="ts">
	import { Circle, Container, ParticleEmitter } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import BoardContainer from './BoardContainer.svelte';
	import { getScreenBoundsInDesign, getSymbolX, getSymbolY } from '../game/utils';

	import { getContext } from '../game/context';
	import { WILD_MAX_CHARGE } from '../game/config';
	import {
		BOARD_FRAME,
		BOARD_FRAME_VISIBLE,
		BOARD_SIZES,
		SYMBOL_SIZE,
		WILD_TENSION,
		zIndexes,
	} from '../game/constants';
	import { baitZoom, cameraZoom, startTrance, stopTrance } from '../game/stateFx.svelte';

	/**
	 * TENSION DU WILD — ce que le joueur doit ressentir quand le Bonus approche.
	 *
	 *   chaque connexion   « appât » : le plateau s'approche d'un coup puis se
	 *                      détend, plus fort à mesure que la jauge se remplit
	 *   à la 3e connexion  TENSION : zoom global (plateau toujours entier), très
	 *                      léger tremblement, suspense sur la case du Wild, puis
	 *                      la cascade suivante tombe
	 *   à 3 sur 4          vignettage rouge qui bat, tant que la jauge y reste
	 *
	 * Rien n'est décidé ici : la charge vient du Book (`wildCharge`), l'appât est
	 * déclenché par le handler `wildMove`. Ce composant ne fait que traduire.
	 */
	const context = getContext();

	/** Effets de suspense sur la case du Wild pendant l'attente de la 3e connexion. */
	let suspense = $state<{ x: number; y: number } | null>(null);
	let now = $state(0);
	$effect(() => {
		if (!suspense) return;
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	/** Anneau qui s'ouvre en boucle autour du Wild : 0 → 1 toutes les `ringMs`. */
	const ringPhase = $derived((now % WILD_TENSION.suspense.ringMs) / WILD_TENSION.suspense.ringMs);

	/**
	 * Échelle et décalage du zoom pour que le plateau reste ENTIER : on mesure la
	 * place libre de chaque côté (bords de l'écran ; au-dessus de la barre, sa
	 * couronne florale seule peut être recouverte) et on n'agrandit que dans
	 * cette limite. Sans place (portrait, limité par la largeur), pas de zoom :
	 * restent le tremblement et les effets.
	 */
	const fitZoom = () => {
		const layoutType = context.stateLayoutDerived.layoutType();
		const board = context.stateGameDerived.boardLayout();
		const screen = getScreenBoundsInDesign({
			main: context.stateLayoutDerived.mainLayout(),
			canvas: context.stateLayoutDerived.canvasSizes(),
		});
		const half = (BOARD_SIZES.width * BOARD_FRAME[layoutType].overflow * BOARD_FRAME_VISIBLE) / 2;
		const bar = context.stateGameDerived.gameBarBand();
		const left = board.x - half - screen.left;
		const right = screen.right - (board.x + half);
		const top = board.y - half - screen.top;
		const bottom = screen.bottom - bar * (1 - WILD_TENSION.focus.barOverlap) - (board.y + half);
		const room = Math.max(0, Math.min((left + right) / (2 * half), (top + bottom) / (2 * half)));
		const scale = 1 + Math.min(WILD_TENSION.focus.maxZoom, room);
		const grow = (scale - 1) * half;
		// Décalage centré dans l'intervalle qui garde chaque bord à l'écran.
		const offsetX = ((grow - left) + (right - grow)) / 2;
		const offsetY = ((grow - top) + (bottom - grow)) / 2;
		return { scale, offsetX: scale > 1.005 ? offsetX : 0, offsetY: scale > 1.005 ? offsetY : 0 };
	};

	context.eventEmitter.subscribeOnMount({
		wildChargeBait: async ({ charge, at }) => {
			const pace = stateBetDerived.timeScale();
			if (charge !== WILD_MAX_CHARGE - 1) {
				baitZoom(charge, WILD_MAX_CHARGE, pace);
				return;
			}
			/*
			 * 3e CONNEXION — zoom GLOBAL du plateau (toujours entier), très léger
			 * tremblement et suspense sur la case du Wild ; la cascade suivante
			 * attend la fin de ce moment, volontairement court.
			 */
			const z = WILD_TENSION.focus;
			suspense = { x: getSymbolX(at.reel), y: getSymbolY(at.row - 1) };
			try {
				await cameraZoom({
					...fitZoom(),
					shake: z.shake,
					inMs: z.inMs / pace,
					holdMs: z.holdMs / pace,
					outMs: z.outMs / pace,
				});
			} finally {
				suspense = null;
			}
		},
	});

	const pollenConfig = {
		alpha: { start: 1, end: 0 },
		scale: { start: 0.18, end: 0.32, minimumScaleMultiplier: 0.6 },
		color: { start: '#ffffff', end: '#ffe9a0' },
		speed: { start: 70, end: 20, minimumSpeedMultiplier: 0.5 },
		acceleration: { x: 0, y: -40 },
		maxSpeed: 0,
		startRotation: { min: 240, max: 300 },
		noRotation: false,
		rotationSpeed: { min: -60, max: 60 },
		lifetime: { min: 0.7, max: 1.2 },
		blendMode: 'normal',
		frequency: 0.035,
		emitterLifetime: -1,
		maxParticles: 40,
		pos: { x: 0, y: 0 },
		addAtBack: false,
		spawnType: 'ring',
		spawnCircle: { x: 0, y: 0, r: SYMBOL_SIZE * 0.5, minR: SYMBOL_SIZE * 0.3 },
	};

	const charge = $derived(context.stateGameDerived.wildCharge() ?? 0);

	/*
	 * La transe ne bat que pendant le jeu : un spin qui s'arrête à 3/4 ne doit
	 * pas laisser le cœur battre indéfiniment au repos.
	 */
	const playing = $derived(!context.stateXstateDerived.isIdle());

	$effect(() => {
		if (playing && charge === WILD_MAX_CHARGE - 1) {
			startTrance({ kind: 'heartbeat', ...WILD_TENSION.heartbeat });
		} else {
			stopTrance('heartbeat');
		}
	});
</script>

<!--
	Monté EN PERMANENCE, n'émet que pendant le suspense : créer l'émetteur au
	moment du bait coûtait une saccade pile au moment de tension.
-->
<BoardContainer zIndex={zIndexes.featureFx}>
	{#if suspense}
		<Circle
			x={suspense.x}
			y={suspense.y}
			anchor={0.5}
			diameter={SYMBOL_SIZE * (0.9 + 0.9 * ringPhase)}
			backgroundAlpha={0}
			borderColor={WILD_TENSION.suspense.color}
			borderWidth={5}
			borderAlpha={0.9 * (1 - ringPhase)}
		/>
	{/if}
	<Container x={suspense?.x ?? 0} y={suspense?.y ?? 0}>
		<ParticleEmitter key="petals" config={pollenConfig} emit={suspense !== null} />
	</Container>
</BoardContainer>
