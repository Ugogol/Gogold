<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import * as PIXI from 'pixi.js';
	import { BaseSprite, BitmapText, Container, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { GAME_RULES, formatMaxWin } from '../game/config';
	import { word } from '../game/wording';
	import {
		BOARD_FRAME,
		BOARD_FRAME_VISIBLE,
		BOARD_SIZES,
		GAME_HINTS,
		VICTORY_FONT,
		zIndexes,
	} from '../game/constants';

	/**
	 * TEXTE D'EXPLICATION — les règles utiles défilent en continu, sur une ligne,
	 * JUSTE AU-DESSUS du cadre, en police peinte du jeu et sans fond : sur le
	 * ciel du décor, elle se lit seule.
	 *
	 * Le défilement est borné à une fenêtre entre les deux gueules des coins du
	 * haut (`GAME_HINTS.cornerMargin`) : un masque coupe le texte avant qu'il ne
	 * passe sur elles. Le plateau a été descendu d'une bande (`HINTS_BAND`) pour
	 * lui laisser la place.
	 *
	 * En Free Spins, les astuces du Bonus remplacent celles du jeu de base (le
	 * compteur de tours est posé sur la plaque, sous la liane : pas de conflit).
	 * Le Super Bonus n'est volontairement pas expliqué. Les nombres viennent de
	 * `GAME_RULES`, repris du Math.
	 *
	 * Décoratif : une horloge locale, aucune incidence sur le jeu.
	 */
	const context = getContext();

	// Le gain maximal ouvre la boucle, en base comme en Bonus : c'est la promesse du jeu.
	const BASE_HINTS = $derived([
		`WIN UP TO ${formatMaxWin()} ${word('YOUR BET', 'YOUR PLAY AMOUNT')}`,
		`CONNECT THE WILD 4 TIMES IN ONE SPIN TO WIN ${GAME_RULES.freeSpins} FREE SPINS`,
		`${GAME_RULES.minClusterSize}+ MATCHING SYMBOLS TOUCHING EACH OTHER WIN`,
		'EVERY WIN TURNS ITS CELLS INTO MULTIPLIERS: x2, x4, x8...',
		'THE WILD JUMPS INTO EVERY CLUSTER IT COMPLETES',
	]);
	const BONUS_HINTS = $derived([
		`WIN UP TO ${formatMaxWin()} ${word('YOUR BET', 'YOUR PLAY AMOUNT')}`,
		`CONNECT THE WILD 4 TIMES IN ONE FREE SPIN FOR +${GAME_RULES.retriggerSpins} FREE SPINS`,
		'MULTIPLIERS STAY FOR THE WHOLE BONUS',
		'A FREE SPIN WITHOUT A WIN CAN UNLEASH A WILD POWER',
	]);

	const freeSpins = $derived(context.stateGame.gameType === 'freegame');
	const hints = $derived(freeSpins ? BONUS_HINTS : BASE_HINTS);

	/** L'horloge repart à chaque changement de texte : il entre par la droite. */
	let now = $state(0);
	let startedAt = 0;
	$effect(() => {
		void hints;
		startedAt = performance.now();
		now = 0;
	});
	onMount(() => {
		let frame = 0;
		const step = (time: number) => {
			now = time - startedAt;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	const layoutType = $derived(context.stateLayoutDerived.layoutType());
	const fontSize = $derived(GAME_HINTS.fontSize[layoutType]);
	const board = $derived(context.stateGameDerived.boardLayout());
	const frameWidth = $derived(BOARD_SIZES.width * BOARD_FRAME[layoutType].overflow * BOARD_FRAME_VISIBLE);
	const frameTop = $derived(
		board.y - (BOARD_SIZES.height * BOARD_FRAME[layoutType].overflow * BOARD_FRAME_VISIBLE) / 2,
	);
	const y = $derived(frameTop + GAME_HINTS.offsetY * fontSize);
	/** Fenêtre de défilement, entre les deux coins du haut. */
	const left = $derived(board.x - frameWidth * (0.5 - GAME_HINTS.cornerMargin));
	const windowWidth = $derived(frameWidth * (1 - 2 * GAME_HINTS.cornerMargin));

	/**
	 * SÉPARATEUR : une fleur du jeu entre deux astuces. Le « • » de la police
	 * peinte se lisait comme un point isolé (« ...SPINS . 4+ MATCHING... »).
	 */
	const gap = $derived(fontSize * GAME_HINTS.gapRatio);
	const flowerSize = $derived(fontSize * GAME_HINTS.flowerRatio);

	/** Largeur de chaque astuce, relevée sur un exemplaire invisible. */
	let widths = $state<Record<string, number>>({});
	const measured = $derived(hints.every((hint) => (widths[hint] ?? 0) > 0));
	/** Début de chaque astuce dans la boucle, et longueur de la boucle. */
	const offsets = $derived.by(() => {
		let x = 0;
		return hints.map((hint) => {
			const start = x;
			x += (widths[hint] ?? 0) + gap;
			return start;
		});
	});
	const cycle = $derived(hints.reduce((sum, hint) => sum + (widths[hint] ?? 0) + gap, 0));

	const scrolled = $derived(Math.max(0, now - GAME_HINTS.firstDelayMs) * ((GAME_HINTS.speed * fontSize) / 1000));
	/**
	 * Boucles bout à bout : la boucle `k` entre par la droite quand le
	 * défilement atteint `k × longueur`. Seuls les morceaux dans la fenêtre sont
	 * dessinés ; aucun avant le départ, donc la fenêtre démarre vide.
	 */
	const pieces = $derived.by(() => {
		const list: { key: string; x: number; hint?: string }[] = [];
		if (!measured || cycle <= 0) return list;
		const base = left + windowWidth - scrolled;
		const right = left + windowWidth;
		const first = Math.max(0, Math.floor((scrolled - windowWidth) / cycle) - 1);
		const last = Math.floor(scrolled / cycle);
		for (let k = first; k <= last; k++) {
			hints.forEach((hint, i) => {
				const x = base + k * cycle + offsets[i];
				const width = widths[hint];
				if (x < right && x + width > left) list.push({ key: `${k}-${i}`, x, hint });
				const flowerX = x + width + gap / 2;
				if (flowerX - flowerSize < right && flowerX + flowerSize > left) {
					list.push({ key: `${k}-${i}-flower`, x: flowerX });
				}
			});
		}
		return list;
	});
	const alpha = $derived(Math.min(1, Math.max(0, now - GAME_HINTS.firstDelayMs) / GAME_HINTS.fadeMs));

	/** Masque de la fenêtre : opaque au centre, fondu sur `edge` de chaque côté. */
	const fadeMask = (() => {
		const canvas = document.createElement('canvas');
		canvas.width = 256;
		canvas.height = 4;
		const context2d = canvas.getContext('2d')!;
		const edge = 0.07;
		const gradient = context2d.createLinearGradient(0, 0, canvas.width, 0);
		gradient.addColorStop(0, 'rgba(255,255,255,0)');
		gradient.addColorStop(edge, 'rgba(255,255,255,1)');
		gradient.addColorStop(1 - edge, 'rgba(255,255,255,1)');
		gradient.addColorStop(1, 'rgba(255,255,255,0)');
		context2d.fillStyle = gradient;
		context2d.fillRect(0, 0, canvas.width, canvas.height);
		return PIXI.Texture.from(canvas);
	})();
	onDestroy(() => fadeMask.destroy(true));
</script>

<!-- Monté dans le `MainContainer` du plateau : le zIndex le trie contre ses
     frères (cadre 10, effets 20). -->
<Container {alpha} zIndex={zIndexes.gameHints}>
	<!-- Fenêtre aux bords FONDUS : le texte naît et s'efface au lieu d'être tranché net. -->
	<BaseSprite isMask texture={fadeMask} x={left} y={y - fontSize} width={windowWidth} height={fontSize * 2} />
	{#each pieces as piece (piece.key)}
		{#if piece.hint}
			<!-- `fill` blanc obligatoire : la couleur est peinte dans la police. -->
			<BitmapText
				x={piece.x}
				{y}
				anchor={{ x: 0, y: 0.5 }}
				text={piece.hint}
				style={{ fontFamily: VICTORY_FONT.family, fontSize, fill: VICTORY_FONT.fill }}
			/>
		{:else}
			<Sprite
				key="bud-open"
				anchor={0.5}
				x={piece.x}
				y={y - flowerSize * GAME_HINTS.flowerLift}
				width={flowerSize}
				height={flowerSize}
			/>
		{/if}
	{/each}
	<!-- Exemplaires invisibles : ils ne servent qu'à mesurer chaque astuce. -->
	{#each hints as hint (hint)}
		<BitmapText
			alpha={0}
			text={hint}
			style={{ fontFamily: VICTORY_FONT.family, fontSize, fill: VICTORY_FONT.fill }}
			onresize={(size) => {
				// Appelé DANS un effet de `BitmapText` : n'écrire que si la valeur
				// change, sinon l'effet se relance sans fin.
				if (widths[hint] !== size.width) widths[hint] = size.width;
			}}
		/>
	{/each}
</Container>
