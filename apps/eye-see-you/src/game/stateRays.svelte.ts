import { Tween } from 'svelte/motion';
import { cubicOut } from 'svelte/easing';

/**
 * RAYONS D'ENCRE du décor (`SceneRays`) : déployés par un gros gain à partir de
 * MEGA (`WinPlateFx`), repliés avec son panneau. Seulement des valeurs de
 * présentation.
 */
const open = new Tween(0, { duration: 900, easing: cubicOut });
const reach = new Tween(1, { duration: 900, easing: cubicOut });
const alpha = new Tween(0, { duration: 500 });
const level = $state({ current: 0 });

export const stateRays = {
	open,
	reach,
	alpha,
	level,
	/** `radius` : cases du plateau depuis son centre. */
	show: (rays: { radius: number; alpha: number }, tier: number) => {
		level.current = tier;
		open.target = 1;
		reach.target = rays.radius;
		alpha.target = rays.alpha;
	},
	hide: () => {
		alpha.target = 0;
		void open.set(0, { duration: 500 });
		void reach.set(1, { duration: 500 });
	},
};
