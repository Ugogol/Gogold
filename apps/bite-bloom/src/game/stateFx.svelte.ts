/**
 * Secousse du plateau — état d'AFFICHAGE partagé.
 *
 * ── POURQUOI UN ÉTAT PARTAGÉ ET PAS UNE PROP ────────────────────────────────
 * Le plateau n'est pas un composant : c'est six calques frères qui montent
 * chacun leur propre `BoardContainer` (cases, plaque, symboles, tumble,
 * multiplicateurs, Wild en vol). Pour qu'une frappe secoue LA MACHINE et non un
 * seul calque, l'offset doit être lu au même endroit par tous — c'est-à-dire
 * dans `BoardContainer`, qu'ils partagent déjà.
 *
 * ⚠️ Ce n'est PAS un système d'animation parallèle. Aucun gameplay ne transite
 * ici : deux nombres décoratifs, écrits par une frappe, lus par un container.
 * La machine XState, l'event emitter et la chaîne de book restent seuls maîtres
 * du déroulé. Un `Tween` ne conviendrait pas : il interpole vers une cible,
 * alors qu'une secousse est une oscillation amortie qu'il faut échantillonner
 * à chaque image.
 */

/**
 * Transformation décorative courante du plateau. Lue par `BoardContainer`.
 *
 * `scale` sert au REPLI avant une frappe : la machine se ramasse brièvement,
 * puis se détend en dépassant sa taille normale. C'est ce contraste — et non la
 * durée — qui fait qu'un impact se lit comme un impact.
 */
export const stateFx = $state({
	offsetX: 0,
	offsetY: 0,
	scale: 1,
	/**
	 * TRANSE — couche CONTINUE, distincte de la secousse ponctuelle : elle
	 * s'additionne aux valeurs ci-dessus au lieu de les écraser, pour qu'une
	 * frappe puisse éclater au milieu d'un état de transe.
	 */
	tranceX: 0,
	tranceY: 0,
	tranceScale: 1,
	/** Battement courant, 0..1 — lu par le vignettage pour pulser en rythme. */
	beat: 0,
	/** Intensité du vignettage de bord d'écran, 0..1, et sa teinte. */
	vignette: 0,
	vignetteColor: 0xff2f7a,
});

/** Remet la machine exactement à son état nominal. */
export const resetBoardFx = () => {
	stateFx.offsetX = 0;
	stateFx.offsetY = 0;
	stateFx.scale = 1;
};

/** Annule l'animation d'échelle en cours, s'il y en a une. */
let cancelScale: (() => void) | null = null;

/**
 * Interpole l'échelle du plateau depuis sa valeur COURANTE vers `to`.
 *
 * Un `Tween` de `svelte/motion` ne convient pas ici : il expose sa valeur via
 * `.current`, ce qui obligerait `BoardContainer` à lire un tween plutôt que
 * l'état partagé, et deux tweens concurrents sur la même cible s'annulent. On
 * échantillonne donc à la main, en repartant toujours de la valeur réellement
 * affichée — une frappe qui interrompt un repli enchaîne alors sans saut.
 */
export const scaleBoard = (
	to: number,
	duration: number,
	easing: (t: number) => number,
): Promise<void> => {
	cancelScale?.();

	return new Promise((resolve) => {
		const from = stateFx.scale;
		const started = performance.now();
		let raf = 0;
		let done = false;

		const finish = (settle: boolean) => {
			if (done) return;
			done = true;
			cancelAnimationFrame(raf);
			if (settle) stateFx.scale = to;
			cancelScale = null;
			resolve();
		};

		cancelScale = () => finish(false);

		const step = () => {
			const progress = Math.min(1, (performance.now() - started) / duration);
			stateFx.scale = from + (to - from) * easing(progress);
			if (progress < 1) raf = requestAnimationFrame(step);
			else finish(true);
		};

		raf = requestAnimationFrame(step);
	});
};

/**
 * SONDE DE DÉVELOPPEMENT — expose la transformation courante à la page.
 *
 * Les effets de frappe durent quelques centaines de millisecondes. Un rendu
 * logiciel — celui d'un navigateur headless sans GPU — ne produit que trois ou
 * quatre images par seconde : une capture d'écran ne peut donc ni confirmer ni
 * infirmer qu'une secousse a eu lieu. Échantillonner l'état DEPUIS la page, lui,
 * est indépendant du rendu.
 *
 * `import.meta.env.DEV` est replié à `false` en production : la constante est
 * alors littéralement fausse, la branche inatteignable, et Rollup la supprime.
 */
