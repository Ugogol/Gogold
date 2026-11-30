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
				/** Rage : le Wild SAUTE au centre et s'y écrase (`FEATURE_FX.rage.leap`). */
				slow?: boolean;
		  }
		/**
		 * Wild Split : un Wild jaillit en grand sur sa case, puis rebondit jusqu'à
		 * la taille d'une case (`FEATURE_FX.split.pop`).
		 */
		| { type: 'boardWildPop'; at: Position; from?: Position }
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
	import { cubicInOut, backOut, cubicOut, elasticOut, linear, quadIn, quadOut } from 'svelte/easing';
	import { Container, SpineProvider, SpineTrack, Sprite } from 'pixi-svelte';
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
		SPIN_PACE,
		WILD_CHARGE_POP,
		FEATURE_FX,
		WILD_TEMPORARY,
		WILD_SYMBOL_NAMES,
		zIndexes,
	} from '../game/constants';
	import { powerPace } from '../game/statePower.svelte';
	import { waitForTimeout } from 'utils-shared/wait';
	import { shakeBoard } from '../game/stateFx.svelte';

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

	/**
	 * SAUT DU RAGE — voir `FEATURE_FX.rage.leap`. `leap` avance LINÉAIREMENT
	 * dans le temps : la hauteur suit une parabole de gravité (lente au sommet,
	 * rapide au départ et à l'impact), le déplacement latéral un `cubicInOut`.
	 * `squashX` / `squashY` portent l'anticipation, l'écrasement et le rebond.
	 */
	const leap = new Tween(0);
	let leapPath = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
	const squashX = new Tween(1);
	const squashY = new Tween(1);
	/** Cloche du vol en cours : celle du saut du Rage, ou celle de la division. */
	let leapFx = $state<{ arc: number; apex: number; stretch: number }>(FEATURE_FX.rage.leap);
	/**
	 * GLISSE DU WILD SURF — voir `FEATURE_FX.snake.surf`. `surfPoints` : centres
	 * des cases du trajet (Book), `surfS` : position le long du trajet, en cases
	 * (0 = départ). Courbe de Catmull-Rom passant par chaque centre.
	 */
	let surfPoints = $state<{ x: number; y: number }[] | null>(null);
	const surfS = new Tween(0);
	const surfAt = (points: { x: number; y: number }[], s: number) => {
		const n = points.length - 1;
		const i = Math.max(0, Math.min(n - 1, Math.floor(s)));
		const t = Math.max(0, Math.min(1, s - i));
		const p0 = points[Math.max(0, i - 1)];
		const p1 = points[i];
		const p2 = points[i + 1];
		const p3 = points[Math.min(n, i + 2)];
		const cr = (a: number, b: number, c: number, d: number) =>
			0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
		return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) };
	};
	const surfPose = $derived.by(() => {
		if (!surfPoints) return null;
		const surf = FEATURE_FX.snake.surf;
		const n = surfPoints.length - 1;
		const s = surfS.current;
		const here = surfAt(surfPoints, s);
		const ahead = surfAt(surfPoints, Math.min(n, s + 0.04));
		const behind = surfAt(surfPoints, Math.max(0, s - 0.04));
		const dx = ahead.x - behind.x;
		const dy = ahead.y - behind.y;
		const speed = Math.hypot(dx, dy) || 1;
		// Il penche dans le sens de sa course et ondule d'une case à l'autre.
		const bank = (surf.bank * dx) / speed;
		const moving = Math.min(1, speed / (SYMBOL_SIZE * 0.06));
		const bob = -surf.bob * Math.abs(Math.sin(Math.PI * s)) * moving;
		return { x: here.x, y: here.y + bob, rotation: bank * moving };
	});

	const flight = $derived.by(() => {
		if (surfPose) return { x: surfPose.x, y: surfPose.y, lift: 1, sx: 1, sy: 1 };
		if (!leapPath) return { x: x.current, y: y.current, lift: 1, sx: 1, sy: 1 };
		const fx = leapFx;
		const t = leap.current;
		const h = 4 * t * (1 - t);
		const k = cubicInOut(t);
		// Étiré par la vitesse verticale : nul au sommet, maximal au départ et à l'impact.
		const stretch = fx.stretch * Math.abs(1 - 2 * t);
		return {
			x: leapPath.x0 + (leapPath.x1 - leapPath.x0) * k,
			y: leapPath.y0 + (leapPath.y1 - leapPath.y0) * k - fx.arc * h,
			lift: 1 + (fx.apex - 1) * h,
			sx: 1 - stretch,
			sy: 1 + stretch,
		};
	});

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
	const size = $derived(SYMBOL_DISPLAY_SIZE * SYMBOL_TIER_SCALE.wild * sizeRatio.current * flight.lift);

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

	type ReelSymbolRef = NonNullable<ReturnType<typeof symbolAt>>;

	/**
	 * RAGE — le Wild saute de sa case au centre et s'y ÉCRASE (voir
	 * `FEATURE_FX.rage.leap`). Rend la main APRÈS le hit-stop : le handler
	 * lance alors séisme, onde et trampoline pendant que le Wild finit son
	 * rebond. Le plateau échange les deux cases dès l'impact (comme le
	 * déplacement ordinaire) ; la case d'arrivée reste masquée tant que le Wild
	 * en vol finit son rebond. La charge ne change pas : Rage ne connecte pas.
	 */
	const leapTo = async (
		event: Extract<EmitterEventWildFlight, { type: 'boardWildMove' }>,
		source: ReelSymbolRef,
		target: ReelSymbolRef,
	) => {
		const fx = FEATURE_FX.rage.leap;
		leapFx = fx;
		const pace = powerPace();
		const { from, to } = event;

		charge = event.charge;
		wildName = source.rawSymbol.name === 'SW' ? 'SW' : 'W';
		x.set(getSymbolX(from.reel), { duration: 0 });
		y.set(rowToY(from.row), { duration: 0 });
		sizeRatio.set(1, { duration: 0 });
		alpha.set(1, { duration: 0 });
		show = true;
		source.symbolState = 'hidden';

		// Anticipation : il se ramasse avant de bondir.
		await Promise.all([
			squashX.set(fx.crouch.x, { duration: fx.crouchMs / pace, easing: cubicOut }),
			squashY.set(fx.crouch.y, { duration: fx.crouchMs / pace, easing: cubicOut }),
		]);

		// Vol : il se détend en partant, vient vers l'écran, retombe au centre.
		leap.set(0, { duration: 0 });
		leapPath = { x0: getSymbolX(from.reel), y0: rowToY(from.row), x1: getSymbolX(to.reel), y1: rowToY(to.row) };
		squashX.set(1, { duration: 140 / pace, easing: cubicOut });
		squashY.set(1, { duration: 140 / pace, easing: cubicOut });
		await leap.set(1, { duration: fx.flightMs / pace });
		x.set(getSymbolX(to.reel), { duration: 0 });
		y.set(rowToY(to.row), { duration: 0 });
		leapPath = null;

		// Impact : écrasé net, image tenue (hit-stop).
		squashX.set(fx.land.x, { duration: 0 });
		squashY.set(fx.land.y, { duration: 0 });
		context.eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_land' });

		// Le plateau échange les deux cases maintenant : le trampoline qui suit
		// doit faire rebondir le symbole repris sur la case de départ.
		const vacated = target.rawSymbol;
		target.rawSymbol = { name: wildName, charge: event.charge };
		target.symbolState = 'hidden';
		if (source !== target) {
			source.rawSymbol = vacated;
			source.symbolState = 'static';
		}
		await waitForTimeout(fx.hitStopMs / pace);

		// Rebond (étiré), puis retour au repos — non attendu : le plateau réagit déjà.
		void (async () => {
			await Promise.all([
				squashX.set(fx.rebound.x, { duration: fx.rebound.ms / pace, easing: cubicOut }),
				squashY.set(fx.rebound.y, { duration: fx.rebound.ms / pace, easing: cubicOut }),
			]);
			await Promise.all([
				squashX.set(1, { duration: fx.settleMs / pace, easing: backOut }),
				squashY.set(1, { duration: fx.settleMs / pace, easing: backOut }),
			]);
			target.symbolState = 'static';
			show = false;
		})();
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

			const surf = FEATURE_FX.snake.surf;
			const pace = powerPace();
			const points = [from, ...path, to].map((p) => ({ x: getSymbolX(p.reel), y: rowToY(p.row) }));
			surfS.set(0, { duration: 0 });
			squashX.set(1, { duration: 0 });
			squashY.set(1, { duration: 0 });
			surfPoints = points;

			// Départ : il se ramasse, puis s'élance en grandissant (il surfe au-dessus du plateau).
			await Promise.all([
				squashX.set(surf.crouch.x, { duration: surf.crouchMs / pace, easing: cubicOut }),
				squashY.set(surf.crouch.y, { duration: surf.crouchMs / pace, easing: cubicOut }),
			]);
			squashX.set(1, { duration: 160 / pace, easing: cubicOut });
			squashY.set(1, { duration: 160 / pace, easing: cubicOut });
			sizeRatio.set(surf.ride, { duration: 220 / pace, easing: cubicOut });
			context.eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_hop' });

			/*
			 * Glisse : une case à la fois dans l'ordre du Book, SANS arrêt. Vitesse
			 * constante au milieu ; le premier pas accélère et le dernier freine,
			 * sur une durée double pour raccorder les vitesses (quadIn / quadOut).
			 */
			const cell = (surf.cellMs * SPIN_PACE) / pace;
			const segments = points.length - 1;
			for (let index = 0; index < segments; index++) {
				const first = index === 0;
				const last = index === segments - 1;
				const duration = first && last ? cell * 2 : first || last ? cell * 2 : cell;
				const easing = first && last ? cubicInOut : first ? quadIn : last ? quadOut : linear;
				await surfS.set(index + 1, { duration, easing });
				if (last) break;
				// Case traversée : elle bascule sur le symbole du Book et atterrit.
				const step = path[index];
				const crossed = symbolAt(step);
				if (crossed) {
					crossed.rawSymbol = { name: symbol };
					crossed.symbolState = 'land';
				}
				context.eventEmitter.broadcast({ type: 'featureImpact', kind: 'snake', at: step });
			}

			// Arrivée : écrasé net, image tenue, retour élastique, secousse brève.
			x.set(getSymbolX(to.reel), { duration: 0 });
			y.set(rowToY(to.row), { duration: 0 });
			surfPoints = null;
			sizeRatio.set(1, { duration: 0 });
			squashX.set(surf.land.x, { duration: 0 });
			squashY.set(surf.land.y, { duration: 0 });
			context.eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_land' });
			await waitForTimeout(surf.hitStopMs / pace);
			await Promise.all([
				squashX.set(1, { duration: surf.settleMs / pace, easing: elasticOut }),
				squashY.set(1, { duration: surf.settleMs / pace, easing: elasticOut }),
				shakeBoard({ ...surf.shake, duration: surf.shake.duration / pace }),
				context.eventEmitter.broadcastAsync({ type: 'featureImpact', kind: 'split', at: to }),
			]);

			// Le plateau final vient du Book : le handler applique `boardSettle`
			// juste après. Rien n'est déduit ici de la case d'arrivée.
			show = false;
		},
		boardWildPop: async ({ at, from }) => {
			if (from) {
				// LA DIVISION : la copie sort du Wild d'origine, vole en cloche et
				// s'écrase sur sa case — voir `FEATURE_FX.split.fly`.
				const fly = FEATURE_FX.split.fly;
				const pace = powerPace();
				leapFx = fly;
				wildName = 'W';
				charge = 0;
				squashX.set(1, { duration: 0 });
				squashY.set(1, { duration: 0 });
				sizeRatio.set(fly.startRatio, { duration: 0 });
				alpha.set(1, { duration: 0 });
				leap.set(0, { duration: 0 });
				leapPath = { x0: getSymbolX(from.reel), y0: rowToY(from.row), x1: getSymbolX(at.reel), y1: rowToY(at.row) };
				show = true;
				context.eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_hop' });
				await Promise.all([
					leap.set(1, { duration: fly.flightMs / pace }),
					sizeRatio.set(WILD_TEMPORARY.sizeRatio, { duration: fly.flightMs / pace, easing: cubicOut }),
				]);
				x.set(getSymbolX(at.reel), { duration: 0 });
				y.set(rowToY(at.row), { duration: 0 });
				leapPath = null;
				squashX.set(fly.land.x, { duration: 0 });
				squashY.set(fly.land.y, { duration: 0 });
				context.eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_land' });
				await Promise.all([
					squashX.set(1, { duration: fly.settleMs / pace, easing: elasticOut }),
					squashY.set(1, { duration: fly.settleMs / pace, easing: elasticOut }),
				]);
				show = false;
				return;
			}
			const pop = FEATURE_FX.split.pop;
			const duration = pop.duration / powerPace();
			wildName = 'W';
			charge = 0;
			x.set(getSymbolX(at.reel), { duration: 0 });
			y.set(rowToY(at.row), { duration: 0 });
			// Il finit EXACTEMENT comme le Wild temporaire posé : même taille, même opacité.
			sizeRatio.set(pop.from, { duration: 0 });
			alpha.set(0, { duration: 0 });
			show = true;
			context.eventEmitter.broadcast({ type: 'soundVariant', family: 'wild_land' });
			await Promise.all([
				sizeRatio.set(WILD_TEMPORARY.sizeRatio, { duration, easing: elasticOut }),
				alpha.set(WILD_TEMPORARY.alpha, { duration: duration * 0.2, easing: cubicOut }),
			]);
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
			// La case de départ porte TOUJOURS le Wild : sinon l'affichage a divergé
			// du Book (Book produit par un Math sans Wild collant, par exemple) et un
			// symbole ordinaire s'envolerait en Wild — un `W` à côté du `SW`.
			if (!WILD_SYMBOL_NAMES.has(source.rawSymbol.name)) {
				console.error('boardWildMove : aucun Wild sur la case de départ', { from, found: source.rawSymbol.name });
			}

			if (event.slow) {
				await leapTo(event, source, target);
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
				const out = half;
				const back = half;
				await Promise.all([
					sizeRatio.set(0.25, { duration: out, easing: cubicInOut }),
					alpha.set(0, { duration: out, easing: cubicInOut }),
				]);
				x.set(getSymbolX(to.reel), { duration: 0 });
				y.set(rowToY(to.row), { duration: 0 });
				context.eventEmitter.broadcast({ type: 'featureImpact', kind: 'snake', at: to });
				await Promise.all([
					sizeRatio.set(WILD_CHARGE_POP.flightScale, { duration: back, easing: backOut }),
					alpha.set(1, { duration: back * 0.6, easing: cubicOut }),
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

{#if show}
	<BoardContainer zIndex={zIndexes.wildFlight}>
		<Container
			x={flight.x}
			y={flight.y}
			rotation={surfPose?.rotation ?? 0}
			scale={{ x: squashX.current * flight.sx, y: squashY.current * flight.sy }}
		>
		<!--
			Le Wild en vol utilise LE MÊME rig que les symboles du plateau, avec le
			skin `wild` : depuis le pack d'animations, les symboles ne sont plus des
			textures d'atlas mais des skins, et un `Sprite` ne trouverait plus rien
			à afficher. Il respire donc comme sur le plateau, pendant son vol.
		-->
		{#if wildName === 'SW'}
			<!-- Le Super Wild en vol : sprite fixe (sur la grille, Spine `PREMIUM_SPINES.SW`). -->
			<Sprite key="super-wild" anchor={0.5} width={size} height={size} alpha={alpha.current} />
		{:else}
			<SpineProvider key="symbols" width={size} height={size} alpha={alpha.current}>
				<SpineSkin skinName={assetKey} />
				<SpineTrack trackIndex={0} animationName={`${SYMBOL_MOTION.idlePrefix}${assetKey}`} loop />
			</SpineProvider>
		{/if}
		</Container>
	</BoardContainer>
{/if}
