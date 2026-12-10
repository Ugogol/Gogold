<script lang="ts">
	import { untrack } from 'svelte';
	import { backOut, cubicInOut, cubicOut, sineInOut } from 'svelte/easing';
	import { stateBetDerived, stateConfig } from 'state-shared';

	import { getContext } from '../game/context';
	import { BAIT, baitFocus, baitLevel, baitMotion, stateBait } from '../game/stateBait.svelte';
	import { stateScene } from '../game/stateScene.svelte';
	import { BAIT_RISERS, BAIT_RISER_SECONDS, type LoopName, type SoundEffectName } from '../game/sound';

	/**
	 * BAIT DE SCATTER — met en scène l'anticipation du BOOK (`reveal.anticipation`,
	 * `stateBait.svelte.ts`). Rien sans anticipation ; aucun effet ajouté :
	 * seulement la lumière (teintes), la caméra, le regard des yeux livrés
	 * (clips P1) et l'immobilité des follets. Une étape à la fois :
	 *
	 *   SILENCE     une colonne commence à anticiper : rouleaux arrêtés, cadre
	 *               et décor tombent à `BAIT.light` ; la colonne qui tourne et
	 *               les Scatters posés restent pleins (`ReelSymbol`), les
	 *               Scatters jouent leur `anticipation` (`Symbol`) ; les follets
	 *               s'immobilisent.
	 *   REGARD      `widen` (les yeux s'ouvrent d'un coup), la dilatation monte,
	 *               puis `look(colonne)` : les yeux regardent la colonne tourner.
	 *   TENSION     la colonne finit sa course au ralenti (`anticipatedSpinOptions`),
	 *               la caméra pousse lentement vers elle (`BAIT.zoom`).
	 *   ESCALADE    la colonne suivante prend le relais : le regard la suit, la
	 *               caméra glisse, un cran de plus (lumière, poussée, pupilles).
	 *               Un Scatter tombé en route : pouls de lumière.
	 *   DÉNOUEMENT  dernière colonne posée. Un Scatter est tombé pendant le bait :
	 *               lumière rendue d'un coup, caméra qui revient avec un léger
	 *               dépassement, les yeux fixent le joueur (`stareCamera`).
	 *               Sinon : paupières qui retombent lentement, lumière rendue en
	 *               0,5 s. Jamais de punition.
	 *   ARRÊT       Stop pendant la rotation (si la juridiction le permet) :
	 *               tout est rendu sans transition, jusqu'au prochain `reveal`.
	 *
	 * Turbo : toutes les durées sont divisées par `stateBetDerived.timeScale()`.
	 * Transitions par Tween ; les rares enchaînements des yeux passent par le
	 * ticker de l'app (`cue`), jamais par des `setTimeout`.
	 */
	const context = getContext();
	const motion = baitMotion;

	/** Délais du regard après `widen` (s) : dilatation, puis regard vers la colonne. */
	const DILATE_AFTER = 0.25;
	const LOOK_AFTER = 0.42;
	/** Les yeux fixent le joueur après un bait gagnant, puis reviennent (s). */
	const STARE_HOLD = 1.6;

	const ms = (seconds: number) => (seconds * 1000) / stateBetDerived.timeScale();
	const eyes = () => stateScene.controller;

	// --- Enchaînements des yeux, au rythme du ticker ---------------------------
	let clock = 0;
	let cues: { at: number; run: () => void }[] = [];
	const cue = (seconds: number, run: () => void) =>
		cues.push({ at: clock + seconds / stateBetDerived.timeScale(), run });
	$effect(() => {
		const ticker = context.stateApp.pixiApplication?.ticker;
		if (!ticker) return;
		const tick = () => {
			clock += ticker.deltaMS / 1000;
			const due = cues.filter((item) => item.at <= clock);
			if (!due.length) return;
			cues = cues.filter((item) => item.at > clock);
			due.forEach((item) => item.run());
		};
		ticker.add(tick);
		return () => ticker.remove(tick);
	});

	/** Colonne 1–5 du regard livré (`lookColumn3..5`) ; 1 et 2 n'existent pas. */
	const look = (reel: number) => {
		const column = reel + 1;
		if (column === 3 || column === 4 || column === 5) eyes()?.look(column);
	};

	/** Scatter du book posé dans les lignes visibles (0 et 6 : padding). */
	const scatterLanded = (reel: number) =>
		context.stateGame.board[reel].reelState.symbols.slice(1, -1).some((symbol) => symbol.rawSymbol.name === 'S');

	const lightReels = (focus: number, light: number, duration: number) =>
		motion.reels.forEach((tween, reel) =>
			tween.set(reel === focus ? 1 : light, { duration, easing: cubicOut }),
		);

	let hits = 0;

	// --- Son -------------------------------------------------------------------
	/*
	 * Entrée : la salle est aspirée, les yeux s'ouvrent, la musique recule
	 * (`soundMix` `bait`), nappe et battement en boucle. Chaque colonne a son
	 * riser, qui part pour FINIR à son arrêt (`window`) ; l'arrêt le coupe net :
	 * le silence juste avant le dénouement. Puis la libération (Scatter tombé)
	 * ou le souffle qui retombe.
	 */
	const playOnce = (name: SoundEffectName) => context.eventEmitter.broadcast({ type: 'soundOnce', name });
	const BAIT_LOOPS: LoopName[] = ['bait_drone', 'bait_heartbeat'];
	let riserToken = 0;

	const stopRisers = () => {
		riserToken++;
		BAIT_RISERS.forEach((name) => context.eventEmitter.broadcast({ type: 'soundStop', name }));
	};

	const startRiser = (level: 1 | 2 | 3) => {
		stopRisers();
		const token = riserToken;
		const windowSeconds = ms(BAIT.window[level]) / 1000;
		const delay = Math.max(0, windowSeconds - BAIT_RISER_SECONDS);
		// `cue` divise par `timeScale` : le délai voulu est déjà en temps réel.
		cue(delay * stateBetDerived.timeScale(), () => {
			if (token === riserToken) playOnce(BAIT_RISERS[level - 1]);
		});
	};

	const stopBaitSounds = () => {
		stopRisers();
		BAIT_LOOPS.forEach((name) => context.eventEmitter.broadcast({ type: 'soundStop', name }));
		context.eventEmitter.broadcast({ type: 'soundMix', level: 'play' });
	};

	const enter = (reel: number) => {
		hits = 0;
		// Le regard de fin du bait précédent ne doit pas relâcher celui-ci.
		cues = [];
		motion.held = true;
		const level = baitLevel(stateBait.levels[reel]) || 1;
		context.eventEmitter.broadcast({ type: 'soundMix', level: 'bait' });
		playOnce('bait_enter');
		playOnce('bait_eyes');
		BAIT_LOOPS.forEach((name) => context.eventEmitter.broadcast({ type: 'soundLoop', name }));
		startRiser(level);
		motion.focusReel.set(reel, { duration: 0 });
		motion.decor.set(BAIT.light[level], { duration: ms(0.45), easing: cubicOut });
		lightReels(reel, BAIT.light[level], ms(0.45));
		motion.zoom.set(BAIT.zoom[level], { duration: ms(BAIT.window[level]), easing: sineInOut });
		motion.still.set(1, { duration: ms(0.6), easing: cubicOut });
		eyes()?.react('widen');
		cue(DILATE_AFTER, () => {
			motion.dilateAmount.set(BAIT.dilate[level], { duration: 0 });
			motion.dilateTime.set(0, { duration: 0 });
			motion.dilateTime.set(0.3, { duration: ms(0.3) });
		});
		cue(LOOK_AFTER, () => look(reel));
	};

	const step = (from: number, reel: number) => {
		const level = baitLevel(stateBait.levels[reel]) || 1;
		const light = BAIT.light[level];
		if (scatterLanded(from)) {
			hits++;
			// Pouls de lumière : le Scatter vient de tomber, la tension repart plus haut.
			motion.decor
				.set(Math.min(1, light + 0.3), { duration: ms(0.08) })
				.then(() => motion.decor.set(light, { duration: ms(0.45), easing: cubicOut }));
		} else {
			motion.decor.set(light, { duration: ms(0.35), easing: cubicOut });
		}
		lightReels(reel, light, ms(0.3));
		startRiser(level);
		motion.focusReel.set(reel, { duration: ms(0.65), easing: cubicInOut });
		motion.zoom.set(BAIT.zoom[level], { duration: ms(BAIT.window[level]), easing: sineInOut });
		motion.dilateAmount.set(BAIT.dilate[level], { duration: ms(0.3), easing: cubicOut });
		look(reel);
	};

	const end = (from: number) => {
		if (scatterLanded(from)) hits++;
		stopBaitSounds();
		playOnce(hits > 0 ? 'bait_win' : 'bait_miss');
		if (hits > 0) {
			motion.decor.set(1, { duration: ms(0.14) });
			lightReels(-1, 1, ms(0.14));
			motion.zoom.set(1, { duration: ms(0.55), easing: backOut });
			motion.still.set(0, { duration: ms(0.45), easing: cubicOut });
			motion.dilateTime.set(0.8, { duration: ms(0.5) });
			eyes()?.react('stareCamera');
			cue(STARE_HOLD, () => {
				eyes()?.clearEyeReaction(0.35);
				motion.held = false;
			});
		} else {
			motion.decor.set(1, { duration: ms(0.5), easing: cubicInOut });
			lightReels(-1, 1, ms(0.5));
			motion.zoom.set(1, { duration: ms(0.7), easing: cubicInOut });
			motion.still.set(0, { duration: ms(0.8), easing: cubicInOut });
			motion.dilateTime.set(0.8, { duration: ms(0.7) });
			eyes()?.clearEyeReaction(0.8 / stateBetDerived.timeScale());
			motion.held = false;
		}
	};

	/** Arrêt rapide : tout est rendu tout de suite. */
	const cut = () => {
		cues = [];
		stopBaitSounds();
		motion.decor.set(1, { duration: 0 });
		lightReels(-1, 1, 0);
		motion.zoom.set(1, { duration: 0 });
		motion.still.set(0, { duration: 0 });
		motion.dilateTime.set(0.8, { duration: 0 });
		motion.dilateAmount.set(0, { duration: 0 });
		eyes()?.clearEyeReaction(0);
		motion.held = false;
	};

	// --- La colonne en cours de bait : transitions ----------------------------
	const focus = $derived(baitFocus(context.stateGame.board));
	let previous = -1;
	$effect(() => {
		const next = focus;
		untrack(() => {
			const from = previous;
			previous = next;
			if (next === from || stateBait.cut) return;
			if (from < 0) enter(next);
			else if (next < 0) end(from);
			else step(from, next);
		});
	});

	// Stop pendant la rotation d'un spin anticipé (juridiction : `Board.svelte`).
	context.eventEmitter.subscribeOnMount({
		stopButtonClick: () => {
			if (stateConfig.jurisdiction?.disabledSlamstop) return;
			if (!stateBait.levels.some(Boolean) || stateBait.cut) return;
			stateBait.cut = true;
			cut();
		},
	});
</script>
