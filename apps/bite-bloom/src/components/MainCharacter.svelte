<script lang="ts">

	import { getContext } from '../game/context';
	import {
		BOARD_SIZES,
		BACKGROUND_ART,
		MAIN_CHARACTER,
		zIndexes,
	} from '../game/constants';
	import { Container, Rectangle, SpineProvider } from 'pixi-svelte';

	import { getBackgroundFrame } from '../game/utils';
	import VoraxDirector from './VoraxDirector.svelte';

	/**
	 * Personnage principal, posé dans le décor à droite de la grille.
	 *
	 * C'est du décor, en Spine (`spines/vorax`) : une respiration permanente, une
	 * animation de curiosité de temps en temps, et le croc sur certains gains —
	 * voir `VoraxDirector`. Il ne lit aucun état de jeu ; il réagit seulement à
	 * l'emitterEvent de connexion, comme n'importe quel élément décoratif.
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
	 * Layouts couchés, à droite de la grille : `isStacked()` ne conviendrait pas,
	 * il teste `almostSquare`, que `layoutType()` a déjà rabattu sur `tablet`, et
	 * laisserait donc passer la tablette, qui n'a pas de bande utilisable. Pas
	 * non plus sur un petit téléphone couché : voir `minLandscapeWidth`.
	 * Portrait : derrière le plateau, voir `MAIN_CHARACTER.portrait`.
	 */
	const layoutType = $derived(context.stateLayoutDerived.layoutType());
	const isLandscapeLayout = $derived(
		layoutType === 'desktop' ||
			(layoutType === 'landscape' &&
				context.stateLayoutDerived.canvasSizes().width >= MAIN_CHARACTER.minLandscapeWidth),
	);
	const isPortrait = $derived(layoutType === 'portrait');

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
	 * La largeur se déduit du ratio de la plante dans son squelette.
	 */
	const box = MAIN_CHARACTER.spine.box;

	/** Haut des cases en pixels d'écran : le ciel libre, en portrait. */
	const skyHeight = $derived.by(() => {
		const main = context.stateLayoutDerived.mainLayout();
		const boardTop = context.stateGameDerived.boardLayout().y - BOARD_SIZES.height * 0.5;
		return canvasSizes.height * 0.5 + (boardTop - main.height * 0.5) * main.scale;
	});

	const height = $derived(
		isPortrait
			? skyHeight * MAIN_CHARACTER.portrait.height
			: Math.min(
					frame.height * MAIN_CHARACTER.heightRatio,
					(bandWidth * MAIN_CHARACTER.bandFill * box.height) / box.width,
				),
	);
	const scale = $derived(height / box.height);

	const groundY = $derived(frame.top + frame.height * BACKGROUND_ART.groundRatio);
	const y = $derived(
		isPortrait ? skyHeight + height * MAIN_CHARACTER.portrait.sink : groundY + height * MAIN_CHARACTER.groundSink,
	);
	const x = $derived(
		isPortrait ? canvasSizes.width * MAIN_CHARACTER.portrait.x : boardRightOnScreen + bandWidth * 0.5,
	);

	/** Squelette présent : appareil sur lequel il est chargé (`stateApp.ts`). */
	const loaded = $derived(Boolean(context.stateApp.loadedAssets?.[MAIN_CHARACTER.spine.key]));

	/** Sous le plancher de lisibilité, le décor seul vaut mieux qu'une vignette. */
	const readable = $derived(height > frame.height * MAIN_CHARACTER.minHeightRatio);
	const visible = $derived((isPortrait || (isLandscapeLayout && readable)) && loaded);
</script>

{#if visible}
	<!-- Le pied de la tige (os `root`) est posé sur (x, y) : le squelette est
	     remonté de `rootY`, en unités du squelette, avant la mise à l'échelle. -->
	<Container zIndex={zIndexes.mainCharacter}>
		<!-- Portrait : coupée au ras des cases, la tige se verrait entre elles. -->
		{#if isPortrait}
			<Rectangle isMask width={canvasSizes.width} height={skyHeight} />
		{/if}
		<Container {x} {y} scale={{ x: isPortrait ? -scale : scale, y: scale }}>
			<SpineProvider key={MAIN_CHARACTER.spine.key} y={-MAIN_CHARACTER.spine.rootY}>
				<VoraxDirector />
			</SpineProvider>
		</Container>
	</Container>
{/if}
