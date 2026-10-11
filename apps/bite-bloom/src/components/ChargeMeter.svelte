<script lang="ts">
	import _ from 'lodash';
	import { Tween } from 'svelte/motion';
	import { Circle, Container, Sprite } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { getContext } from '../game/context';
	import {
		boardRowToGridRow,
		getScreenBoundsInDesign,
		getSymbolX,
		getSymbolY,
	} from '../game/utils';
	import { WILD_MAX_CHARGE } from '../game/config';
	import {
		BOARD_SIZES,
		CHARGE_METER,
		LAYOUT_BANDS,
		SIDE_BAND_MAX,
		zIndexes,
	} from '../game/constants';

	/**
	 * Compteur de charge du Wild — une liane, quatre bourgeons, les `charge`
	 * premiers ouverts.
	 *
	 * ── IL N'INVENTE RIEN ───────────────────────────────────────────────────
	 * La valeur vient de `wildCharge()`, qui la lit sur le Wild du plateau, lui-
	 * même renseigné par le Book. Aucun compteur local, aucune incrémentation :
	 * si le Book ne dit rien, rien ne s'affiche.
	 *
	 * `null` et `0` ne sont pas la même chose. Pas de Wild en jeu → pas de
	 * compteur du tout. Un Wild à zéro → quatre bourgeons fermés, parce que la
	 * progression devient alors une information utile au joueur.
	 *
	 * ── SUSPENDU AU HAUT DE L'ÉCRAN ─────────────────────────────────────────
	 * Comme sur le site du pack, la liane descend du bord supérieur. Ce bord est
	 * celui de l'ÉCRAN, pas de l'espace de design : dès que le ratio s'écarte du
	 * 16:9, `MainContainer` laisse une marge au-dessus, et une liane calée sur
	 * `y = 0` flotterait dans le vide. On remonte donc jusqu'au haut du canevas,
	 * exprimé dans le repère de design.
	 */
	const context = getContext();

	/**
	 * TOUJOURS AFFICHÉ. Sans Wild sur le plateau, `wildCharge()` vaut `null` et
	 * le compteur disparaissait — le joueur perdait de vue la jauge entre deux
	 * spins. Il reste maintenant à l'écran, bourgeons fermés (0 / 4).
	 */
	/** Un carillon par bourgeon, du plus grave au plus aigu. */
	const BUD_BLOOM_SOUNDS = ['bud_bloom_1', 'bud_bloom_2', 'bud_bloom_3', 'bud_bloom_4'] as const;

	const charge = $derived(context.stateGameDerived.wildCharge() ?? 0);
	const buds = _.range(WILD_MAX_CHARGE);

	const main = $derived(context.stateLayoutDerived.mainLayout());
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const board = $derived(context.stateGameDerived.boardLayout());

	const screen = $derived(getScreenBoundsInDesign({ main, canvas }));
	const screenTop = $derived(screen.top);

	/** Place libre jusqu'au bord RÉEL de l'écran — voir `getScreenBoundsInDesign`. */
	const boardRight = $derived(board.x + BOARD_SIZES.width * 0.5);
	const bandWidth = $derived(Math.min(screen.right - boardRight, SIDE_BAND_MAX));

	/**
	 * Hauteur totale de la grappe pour une largeur de liane donnée : liane, puis
	 * le bourgeon le plus bas, puis le compteur. Sert à vérifier qu'elle tient
	 * au-dessus du plateau quand il n'y a pas de bande latérale.
	 */
	const clusterHeightPerWidth =
		CHARGE_METER.vineAspect +
		CHARGE_METER.budSize * (CHARGE_METER.budBottom - CHARGE_METER.hangAnchor.closed);

	const nominalWidth = BOARD_SIZES.width * CHARGE_METER.boardRatio;
	const fitsBeside = $derived(bandWidth * CHARGE_METER.bandFill >= nominalWidth * 0.6);

	/**
	 * En portrait la bande latérale n'existe pas : la grappe passe au-dessus du
	 * plateau, côté droit — le bouton d'achat occupe le gauche — et rétrécit
	 * autant qu'il le faut pour ne jamais descendre sur les cases.
	 */
	const cellsTop = $derived(board.y - BOARD_SIZES.height * 0.5);

	const vineWidth = $derived.by(() => {
		if (fitsBeside) return Math.min(nominalWidth, bandWidth * CHARGE_METER.bandFill);
		// Portrait : la grappe tient dans la bande haute (`TOP_BAND`), le texte
		// d'explication et le cadre restent dessous.
		const band = LAYOUT_BANDS[context.stateLayoutDerived.layoutType()].top;
		const room = Math.min(cellsTop - CHARGE_METER.stackedMargin - screenTop, band || Infinity);
		return Math.max(0, Math.min(nominalWidth, room / clusterHeightPerWidth));
	});
	const vineHeight = $derived(vineWidth * CHARGE_METER.vineAspect);

	/*
	 * Empilée, la grappe se cale le plus à droite possible (sans sortir de
	 * l'écran) : le compteur doit tenir ENTRE elle et le bouton d'achat, qui
	 * occupe la gauche — à 0,24 il passait sous le bouton.
	 */
	const centerX = $derived(
		fitsBeside
			? boardRight + bandWidth * 0.5
			: Math.min(board.x + BOARD_SIZES.width * 0.3, screen.right - vineWidth * 0.5 - 8),
	);
	const vineLeft = $derived(centerX - vineWidth * 0.5);

	const budSize = $derived(vineWidth * CHARGE_METER.budSize);
	const overlap = $derived(vineWidth * CHARGE_METER.stemOverlap);

	const stems = $derived(
		CHARGE_METER.stems.map((stem) => ({
			x: vineLeft + stem.x * vineWidth,
			y: screenTop + stem.y * vineHeight - overlap,
		})),
	);

	/**
	 * ÉCLOSION. Chaque bourgeon a sa propre progression, `0` fermé, `1` ouvert.
	 * Une charge qui passe de 2 à 3 doit se VOIR : c'est le seul retour visuel
	 * que le joueur a sur sa progression vers le Bonus.
	 *
	 * Le fondu enchaîné d'origine se lisait comme un échange d'images. L'éclosion
	 * se joue désormais en trois temps, sur la même progression :
	 *
	 *   anticipation   le bouton gonfle en hauteur, se pince et oscille sur sa
	 *                  tige — il « pousse »
	 *   ouverture      il s'efface en grossissant pendant que la fleur se déplie,
	 *                  d'abord étroite, puis trop large, puis à sa taille
	 *   pollen         une gerbe de grains part du cœur et s'éteint
	 *
	 * Toutes les transformations partent du point d'accroche : la fleur se
	 * balance et s'épanouit VERS LE BAS, sans jamais quitter sa tige.
	 *
	 * Le retour à zéro, lui, n'est qu'un fondu : `opening` dit dans quel sens
	 * va la progression, et donc quelle courbe lire.
	 */
	const progress = buds.map(() => new Tween(0));
	const opening = $state(buds.map(() => false));

	$effect(() => {
		const value = charge ?? 0;
		buds.forEach((index) => {
			const target = index < value ? 1 : 0;
			const tween = progress[index];
			if (tween.target === target) return;
			opening[index] = target === 1;
			const duration = target === 1 ? CHARGE_METER.bloom.duration : CHARGE_METER.closeDuration;
			tween.set(target, { duration: duration / stateBetDerived.timeScale() });
			if (target === 1) launchSpark(index);
		});
	});

	/**
	 * ── L'ÉTINCELLE ─────────────────────────────────────────────────────────
	 * Elle part de la case du Wild au moment où sa charge monte — c'est-à-dire
	 * quand il vient de se poser —, et part en même temps que l'éclosion : elle
	 * touche le bourgeon à la fin de son anticipation. Aucun événement de plus
	 * n'est nécessaire, et l'étincelle ne peut jamais attendre une éclosion qui
	 * ne viendrait pas.
	 *
	 * La case est relue sur le plateau, comme la charge elle-même : affichage
	 * pur. Sans Wild trouvable (reprise de partie…), le bourgeon s'ouvre seul.
	 */
	type Spark = { id: number; bud: number; from: { x: number; y: number }; t: Tween<number> };
	let sparks = $state<Spark[]>([]);
	let sparkId = 0;

	const boardToMain = (reel: number, row: number) => ({
		x: board.x - BOARD_SIZES.width * 0.5 + getSymbolX(reel),
		y: board.y - BOARD_SIZES.height * 0.5 + getSymbolY(boardRowToGridRow(row)),
	});

	/**
	 * Les deux sons du site suivent l'animation, pas le handler : la charge part
	 * avec l'étincelle, l'ouverture claque quand elle touche le bourgeon. Comme
	 * `Anticipations` dans `apps/lines`, c'est le composant qui tient le temps
	 * de son animation qui en donne le signal.
	 */
	const launchSpark = (bud: number) => {
		const cell = context.stateGameDerived.wildCell();
		if (!cell) {
			context.eventEmitter.broadcast({ type: 'soundVariant', family: 'bud_open' });
			return;
		}
		context.eventEmitter.broadcast({ type: 'soundVariant', family: 'bud_charge' });
		const spark: Spark = { id: sparkId++, bud, from: boardToMain(cell.reel, cell.row), t: new Tween(0) };
		sparks = [...sparks, spark];
		spark.t
			.set(1, { duration: CHARGE_METER.spark.travel / stateBetDerived.timeScale() })
			.then(() => {
				sparks = sparks.filter((other) => other.id !== spark.id);
				context.eventEmitter.broadcast({ type: 'soundVariant', family: 'bud_open' });
				// Carillon d'éclosion, plus aigu à chaque charge : la montée vers le
				// Bonus s'entend.
				context.eventEmitter.broadcast({ type: 'soundOnce', name: BUD_BLOOM_SOUNDS[bud] ?? 'bud_bloom_4' });
			});
	};

	/** Point de l'arc à l'instant `t` — courbe de Bézier quadratique. */
	const arcPoint = (spark: Spark, t: number) => {
		const to = { x: stems[spark.bud].x, y: stems[spark.bud].y + budSize * 0.12 };
		const distance = Math.hypot(to.x - spark.from.x, to.y - spark.from.y);
		const control = {
			x: (spark.from.x + to.x) * 0.5,
			y: Math.min(spark.from.y, to.y) - distance * CHARGE_METER.spark.lift,
		};
		const u = 1 - t;
		return {
			x: u * u * spark.from.x + 2 * u * t * control.x + t * t * to.x,
			y: u * u * spark.from.y + 2 * u * t * control.y + t * t * to.y,
		};
	};

	/** Accélère à la fin : la sève « est aspirée » par le bourgeon. */
	const sparkEase = (t: number) => t * t * (3 - 2 * t) * 0.6 + t * t * 0.4;

	const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
	const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
	/** Dépassement amorti : monte au-delà de 1, revient, se pose. */
	const easeOutBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

	const bloomPose = (index: number) => {
		const p = progress[index].current;

		if (!opening[index]) {
			return {
				closed: { alpha: 1 - p, scaleX: 1, scaleY: 1, rotation: 0 },
				open: { alpha: p, scaleX: 1, scaleY: 1, rotation: 0 },
				pollen: 0,
			};
		}

		const { swellEnd, swapEnd } = CHARGE_METER.bloom;
		const swell = clamp01(p / swellEnd);
		const swap = clamp01((p - swellEnd) / (swapEnd - swellEnd));
		const unfold = clamp01((p - swellEnd) / (1 - swellEnd));

		// Anticipation : gonfle en hauteur, se pince en largeur, oscille deux fois.
		const bulge = Math.sin(Math.PI * swell);
		const wobble = 0.14 * Math.sin(swell * Math.PI * 4) * (1 - swell * 0.5);

		return {
			closed: {
				alpha: 1 - swap,
				scaleX: (1 - 0.08 * bulge) * (1 + 0.2 * swap),
				scaleY: (1 + 0.16 * bulge) * (1 + 0.2 * swap),
				rotation: p < swellEnd ? wobble : 0,
			},
			open: {
				alpha: easeOutCubic(swap),
				// Éclosion MARQUÉE : la fleur dépasse franchement sa taille avant de se poser.
				scaleX: (0.35 + 0.65 * easeOutBack(unfold)) * (1 + CHARGE_METER.bloom.pop * Math.sin(Math.PI * unfold)),
				scaleY: (0.6 + 0.4 * easeOutBack(unfold)) * (1 + CHARGE_METER.bloom.pop * Math.sin(Math.PI * unfold)),
				// Contre-balancement : la fleur qui s'ouvre fait osciller sa tige.
				rotation: -0.1 * Math.sin(unfold * Math.PI * 2) * (1 - unfold),
			},
			pollen: p > swellEnd ? clamp01((p - swellEnd) / (1 - swellEnd)) : 0,
		};
	};

	/**
	 * JAUGE PLEINE — les quatre fleurs pulsent, décalées l'une de l'autre, tant
	 * que le Bonus n'est pas parti. C'est l'état « prêt » du pack (`bloom_ready`).
	 */
	let now = $state(0);
	$effect(() => {
		if (charge !== WILD_MAX_CHARGE) return;
		let frame = 0;
		const step = (time: number) => {
			now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	const fullPulse = (index: number) =>
		charge === WILD_MAX_CHARGE
			? 1 +
				CHARGE_METER.fullPulse.amplitude *
					Math.sin((now / CHARGE_METER.fullPulse.periodMs) * Math.PI * 2 - index * 0.8)
			: 1;

	/** Grains de pollen, répartis régulièrement autour du cœur, vers le bas. */
	const pollenAngles = Array.from(
		{ length: CHARGE_METER.bloom.pollenCount },
		(_, grain) => Math.PI * (0.1 + (0.8 * grain) / (CHARGE_METER.bloom.pollenCount - 1)) - Math.PI,
	);
</script>

{#if vineWidth > 0}
	<Container zIndex={zIndexes.chargeMeter}>
		<Sprite key="charge-vine" x={vineLeft} y={screenTop} width={vineWidth} height={vineHeight} />

		{#each buds as index (index)}
			{@const stem = stems[index]}
			{@const pose = bloomPose(index)}
			<!--
				Les DEUX états sont superposés, chacun dans son conteneur posé sur le
				bout de tige : c'est ce point qui sert de pivot aux oscillations et
				aux dilatations. Chaque état s'y accroche par son propre point haut —
				la pointe du bouton, le bord des pétales.
			-->
			<Container
				x={stem.x}
				y={stem.y}
				rotation={pose.closed.rotation}
				scale={{ x: pose.closed.scaleX, y: pose.closed.scaleY }}
				alpha={pose.closed.alpha}
			>
				<Sprite
					key="bud-closed"
					anchor={{ x: 0.5, y: CHARGE_METER.hangAnchor.closed }}
					width={budSize}
					height={budSize}
				/>
			</Container>
			<Container
				x={stem.x}
				y={stem.y}
				rotation={pose.open.rotation}
				scale={{
					x: pose.open.scaleX * fullPulse(index),
					y: pose.open.scaleY * fullPulse(index),
				}}
				alpha={pose.open.alpha}
			>
				<Sprite
					key="bud-open"
					anchor={{ x: 0.5, y: CHARGE_METER.hangAnchor.open }}
					width={budSize}
					height={budSize}
				/>
			</Container>

			{#if pose.pollen > 0 && pose.pollen < 1}
				<!-- Halo doré qui s'étend derrière la fleur au moment où elle s'ouvre. -->
				<Circle
					x={stem.x}
					y={stem.y + budSize * 0.2}
					anchor={0.5}
					diameter={budSize * (0.5 + CHARGE_METER.bloom.haloReach * easeOutCubic(pose.pollen))}
					backgroundColor={CHARGE_METER.bloom.haloColor}
					backgroundAlpha={0.55 * (1 - pose.pollen)}
				/>
				{@const reach = budSize * CHARGE_METER.bloom.pollenReach * easeOutCubic(pose.pollen)}
				{@const heart = stem.y + budSize * 0.18}
				{#each pollenAngles as angle, grain (grain)}
					<Circle
						x={stem.x + Math.cos(angle) * reach}
						y={heart - Math.sin(angle) * reach}
						anchor={{ x: 0.5, y: 0.5 }}
						diameter={budSize * 0.055}
						alpha={1 - pose.pollen}
						backgroundColor={CHARGE_METER.bloom.pollenColors[grain % 2]}
						backgroundAlpha={1}
					/>
				{/each}
			{/if}
		{/each}

		{#each sparks as spark (spark.id)}
			{@const t = sparkEase(spark.t.current)}
			{#each Array.from({ length: CHARGE_METER.spark.trail }, (_, k) => k) as k (k)}
				{@const back = Math.max(0, t - (k + 1) * 0.035)}
				{@const point = arcPoint(spark, back)}
				<Circle
					x={point.x}
					y={point.y}
					anchor={{ x: 0.5, y: 0.5 }}
					diameter={CHARGE_METER.spark.headSize * (1 - k / CHARGE_METER.spark.trail) * 0.8}
					backgroundColor={CHARGE_METER.spark.haloColor}
					backgroundAlpha={0.55 * (1 - k / CHARGE_METER.spark.trail)}
				/>
			{/each}
			{@const head = arcPoint(spark, t)}
			<Circle
				x={head.x}
				y={head.y}
				anchor={{ x: 0.5, y: 0.5 }}
				diameter={CHARGE_METER.spark.haloSize}
				backgroundColor={CHARGE_METER.spark.haloColor}
				backgroundAlpha={0.3}
			/>
			<Circle
				x={head.x}
				y={head.y}
				anchor={{ x: 0.5, y: 0.5 }}
				diameter={CHARGE_METER.spark.headSize}
				backgroundColor={CHARGE_METER.spark.color}
				backgroundAlpha={1}
			/>
		{/each}

	</Container>
{/if}
