import { SHINE } from './constants';

/**
 * Chef d'orchestre des REFLETS sur les symboles : un seul symbole à la fois,
 * à intervalle irrégulier (`SHINE.symbol.everyMs`). Chaque symbole AU REPOS
 * s'inscrit (`shineCandidate`) et se désinscrit dès qu'il quitte le repos ;
 * le tirage se fait parmi les inscrits.
 *
 * Purement décoratif : aucun lien avec le résultat, la séquence ou la machine
 * de jeu — d'où un simple minuteur.
 */
type Shine = () => void;
const candidates = new Set<Shine>();
let timer: ReturnType<typeof setTimeout> | undefined;

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

const schedule = () => {
	timer = setTimeout(() => {
		const pool = [...candidates];
		if (pool.length) pool[Math.floor(Math.random() * pool.length)]();
		schedule();
	}, between(SHINE.symbol.everyMs));
};

export const shineCandidate = (shine: Shine) => {
	candidates.add(shine);
	if (timer === undefined) schedule();
	return () => {
		candidates.delete(shine);
	};
};

export { between as shineDelay };
