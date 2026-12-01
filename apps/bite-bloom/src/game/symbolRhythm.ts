import { SYMBOL_MOTION } from './constants';

/**
 * RYTHME DE REPOS d'un symbole — CONTINU d'une instance à l'autre.
 *
 * Un symbole est recréé sans cesse : à chaque changement de calque du plateau
 * (repos ↔ animé), à chaque cascade (copie sur le plateau de tumble) et à
 * chaque spin. Avec un rythme tiré au hasard à la création, sa respiration
 * repartait de zéro à chaque fois : un à-coup visible sur toute la grille.
 *
 * Le rythme dépend donc de ce qui ne change pas quand le symbole tombe : son
 * NOM et sa COLONNE (une cascade est verticale). Il est lu sur une horloge
 * commune : la nouvelle instance reprend exactement là où l'ancienne en était.
 * Deux symboles identiques d'une même colonne respirent ensemble ; ailleurs,
 * les rythmes diffèrent.
 *
 * Purement décoratif : aucun résultat, aucune durée d'action n'en dépend.
 */

/** Valeur stable dans [0, 1[ tirée d'un texte (FNV-1a). */
const unit = (text: string) => {
	let hash = 2166136261;
	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0) / 4294967296;
};

export type IdleRhythm = {
	/** Vitesse de la boucle de repos (`timeScale`), autour de 1. */
	rate: number;
	/** Décalage dans la boucle, en fraction de sa durée. */
	phase: number;
};

export const idleRhythm = (name: string, reel: number): IdleRhythm => ({
	rate: 1 - SYMBOL_MOTION.idleSpread / 2 + unit(`${name}:${reel}:rate`) * SYMBOL_MOTION.idleSpread,
	phase: unit(`${name}:${reel}:phase`),
});

/** Horloge commune, en secondes. */
export const rhythmClock = () => performance.now() / 1000;
