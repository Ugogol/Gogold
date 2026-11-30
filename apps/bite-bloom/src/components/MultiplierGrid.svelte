<script lang="ts" module>
	/**
	 * Mêmes noms d'events que `apps/cluster` : la grille s'affiche, se met à jour,
	 * se vide, se cache. Aucun event inventé — `updateGrid` suffit côté Book.
	 */
	export type EmitterEventMultiplierGrid =
		| { type: 'multiplierGridShow' }
		| { type: 'multiplierGridHide' }
		| { type: 'multiplierGridUpdate'; grid: number[][] }
		/**
		 * Mise à jour CASE PAR CASE, en vague partant du centre — l'entrée en Super
		 * Bonus, où toute la grille double. Les valeurs sont celles du Book.
		 */
		| { type: 'multiplierGridSweep'; grid: number[][] }
		/**
		 * TOUTES les cases à ×32, en vague rapide depuis le centre — activation des
		 * x32 SPINS. Résolu à la fin de l'animation.
		 */
		| { type: 'multiplierGridBoost'; grid: number[][] }
		| { type: 'multiplierGridClear' };
</script>

<script lang="ts">
	import _ from 'lodash';
	import { onDestroy, onMount } from 'svelte';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import BoardContainer from './BoardContainer.svelte';
	import MultiplierCell, { type MultiplierLayer } from './MultiplierCell.svelte';
	import { getSymbolX, getSymbolY } from '../game/utils';
	import { getContext } from '../game/context';
	import * as PIXI from 'pixi.js';
	import { BaseSprite } from 'pixi-svelte';
	import { BOARD_DIMENSIONS, CELL_SIZE, MULTIPLIER_BOOST, MULTIPLIER_CELL, MULTIPLIER_FLAMES, MULTIPLIER_SWEEP, SYMBOL_SIZE, zIndexes } from '../game/constants';
	import { MultiplierFlameFilter } from '../game/filters/multiplierFlameFilter';
	import {
		holdUpgrade,
		preloadUpgrades,
		releaseUpgrade,
		requestUpgrade,
		upgradeFrames,
		upgradeId,
		type UpgradeFrames,
	} from '../game/multiplierAnimations.svelte';

	/**
	 * Multiplicateurs de case — cases v8 : pierre colorée par palier, lueur,
	 * rebord et chiffre, tous attachés à la case et SOUS le symbole, voir
	 * `MultiplierCell`.
	 *
	 * Le multiplicateur appartient à LA POSITION, jamais au symbole : ce calque
	 * est indexé par la case et ne connaît rien du contenu du plateau. Un symbole
	 * peut exploser, tomber, être remplacé — la valeur reste.
	 *
	 * ⚠️ INDEXATION — `grid[reel][row]` utilise les LIGNES VISIBLES (0 à 4), pas
	 * l'indexation paddée du board. `getSymbolY` attend précisément un index de
	 * ligne visible : la valeur s'y branche donc sans conversion. Voir
	 * `boardRowToGridRow` dans `game/utils.ts` pour la frontière entre les deux.
	 *
	 * Le frontend ne calcule aucune progression : il affiche la grille reçue.
	 * Chaque case qui CHANGE de valeur joue sa transition, de la valeur affichée
	 * vers la nouvelle — jamais de valeur intermédiaire inventée : montée d'un
	 * palier (animation du pack si elle est en mémoire, 0,5 s ; 0,7 s vers
	 * ×4096), sinon vague dessinée ; retour à la case classique en 0,3 s. Une
	 * seule horloge pour les 25 cases, et seulement pendant une transition.
	 */
	const context = getContext();

	type Cell = {
		reel: number;
		row: number;
		from: number;
		to: number;
		start: number;
		duration: number;
		/** Montée animée jouée par cette case (tenue en mémoire jusqu'à la fin). */
		anim: string | null;
		frames: UpgradeFrames | undefined;
	};

	const cells = $state<Cell[]>(
		_.range(BOARD_DIMENSIONS.x).flatMap((reel) =>
			_.range(BOARD_DIMENSIONS.y).map((row) => ({
				reel,
				row,
				from: 1,
				to: 1,
				start: 0,
				duration: 1,
				anim: null,
				frames: undefined,
			})),
		),
	);
	let show = $state(false);
	let now = $state(performance.now());

	/** `0` comme `1` valent le x1 implicite : les books Stake envoient `0` pour une case neutre. */
	const valueOf = (raw: number | undefined) => (raw && raw > 1 ? raw : 1);

	const finish = (cell: Cell) => {
		if (cell.anim) releaseUpgrade(cell.anim);
		cell.anim = null;
		cell.frames = undefined;
		cell.from = cell.to;
	};

	const setCell = (cell: Cell, raw: number | undefined) => {
		const value = valueOf(raw);
		if (value === cell.to) return;
		// Une transition en cours est interrompue sur sa valeur d'arrivée.
		finish(cell);
		cell.to = value;
		cell.start = performance.now();
		const id = upgradeId(cell.from, value);
		requestUpgrade(id);
		const frames = upgradeFrames(id);
		if (id && frames) {
			holdUpgrade(id);
			cell.anim = id;
			cell.frames = frames;
		}
		const seconds =
			value === 1 ? MULTIPLIER_CELL.resetS : value === 4096 ? MULTIPLIER_CELL.upgradeMaxS : MULTIPLIER_CELL.upgradeS;
		cell.duration = (seconds * 1000) / stateBetDerived.timeScale();
	};
	const setGrid = (grid: number[][]) => cells.forEach((cell) => setCell(cell, grid[cell.reel]?.[cell.row]));
	/** Cases triées du centre vers les bords, pour les vagues. */
	const fromCentre = () => {
		const centre = { reel: (BOARD_DIMENSIONS.x - 1) / 2, row: (BOARD_DIMENSIONS.y - 1) / 2 };
		return _.sortBy(cells, (c) => Math.hypot(c.reel - centre.reel, c.row - centre.row));
	};
	const wave = async (grid: number[][], stepMs: number) => {
		const pace = stateBetDerived.timeScale();
		for (const cell of fromCentre()) {
			setCell(cell, grid[cell.reel]?.[cell.row]);
			await waitForTimeout(stepMs / pace);
		}
	};

	context.eventEmitter.subscribeOnMount({
		multiplierGridShow: () => (show = true),
		multiplierGridHide: () => (show = false),
		multiplierGridUpdate: (emitterEvent) => setGrid(emitterEvent.grid),
		multiplierGridClear: () => setGrid([]),
		multiplierGridBoost: async ({ grid }) => {
			show = true;
			const started = performance.now();
			await wave(grid, MULTIPLIER_BOOST.stepMs);
			const left = MULTIPLIER_BOOST.durationMs / stateBetDerived.timeScale() - (performance.now() - started);
			if (left > 0) await waitForTimeout(left);
		},
		multiplierGridSweep: async ({ grid }) => {
			await wave(grid, MULTIPLIER_SWEEP.stepMs);
			await waitForTimeout(MULTIPLIER_SWEEP.settleMs / stateBetDerived.timeScale());
		},
	});

	// Les montées les plus fréquentes, chargées dès le départ.
	onMount(preloadUpgrades);

	const progress = (cell: Cell) =>
		cell.from === cell.to ? 1 : Math.min(1, Math.max(0, (now - cell.start) / cell.duration));
	const moving = $derived(cells.filter((cell) => cell.from !== cell.to));
	const active = $derived(cells.filter((cell) => cell.to > 1 || cell.from !== cell.to));
	/** Masquée en fin de Bonus, la grille finit d'abord de refermer ses cases. */
	const visible = $derived(show || moving.length > 0);

	/**
	 * Horloge commune : tant qu'une case montre un multi (lueur qui respire) ou
	 * en change ; une case arrivée se fige sur sa pose.
	 */
	/** Un remplissage est en cours : l'horloge doit continuer même sans montée de case. */
	let filling = $state(false);
	const animating = $derived(visible && (active.length > 0 || filling));
	$effect(() => {
		if (!animating) return;
		let frame = 0;
		const step = (time: number) => {
			now = time;
			for (const cell of cells) if (cell.from !== cell.to && progress(cell) >= 1) finish(cell);
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	/**
	 * FLAMMES ET HALO — voir `MultiplierFlameFilter`. Un seul quadrilatère sur la
	 * grille, un seul filtre ; chaque image, il reçoit le niveau et la couleur de
	 * chaque case (montée en cours : fondu du palier de départ à celui d'arrivée).
	 */
	const flames = new MultiplierFlameFilter();
	onDestroy(() => flames.destroy());
	const flameQuad = {
		x: getSymbolX(0) - SYMBOL_SIZE / 2,
		y: getSymbolY(0) - SYMBOL_SIZE / 2,
		width: SYMBOL_SIZE * BOARD_DIMENSIONS.x,
		height: SYMBOL_SIZE * BOARD_DIMENSIONS.y,
	};
	flames.setQuad(flameQuad.x, flameQuad.y, flameQuad.width, flameQuad.height);
	flames.setGrid(SYMBOL_SIZE, CELL_SIZE / 2, getSymbolX(0), getSymbolY(0));
	const levelOf = (value: number) => (value > 1 ? (Math.log2(value) - 1) / 11 : -1);
	const colorOf = (value: number) => MULTIPLIER_CELL.secondary[Math.max(0, Math.round(Math.log2(Math.max(2, value))) - 1)];
	/**
	 * REMPLISSAGE — quand une case change de palier, ses flammes partent de leur
	 * état ACTUEL et montent (ou descendent) doucement jusqu'au nouveau, comme
	 * un liquide qui remplit la case (`MULTIPLIER_FLAMES.fillMs`). Niveau et
	 * couleur glissent ensemble. Une case qui perd son multiplicateur voit ses
	 * flammes retomber à zéro avant de s'éteindre.
	 */
	type Fill = { level: [number, number]; fill: [number, number]; color: [number, number]; start: number };
	const fills = new Map<string, Fill>();
	const mixColor = (a: number, b: number, k: number) => {
		const ch = (shift: number) => Math.round(((a >> shift) & 0xff) + (((b >> shift) & 0xff) - ((a >> shift) & 0xff)) * k);
		return (ch(16) << 16) | (ch(8) << 8) | ch(0);
	};
	const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
	const fillAt = (f: Fill, time: number) => {
		const k = easeInOut(Math.min(1, Math.max(0, (time - f.start) / MULTIPLIER_FLAMES.fillMs)));
		return {
			level: f.level[0] + (f.level[1] - f.level[0]) * k,
			fill: f.fill[0] + (f.fill[1] - f.fill[0]) * k,
			color: mixColor(f.color[0], f.color[1], k),
			done: k >= 1,
		};
	};
	$effect(() => {
		const time = now;
		flames.time = time / 1000;
		let busy = false;
		for (const cell of cells) {
			const key = `${cell.reel}-${cell.row}`;
			const has = cell.to > 1;
			let f = fills.get(key);
			if (!f && !has) {
				flames.setCell(cell.reel, cell.row, -1, 0, 0);
				continue;
			}
			// Cible : le palier d'arrivée ; sans multiplicateur, les flammes retombent
			// à zéro en gardant leur dernier palier.
			const level = has ? levelOf(cell.to) : (f?.level[1] ?? 0);
			const color = has ? colorOf(cell.to) : (f?.color[1] ?? colorOf(2));
			const presence = has ? 1 : 0;
			if (!f) {
				// Nouvelle case : les flammes naissent de rien.
				f = { level: [level, level], fill: [0, presence], color: [color, color], start: time };
				fills.set(key, f);
			} else if (f.level[1] !== level || f.fill[1] !== presence) {
				const shown = fillAt(f, time);
				f.level = [shown.level, level];
				f.fill = [shown.fill, presence];
				f.color = [shown.color, color];
				f.start = time;
			}
			const shown = fillAt(f, time);
			if (!shown.done) busy = true;
			if (!has && shown.done) {
				fills.delete(key);
				flames.setCell(cell.reel, cell.row, -1, 0, 0);
				continue;
			}
			flames.setCell(cell.reel, cell.row, shown.level, shown.color, shown.fill);
		}
		flames.commit();
		filling = busy;
	});

	const LAYERS: { layer: MultiplierLayer; zIndex: number }[] = [
		{ layer: 'back', zIndex: zIndexes.multiplierStone },
		{ layer: 'glow', zIndex: zIndexes.multiplierGlow },
		{ layer: 'front', zIndex: zIndexes.multiplierGrid },
	];
</script>

{#if visible}
	<BoardContainer zIndex={zIndexes.multiplierFlames}>
		<BaseSprite
			texture={PIXI.Texture.WHITE}
			x={flameQuad.x}
			y={flameQuad.y}
			width={flameQuad.width}
			height={flameQuad.height}
			filters={[flames]}
		/>
	</BoardContainer>
	{#each LAYERS as { layer, zIndex } (layer)}
		<BoardContainer {zIndex}>
			{#each active as cell (`${cell.reel}-${cell.row}`)}
				<MultiplierCell
					{layer}
					x={getSymbolX(cell.reel)}
					y={getSymbolY(cell.row)}
					from={cell.from}
					to={cell.to}
					p={progress(cell)}
					frames={cell.frames}
					time={now / 1000}
				/>
			{/each}
		</BoardContainer>
	{/each}
{/if}
