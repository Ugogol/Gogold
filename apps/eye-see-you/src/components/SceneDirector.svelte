<script lang="ts">
	import { stateBetDerived } from 'state-shared';

	import { getContext } from '../game/context';
	import { createStareBackController } from '../game/scene/follets.mjs';
	import { addPhaseOneEyeReactions } from '../game/scene/controller/folletsPhaseOne.mjs';
	import { addPhaseTwoBonus } from '../game/scene/controller/folletsPhaseTwo.mjs';
	import { addFaceAFaceVisuals } from '../game/scene/controller/folletsPhaseThree.mjs';
	import eyeTones from '../game/scene/palette/eyeAndHaloTones.json';
	import oracleConfig from '../game/scene/oracle_config.json';
	import { igniteSound } from '../game/sound';
	import { stateBonus } from '../game/stateBonus.svelte';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import {
		cellToScene,
		resolveImpact,
		stateScene,
		type SceneController,
		type ScenePower,
	} from '../game/stateScene.svelte';

	/**
	 * DIRECTEUR DE SCÈNE — crée le contrôleur de la livraison quand les yeux et
	 * les follets sont prêts, puis fait avancer la scène à chaque image du
	 * ticker de l'app : poses calculées → fond recoloré → squelettes recalculés.
	 *
	 * Un pouvoir allume ses follets l'un après l'autre (son `wisp_ignite_N`),
	 * puis, tous enflammés, ils partent UN PAR UN vers leurs cases — options
	 * `ignition`, `hold` et `departure` ajoutées au contrôleur livré
	 * (`scene/README.md`).
	 *
	 * Yeux de la DA v2 (`scene/controller/`, notices `Lisez-moi_P1..P3`) : les
	 * trois contrôleurs livrés ENVELOPPENT l'instance existante, dans l'ordre
	 * P1 (réactions, regard vers une colonne) → P2 (crans de l'iris, Ascension,
	 * palettes Éclipse et Graphite) → P3 (FACE-À-FACE) ; le ticker appelle la
	 * plus haute. Ni `follets.mjs` ni `oracle-pose.mjs` ne sont remplacés.
	 * Branchements : handlers (`bookEventHandlerMap`), bait (`BaitDirector`) et,
	 * ici, les palettes du bonus — Graphite (slot de contrôle `fond_bonus`,
	 * `scripts/prepare-eyes.mjs`) pendant les free spins, Éclipse au palier
	 * ÉCLIPSE (`setEclipse`), sans retour au violet avant la fin du bonus.
	 *
	 * Bait d'anticipation (`stateBait.svelte.ts`) : à chaque image, la lumière du
	 * décor teinte le fond, l'atmosphère, les paupières (pas l'intérieur des
	 * yeux : ils restent allumés dans le noir) et les follets ; les follets au
	 * repos s'immobilisent (`still`, patch GOGOLD) ; les pupilles tiennent une
	 * part du clip livré `dilate`, appliqué en ADDITION après la chaîne — par
	 * `react('dilate')`, il remplacerait le regard vers la colonne (une seule
	 * réaction à la fois dans la couche P1).
	 *
	 * Il ne décide d'aucun pouvoir : l'event `powers` du Math les apporte, et
	 * son handler (`bookEventHandlerMap`) appelle `controller.activate(...)`.
	 *
	 * DEV : `window.__eyeSeeYouDev.power('corail', [[reel, row], …])` lance un
	 * pouvoir sur des cases, pour régler la scène sans Math ; `eyes` donne le
	 * contrôleur (réactions, crans, Éclipse, FACE-À-FACE). Absent du build.
	 */
	const context = getContext();

	/**
	 * Rythme d'un pouvoir (secondes, réglage visuel validé) : les follets
	 * s'allument un par un, restent tous allumés un temps de suspense, puis
	 * partent un par un vers leurs cases — le joueur a le temps de lire où ils
	 * vont. En turbo Stake, les trois durées sont divisées par
	 * `stateBetDerived.timeScale()`, comme l'annonce et la pause de lecture
	 * (`bookEventHandlerMap`).
	 */
	const IGNITION_STEP = 0.7;
	const LIT_HOLD = 0.8;
	const DEPARTURE_STEP = 0.9;

	/** Fondu de la palette Graphite (s) : caché par la fumée, à l'entrée comme à la sortie. */
	const GRAPHITE_FADE = 0.25;

	/** Écart toléré d'une paupière haute à sa pose ouverte (px du squelette ; clignement ≈ 50). */
	const LID_OPEN_SLACK = 0.5;

	/** Spine 4.2, réduit à ce que la scène touche ici. */
	type Color = { r: number; g: number; b: number; a: number };
	type Bone = { data: { name: string; y: number }; y: number; scaleX: number; scaleY: number };
	type Slot = { data: { name: string }; color: Color };
	type Clip = {
		apply: (...args: [unknown, number, number, boolean, null, number, number, number]) => void;
	};
	type Skeleton = {
		bones: Bone[];
		slots: Slot[];
		findSlot: (name: string) => Slot | null;
		data: { findAnimation: (name: string) => Clip | null };
	};
	/** `MixBlend.add` et `MixDirection.mixIn` de Spine 4.2 (valeurs des contrôleurs livrés). */
	const MIX_ADD = 3;
	const MIX_IN = 0;

	// Turbo : le contrôleur reçoit le nouveau rythme à chaud (`pace`, patch
	// GOGOLD), sans être recréé ; les follets déjà en vol gardent le leur.
	// Effet séparé de la création : basculer le turbo ne recrée pas la scène.
	$effect(() => {
		const scale = stateBetDerived.timeScale();
		stateScene.controller?.pace({
			ignition: IGNITION_STEP / scale,
			hold: LIT_HOLD / scale,
			departure: DEPARTURE_STEP / scale,
		});
	});

	// Palier ÉCLIPSE du bonus : palette Éclipse des yeux et du fond (fondu livré).
	$effect(() => {
		const eclipse = stateBonus.active && stateBonus.tier === 'eclipse';
		stateScene.controller?.setEclipse(eclipse);
	});

	$effect(() => {
		const { eyes, wisps } = stateScene;
		const ticker = context.stateApp.pixiApplication?.ticker;
		if (!eyes || !wisps || !ticker) return;
		const skeleton = eyes.skeleton as Skeleton;

		// Allumage en série : chaque follet s'enflamme à IGNITION_STEP du
		// précédent, avec son son ; tous allumés, ils tiennent LIT_HOLD, puis
		// partent un par un, à DEPARTURE_STEP d'écart (rythme turbo : ci-dessus).
		const base = createStareBackController(eyes.skeleton, oracleConfig, {
			overlay: wisps.skeleton,
			ignition: IGNITION_STEP,
			hold: LIT_HOLD,
			departure: DEPARTURE_STEP,
			// Son : la note monte à chaque allumage ; tous allumés, le souffle
			// retenu ; chaque départ, son envol (plusieurs peuvent se chevaucher).
			onIgnite: ({ step, last }) => {
				context.eventEmitter.broadcast({ type: 'soundOnce', name: igniteSound(step), forcePlay: true });
				if (last) context.eventEmitter.broadcast({ type: 'soundOnce', name: 'wisp_hold' });
			},
			onDepart: () => context.eventEmitter.broadcast({ type: 'soundOnce', name: 'wisp_depart', forcePlay: true }),
			// Le handler `powers` transforme la case au moment où son follet la touche.
			onImpact: ({ id }) => resolveImpact(String(id)),
		});
		// Regard tenu (bait, gros gain) : le repos des yeux est suspendu dès que les
		// paupières sont ouvertes. Un clignement commencé s'achève d'abord : figé en
		// route, il laissait les yeux mi-clos tout le temps du panneau. Les couches
		// P1–P3 avancent, elles, normalement.
		// Un clignement de l'`idle` sous un regard tenu (`look`, `stareCamera`)
		// rendait l'intérieur des yeux transparent, paupières ouvertes.
		const upperLids = skeleton.bones.filter((bone) => /^(gauche|droit)_haut_04$/.test(bone.data.name));
		const lidsOpen = () => upperLids.every((bone) => bone.y - bone.data.y > -LID_OPEN_SLACK);
		let suspended = false;
		const paused = {
			activate: base.activate,
			setPower: base.setPower,
			release: base.release,
			pace: base.pace,
			still: base.still,
			get busy() {
				return base.busy;
			},
			update: (seconds: number) => {
				suspended = baitMotion.held && (suspended || lidsOpen()) && !base.busy;
				base.update(seconds, suspended ? 0 : seconds);
			},
		};
		const controller = addFaceAFaceVisuals(
			addPhaseTwoBonus(addPhaseOneEyeReactions(paused, eyes.skeleton), eyes.skeleton, eyeTones),
			eyes.skeleton,
		) as unknown as SceneController;
		stateScene.controller = controller;

		// Palette Graphite : poids lu par le lecteur de la phase 2 (fond et crans).
		const graphite = skeleton.findSlot('fond_bonus');
		let graphiteWeight = 0;
		// Paupières Graphite (patch GOGOLD, `scripts/add-graphite-lids.py`) : sans
		// elles, les paupières de base, peintes en violet, restaient violettes sur
		// le fond Graphite du bonus. Même poids que `fond_bonus` ; Éclipse et les
		// pouvoirs restent devant.
		const graphiteLids = skeleton.slots.filter((slot) => /_paupiere_(haute|basse)_bonus$/.test(slot.data.name));
		// Paupières (toutes palettes) : assombries avec le décor pendant le bait.
		const lids = skeleton.slots.filter((slot) => slot.data.name.includes('_paupiere_'));
		// Intérieur des yeux : plein tant que le regard est tenu (voir `paused`).
		const interiors = skeleton.slots.filter((slot) =>
			/^(gauche|droit)_(blanc|iris|pupille|reflet)$/.test(slot.data.name),
		);
		// Pupilles : dilatation additive tenue pendant le bait.
		const dilate = skeleton.data.findAnimation('dilate');
		const pupils = skeleton.bones.filter((bone) => /^(gauche|droit)_pupille$/.test(bone.data.name));
		let pupilRest: [Bone, number, number][] | null = null;

		// DEV : ralenti de la scène, pour régler ou capturer une séquence.
		let timeScale = 1;
		const tick = () => {
			const seconds = (ticker.deltaMS / 1000) * timeScale;
			// Pose des pupilles d'avant la dilatation, sinon l'addition s'accumule.
			pupilRest?.forEach(([bone, x, y]) => ((bone.scaleX = x), (bone.scaleY = y)));
			pupilRest = null;

			const target = stateBonus.active ? 1 : 0;
			const step = seconds / GRAPHITE_FADE;
			graphiteWeight = Math.max(Math.min(target, graphiteWeight + step), graphiteWeight - step, 0);
			if (graphite) graphite.color.a = graphiteWeight;

			controller.still(baitMotion.still.current);
			controller.update(seconds);
			// Après la chaîne : la couche P1 restaure les couleurs des slots des yeux.
			for (const slot of graphiteLids) slot.color.a = graphiteWeight;
			// Un clignement d'`idle` en cours à l'entrée du bait ne vide pas les yeux.
			if (baitMotion.held) for (const slot of interiors) slot.color.a = 1;

			const pupilTime = baitMotion.dilateTime.current;
			const pupilAmount = baitMotion.dilateAmount.current;
			if (dilate && pupilAmount > 0 && pupilTime < 0.8) {
				pupilRest = pupils.map((bone) => [bone, bone.scaleX, bone.scaleY]);
				dilate.apply(skeleton, -1, pupilTime, false, null, pupilAmount, MIX_ADD, MIX_IN);
			}
			const light = baitMotion.decor.current;
			for (const lid of lids) lid.color.r = lid.color.g = lid.color.b = light;
			wisps.tint = grey(light);
			stateScene.backdrop?.light(light);

			stateScene.backdrop?.update();
			eyes.update(0);
			wisps.update(0);
		};
		ticker.add(tick);

		if (import.meta.env.DEV) {
			(window as unknown as { __eyeSeeYouDev: unknown }).__eyeSeeYouDev = {
				power: (power: ScenePower, cells: [number, number][]) =>
					controller.activate(
						power,
						cells.map(([reel, row]) => ({ id: `${reel}-${row}`, ...cellToScene(reel, row) })),
					),
				release: () => controller.release(),
				slow: (scale: number) => (timeScale = scale),
				eyes: controller,
				skeleton: eyes.skeleton,
				bait: baitMotion,
			};
		}

		return () => {
			ticker.remove(tick);
			if (stateScene.controller === controller) stateScene.controller = null;
		};
	});
</script>
