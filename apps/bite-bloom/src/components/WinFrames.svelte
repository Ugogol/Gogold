<script lang="ts" module>
	import type { Position } from '../game/types';

	export type EmitterEventWinFrames =
		| { type: 'winFramesShow'; positions: Position[] }
		| { type: 'winFramesHide' };
</script>

<script lang="ts">
	import _ from 'lodash';
	import { onDestroy } from 'svelte';
	import { Sprite } from 'pixi-svelte';

	import BoardContainer from './BoardContainer.svelte';
	import { getContext } from '../game/context';
	import { CELL_SIZE, WIN_FRAME, zIndexes } from '../game/constants';
	import { boardRowToGridRow, getSymbolX, getSymbolY } from '../game/utils';

	/**
	 * Cadre de gain posé sur CHAQUE case d'une connexion.
	 *
	 * Le pack livre un seul visuel, pour une seule case : c'est au frontend d'en
	 * instancier un par position. Même fichier pour un L, une croix ou les 25
	 * cases — il n'existe pas d'art de « forme de cluster », et il ne faut donc
	 * pas chercher à dessiner le contour du groupe.
	 *
	 * ── CE COMPOSANT NE CHERCHE RIEN ────────────────────────────────────────
	 * Les positions viennent telles quelles de `winInfo`, donc du Math. Aucun
	 * cluster n'est recalculé ici, aucune adjacence n'est déduite : le frontend
	 * se contente d'allumer les cases qu'on lui désigne.
	 *
	 * Les positions sont DÉDOUBLONNÉES : un `winInfo` peut citer la même case
	 * dans deux connexions — le Wild qui complète deux groupes à la fois y
	 * appartient légitimement — et deux cadres superposés sur une même case se
	 * verraient, le visuel étant semi-transparent.
	 *
	 * ⚠️ CONVERSION DE LIGNE OBLIGATOIRE. Une `Position` de Book est en index
	 * PADDÉ (0 est la ligne hors champ du haut, 1 à 5 sont visibles), alors que
	 * `getSymbolY` attend un index VISIBLE (0 à 4). Sans `boardRowToGridRow`, les
	 * cadres se posaient une rangée trop bas et entouraient des cases qui ne
	 * faisaient pas partie de la connexion — constaté à l'écran.
	 */
	const context = getContext();

	let positions = $state<Position[]>([]);

	/**
	 * APPARITION PUIS RESPIRATION — courbes `pop` et `pulse` de `fx-motion.js`.
	 *
	 * Une seule horloge pour toutes les cases : elles appartiennent à la même
	 * connexion et doivent battre ensemble. Comme pour `WinPanel`, le temps est
	 * compté par un `requestAnimationFrame` local, le `Ticker` partagé
	 * appartenant au SDK ; il ne tourne que tant qu'un cadre est affiché.
	 */
	let elapsed = $state(0);
	let frame: number | undefined;

	const stopClock = () => {
		if (frame) cancelAnimationFrame(frame);
		frame = undefined;
	};

	$effect(() => {
		if (positions.length === 0) {
			stopClock();
			elapsed = 0;
			return;
		}
		const start = performance.now();
		const step = (now: number) => {
			elapsed = now - start;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return stopClock;
	});

	onDestroy(stopClock);

	const motion = $derived.by(() => {
		const { pop, pulse } = WIN_FRAME;
		const p = Math.min(1, elapsed / pop.durationMs);
		const ease = 1 - Math.pow(1 - p, 3);
		const popScale = 0.7 + 0.3 * ease + 0.075 * Math.sin(Math.PI * p) ** 2;
		const loop = (Math.max(0, elapsed - pop.durationMs) % pulse.durationMs) / pulse.durationMs;
		const pulseScale = 1 + pulse.amplitude * (1 - Math.cos(loop * Math.PI * 2));
		return { scale: popScale * pulseScale, alpha: Math.min(1, p * 4) };
	});

	const size = $derived(CELL_SIZE * WIN_FRAME.scale * motion.scale);

	context.eventEmitter.subscribeOnMount({
		winFramesShow: (event: { positions: Position[] }) => {
			positions = _.uniqWith(event.positions, _.isEqual);
		},
		winFramesHide: () => {
			positions = [];
		},
		/** Un nouveau tour efface ce qui restait de la connexion précédente. */
		boardHide: () => {
			positions = [];
		},
	});
</script>

{#if positions.length > 0}
	<BoardContainer zIndex={zIndexes.winFrames}>
		{#each positions as position (`${position.reel}-${position.row}`)}
			<Sprite
				key="cell-win-frame"
				anchor={{ x: 0.5, y: 0.5 }}
				x={getSymbolX(position.reel)}
				y={getSymbolY(boardRowToGridRow(position.row))}
				width={size}
				height={size}
				alpha={motion.alpha}
			/>
		{/each}
	</BoardContainer>
{/if}
