import { WIN_TIER_FROM, WIN_TIER_MIN_LEVEL } from './constants';

/**
 * MONTÉE DU GROS GAIN — le panneau s'ouvre toujours en BIG WIN, puis passe
 * SUPER, MEGA, EPIC quand le compteur franchit leur seuil (30×, 50×, 100× la
 * mise : les bornes des niveaux du SDK, `math/src/config/config.py`). Le
 * dernier palier est TOUJOURS celui du book (`winLevel`) : la montée est une
 * mise en scène du montant déjà décidé, jamais un calcul de résultat.
 *
 * MAX WIN n'a pas de montée : le rituel de l'éclipse l'annonce (`wincap`).
 */
export type Climb = {
	/** Paliers traversés, le dernier est celui du book. */
	levels: number[];
	/** Montant affiché et palier en cours, selon la part écoulée du compteur (0–1). */
	at: (progress: number) => { value: number; index: number };
};

/** Part d'un tronçon tenue sur le seuil : le chiffre se fige, le panneau change. */
const HIT_STOP = 0.09;
/** Poids du dernier tronçon : il porte le suspense, les précédents filent. */
const LAST_WEIGHT = 1.7;

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

export const planClimb = (amount: number, level: number, maxLevel: number): Climb => {
	const levels: number[] = [];
	if (level < maxLevel) {
		for (let step = WIN_TIER_MIN_LEVEL; step < level; step++) {
			const next = WIN_TIER_FROM[step + 1];
			if (next !== undefined && next < amount) levels.push(step);
		}
	}
	levels.push(level);

	const last = levels.length - 1;
	const ends = levels.map((step, index) => (index === last ? amount : WIN_TIER_FROM[step + 1]));
	const weights = levels.map((_step, index) => (index === last && last > 0 ? LAST_WEIGHT : 1));
	const total = weights.reduce((sum, weight) => sum + weight, 0);

	return {
		levels,
		at: (progress) => {
			if (progress >= 1) return { value: amount, index: last };
			let cursor = Math.max(0, progress) * total;
			for (let index = 0; index <= last; index++) {
				if (cursor > weights[index] && index < last) {
					cursor -= weights[index];
					continue;
				}
				const from = index === 0 ? 0 : ends[index - 1];
				const to = ends[index];
				const raw = Math.min(1, cursor / weights[index]);
				// Tronçon intermédiaire : il arrive avant sa fin, puis tient sur le seuil.
				if (index < last) {
					const t = Math.min(1, raw / (1 - HIT_STOP));
					return { value: from + (to - from) * t, index: t >= 1 ? index + 1 : index };
				}
				const t = easeOut(raw);
				// Grand écart (EPIC à plusieurs milliers) : progression géométrique, chaque
				// seconde multiplie le montant au lieu de survoler les petites valeurs.
				const value = from > 0 && to / from > 3 ? from * Math.pow(to / from, t) : from + (to - from) * t;
				return { value, index: last };
			}
			return { value: amount, index: last };
		},
	};
};
