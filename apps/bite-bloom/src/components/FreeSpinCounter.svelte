<script lang="ts" module>
	/** Mêmes events que `apps/cluster` : aucun renommage. */
	export type EmitterEventFreeSpinCounter =
		| { type: 'freeSpinCounterShow' }
		| { type: 'freeSpinCounterHide' }
		| { type: 'freeSpinCounterUpdate'; current?: number; total?: number };
</script>

<script lang="ts">
	import { BitmapText, Container, Rectangle } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';
	import { MainContainer } from 'components-layout';

	import { getContext } from '../game/context';
	import { FREE_SPIN_PANEL, TRANSITION_DURATION, VICTORY_FONT, platePaddingFor } from '../game/constants';

	/**
	 * Compteur de Free Spins.
	 *
	 * `apps/cluster` le pose à gauche du plateau, sur un `Sprite` de panneau et en
	 * `BitmapText` police `gold`. Nous n'avons ni ce panneau ni cette police : le
	 * compteur est donc dessiné en `Text` sur une pastille, et placé AU-DESSUS du
	 * plateau — à gauche il déborderait de l'écran en portrait.
	 *
	 * Il n'incrémente rien : il affiche `current` et `total` tels que le Book les
	 * envoie via `updateFreeSpin`.
	 */
	const context = getContext();

	let show = $state(false);
	let current = $state(0);
	let total = $state(0);

	const boardLayout = $derived(context.stateGameDerived.boardLayout());

	/**
	 * Le compteur est un ONGLET À CHEVAL SUR LE BORD HAUT DE LA PLAQUE.
	 *
	 * ⚠️ Il flottait auparavant au-dessus du plateau, à `SYMBOL_SIZE * 0.42` du
	 * bord. Cet écart était proportionnel au pas de la grille : en agrandissant
	 * la machine et en réduisant la bande logo, il a poussé la pastille hors du
	 * cadre — constaté à l'écran, la moitié haute était coupée.
	 *
	 * Le poser exactement sur le bord de la plaque règle le problème pour de bon,
	 * et pas seulement pour ce dimensionnement-ci : quelle que soit la taille de
	 * la grille, l'onglet reste solidaire d'elle et ne peut plus sortir de
	 * l'écran par le haut. Il chevauche la bordure, ce qui le rattache
	 * visuellement au plateau plutôt que de le laisser flotter.
	 */
	const position = $derived({
		x: boardLayout.x,
		y:
			boardLayout.y -
			boardLayout.height * 0.5 -
			platePaddingFor(context.stateLayoutDerived.layoutType()),
	});

	context.eventEmitter.subscribeOnMount({
		freeSpinCounterShow: () => (show = true),
		freeSpinCounterHide: () => (show = false),
		freeSpinCounterUpdate: (emitterEvent) => {
			if (emitterEvent.current !== undefined) current = emitterEvent.current;
			if (emitterEvent.total !== undefined) total = emitterEvent.total;
		},
	});

	const label = $derived(`FREE SPINS ${current} / ${total}`);
</script>

<MainContainer>
	<FadeContainer {show} duration={TRANSITION_DURATION.counter}>
		<Container {...position}>
			<Rectangle
				anchor={{ x: 0.5, y: 0.5 }}
				width={FREE_SPIN_PANEL.width}
				height={FREE_SPIN_PANEL.height}
				borderRadius={FREE_SPIN_PANEL.height * 0.5}
				backgroundColor={FREE_SPIN_PANEL.backgroundColor}
				backgroundAlpha={FREE_SPIN_PANEL.backgroundAlpha}
				borderColor={FREE_SPIN_PANEL.borderColor}
				borderAlpha={1}
				borderWidth={FREE_SPIN_PANEL.borderWidth}
			/>
			<!-- `fill` blanc obligatoire : la couleur est peinte dans la police. -->
			<BitmapText
				anchor={{ x: 0.5, y: 0.5 }}
				text={label}
				style={{ fontFamily: VICTORY_FONT.family, fontSize: FREE_SPIN_PANEL.fontSize, fill: VICTORY_FONT.fill }}
			/>
		</Container>
	</FadeContainer>
</MainContainer>
