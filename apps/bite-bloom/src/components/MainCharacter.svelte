<script lang="ts">

	import { getContext } from '../game/context';
	import {
		BOARD_SIZES,
		BACKGROUND_ART,
		MAIN_CHARACTER,
		zIndexes,
	} from '../game/constants';
	import { getBackgroundFrame } from '../game/utils';
	import FrameAnimation from './FrameAnimation.svelte';

	/**
	 * Personnage principal, posé dans le décor à droite de la grille.
	 *
	 * C'est du décor : il ne lit aucun état de jeu et joue son idle en boucle,
	 * image par image (`FrameAnimation`, fondu entre images voisines). Les
	 * réactions du pack (gains, déception) ont été retirées.
	 *
	 * ── IL VIT DANS L'ESPACE ÉCRAN, PAS DANS `MainContainer` ────────────────────
	 * Un élément de décor appartient au décor. Monté dans `MainContainer`, il
	 * héritait du cadrage de la GRILLE : enfermé dans l'espace de design alors que
	 * le fond va jusqu'au bord de l'écran, et décollé du sol dès que le ratio
	 * s'écartait du 16:9, puisque le fond se recadre en « cover » et la grille non.
	 *
	 * Il se mesure donc sur le fond — même cadre, via `getBackgroundFrame` — et ne
	 * consulte la grille que pour une chose : ne jamais la recouvrir.
	 */
	const context = getContext();

	/**
	 * Uniquement les layouts couchés. `isStacked()` ne conviendrait pas : il teste
	 * `almostSquare`, que `layoutType()` a déjà rabattu sur `tablet`, et laisserait
	 * donc passer la tablette, qui n'a pas de bande utilisable.
	 */
	const layoutType = $derived(context.stateLayoutDerived.layoutType());
	// Desktop seulement : en `landscape` (téléphone couché), l'UI Stake pose sa
	// colonne de boutons dans cette même bande, en plein sur le personnage.
	const isLandscapeLayout = $derived(layoutType === 'desktop');

	const canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	const frame = $derived(
		getBackgroundFrame({
			layout: context.stateLayoutDerived.normalBackgroundLayout({ scale: 1 }),
			sizes: BACKGROUND_ART,
		}),
	);

	/**
	 * Bord droit de la GRILLE en pixels d'écran. `mainLayout` place l'espace de
	 * design centré sur le canevas et à son échelle : c'est la seule façon de
	 * comparer une géométrie de design à une géométrie d'écran.
	 */
	const boardRightOnScreen = $derived.by(() => {
		const main = context.stateLayoutDerived.mainLayout();
		const boardRight = context.stateGameDerived.boardLayout().x + BOARD_SIZES.width * 0.5;
		return canvasSizes.width * 0.5 + (boardRight - main.width * 0.5) * main.scale;
	});

	/** Ce qui reste entre la grille et le bord de l'écran. */
	const bandWidth = $derived(canvasSizes.width - boardRightOnScreen);

	/**
	 * L'échelle du décor, plafonnée par la place réelle — voir `MAIN_CHARACTER`.
	 * La largeur se déduit du ratio de la plante dans ses images.
	 */
	const height = $derived(
		Math.min(
			frame.height * MAIN_CHARACTER.heightRatio,
			(bandWidth * MAIN_CHARACTER.bandFill * MAIN_CHARACTER.height) / MAIN_CHARACTER.width,
		),
	);
	const scale = $derived(height / MAIN_CHARACTER.height);

	const groundY = $derived(frame.top + frame.height * BACKGROUND_ART.groundRatio);
	const y = $derived(groundY + height * MAIN_CHARACTER.groundSink);
	const x = $derived(boardRightOnScreen + bandWidth * 0.5);

	/** Clés des images de l'idle, telles que le type d'asset Stake `sprites` les expose. */
	const frames = Array.from({ length: MAIN_CHARACTER.idle.frames }, (_, i) => `vorax-idle-${String(i).padStart(3, '0')}`);
	/** Images présentes : appareil sur lequel elles sont chargées (`stateApp.ts`). */
	const loaded = $derived(Boolean(context.stateApp.loadedAssets?.['vorax-idle-000']));

	/** Sous le plancher de lisibilité, le décor seul vaut mieux qu'une vignette. */
	const readable = $derived(height > frame.height * MAIN_CHARACTER.minHeightRatio);
	const visible = $derived(isLandscapeLayout && readable && loaded);
</script>

{#if visible}
	<FrameAnimation
		{frames}
		fps={MAIN_CHARACTER.idle.fps}
		loop
		anchor={MAIN_CHARACTER.idle.anchor}
		{x}
		{y}
		{scale}
		zIndex={zIndexes.mainCharacter}
	/>
{/if}
