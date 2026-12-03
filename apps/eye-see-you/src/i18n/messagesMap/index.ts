import { mergeMessagesMaps, type MessagesMap } from 'utils-shared/i18n';
import { messagesMap as messagesMapUiPixi } from 'components-ui-pixi';
import { messagesMap as messagesMapUiHtml } from 'components-ui-html';

import en from './en';
import zh from './zh';

/**
 * Tables de traduction : celle du jeu et celles des deux UI Stake. Le type
 * Stake `MessagesMap` exige les 16 langues ; les tables réelles n'en livrent
 * qu'une partie. Elles sont décrites telles quelles — partielles — et
 * converties une fois, ici (même correction que BITE BLOOM). Pour une langue
 * absente, Lingui affiche l'identifiant du message, qui est le texte anglais.
 */
type PartialMessagesMap = Partial<MessagesMap>;

const messagesMapGame: PartialMessagesMap = { en, zh };

const messagesMap = mergeMessagesMaps(
	[messagesMapGame, messagesMapUiPixi as PartialMessagesMap, messagesMapUiHtml as PartialMessagesMap] as MessagesMap[],
);

export default messagesMap;
