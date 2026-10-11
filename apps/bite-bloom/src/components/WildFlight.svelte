<script lang="ts" module>
	import type { Position, SymbolName } from '../game/types';

	/**
	 * Déplacement du Wild vers la case que le Book lui a désignée.
	 *
	 * Un seul emitterEvent : le mouvement, le changement de charge et la
	 * libération de l'ancienne case forment une seule étape indivisible.
	 */
	export type EmitterEventWildFlight =
		| {
				type: 'boardWildMove';
				from: Position;
				to: Position;
				charge: number;
		  }
		/**
		 * Wild Snake : le Wild rampe de `from` vers `to` en suivant `path`, dans
		 * l'ordre exact fourni par le Book. Chaque case traversée prend `symbol`.
		 * Aucun trajet n'est calculé ici — ni direction, ni longueur, ni symbole.
		 */
		| {
				type: 'boardWildSnake';
				from: Position;
				path: Position[];
				to: Position;
				symbol: SymbolName;
		  };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { stateBetDerived } from 'state-shared';
	import { cubicInOut, backOut, cubicOut } from 'svelte/easing';
	import { Circle, SpineProvider, SpineTrack, Sprite } from 'pixi-svelte';
	import SpineSkin from './SpineSkin.svelte';

	import BoardContainer from './BoardContainer.svelte';
	import { getSymbolX, getSymbolY } from '../game/utils';
	import { getContext } from '../game/context';
	import {
		SYMBOL_DISPLAY_SIZE,
		SYMBOL_TIER_SCALE,
		SYMBOL_SIZE,
		wildAssetFor,
		SYMBOL_MOTION,
		WILD_MOVE_DURATION,
		WILD_SNAKE_STEP_DURATION,
		WILD_CHARGE_POP,
		FEATURE_FX,
		zIndexes,
	} from '../game/constants';

	/**
	 * Le Wild en vol, dessiné AU-DESSUS du plateau.
	 *
	 * Pourquoi un calque séparé : un symbole de plateau tire son x de son index de
	 * reel, pas de son état. Un déplacement d'une colonne à l'autre n'est donc pas
	 * exprimable en déplaçant un symbole de reel — il faut un sprite qui vole.
	 *
	 * Pendant le vol, la case de départ passe en `hidden` : il n'y a jamais deux
	 * Wild à l'écran. Le Wild lui-même n'est jamais détruit.
	 *
	 * Les positions viennent de `getSymbolX` / `getSymbolY`, les mêmes fonctions
	 * que les symboles : aucune coordonnée en pixels, donc le trajet suit
	 * automatiquement le layout, desktop comme mobile.
	 */
	const context = getContext();

	const x = new Tween(0);
	const y = new Tween(0);
	const sizeRatio = new Tween(1);
	/** Opacité du Wild déplacé — il s'efface de sa case puis réapparaît sur la cible. */
	const alpha = new Tween(1);

	let show = $state(false);
	let charge = $state(0);

	/** `Position.row` est un index de reel paddé : la ligne 0 est hors champ. */
	const rowToY = (row: number) => getSymbolY(row - 1);

	/**
	 * Nature du Wild en vol. Elle n'est PAS dans l'event : elle se relit sur le
	 * symbole de départ, exactement comme la charge. Ce n'est pas une décision de
	 * jeu — le Book a déjà tranché quel Wild vole — mais de l'affichage.
	 */
	let wildName = $state<'W' | 'SW'>('W');

	const assetKey = $derived(wildAssetFor(wildName, charge));
	// Même échelle que le Wild posé : il ne doit ni grossir ni rétrécir en vol.
	const size = $derived(SYMBOL_DISPLAY_SIZE * SYMBOL_TIER_SCALE.wild * sizeRatio.current);

	/**
	 * TRAÎNÉE DU SNAKE — pool fixe de segments.
	 *
	 * Ce qui manquait au Snake n'était pas de la vitesse mais de la MATIÈRE : un
	 * sprite qui se téléporte de case en case se lit comme un curseur, pas comme
	 * quelque chose qui rampe. Un segment déposé sur chaque case quittée, qui
	 * s'éteint derrière la tête, donne au trajet un corps et une direction.
	 *
	 * Le pool est dimensionné une fois pour toutes : un trajet peut compter
	 * beaucoup de pas, et créer un tween par case en accumulerait autant. Les
	 * emplacements sont réutilisés en rotation, le plus ancien s'effaçant en
	 * premier — ce qui est exactement le comportement voulu.
	 */
	type TrailSegment = { x: number; y: number; alpha: Tween<number>; scale: Tween<number> };

	const trail: TrailSegment[] = Array.from({ length: FEATURE_FX.snake.trailLength }, () => ({
		x: 0,
		y: 0,
		alpha: new Tween(0),
		scale: new Tween(1),
	}));

	let nextTrailSlot = 0;
	/** Les tweens sont réactifs, `x` et `y` ne le sont pas. */
	let trailVersion = $state(0);

	/** Dépose un segment sur la case que la tête vient de quitter. */
	const dropTrail = (position: Position) => {
		const segment = trail[nextTrailSlot];
		nextTrailSlot = (nextTrailSlot + 1) % trail.length;

		segment.x = getSymbolX(position.reel);
		segment.y = rowToY(position.row);
		trailVersion += 1;

		segment.alpha.set(FEATURE_FX.snake.trailAlpha, { duration: 0 });
		segment.scale.set(1, { duration: 0 });
		segment.scale.set(0.45, { duration: FEATURE_FX.snake.trailFade, easing: cubicOut });
		segment.alpha.set(0, { duration: FEATURE_FX.snake.trailFade, easing: cubicOut });
	};

	/** Efface la traînée d'un coup — fin de trajet, ou démontage. */
	const clearTrail = () => {
		trail.forEach((segment) => {
			segment.alpha.set(0, { duration: 0 });
			segment.scale.set(1, { duration: 0 });
		});
		trailVersion += 1;
	};

	/** Le symbole du plateau à une position, ou `undefined` si hors limites. */
	const symbolAt = (position: Position) =>
		context.stateGame.board[position.reel]?.reelState.symbols[position.row];

	/**
	 * Contrôle de COHÉRENCE DE FIXTURE, développement uniquement.
	 *
	 * Trajet non vide, cases dans les limites, pas orthogonal, aucune case
	 * revisitée. Rien n'est corrigé ni calculé : on signale un Book incohérent.
	 * `import.meta.env.DEV` est replié à `false` en production, la fonction y
	 * disparaît.
	 */
	const assertSnakePath = (from: Position, path: Position[], to: Position) => {
		if (!import.meta.env.DEV) return;

		const steps = [from, ...path, to];
		if (path.length === 0) console.error('boardWildSnake : trajet vide', { from, to });

		const seen = new Set<string>();
		steps.forEach((step, index) => {
			const key = `${step.reel}:${step.row}`;
			if (seen.has(key)) console.error('boardWildSnake : case revisitée', step);
			seen.add(key);

			if (!symbolAt(step)) console.error('boardWildSnake : case hors plateau', step);

			if (index === 0) return;
			const previous = steps[index - 1];
			const distance =
				Math.abs(step.reel - previous.reel) + Math.abs(step.row - previous.row);
			if (distance !== 1) {
				console.error('boardWildSnake : pas non orthogonal', { previous, step });
			}
		});
	};

	context.eventEmitter.subscribeOnMount({
		boardWildSnake: async (event) => {
			const { from, path, to, symbol } = event;
			assertSnakePath(from, path, to);

			const source = symbolAt(from);
			if (!source) return;

			charge = source.rawSymbol.charge ?? 0;
			wildName = source.rawSymbol.name === 'SW' ? 'SW' : 'W';
			x.set(getSymbolX(from.reel), { duration: 0 });
			y.set(rowToY(from.row), { duration: 0 });
			sizeRatio.set(1, { duration: 0 });
			alpha.set(1, { duration: 0 });
			show = true;
			source.symbolState = 'hidden';

			/** Déplace la tête d'une case. Utilisé pour le trajet ET pour l'arrivée. */
			const stepTo = (target: Position) =>
				Promise.all([
					x.set(getSymbolX(target.reel), {
						duration: WILD_SNAKE_STEP_DURATION / stateBetDerived.timeScale(),
						easing: cubicInOut,
					}),
					y.set(rowToY(target.row), { duration: WILD_SNAKE_STEP_DURATION / stateBetDerived.timeScale(), easing: cubicInOut }),
				]);

			// Un pas à la fois, dans l'ordre du Book. Chaque case traversée est
			// convertie au symbole fourni dès que le Wild y arrive.
			let previous = from;
			for (const step of path) {
				// Le segment est déposé sur la case QUITTÉE, pas sur la case visée :
				// la traînée doit rester derrière la tête, jamais devant elle.
				dropTrail(previous);
				await stepTo(step);

				const crossed = symbolAt(step);
				if (crossed) {
					crossed.rawSymbol = { name: symbol };
					crossed.symbolState = 'static';
				}

				// Frappe de conversion, NON attendue : la tête doit continuer à
				// avancer pendant que l'anneau s'ouvre. L'attendre ajouterait 210 ms
				// par case et transformerait le Snake en diaporama.
				context.eventEmitter.broadcast({ type: 'featureImpact', kind: 'snake', at: step });
				previous = step;
			}

			dropTrail(previous);
			await stepTo(to);

			// L'arrivée, elle, est attendue : c'est la ponctuation du trajet, et
			// rien ne doit démarrer avant qu'elle soit lisible.
			await context.eventEmitter.broadcastAsync({
				type: 'featureImpact',
				kind: 'split',
				at: to,
			});

			clearTrail();

			// Le plateau final vient du Book : le handler applique `boardSettle`
			// juste après. Rien n'est déduit ici de la case d'arrivée.
			show = false;
		},
		boardWildMove: async (event) => {
			const { from, to } = event;
			const source = context.stateGame.board[from.reel]?.reelState.symbols[from.row];
			const target = context.stateGame.board[to.reel]?.reelState.symbols[to.row];

			if (!source || !target) {
				console.error('boardWildMove : position hors plateau', { from, to });
				return;
			}

			// La destination a-t-elle déjà été effacée ? C'est le cas quand le
			// handler `tumbleBoard` joue l'effacement AVANT le vol : le symbole qui
			// change de case avec le Wild a disparu, et doit le rester.
			const vacatedState = target.symbolState === 'hidden' ? 'hidden' : 'static';

			// Le vol part avec la charge actuelle et n'affiche la nouvelle qu'à
			// l'arrivée : le joueur voit d'abord le déplacement, puis la montée.
			charge = source.rawSymbol.charge ?? 0;
			wildName = source.rawSymbol.name === 'SW' ? 'SW' : 'W';
			x.set(getSymbolX(from.reel), { duration: 0 });
			y.set(rowToY(from.row), { duration: 0 });
			sizeRatio.set(1, { duration: 0 });
			alpha.set(1, { duration: 0 });
			show = true;
			source.symbolState = 'hidden';

			/*
			 * TÉLÉPORTATION — le Wild ne traverse plus la grille : il s'efface de sa
			 * case (il rétrécit et disparaît), puis réapparaît sur la case cible en
			 * éclosant. Il n'est jamais visible ailleurs que sur ces deux cases.
			 */
			if (from.reel !== to.reel || from.row !== to.row) {
				const half = WILD_MOVE_DURATION / 2 / stateBetDerived.timeScale();
				await Promise.all([
					sizeRatio.set(0.25, { duration: half, easing: cubicInOut }),
					alpha.set(0, { duration: half, easing: cubicInOut }),
				]);
				x.set(getSymbolX(to.reel), { duration: 0 });
				y.set(rowToY(to.row), { duration: 0 });
				context.eventEmitter.broadcast({ type: 'featureImpact', kind: 'snake', at: to });
				await Promise.all([
					sizeRatio.set(WILD_CHARGE_POP.flightScale, { duration: half, easing: backOut }),
					alpha.set(1, { duration: half * 0.6, easing: cubicOut }),
				]);
			}

			// Montée de charge : la valeur vient du Book, jamais d'un incrément.
			charge = event.charge;
			await sizeRatio.set(WILD_CHARGE_POP.scale, {
				duration: WILD_CHARGE_POP.riseDuration / stateBetDerived.timeScale(),
				easing: backOut,
			});
			await sizeRatio.set(1, {
				duration: WILD_CHARGE_POP.fallDuration / stateBetDerived.timeScale(),
				easing: cubicInOut,
			});

			// Le Wild et le symbole de sa case d'arrivée ÉCHANGENT leurs places.
			//
			// Les deux cases appartiennent à la connexion : celle d'arrivée garde le
			// Wild, celle de départ récupère un symbole qui allait de toute façon
			// disparaître avec le reste du groupe. Aucun symbole n'est inventé,
			// aucune donnée du Book n'est contournée, et il n'y a jamais deux Wild
			// — le plateau reste cohérent pour le `tumbleBoard` qui suit.
			const vacated = target.rawSymbol;
			// Le nom repris est celui du Wild qui vole : recopier `'W'` en dur
			// transformerait un Super Wild en Wild ordinaire à l'atterrissage, et
			// le Super Bonus ne partirait jamais.
			target.rawSymbol = { name: wildName, charge: event.charge };
			target.symbolState = 'static';

			// IL N'Y A PAS TOUJOURS D'ÉCHANGE. Le Book envoie régulièrement
			// `from === to` : le Wild appartenait déjà à la connexion et ne fait que
			// monter d'un cran sans bouger. Les deux références désignent alors la
			// MÊME case, et reposer `vacated` dessus remettait le Wild dans son état
			// d'avant — charge comprise. Le compteur restait bloqué (0, 2, 2, 4 au
			// lieu de 1, 2, 3, 4 sur le book `bonus-trigger`), et les bourgeons
			// correspondants ne s'ouvraient jamais.
			if (source !== target) {
				source.rawSymbol = vacated;
				source.symbolState = vacatedState;
			}
			show = false;
		},
	});