if (import.meta.env.DEV && typeof window !== 'undefined') {
	(window as unknown as { __biteBloomFx?: typeof stateFx }).__biteBloomFx = stateFx;
}

/** Annule la secousse en cours, s'il y en a une. */
let cancelCurrent: (() => void) | null = null;

type ShakeOptions = {
	/** Amplitude initiale, en unités de design. */
	amplitude: number;
	duration: number;
	/** Oscillations par seconde. Plus haut = plus sec, plus nerveux. */
	frequency: number;
};

/**
 * Secoue le plateau, puis le remet exactement à zéro.
 *
 * L'amplitude décroît en `(1 - t)²` : la frappe est franche au premier tiers
 * puis s'éteint vite. Une décroissance linéaire donne une vibration molle qui
 * traîne, et c'est exactement ce qu'on cherche à éviter.
 *
 * Les deux axes sont déphasés — sinus pour X, cosinus à fréquence légèrement
 * différente pour Y — pour que le mouvement ne soit pas une diagonale.
 *
 * Une nouvelle secousse annule la précédente : deux frappes rapprochées ne
 * s'additionnent jamais en une amplitude ingérable.
 */
export const shakeBoard = ({ amplitude, duration, frequency }: ShakeOptions): Promise<void> => {
	cancelCurrent?.();

	return new Promise((resolve) => {
		const started = performance.now();
		let raf = 0;
		let done = false;

		const finish = () => {
			if (done) return;
			done = true;
			cancelAnimationFrame(raf);
			stateFx.offsetX = 0;
			stateFx.offsetY = 0;
			cancelCurrent = null;
			resolve();
		};

		cancelCurrent = finish;

		const step = () => {
			const elapsed = performance.now() - started;
			if (elapsed >= duration) {
				finish();
				return;
			}

			const progress = elapsed / duration;
			const decay = (1 - progress) ** 2;
			const phase = (elapsed / 1000) * frequency * Math.PI * 2;

			stateFx.offsetX = Math.sin(phase) * amplitude * decay;
			stateFx.offsetY = Math.cos(phase * 0.83) * amplitude * decay * 0.7;

			raf = requestAnimationFrame(step);
		};

		raf = requestAnimationFrame(step);
	});
};

/**
 * ── TRANSE ────────────────────────────────────────────────────────────────
 *
 * Un état entretenu tant qu'on ne l'arrête pas, et non un effet ponctuel :
 *
 *   heartbeat   à une charge du Bonus — double pulsation lente du plateau,
 *               vignettage rouge qui bat avec elle
 *   win         pendant un gros gain — tremblement nerveux continu, pulsation
 *               rapide, vignettage doré ; intensité par palier
 *
 * Un seul état à la fois : en demander un autre remplace le précédent, et
 * `stopTrance` remet tout à zéro. Décoratif : rien dans la séquence de jeu
 * n'attend une transe.
 */
export type TranceKind = 'heartbeat' | 'win';

type TranceOptions = {
	kind: TranceKind;
	/** 0..1 — amplitude relative. */
	intensity: number;
	/** Battements par minute. */
	bpm: number;
	/** Tremblement maximal en unités de design (mode `win`). */
	shake: number;
	color: number;
};

let tranceFrame = 0;
let tranceOptions: TranceOptions | null = null;
let tranceStarted = 0;

