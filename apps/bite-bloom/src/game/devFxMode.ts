/**
 * Banc d'essai des effets GPU — DÉVELOPPEMENT UNIQUEMENT.
 *
 * Activé par `?fx=<preset>` sur un serveur de dev. Il rend le décor NORMAL du
 * jeu, celui qui est déjà livré, et lui applique une pile de filtres. Aucun
 * asset supplémentaire, aucune mécanique, aucun book, aucun résultat.
 *
 * Son unique raison d'être est de répondre à une question : que peut-on tirer
 * du décor EXISTANT avant de commander quoi que ce soit à un graphiste ?
 *
 * `import.meta.env.DEV` est replié à `false` par Vite en production : les
 * fonctions y retournent constamment `false`/`null`, les branches appelantes
 * disparaissent, et avec elles `FxLab.svelte`, `fxPresets.ts` et l'import de
 * `pixi-filters`.
 *
 * Même découpage que `devBookMode.ts` et `devVisualMode.ts` :
 * la détection vit dans `game/`, la scène dans `components/`.
 */
export const FX_QUERY_KEY = 'fx';

/** Identifiant du preset demandé, ou `null` hors mode dev. */
export const localFxPreset = (): string | null => {
	if (!import.meta.env.DEV) return null;
	if (typeof window === 'undefined') return null;
	return new URLSearchParams(window.location.search).get(FX_QUERY_KEY);
};
