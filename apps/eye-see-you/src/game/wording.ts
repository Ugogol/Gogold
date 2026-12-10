import { stateConfig, stateUrlDerived } from 'state-shared';

/**
 * VOCABULAIRE SOCIAL — Stake.US (`social=true`, ou juridiction `socialCasino`).
 *
 * En mode social, aucun texte visible ne doit employer les mots réservés au
 * jeu d'argent (règles d'approbation Engine #77, #225, #188) : « bet » devient
 * « play », « buy » devient « play » ou « get », « pay » devient « win »,
 * « credit » devient « balance », « credited » « added to your balance »…
 *
 * `word(normal, social)` choisit la forme selon la session. Chaque texte du jeu
 * qui contient un mot réservé passe par ici ; les autres n'ont pas besoin.
 */
export const isSocial = () =>
	stateUrlDerived.social() || Boolean(stateConfig.jurisdiction?.socialCasino);

export const word = (normal: string, social: string) => (isSocial() ? social : normal);