const tranceStep = () => {
	if (!tranceOptions) return;
	const { kind, intensity, bpm, shake, color } = tranceOptions;
	const elapsed = (performance.now() - tranceStarted) / 1000;
	const ramp = Math.min(1, elapsed / 0.6);
	const beatPhase = (elapsed * bpm) / 60;
	const inBeat = beatPhase % 1;

	let pulse: number;
	if (kind === 'heartbeat') {
		// « Ba-boum » : deux impulsions rapprochées puis un silence.
		const lub = Math.exp(-(((inBeat - 0.05) / 0.06) ** 2));
		const dub = 0.7 * Math.exp(-(((inBeat - 0.27) / 0.07) ** 2));
		pulse = lub + dub;
		stateFx.tranceX = 0;
		stateFx.tranceY = 0;
		// Plus de pulsation du plateau à 3/4 : seul le halo des bords bat. Le
		// tremblement est réservé aux gros gains.
		stateFx.tranceScale = 1;
	} else {
		pulse = Math.exp(-((inBeat / 0.18) ** 2)) + Math.exp(-(((inBeat - 1) / 0.18) ** 2));
		const jitter = shake * intensity * ramp * (0.55 + 0.45 * pulse);
		stateFx.tranceX = Math.sin(elapsed * 2 * Math.PI * 11.3) * jitter;
		stateFx.tranceY = Math.cos(elapsed * 2 * Math.PI * 9.1) * jitter * 0.8;
		stateFx.tranceScale = 1 + 0.012 * intensity * ramp * pulse;
	}
	stateFx.beat = pulse;
	stateFx.vignette = Math.min(1, intensity * ramp * (0.55 + 0.45 * pulse));
	stateFx.vignetteColor = color;
	tranceFrame = requestAnimationFrame(tranceStep);
};

export const startTrance = (options: TranceOptions) => {
	const sameKind = tranceOptions?.kind === options.kind;
	tranceOptions = options;
	if (!sameKind) tranceStarted = performance.now();
	cancelAnimationFrame(tranceFrame);
	tranceFrame = requestAnimationFrame(tranceStep);
};

export const stopTrance = (kind?: TranceKind) => {
	if (kind && tranceOptions?.kind !== kind) return;
	tranceOptions = null;
	cancelAnimationFrame(tranceFrame);
	stateFx.tranceX = 0;
	stateFx.tranceY = 0;
	stateFx.tranceScale = 1;
	stateFx.beat = 0;
	stateFx.vignette = 0;
};

/**
 * APPÂT — le plateau s'approche d'un coup puis se détend, à chaque charge du
 * Wild. Plus la jauge est pleine, plus il s'approche : le joueur doit sentir
 * que le Bonus se rapproche, comme sur un scatter qui tombe.
 */
export const baitZoom = async (charge: number, maxCharge: number, pace = 1) => {
	const depth = 0.012 + 0.01 * (charge / maxCharge);
	const backOut = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
	const easeOut = (t: number) => 1 - (1 - t) ** 3;
	await scaleBoard(1 + depth, 170 / pace, backOut);
	await new Promise((resolve) => setTimeout(resolve, 140 / pace));
	await scaleBoard(1, 460 / pace, easeOut);
};

/**
 * ZOOM GLOBAL DE TENSION — tout le plateau grossit vers `scale` en se décalant
 * de (`offsetX`, `offsetY`) — valeurs calculées par l'appelant pour qu'il reste
 * ENTIER à l'écran —, tient `holdMs` avec un très léger tremblement, puis revient.
 */
export const cameraZoom = async ({
	scale,
	offsetX,
	offsetY,
	shake,
	inMs,
	holdMs,
	outMs,
}: {
	scale: number;
	offsetX: number;
	offsetY: number;
	shake: number;
	inMs: number;
	holdMs: number;
	outMs: number;
}) => {
	const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
	const apply = (p: number, jitterX = 0, jitterY = 0) => {
		stateFx.scale = 1 + (scale - 1) * p;
		stateFx.offsetX = offsetX * p + jitterX;
		stateFx.offsetY = offsetY * p + jitterY;
	};
	const run = (duration: number, frame: (u: number, elapsed: number) => void) =>
		new Promise<void>((resolve) => {
			const start = performance.now();
			const step = (time: number) => {
				const elapsed = time - start;
				const u = Math.min(1, elapsed / Math.max(1, duration));
				frame(u, elapsed);
				if (u < 1) requestAnimationFrame(step);
				else resolve();
			};
			requestAnimationFrame(step);
		});
	await run(inMs, (u) => apply(ease(u)));
	await run(holdMs, (_u, t) =>
		apply(1, Math.sin(t * 0.071) * shake, Math.cos(t * 0.057) * shake * 0.7),
	);
	await run(outMs, (u) => apply(1 - ease(u)));
	stateFx.scale = 1;
	stateFx.offsetX = 0;
	stateFx.offsetY = 0;
};
