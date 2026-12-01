<script lang="ts">
	import { onMount } from 'svelte';
	import * as PIXI from 'pixi.js';
	import { Container, Rectangle, SpineProvider, SpineTrack, Text } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';

	import { getContext } from '../game/context';
	import { zIndexes, TRANSITION_DURATION, WORLD_TRACKS } from '../game/constants';
	import { findFxPreset } from '../game/fxPresets';
	import { localFxPreset } from '../game/devFxMode';

	/**
	 * Banc d'essai des filtres GPU — DÉVELOPPEMENT UNIQUEMENT, `?fx=<preset>`.
	 *
	 * ── CE QU'IL REMPLACE, ET CE QU'IL NE REMPLACE PAS ──────────────────────
	 * Il se substitue à `Background.svelte` UNIQUEMENT. Le plateau, les symboles,
	 * les multiplicateurs et l'UI continuent de se dessiner par-dessus, sans
	 * filtre. C'est délibéré, et c'est ce qui rend le test concluant : la vraie
	 * question n'est pas « ce décor est-il joli isolément » mais « la grille se
	 * détache-t-elle mieux ». On ne peut y répondre qu'avec la grille à l'écran.
	 *
	 * Il n'apporte donc aucune texture supplémentaire : il travaille exclusivement
	 * sur les fonds LIVRÉS.
	 *
	 * ── POURQUOI LES FILTRES SONT SUR UN CONTAINER ──────────────────────────
	 * Un filtre posé sur un `Sprite` s'applique à ce sprite seul ; les deux fonds
	 * (Base et Bonus) traverseraient alors deux piles distinctes, et le fondu
	 * croisé mélangerait deux images étalonnées séparément. Sur le container
	 * parent, la pile est calculée UNE fois sur le résultat du fondu — un seul
	 * rendu intermédiaire, et une transition qui reste cohérente.
	 *
	 * ── LE COÛT ────────────────────────────────────────────────────────────
	 * Chaque filtre est une passe plein écran. La pile `full` en compte quatre.
	 * C'est mesurable et c'est précisément ce que ce banc sert à juger : voir le
	 * relevé d'images par seconde affiché en bas de l'écran.
	 */
	const context = getContext();

	const stacked = $derived(context.stateLayoutDerived.isStacked());
	const isBonus = $derived(context.stateGame.gameType === 'freegame');

	const backgroundProps = $derived(
		stacked
			? context.stateLayoutDerived.portraitBackgroundLayout({ scale: 1 })
			: context.stateLayoutDerived.normalBackgroundLayout({ scale: 1 }),
	);

	const baseKey = 'worldDay';
	const bonusKey = 'worldNight';

	/**
	 * Le preset est lu UNE fois, au montage.
	 *
	 * Les filtres sont des objets GPU avec un état interne ; les reconstruire sur
	 * un changement réactif fuirait des ressources à chaque passage. Pour changer
	 * de preset, on recharge la page — c'est un banc d'essai, pas un réglage
	 * temps réel, et cela garantit que deux captures comparent bien deux piles
	 * neuves.
	 */
	const preset = findFxPreset(localFxPreset());
	const layer = preset.build();

	const canvas = $derived(context.stateLayoutDerived.canvasSizes());

	/** Images par seconde, moyennées sur une seconde glissante. */
	let fps = $state(0);

	onMount(() => {
		let raf = 0;
		let ticker: PIXI.Ticker | undefined;
		const started = performance.now();
		let frames = 0;
		let lastSample = started;

		const onTick = () => {
			const now = performance.now();
			layer.animate?.((now - started) / 1000);

			frames += 1;
			if (now - lastSample >= 1000) {
				fps = Math.round((frames * 1000) / (now - lastSample));
				frames = 0;
				lastSample = now;
			}
		};

		const attach = () => {
			ticker = context.stateApp.pixiApplication?.ticker;
			if (!ticker) {
				raf = requestAnimationFrame(attach);
				return;
			}
			ticker.add(onTick);
		};
		attach();

		return () => {
			cancelAnimationFrame(raf);
			ticker?.remove(onTick);
			// Les filtres détiennent des programmes et des textures GPU : le
			// container ne les libère pas pour nous.
			layer.filters.forEach((filter) => filter.destroy());
		};
	});

</script>

<Rectangle
	{...canvas}
	backgroundColor={0x000000}
	zIndex={zIndexes.background.backdrop}
/>

<Container filters={layer.filters} zIndex={zIndexes.background.normal}>
	<FadeContainer show={!isBonus} duration={TRANSITION_DURATION.background}>
		<SpineProvider key={baseKey} {...backgroundProps}>{#each WORLD_TRACKS as animationName, trackIndex (animationName)}<SpineTrack {trackIndex} {animationName} loop />{/each}</SpineProvider>
	</FadeContainer>

	<FadeContainer show={isBonus} duration={TRANSITION_DURATION.background}>
		<SpineProvider key={bonusKey} {...backgroundProps}>{#each WORLD_TRACKS as animationName, trackIndex (animationName)}<SpineTrack {trackIndex} {animationName} loop />{/each}</SpineProvider>
	</FadeContainer>
</Container>

<Text
	text={`fx=${preset.id}  ${preset.label}  |  ${preset.note}  |  ${fps} fps`}
	x={24}
	y={canvas.height - 40}
	zIndex={9999}
	style={{ fill: 0xffffff, fontSize: 20, fontFamily: 'monospace' }}
/>
