<script lang="ts" module>
	import type { Position } from '../game/types';

	/**
	 * Grammaire visuelle des trois features Wild.
	 *
	 * Les événements sont SÉMANTIQUES, pas graphiques : ils disent « Rage frappe
	 * ici », jamais « dessine un anneau orange de 300 unités ». Le vocabulaire
	 * visuel — couleur, taille, secousse, durée — appartient entièrement à ce
	 * composant. Le handler de book décrit donc une intention de jeu, et le jour
	 * où la DA change d'avis sur l'aspect d'une frappe, rien d'autre ne bouge.
	 */
	export type EmitterEventFeatureFx =
		/** Repli avant la frappe. La machine se ramasse et retient son souffle. */
		| { type: 'featureWindUp'; kind: 'rage' | 'split' }
		/** La frappe elle-même, centrée sur une case du plateau. */
		| { type: 'featureImpact'; kind: 'rage' | 'snake' | 'split'; at: Position }
		/** Super Bonus : la grille double à l'entrée — onde dorée et éclat, sans secousse. */
		| { type: 'superBonusDouble' }
		/**
		 * Wild Split : le Wild permanent projette un éclat vers chaque case.
		 *
		 * `from` est la case du Wild source. Elle n'est PAS une donnée du Book —
		 * le Math ne transmet que les destinations — mais l'origine d'un vol
		 * purement décoratif n'est pas une décision de jeu : c'est de l'affichage,
		 * au même titre que la charge relue dans `Rage`.
		 */
		| { type: 'featureSplitBurst'; from: Position; to: Position[] };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { cubicOut, quadOut } from 'svelte/easing';
	import { Circle, Rectangle } from 'pixi-svelte';

	import BoardContainer from './BoardContainer.svelte';
	import { getContext } from '../game/context';
	import { getSymbolX, getSymbolY } from '../game/utils';
	import {
		SYMBOL_SIZE,
		BOARD_SIZES,
		BOARD_PLATE,
		FEATURE_FX,
		platePaddingFor,
		zIndexes,
	} from '../game/constants';

	/**
	 * Anneaux d'impact et éclat plein plateau.
	 *
	 * ── POURQUOI DES ANNEAUX DESSINÉS ET PAS UN ShockwaveFilter ─────────────
	 * `pixi-filters` fournit bien un `ShockwaveFilter`, et c'est l'effet
	 * « signature » évident. Il exige cependant un centre exprimé en pixels de la
	 * TEXTURE du filtre. Notre plateau vit dans un espace de design projeté par
	 * `MainContainer` avec sa propre échelle, et le rendu peut avoir une
	 * résolution supérieure à 1 sur écran dense : convertir une case en pixels de
	 * texture demande de traverser toute cette chaîne, et une erreur y décale
	 * l'onde sans rien signaler à personne.
	 *
	 * Un anneau dessiné vit dans l'espace du plateau, exactement comme les
	 * symboles. `getSymbolX` / `getSymbolY` le posent sur la bonne case par
	 * construction, à tous les layouts, sans aucune conversion. On échange un
	 * effet de distorsion contre une justesse garantie — et sur une frappe de
	 * 400 ms, la lisibilité prime largement sur la distorsion.
	 *
	 * ── POURQUOI UN POOL FIXE ──────────────────────────────────────────────
	 * Le Snake frappe une case à chaque pas, tous les 135 ms, et un trajet peut
	 * en compter beaucoup. Créer un `Tween` par frappe en accumulerait des
	 * dizaines par tour. Six emplacements réutilisés en rotation suffisent : au
	 * delà de six anneaux simultanés, plus rien n'est lisible de toute façon.
	 *
	 * ── ÉCHELLE PLUTÔT QUE REDESSIN ────────────────────────────────────────
	 * Le diamètre du cercle est FIXE et c'est `scale` qui l'agrandit. Faire varier
	 * le diamètre relancerait le tracé du `Graphics` à chaque image ; une
	 * transformation ne coûte rien.
	 */
	const context = getContext();

	/** Aspect de chaque frappe. Les durées, elles, viennent des constantes. */
	const IMPACT_STYLE = {
		rage: { diameter: SYMBOL_SIZE * 1.6, toScale: 4.2, color: 0xffb347, borderWidth: 7 },
		snake: {
			diameter: SYMBOL_SIZE,
			toScale: 2.1,
			color: FEATURE_FX.snake.glowColor,
			borderWidth: 4,
		},
		split: { diameter: SYMBOL_SIZE * 1.15, toScale: 2.8, color: 0xffd67a, borderWidth: 5 },
		double: { diameter: SYMBOL_SIZE * 1.4, toScale: 5.5, color: 0xffd25a, borderWidth: 10 },
	} as const;

	type ImpactKind = keyof typeof IMPACT_STYLE;

	const RING_SLOTS = 6;

	/**
	 * Un emplacement d'anneau. `scale` et `alpha` sont des tweens PROPRES à
	 * l'emplacement : deux frappes simultanées ne se volent jamais leur animation.
	 */
	type Ring = {
		x: number;
		y: number;
		diameter: number;
		color: number;
		borderWidth: number;
		scale: Tween<number>;
		alpha: Tween<number>;
	};

	const rings: Ring[] = Array.from({ length: RING_SLOTS }, () => ({
		x: 0,
		y: 0,
		diameter: SYMBOL_SIZE,
		color: 0xffffff,
		borderWidth: 4,
		scale: new Tween(0),
		alpha: new Tween(0),
	}));

	let nextSlot = 0;

	/**
	 * Les tweens d'un anneau sont réactifs, mais `x`, `color` et les autres champs
	 * ne le sont pas : ce compteur force le rendu à relire le pool quand un
	 * emplacement est réarmé.
	 */
	let ringVersion = $state(0);

	const flashAlpha = new Tween(0);

	/**
	 * ÉCLATS DU WILD SPLIT.
	 *
	 * Trois Wild temporaires qui apparaissent d'un coup se lisent comme un bug
	 * d'affichage : rien ne relie les cases entre elles ni au Wild qui les a
	 * produites. Un projectile qui part du Wild et retombe sur chaque case
	 * raconte la causalité, et c'est tout ce qui manquait.
	 *
	 * La trajectoire est une parabole : `progress` avance linéairement, et la
	 * hauteur est un sinus retranché à l'interpolation droite. Une ligne droite
	 * donnerait un déplacement de curseur, pas un jet.
	 */
	const SPLIT_SHARDS = 4;

	type Shard = { fromX: number; fromY: number; toX: number; toY: number; progress: Tween<number> };

	const shards: Shard[] = Array.from({ length: SPLIT_SHARDS }, () => ({
		fromX: 0,
		fromY: 0,
		toX: 0,
		toY: 0,
		progress: new Tween(1),
	}));

	let shardVersion = $state(0);

	/** Position d'un éclat à l'instant `t`, sur sa parabole. */
	const shardPoint = (shard: Shard) => {
		const t = shard.progress.current;
		return {
			x: shard.fromX + (shard.toX - shard.fromX) * t,
			y:
				shard.fromY +
				(shard.toY - shard.fromY) * t -
				Math.sin(Math.PI * t) * FEATURE_FX.split.flight.arcHeight,
		};
	};

	/** `Position.row` est un index de reel paddé : la ligne 0 est hors champ. */
	const rowToY = (row: number) => getSymbolY(row - 1);

	/** Arme l'emplacement suivant et renvoie la promesse de sa disparition. */
	const emitRing = (kind: ImpactKind, at: Position, duration: number) => {
		const style = IMPACT_STYLE[kind];
		const ring = rings[nextSlot];
		nextSlot = (nextSlot + 1) % RING_SLOTS;

		ring.x = getSymbolX(at.reel);
		ring.y = rowToY(at.row);
		ring.diameter = style.diameter;
		ring.color = style.color;
		ring.borderWidth = style.borderWidth;
		ringVersion += 1;

		ring.scale.set(0.35, { duration: 0 });
		ring.alpha.set(0.95, { duration: 0 });
		ring.scale.set(style.toScale, { duration, easing: quadOut });
		return ring.alpha.set(0, { duration, easing: cubicOut });
	};

	/** Éclat blanc : montée quasi instantanée, extinction plus lente. */
	const playFlash = async () => {
		const { alpha, riseDuration, fallDuration } = FEATURE_FX.rage.flash;
		await flashAlpha.set(alpha, { duration: riseDuration, easing: cubicOut });
		await flashAlpha.set(0, { duration: fallDuration, easing: cubicOut });
	};


	context.eventEmitter.subscribeOnMount({
		superBonusDouble: async () => {
			await Promise.all([emitRing('double', { reel: 2, row: 3 }, 760), playFlash()]);
		},
		featureWindUp: async ({ kind }) => {
			// Le temps retenu avant l'impact reste ; le plateau, lui, ne se
			// contracte plus — aucun mouvement de plateau hors des gros gains.
			const windUp = kind === 'rage' ? FEATURE_FX.rage.windUp : FEATURE_FX.split.windUp;
			await new Promise((resolve) => setTimeout(resolve, windUp.duration));
		},

		featureSplitBurst: async ({ from, to }) => {
			const origin = { x: getSymbolX(from.reel), y: rowToY(from.row) };

			// Un éclat par destination, dans la limite du pool. Le Math en fournit
			// trois aujourd'hui ; le pool en accepte quatre pour ne pas casser si
			// cette règle change.
			const flights = to.slice(0, SPLIT_SHARDS).map((target, index) => {
				const shard = shards[index];
				shard.fromX = origin.x;
				shard.fromY = origin.y;
				shard.toX = getSymbolX(target.reel);
				shard.toY = rowToY(target.row);
				shard.progress.set(0, { duration: 0 });
				return { shard, target };
			});
			shardVersion += 1;

			await Promise.all(
				flights.map(async ({ shard, target }, index) => {
					// Léger décalage au départ : trois jets simultanés se lisent comme
					// un seul objet qui se dédouble.
					await new Promise((resolve) => setTimeout(resolve, index * 55));
					await shard.progress.set(1, {
						duration: FEATURE_FX.split.flight.duration,
						easing: cubicOut,
					});
					await context.eventEmitter.broadcastAsync({
						type: 'featureImpact',
						kind: 'split',
						at: target,
					});
				}),
			);
		},

		featureImpact: async ({ kind, at }) => {
			if (kind === 'snake') {
				// Frappe légère : ni secousse, ni éclat, ni détente. Le Snake en
				// produit une par case traversée — les cumuler rendrait le plateau
				// illisible et la machine épileptique.
				await emitRing('snake', at, FEATURE_FX.snake.cellHit.duration);
				return;
			}

			const isRage = kind === 'rage';
			const ringDuration = isRage
				? FEATURE_FX.rage.shockwave.duration
				: FEATURE_FX.split.land.duration;

			await Promise.all([
				emitRing(kind, at, ringDuration),
				// Ni secousse ni détente sur les pouvoirs : le tremblement est
				// réservé aux gros gains.
				isRage ? playFlash() : Promise.resolve(),
			]);
		},
	});

	/** Même marge que la plaque : l'éclat doit couvrir exactement sa surface. */
	const platePadding = $derived(platePaddingFor(context.stateLayoutDerived.layoutType()));
