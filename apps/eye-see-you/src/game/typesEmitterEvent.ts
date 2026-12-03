import type { EmitterEventBoard } from '../components/Board.svelte';

/**
 * Events du jeu. SQUELETTE : seul le plateau en écoute pour l'instant ; les
 * events des pouvoirs, des gains et du son s'ajouteront avec leurs composants.
 */
export type EmitterEventGame = EmitterEventBoard;
