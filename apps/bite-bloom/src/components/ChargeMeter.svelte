<script lang="ts" module>
	/** Charge du Book transmise dès la connexion — voir `chargeAfterConnection`. */
	export type EmitterEventChargeMeter =
		| { type: 'chargeMeterAnnounce'; charge: number }
		/**
		 * Attend que la fleur de la charge `charge` se soit ouverte (impact de
		 * l'étincelle). Résolu tout de suite si c'est déjà fait ou si la jauge
		 * n'est pas affichée. Sert à la 4e connexion : le Bonus n'est annoncé
		 * qu'après l'éclosion.
		 */
		| { type: 'chargeMeterWait'; charge: number };
</script>

<script lang="ts">
	import _ from 'lodash';
	import { Tween } from 'svelte/motion';
	import { sineInOut } from 'svelte/easing';
	import * as PIXI from 'pixi.js';
	import { onDestroy } from 'svelte';
	import { BaseSprite, Container, SpineProvider, SpineTrack, Sprite } from 'pixi-svelte';
	import { SAP_POINTS, SapFilter } from '../game/filters/sapFilter';
	import { stateBetDerived } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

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

	/**
	 * CHARGE ANNONCÉE — à la connexion, `winInfo` transmet la charge que le Book
	 * donne au `wildMove` de la cascade (`chargeMeterAnnounce`) : la fleur
	 * s'ouvre tout de suite, au lieu d'attendre que le Wild ait fini de se
	 * déplacer. Ce n'est pas un second compteur : c'est la même valeur du Book,
	 * reçue plus tôt. Elle s'efface dès que le Wild du plateau la porte, et au
	 * retour au repos quoi qu'il arrive.
	 */
	let announced = $state(0);
	const boardCharge = $derived(context.stateGameDerived.wildCharge() ?? 0);
	const charge = $derived(Math.max(boardCharge, announced));
	const buds = _.range(WILD_MAX_CHARGE);

	/** Fleurs dont l'étincelle est arrivée, et attentes en cours (`chargeMeterWait`). */
	const impacted = new Set<number>();
	const waiters = new Map<number, (() => void)[]>();
	const markImpact = (bud: number) => {
		impacted.add(bud);
		waiters.get(bud)?.forEach((resolve) => resolve());
		waiters.delete(bud);
	};

	context.eventEmitter.subscribeOnMount({
		chargeMeterAnnounce: (event) => (announced = event.charge),
		chargeMeterWait: async ({ charge: target }) => {
			const bud = target - 1;
			if (vineWidth <= 0 || impacted.has(bud) || bud < 0) return;
			await Promise.race([
				new Promise<void>((resolve) => waiters.set(bud, [...(waiters.get(bud) ?? []), resolve])),
				// Filet de sécurité : la séquence du Book ne reste jamais bloquée.
				waitForTimeout(3000),
			]);
		},
	});
	$effect(() => {
		if (announced && (boardCharge >= announced || context.stateXstateDerived.isIdle())) announced = 0;
	});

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
		CHARGE_METER.budSize * (CHARGE_METER.budBottom - CHARGE_METER.hang);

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
	 * ÉCLOSION — chaque fleur est le rig `chargeFlower` (Spine, toujours la même
	 * fleur : aucun échange d'images, aucun fondu). Une charge qui passe de 2 à
	 * 3 doit se VOIR : c'est le seul retour visuel que le joueur a sur sa
	 * progression vers le Bonus.
	 *
	 *   closed      bouton fermé
	 *   open        anticipation, puis les pétales se déplient (2,4 s) ; à sa
	 *               fin (événement `complete` de Spine) →
	 *   open_idle   fleur ouverte, pétales qui se balancent
	 *   close       retour à zéro (fin de Bonus), 0,5 s
	 *
	 * L'impact (la sève qui touche le bouton) fait claquer la fleur et jaillir
	 * une gerbe de gouttes — voir `impact` et `SapFilter`.
	 */
	type FlowerAnimation = 'closed' | 'open' | 'open_idle' | 'close';
	const progress = buds.map(() => new Tween(0));
	const opening = $state(buds.map(() => false));
	const animation = $state<FlowerAnimation[]>(buds.map(() => 'closed'));

	$effect(() => {
		const value = charge ?? 0;
		buds.forEach((index) => {
			const target = index < value ? 1 : 0;
			const tween = progress[index];
			if (tween.target === target) return;
			opening[index] = target === 1;
			animation[index] = target === 1 ? 'open' : 'close';
			if (target === 0) {
				impacted.delete(index);
				popStart[index] = -1;
				burstStart[index] = -1;
			}
			const duration = target === 1 ? CHARGE_METER.bloom.duration : CHARGE_METER.closeDuration;
			tween.set(target, { duration: duration / stateBetDerived.timeScale() });
			if (target === 1) launchSpark(index);
		});
	});

	/** Fin de `open` : la fleur ouverte prend sa boucle de repos. */
	const listeners = buds.map((index) => ({
		complete: () => {
			if (animation[index] === 'open') animation[index] = 'open_idle';
		},
	}));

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
	type Spark = { id: number; bud: number; from: { x: number; y: number }; t: Tween<number>; tail: Tween<number> };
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
			impact(bud);
			return;
		}
		context.eventEmitter.broadcast({ type: 'soundVariant', family: 'bud_charge' });
		const spark: Spark = { id: sparkId++, bud, from: boardToMain(cell.reel, cell.row), t: new Tween(0), tail: new Tween(0) };
		sparks = [...sparks, spark];
		spark.t
			// Accélère puis freine : même durée, donc même rendez-vous avec l'éclosion.
			.set(1, { duration: CHARGE_METER.spark.travel / stateBetDerived.timeScale(), easing: sineInOut })
			.then(() => {
				context.eventEmitter.broadcast({ type: 'soundVariant', family: 'bud_open' });
				impact(bud);
				// Le filet s'engouffre dans le bouton : la queue rejoint la tête.
				return spark.tail.set(1, { duration: CHARGE_METER.sap.drainMs / stateBetDerived.timeScale(), easing: sineInOut });
			})
			.then(() => {
				sparks = sparks.filter((other) => other.id !== spark.id);
			});
	};

	/**
	 * IMPACT — l'étincelle touche le bourgeon : la fleur claque (`pop`), son
	 * carillon sonne, plus aigu à chaque charge. À la 4e, la phrase
	 * d'anticipation (lancée à la 3e) est coupée net — elle continuait après la
	 * connexion et finissait après le jingle du Bonus — et les trois autres
	 * fleurs rebondissent en vague.
	 */
	const impact = (bud: number) => {
		const time = performance.now();
		popStart[bud] = time;
		burstStart[bud] = time;
		popPeak[bud] = CHARGE_METER.pop.peak[bud] ?? CHARGE_METER.pop.peak[3];
		if (bud === WILD_MAX_CHARGE - 1) {
			context.eventEmitter.broadcast({ type: 'soundCutPhrases' });
			for (let other = 0; other < bud; other++) {
				popStart[other] = time + CHARGE_METER.pop.waveDelay * (bud - other);
				popPeak[other] = CHARGE_METER.pop.wavePeak;
			}
		}
		context.eventEmitter.broadcast({ type: 'soundOnce', name: BUD_BLOOM_SOUNDS[bud] ?? 'bud_bloom_4' });
		markImpact(bud);
	};

	/** Gerbe de gouttes de chaque fleur : départ (ms, -1 : aucune). */
	const burstStart = $state(buds.map(() => -1));

	/** Coup en cours de chaque fleur : départ (ms, -1 : aucun) et grossissement maximal. */
	const popStart = $state(buds.map(() => -1));
	const popPeak = $state(buds.map(() => 1));

	/** Pose d'une fleur : coup d'éclosion, ou attente du 4e bouton. */
	const flowerPose = (index: number) => {
		const P = CHARGE_METER.pop;
		const start = popStart[index];
		if (start >= 0 && now >= start) {
			const ms = (P.ms[index] ?? P.ms[3]) / stateBetDerived.timeScale();
			const t = (now - start) / ms;
			if (t < 1) {
				// Montée en ~0,15 du coup jusqu'au maximum, puis rebond amorti.
				const norm = Math.exp(-5 * 0.156);
				const k = (Math.exp(-5 * t) * Math.sin(3.2 * Math.PI * t)) / norm;
				const scale = 1 + (popPeak[index] - 1) * k;
				const q = P.squash * Math.exp(-6 * t) * Math.sin(2 * Math.PI * 2.5 * t);
				const rotation = (index % 2 ? 1 : -1) * P.swing * Math.exp(-4 * t) * Math.sin(2 * Math.PI * 2.2 * t);
				return { sx: scale * (1 + q), sy: scale * (1 - q), rotation };
			}
		}
		if (index === WILD_MAX_CHARGE - 1 && charge === WILD_MAX_CHARGE - 1) {
			const A = CHARGE_METER.awaited;
			const u = (now % A.periodMs) / A.periodMs;
			const beat = Math.exp(-((u / 0.05) ** 2)) + 0.7 * Math.exp(-(((u - 0.18) / 0.05) ** 2));
			const s = 1 + A.beat * beat;
			const rotation = A.shiver * Math.sin((now / 1000) * Math.PI * 2 * A.shiverHz) * (0.4 + 0.6 * beat);
			return { sx: s, sy: s, rotation };
		}
		const pulse = fullPulse(index);
		return { sx: pulse, sy: pulse, rotation: 0 };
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

	/**
	 * JAUGE PLEINE — les quatre fleurs pulsent, décalées l'une de l'autre, tant
	 * que le Bonus n'est pas parti. C'est l'état « prêt » du pack (`bloom_ready`).
	 */
	let now = $state(0);
	// Horloge : jauge pleine, 4e bouton attendu, ou coup d'éclosion en cours.
	const popping = $derived(popStart.some((start) => start >= 0) || sparks.length > 0);
	$effect(() => {
		if (charge < WILD_MAX_CHARGE - 1 && !popping) return;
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

	/**
	 * SÈVE — voir `SapFilter`. Le filet suit l'arc de l'étincelle la plus
	 * récente ; chaque impact lance une gerbe de gouttes au cœur de la fleur.
	 * Le quadrilatère n'est dessiné que tant qu'il y a quelque chose à montrer.
	 */
	const sap = new SapFilter();
	onDestroy(() => sap.destroy());
	const heartOf = (bud: number) => ({ x: stems[bud].x, y: stems[bud].y + budSize * CHARGE_METER.heartY });
	const burstT = (bud: number) => {
		const start = burstStart[bud];
		if (start < 0) return -1;
		const t = (now - start) / (CHARGE_METER.sap.burstMs / stateBetDerived.timeScale());
		return t >= 0 && t < 1 ? t : -1;
	};
	const sapActive = $derived(sparks.length > 0 || buds.some((bud) => burstT(bud) >= 0));
	$effect(() => {
		sap.time = now / 1000;
		sap.setQuad(screen.left, screen.top, screen.right - screen.left, screen.bottom - screen.top);
		const spark = sparks[sparks.length - 1];
		if (spark) {
			const head = sparkEase(spark.t.current);
			const points = Array.from({ length: SAP_POINTS }, (_, i) => arcPoint(spark, i / (SAP_POINTS - 1)));
			const tail = spark.tail.current > 0 ? head * spark.tail.current : Math.max(0, head - CHARGE_METER.sap.length);
			sap.setStream(points, tail, head, budSize * CHARGE_METER.sap.width);
		} else sap.setStream(null);
		buds.forEach((bud) => {
			const heart = heartOf(bud);
			sap.setBurst(bud, heart.x, heart.y, burstT(bud), budSize * (CHARGE_METER.sap.burstSize + 0.18 * bud));
		});
		sap.commit();
	});

</script>

{#if vineWidth > 0}
	<Container zIndex={zIndexes.chargeMeter}>
		<Sprite key="charge-vine" x={vineLeft} y={screenTop} width={vineWidth} height={vineHeight} />

		{#each buds as index (index)}
			{@const stem = stems[index]}
			<!--
				La fleur pend au bout de sa tige : l'origine du squelette est la pointe
				de sa couronne (`CHARGE_METER.hang`), qui ne bouge pas quand elle s'ouvre.
			-->
			{@const pose = flowerPose(index)}
			<Container x={stem.x} y={stem.y} scale={{ x: pose.sx, y: pose.sy }} rotation={pose.rotation}>
				<SpineProvider key="chargeFlower" scale={budSize / 512}>
					<SpineTrack
						trackIndex={0}
						animationName={animation[index]}
						loop={animation[index] === 'open_idle'}
						timeScale={stateBetDerived.timeScale()}
						listener={listeners[index]}
					/>
				</SpineProvider>
			</Container>
		{/each}

		{#if sapActive}
			<BaseSprite
				texture={PIXI.Texture.WHITE}
				x={screen.left}
				y={screen.top}
				width={screen.right - screen.left}
				height={screen.bottom - screen.top}
				filters={[sap]}
			/>
		{/if}
	</Container>
{/if}