</script>

<BoardContainer zIndex={zIndexes.featureFx}>
	{#key ringVersion}
		{#each rings as ring, index (index)}
			{#if ring.alpha.current > 0.01}
				<Circle
					x={ring.x}
					y={ring.y}
					anchor={{ x: 0.5, y: 0.5 }}
					diameter={ring.diameter}
					scale={ring.scale.current}
					alpha={ring.alpha.current}
					backgroundAlpha={0}
					borderColor={ring.color}
					borderWidth={ring.borderWidth}
					borderAlpha={1}
				/>
			{/if}
		{/each}
	{/key}

	{#key shardVersion}
		{#each shards as shard, index (index)}
			{#if shard.progress.current > 0 && shard.progress.current < 1}
				<Circle
					x={shardPoint(shard).x}
					y={shardPoint(shard).y}
					anchor={{ x: 0.5, y: 0.5 }}
					diameter={SYMBOL_SIZE * FEATURE_FX.split.flight.sizeRatio}
					alpha={0.9}
					backgroundColor={IMPACT_STYLE.split.color}
					backgroundAlpha={0.95}
					borderColor={0xfff3d0}
					borderWidth={2}
					borderAlpha={0.9}
				/>
			{/if}
		{/each}
	{/key}

	{#if flashAlpha.current > 0.01}
		<Rectangle
			anchor={{ x: 0, y: 0 }}
			x={-platePadding}
			y={-platePadding}
			width={BOARD_SIZES.width + platePadding * 2}
			height={BOARD_SIZES.height + platePadding * 2}
			borderRadius={BOARD_PLATE.borderRadius}
			backgroundColor={FEATURE_FX.rage.flash.color}
			backgroundAlpha={flashAlpha.current}
		/>
	{/if}
</BoardContainer>
