import { mergeMessagesMaps, type MessagesMap } from 'utils-shared/i18n';
import { messagesMap as messagesMapUiPixi } from 'components-ui-pixi';
import { messagesMap as messagesMapUiHtml } from 'components-ui-html';

import en from './en';

/**
 * Tables de traduction : celle du jeu et celles des deux UI Stake.
 *
 * Le type Stake `MessagesMap` exige les 16 langues, mais les tables réelles
 * n'en livrent qu'une partie (jeu : `en` ; UI Stake : `en` et `zh`). Elles sont
 * donc décrites telles qu'elles sont — partielles — et converties UNE fois, ici.
 *
 * Sans perte au runtime : pour une langue absente, `LoadI18n` charge une table
 * vide et Lingui affiche l'identifiant du message, qui est le texte anglais.
 */
type PartialMessagesMap = Partial<MessagesMap>;

const messagesMapGame: PartialMessagesMap = { en };

const messagesMap = mergeMessagesMaps(
	[messagesMapGame, messagesMapUiPixi as PartialMessagesMap, messagesMapUiHtml as PartialMessagesMap] as MessagesMap[],
);

export default messagesMap;
