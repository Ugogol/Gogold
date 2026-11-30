<script lang="ts">
	import { Container, getContextApp, ParticleEmitter, type LoadedSpriteSheet } from 'pixi-svelte';

	import BoardContainer from './BoardContainer.svelte';
	import { getContext } from '../game/context';
	import type { Position, RawSymbol } from '../game/types';
	import { boardRowToGridRow, getSymbolX, getSymbolY } from '../game/utils';
	import {
		BOARD_DIMENSIONS,
		CLEAR_BURST,
		SYMBOL_ASSET_MAP,
		SYMBOL_SIZE,
		wildAssetFor,
		zIndexes,
	} from '../game/constants';

	/**
	 * Éclat de pétales et de feuilles quand un symbole s'efface — voir
	 * `CLEAR_BURST` (planche `petals`, vectorielle).
	 *
	 * UN ÉMETTEUR PAR CASE, MONTÉ EN PERMANENCE : créer un émetteur au moment de
	 * l'effacement coûterait une saccade dans la cascade. Un effacement change la
	 * matière de la case puis rallume son émetteur pour UNE vague.
	 *
	 * Écoute `boardClearSymbols` et `tumbleBoardExplode` en lecture seule : il ne
	 * répond rien, la cascade ne l'attend pas.
	 */
	const context = getContext();
	const { stateApp } = getContextApp();

	type Slot = { x: number; y: number; skin: string; emit: boolean };
	const slots = $state<Slot[]>(
		Array.from({ length: BOARD_DIMENSIONS.x * BOARD_DIMENSIONS.y }, (_, i) => ({
			x: getSymbolX(Math.floor(i / BOARD_DIMENSIONS.y)),
			y: getSymbolY(i % BOARD_DIMENSIONS.y),
			skin: 'pod',
			emit: false,
		})),
	);

	const sheet = $derived(stateApp.loadedAssets?.petals as LoadedSpriteSheet | undefined);

	const configFor = (skin: string, textures: LoadedSpriteSheet) => {
		const material = CLEAR_BURST.materials[skin] ?? CLEAR_BURST.materials.pod;
		const picked = material.textures
			.map((name) => textures.find((texture) => texture.label === name))
			.filter((texture) => texture !== undefined);
		return {
			lifetime: CLEAR_BURST.lifetime,
			// Une seule vague : l'émetteur retranche `frequency` de sa durée de vie
			// AVANT de tirer — il faut donc `emitterLifetime` > `frequency`.
			frequency: 0.04,
			emitterLifetime: 0.05,
			particlesPerWave: CLEAR_BURST.count,
			maxParticles: CLEAR_BURST.count * 2,
			addAtBack: false,
			pos: { x: 0, y: 0 },
			behaviors: [
				{
					type: 'alpha',
					config: { alpha: { list: [{ value: 1, time: 0 }, { value: 0.9, time: 0.6 }, { value: 0, time: 1 }] } },
				},
				{
					type: 'scale',
					config: {
						scale: { list: [{ value: 0.16, time: 0 }, { value: 0.4, time: 0.3 }, { value: 0.28, time: 1 }] },
						minMult: 0.55,
					},
				},
				{ type: 'colorStatic', config: { color: material.tint } },
				{
					type: 'moveAcceleration',
					config: {
						accel: { x: 0, y: CLEAR_BURST.gravity },
						minStart: CLEAR_BURST.speed.min,
						maxStart: CLEAR_BURST.speed.max,
						rotate: false,
						maxSpeed: 0,
					},
				},
				{ type: 'rotation', config: { minStart: 0, maxStart: 0, minSpeed: -300, maxSpeed: 300, accel: 0 } },
				{
					type: 'spawnShape',
					config: {
						type: 'torus',
						data: { x: 0, y: 0, radius: SYMBOL_SIZE * 0.3, innerRadius: SYMBOL_SIZE * 0.08, affectRotation: true },
					},
				},
				{ type: 'textureRandom', config: { textures: picked.length ? picked : textures } },
			],
		};
	};

	const skinOf = (raw: RawSymbol) =>
		raw.name === 'W' || raw.name === 'SW' ? wildAssetFor(raw.name, 0) : SYMBOL_ASSET_MAP[raw.name];

	let closing: ReturnType<typeof setTimeout> | undefined;
	const burst = (positions: Position[], symbolAt: (position: Position) => RawSymbol | undefined) => {
		for (const position of positions) {
			const row = boardRowToGridRow(position.row);
			if (row < 0 || row >= BOARD_DIMENSIONS.y) continue;
			const raw = symbolAt(position);
			const slot = slots[position.reel * BOARD_DIMENSIONS.y + row];
			if (!raw || !slot) continue;
			slot.skin = skinOf(raw);
			slot.emit = true;
		}
		clearTimeout(closing);
		closing = setTimeout(() => slots.forEach((slot) => (slot.emit = false)), CLEAR_BURST.emitMs);
	};

	context.eventEmitter.subscribeOnMount({
		boardClearSymbols: ({ positions }) =>
			burst(positions, (p) => context.stateGame.board[p.reel]?.reelState.symbols[p.row]?.rawSymbol),
		tumbleBoardExplode: ({ explodingPositions, instant }) => {
			// `instant` : ces cases viennent d'éclater via `boardClearSymbols`.
			if (instant) return;
			burst(explodingPositions, (p) => context.stateGame.tumbleBoardBase[p.reel]?.[p.row]?.rawSymbol);
		},
	});
</script>

{#if sheet}
	<BoardContainer zIndex={zIndexes.featureFx}>
		{#each slots as slot, i (i)}
			<Container x={slot.x} y={slot.y}>
				<!-- `emitSpeed` 0.001 : durées et vitesses en secondes RÉELLES. -->
				<ParticleEmitter key="petals" config={configFor(slot.skin, sheet)} emit={slot.emit} emitSpeed={0.001} />
			</Container>
		{/each}
	</BoardContainer>
{/if}
