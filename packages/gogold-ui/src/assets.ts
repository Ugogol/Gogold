/**
 * Textures du kit GoGold, à fusionner dans la table d'assets du jeu :
 *
 *     import { gogoldUiAssets } from 'gogold-ui';
 *     export default { ...gogoldUiAssets, ...assetsDuJeu };
 *
 * La barre actuelle est entièrement dessinée (formes, icônes, polices du
 * package) : aucune texture. Le point de montage reste, pour qu'un futur
 * élément peint n'oblige pas chaque jeu à changer son `assets.ts`.
 */
export const gogoldUiAssets = {} as const;