</script>

<!--
	La traînée est un calque À PART, sous le Wild : elle survit à `show = false`
	le temps de s'éteindre, et elle ne doit jamais passer devant la tête.
-->
<BoardContainer zIndex={zIndexes.featureTrail}>
	{#key trailVersion}
		{#each trail as segment, index (index)}
			{#if segment.alpha.current > 0.01}
				<Circle
					x={segment.x}
					y={segment.y}
					anchor={{ x: 0.5, y: 0.5 }}
					diameter={SYMBOL_SIZE * FEATURE_FX.snake.trailSizeRatio}
					scale={segment.scale.current}
					alpha={segment.alpha.current}
					backgroundColor={FEATURE_FX.snake.glowColor}
					backgroundAlpha={0.85}
				/>
			{/if}
		{/each}
	{/key}
</BoardContainer>

{#if show}
	<BoardContainer zIndex={zIndexes.wildFlight}>
		<!--
			Le Wild en vol utilise LE MÊME rig que les symboles du plateau, avec le
			skin `wild` : depuis le pack d'animations, les symboles ne sont plus des
			textures d'atlas mais des skins, et un `Sprite` ne trouverait plus rien
			à afficher. Il respire donc comme sur le plateau, pendant son vol.
		-->
		{#if wildName === 'SW'}
			<!-- Le Super Wild a son propre visuel — voir `SUPER_WILD`. -->
			<Sprite key="super-wild" anchor={0.5} x={x.current} y={y.current} width={size} height={size} alpha={alpha.current} />
		{:else}
			<SpineProvider key="symbols" x={x.current} y={y.current} width={size} height={size} alpha={alpha.current}>
				<SpineSkin skinName={assetKey} />
				<SpineTrack trackIndex={0} animationName={`${SYMBOL_MOTION.idlePrefix}${assetKey}`} loop />
			</SpineProvider>
		{/if}
	</BoardContainer>
{/if}
