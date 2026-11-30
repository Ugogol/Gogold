<script lang="ts" module>
	/**
	 * Joue le rideau de feuillage et se résout quand il COUVRE tout l'écran : le
	 * handler change alors de mode (fond, musique) sans que le joueur voie la
	 * bascule, puis annonce les Free Spins pendant que le rideau se rouvre.
	 */
	export type EmitterEventBonusTransition = { type: 'bonusTransitionCover' };
</script>

<script lang="ts">
	import { SpineProvider, SpineTrack } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { BONUS_TRANSITION } from '../game/constants';

	/**
	 * TRANSITION D'ENTRÉE EN BONUS — Spine `transition-bloom` livré (animation
	 * `bonus_transition`, 3 s, cadre 1920 × 1080 centré sur l'origine). Mesuré :
	 * le rideau se ferme de 0,5 à 1,0 s, couvre l'écran jusqu'à 1,8 s, est rouvert
	 * à 2,4 s. Posé en coordonnées d'ÉCRAN, en « cover », au-dessus du jeu et sous
	 * le bandeau des Free Spins.
	 *
	 * Joué en temps réel, hors turbo : il n'a lieu qu'une fois par Bonus, et son
	 * temps de couverture doit laisser au fond le temps de son fondu.
	 */
	const context = getContext();
	let playing = $state(false);
	let run = 0;

	context.eventEmitter.subscribeOnMount({
		bonusTransitionCover: () =>
			new Promise<void>((resolve) => {
				const id = ++run;
				playing = true;
				setTimeout(resolve, BONUS_TRANSITION.coveredMs);
				setTimeout(() => {
					if (id === run) playing = false;
				}, BONUS_TRANSITION.durationMs);
			}),
	});

	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const scale = $derived(
		Math.max(canvas.width / BONUS_TRANSITION.width, canvas.height / BONUS_TRANSITION.height) * BONUS_TRANSITION.bleed,
	);
</script>

{#if playing}
	<SpineProvider
		key="bonusTransition"
		x={canvas.width / 2}
		y={canvas.height / 2}
		{scale}
		zIndex={BONUS_TRANSITION.zIndex}
	>
		<SpineTrack trackIndex={0} animationName={BONUS_TRANSITION.animation} loop={false} />
	</SpineProvider>
{/if}
