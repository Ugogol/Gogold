<script lang="ts" module>
	import type { Position } from '../game/types';

	export type EmitterEventWildTension = { type: 'wildChargeBait'; charge: number; at: Position };
</script>

<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import * as PIXI from 'pixi.js';
	import { BaseSprite, Container, getContextApp, ParticleEmitter, type LoadedSpriteSheet } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import BoardContainer from './BoardContainer.svelte';
	import { boardRowToGridRow, getScreenBoundsInDesign, getSymbolX, getSymbolY } from '../game/utils';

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

	/**
	 * SUSPENSE de la 3e connexion, sur la case du Wild :
	 *   voile   tout l'écran s'assombrit, le Wild reste éclairé par une
	 *           ouverture douce — on regarde LÀ, et nulle part ailleurs ;
	 */
	const veilAlpha = new Tween(0);
	/**
	 * APPEL : pendant l'attente, pétales et feuilles (planche `petals`,
	 * vectorielle) convergent en tourbillon vers le Wild — il rassemble son
	 * énergie. `focus` garde la dernière case : les pétales encore en vol ne
	 * sautent pas à l'origine quand le suspense se termine.
	 */
	let suspense = $state(false);
	let focus = $state({ x: 0, y: 0 });

	/**
	 * Le voile : une texture générée UNE fois par bait (aplat prune, ouverture
	 * en dégradé radial sur la case du Wild), couvrant TOUT L'ÉCRAN — bornes de
	 * l'écran converties dans le repère du plateau, avec une marge. Basse
	 * résolution : un dégradé n'a pas de détail à perdre.
	 */
	let veil = $state<PIXI.Texture | null>(null);
	let veilRect = $state({ x: 0, y: 0, width: 0, height: 0 });
	const makeVeil = (cx: number, cy: number) => {
		const v = WILD_TENSION.suspense.veil;
		const board = context.stateGameDerived.boardLayout();
		const screen = getScreenBoundsInDesign({
			main: context.stateLayoutDerived.mainLayout(),
			canvas: context.stateLayoutDerived.canvasSizes(),
		});
		// Repère du plateau = repère de design décalé de (board.x − pivot.x, board.y − pivot.y).
		const ox = board.x - board.pivot.x;
		const oy = board.y - board.pivot.y;
		const m = v.margin;
		const rect = {
			x: screen.left - ox - m,
			y: screen.top - oy - m,
			width: screen.right - screen.left + 2 * m,
			height: screen.bottom - screen.top + 2 * m,
		};
		const k = v.resolution;
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(rect.width * k));
		canvas.height = Math.max(1, Math.round(rect.height * k));
		const g = canvas.getContext('2d')!;
		// Dégradé direct, MÊME couleur à tous les arrêts (seule l'opacité varie) :
		// découper le trou par composition (`destination-out`) laissait un disque
		// blanchâtre une fois la texture passée à Pixi.
		const [r, gr, b, a] = v.rgba;
		const hx = (cx - rect.x) * k;
		const hy = (cy - rect.y) * k;
		const shade = g.createRadialGradient(hx, hy, SYMBOL_SIZE * v.inner * k, hx, hy, SYMBOL_SIZE * v.outer * k);
		shade.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0)`);
		shade.addColorStop(1, `rgba(${r}, ${gr}, ${b}, ${a})`);
		g.fillStyle = shade;
		g.fillRect(0, 0, canvas.width, canvas.height);
		veil?.destroy(true);
		veil = PIXI.Texture.from(canvas);
		veilRect = rect;
	};
	onDestroy(() => veil?.destroy(true));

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
			focus = { x: getSymbolX(at.reel), y: getSymbolY(boardRowToGridRow(at.row)) };
			makeVeil(focus.x, focus.y);
			suspense = true;
			veilAlpha.set(1, { duration: z.inMs / pace, easing: cubicOut });
			try {
				await cameraZoom({
					...fitZoom(),
					shake: z.shake,
					inMs: z.inMs / pace,
					holdMs: z.holdMs / pace,
					outMs: z.outMs / pace,
				});
			} finally {
				suspense = false;
				veilAlpha.set(0, { duration: z.outMs / pace, easing: cubicOut });
			}
		},
	});

	const { stateApp } = getContextApp();
	const petals = $derived(stateApp.loadedAssets?.petals as LoadedSpriteSheet | undefined);

	/** Pétales et feuilles qui convergent vers le Wild — `WILD_TENSION.suspense.gather`. */
	const gatherConfig = $derived.by(() => {
		const c = WILD_TENSION.suspense.gather;
		const textures = (petals ?? []).filter((texture) => (c.textures as readonly string[]).includes(texture.label ?? ''));
		return {
			lifetime: c.lifetime,
			frequency: c.frequency,
			particlesPerWave: 1,
			emitterLifetime: -1,
			maxParticles: 70,
			addAtBack: false,
			pos: { x: 0, y: 0 },
			behaviors: [
				{
					type: 'alpha',
					config: { alpha: { list: [{ value: 0, time: 0 }, { value: 1, time: 0.2 }, { value: 1, time: 0.8 }, { value: 0, time: 1 }] } },
				},
				{
					type: 'scale',
					config: { scale: { list: [{ value: c.scale, time: 0 }, { value: c.scale * 0.15, time: 1 }] }, minMult: 0.6 },
				},
				{ type: 'colorStatic', config: { color: '#ffffff' } },
				{ type: 'blendMode', config: { blendMode: 'normal' } },
				{
					type: 'spawnShape',
					config: {
						type: 'torus',
						data: { x: 0, y: 0, radius: SYMBOL_SIZE * c.from, innerRadius: SYMBOL_SIZE * c.from * 0.8, affectRotation: true },
					},
				},
				// Demi-tour (vers le centre) un peu décalé, toujours du même côté :
				// les trajectoires se croisent en tourbillon au lieu de tomber droit.
				{ type: 'rotation', config: { minStart: 180 - c.swirl, maxStart: 180 - c.swirl * 0.4, minSpeed: -200, maxSpeed: 200, accel: 0 } },
				{ type: 'moveSpeed', config: { speed: { list: [{ value: c.speed.from, time: 0 }, { value: c.speed.to, time: 1 }] }, minMult: 0.85 } },
				{ type: 'textureRandom', config: { textures } },
			],
		};
	});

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
	Au-dessus de tout le contenu de la machine (`zIndexes.baitVeil`), pétales
	PAR-DESSUS le voile. Monté en permanence : l'émetteur n'émet que pendant le
	suspense — le créer au moment du bait coûtait une saccade.
-->
<BoardContainer zIndex={zIndexes.baitVeil}>
	{#if veil && veilAlpha.current > 0.01}
		<BaseSprite
			texture={veil}
			x={veilRect.x}
			y={veilRect.y}
			width={veilRect.width}
			height={veilRect.height}
			alpha={veilAlpha.current}
		/>
	{/if}
	{#if petals}
		<Container x={focus.x} y={focus.y}>
			<!-- `emitSpeed` 0.001 : durées et vitesses en secondes RÉELLES. -->
			<ParticleEmitter key="petals" config={gatherConfig} emit={suspense} emitSpeed={0.001} />
		</Container>
	{/if}
</BoardContainer>
