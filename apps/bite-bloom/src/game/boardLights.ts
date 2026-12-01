/**
 * Courbes des lumières du cadre bioluminescent — recopie TypeScript de
 * `board-lights.mjs` de la livraison (`source-assets/bite-bloom/board/
 * frame-bioluminescent-v1/delivered/`), sans changement de valeur. Les huit
 * capsules sont dans l'ordre horaire de `BOARD_LIGHTS.lamps`. Temps en ms.
 *
 * Purement visuel : ces courbes ne lisent que des instants (début d'un gain,
 * d'un Bonus), jamais un résultat.
 */

const TAU = Math.PI * 2;

export const BOARD_LIGHT_PALETTES = {
	idle: [0xffc475, 0xffd39f],
	gain: [0xffd670, 0xfff1a3],
	bonus: [0xa26aff, 0x38ffdb],
} as const;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => {
	const t = clamp(value);
	return t * t * (3 - 2 * t);
};
const pulse = (ms: number, delay: number, attack: number, decay: number) => {
	const age = ms - delay;
	return ease(age / attack) * (1 - ease((age - attack) / decay));
};
const distanceOnFrame = (index: number, origin: number) => {
	const distance = Math.abs(index - origin);
	return Math.min(distance, 8 - distance);
};

export type BoardLamp = { idle: number; gain: number; bonus: number; haloScale: number };
export type BoardLighting = { lamps: BoardLamp[]; rim: { gain: number; bonus: number } };

export const sampleBoardLights = (
	elapsed: number,
	{ gainAt = -Infinity, bonusAt = -Infinity, off = false }: { gainAt?: number; bonusAt?: number; off?: boolean } = {},
): BoardLighting => {
	const sinceGain = elapsed - gainAt;
	const sinceBonus = elapsed - bonusAt;
	const bonus = ease(sinceBonus / 850);
	const lamps = Array.from({ length: 8 }, (_, index) => {
		const corner = index % 2 === 0;
		const breath = 0.5 + 0.5 * Math.cos((elapsed * TAU) / 3900 - (index * TAU) / 8);
		const gain = pulse(sinceGain, distanceOnFrame(index, 5) * 105, 110, 440);
		const reveal = pulse(sinceBonus, distanceOnFrame(index, 1) * 95, 175, 730);
		const settle = 0.5 + 0.5 * Math.cos((elapsed * TAU) / 3100 - (index * TAU) / 8);
		return {
			idle: off ? 0 : (0.08 + 0.12 * breath) * (1 - 0.82 * bonus),
			gain: off ? 0 : gain * (corner ? 1 : 0.86),
			bonus: off ? 0 : clamp(reveal * 0.86 + bonus * (0.17 + 0.15 * settle)),
			haloScale: 1 + 0.14 * breath + 0.22 * Math.max(gain, reveal),
		};
	});
	return {
		lamps,
		rim: {
			gain: off ? 0 : 0.37 * pulse(sinceGain, 185, 235, 645),
			bonus: off ? 0 : 0.19 * bonus + 0.51 * pulse(sinceBonus, 100, 410, 1010),
		},
	};
};
