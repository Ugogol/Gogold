/**
 * Horloge de la VITRINE AU REPOS — partagée par toutes les cases.
 *
 * `IdleShowcase` la fait avancer (un seul `requestAnimationFrame` pour tout le
 * plateau) et lève `active` quand la machine XState est au repos ; `Symbol` la
 * lit pour son balancement. Purement décoratif : rien ici ne touche au jeu.
 */
export const stateIdle = $state({ active: false, now: 0 });
