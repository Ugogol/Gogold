/**
 * SECOUSSE — à-coup bref de la scène et du plateau (gros gains à partir de MEGA,
 * montée vers Éclipse). Lue par `cameraTransform()` : tout ce que la caméra
 * porte bouge d'un bloc ; le panneau de gain et le montant, hors caméra, restent
 * immobiles et lisibles. Jamais si le joueur a demandé moins d'animations
 * (`prefers-reduced-motion`).
 */
export const stateShake = $state({ x: 0, y: 0, cover: 0 });

const reduced = () =>
	typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHAKE_MS = 300;
let raf = 0;

/** `amplitude` en pixels d'écran (bureau) ; réduite d'un tiers au téléphone. */
export const shake = (amplitude: number) => {
	if (reduced()) return;
	cancelAnimationFrame(raf);
	const peak = Math.min(window.innerWidth, window.innerHeight) < 500 ? amplitude * 0.66 : amplitude;
	const start = performance.now();
	const step = (now: number) => {
		const t = (now - start) / SHAKE_MS;
		if (t >= 1) {
			stateShake.x = stateShake.y = stateShake.cover = 0;
			return;
		}
		const fade = (1 - t) * (1 - t);
		const seconds = (now - start) / 1000;
		stateShake.x = Math.sin(seconds * Math.PI * 2 * 13) * peak * fade;
		stateShake.y = Math.cos(seconds * Math.PI * 2 * 9) * peak * 0.7 * fade;
		// Léger agrandissement pendant l'à-coup : le décor ne montre jamais son bord.
		stateShake.cover = peak * Math.min(1, t * 12) * fade;
		raf = requestAnimationFrame(step);
	};
	raf = requestAnimationFrame(step);
};
